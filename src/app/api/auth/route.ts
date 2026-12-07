import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import { getInstructorAccounts } from '@/lib/data-store';
import { checkRateLimit, verifySessionToken } from '@/lib/auth-security';
import {
  validateUserSession,
  revokeUserSession,
  getUserLoginHistory,
  analyzeLoginSecurity,
} from '@/lib/session-manager';
import {
  type AuthSessionCandidate,
  createAuthRequestContext,
  clearAuthCookies,
  handleRevokeOtherSessions,
  handleSyncSession,
} from './handlers/sessionHelpers';
import { handlePasswordAction } from './handlers/passwordResetHandlers';
import { handleGoogleLogin, handlePasswordLogin } from './handlers/loginHandlers';

export async function POST(request: Request) {
  try {
    const clientIp =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown-client';
    const rateCheck = checkRateLimit(`auth:${clientIp}`, 15, 5 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `พยายามเข้าสู่ระบบบ่อยเกินไป เพื่อความปลอดภัยโปรดลองใหม่อีกครั้งในอีก ${rateCheck.retryAfterSec} วินาที (Rate Limit)`,
        },
        { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfterSec || 60) } }
      );
    }

    const body = await request.json();
    const { email, password, provider, credential, rememberMe, action } = body;
    const ctx = createAuthRequestContext(request, clientIp, Boolean(rememberMe));

    if (action === 'revoke-other-sessions') {
      return handleRevokeOtherSessions(ctx);
    }

    if (action === 'sync-session') {
      return await handleSyncSession(ctx, body);
    }

    const passwordActionRes = await handlePasswordAction(ctx, body);
    if (passwordActionRes) return passwordActionRes;

    if (provider === 'google' || provider === 'gmail' || credential) {
      return await handleGoogleLogin(ctx, credential);
    }

    return await handlePasswordLogin(ctx, email, password);
  } catch (err: unknown) {
    return apiErrorResponse(err, 403);
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (action === 'list') {
      const all = await getInstructorAccounts();
      const safe = all.map(({ password: _password, ...u }) => u);
      return NextResponse.json({ success: true, count: safe.length, data: safe });
    }

    const cookieHeader = request.headers.get('cookie') || '';
    let verified: AuthSessionCandidate | null = null;

    const tokenMatch = cookieHeader.match(/mcu_session_token=([^;]+)/);
    if (tokenMatch && tokenMatch[1]) {
      verified = verifySessionToken(decodeURIComponent(tokenMatch[1]));
    }

    // Fallback check on unsigned client cookie strictly in non-production environments
    if (!verified && process.env.NODE_ENV !== 'production') {
      const match = cookieHeader.match(/mcu_auth_user=([^;]+)/);
      if (match && match[1]) {
        try {
          verified = JSON.parse(decodeURIComponent(match[1]));
        } catch {}
      }
    }

    // Login Audit History endpoint (Owner or Admin/Officer only)
    if (action === 'history') {
      if (!verified) {
        return NextResponse.json(
          { success: false, error: 'กรุณาเข้าสู่ระบบเพื่อดูประวัติการเข้าใช้งาน' },
          { status: 401 }
        );
      }

      const roleUpper = String(verified.role || '').toUpperCase();
      const canInspectOther =
        roleUpper === 'SUPER_ADMIN' ||
        roleUpper === 'ADMIN' ||
        roleUpper === 'OFFICER' ||
        roleUpper === 'STAFF' ||
        verified.isSuperAdmin === true ||
        Boolean(verified.isActingOfficer);

      const requestedId = searchParams.get('userId')?.trim();
      const ownKeys = [verified.id, verified.studentCode, verified.email, verified.gmail]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase());

      const isSelfRequest = !requestedId || ownKeys.includes(requestedId.toLowerCase());
      if (!isSelfRequest && !canInspectOther) {
        return NextResponse.json(
          { success: false, error: 'ไม่มีสิทธิ์เข้าถึงประวัติการเข้าใช้ของบัญชีอื่น' },
          { status: 403 }
        );
      }

      const history = isSelfRequest
        ? getUserLoginHistory(verified.id, verified.studentCode, verified.email, verified.gmail)
        : getUserLoginHistory(requestedId);
      const security = analyzeLoginSecurity(history, verified.sessionId);

      return NextResponse.json({
        success: true,
        history,
        security,
        currentSessionId: verified.sessionId || null,
      });
    }

    if (verified) {
      const sessionCheck = validateUserSession(verified.id || verified.email, verified.sessionId);
      if (sessionCheck.conflict) {
        const conflictResp = NextResponse.json({
          success: true,
          authenticated: false,
          sessionConflict: true,
          activeDevice: sessionCheck.activeDevice,
          message: sessionCheck.message,
          user: null,
        });
        clearAuthCookies(conflictResp);
        return conflictResp;
      }

      return NextResponse.json({ success: true, authenticated: true, user: verified });
    }

    return NextResponse.json({ success: true, authenticated: false, user: null });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const tokenMatch = cookieHeader.match(/mcu_session_token=([^;]+)/);
    if (tokenMatch && tokenMatch[1]) {
      const verified = verifySessionToken(decodeURIComponent(tokenMatch[1]));
      if (verified) {
        revokeUserSession(verified.id || verified.email, verified.sessionId);
      }
    }
  } catch {}

  const response = NextResponse.json({ success: true, message: 'ออกจากระบบสำเร็จ' });
  clearAuthCookies(response);
  return response;
}
