import { NextResponse } from 'next/server';
import { getInstructorAccounts, getStudents } from '@/lib/data-store';
import { createSignedSessionToken, verifySessionToken } from '@/lib/auth-security';
import {
  recordUserLogin,
  getUserLoginHistory,
  analyzeLoginSecurity,
} from '@/lib/session-manager';

export interface AuthSessionCandidate {
  id?: string;
  studentCode?: string;
  email: string;
  gmail?: string;
  name: string;
  role?: string;
  sessionId?: string;
  isSuperAdmin?: boolean;
  isActingOfficer?: boolean;
  hasChangedPassword?: boolean;
  defaultPassword?: string;
  mustChangePassword?: boolean;
  [key: string]: unknown;
}

export interface AuthCookieConfig {
  httpOnly: boolean;
  path: string;
  sameSite: 'lax' | 'strict' | 'none';
  secure: boolean;
  maxAge?: number;
}

export interface AuthRequestContext {
  request: Request;
  clientIp: string;
  userAgent: string;
  rememberMe?: boolean;
  registerSession: <T extends AuthSessionCandidate>(
    u: T,
    method?: 'PASSWORD' | 'GOOGLE' | 'SESSION_RESET'
  ) => T & { sessionId: string };
  attachAuthCookies: (
    resp: NextResponse,
    u: AuthSessionCandidate & { sessionId: string }
  ) => void;
}

export function createAuthRequestContext(
  request: Request,
  clientIp: string,
  rememberMe?: boolean
): AuthRequestContext {
  const isProduction = process.env.NODE_ENV === 'production';
  const userAgent = request.headers.get('user-agent') || '';

  const getAuthCookieOptions = (httpOnly = true): AuthCookieConfig => {
    const opts: AuthCookieConfig = {
      httpOnly,
      path: '/',
      sameSite: 'lax',
      secure: isProduction,
    };
    if (rememberMe) {
      opts.maxAge = 60 * 60 * 24 * 7; // 7 days for private devices
    }
    return opts;
  };

  const registerSession = <T extends AuthSessionCandidate>(
    u: T,
    method: 'PASSWORD' | 'GOOGLE' | 'SESSION_RESET' = 'PASSWORD'
  ) => {
    const { sessionId } = recordUserLogin(
      u.id || u.studentCode || u.email,
      u.email,
      u.name,
      clientIp,
      userAgent,
      method
    );
    return { ...u, sessionId };
  };

  const attachAuthCookies = (
    resp: NextResponse,
    u: AuthSessionCandidate & { sessionId: string }
  ) => {
    const token = createSignedSessionToken(u);
    resp.cookies.set('mcu_session_token', token, getAuthCookieOptions(true));
    resp.cookies.set('mcu_auth_user', JSON.stringify(u), getAuthCookieOptions(false));
  };

  return {
    request,
    clientIp,
    userAgent,
    rememberMe,
    registerSession,
    attachAuthCookies,
  };
}

export function clearAuthCookies(resp: NextResponse): void {
  const clearOpts = { path: '/', maxAge: 0 };
  resp.cookies.set('mcu_session_token', '', { ...clearOpts, httpOnly: true });
  resp.cookies.set('mcu_auth_user', '', { ...clearOpts, httpOnly: false });
}

export function handleRevokeOtherSessions(ctx: AuthRequestContext): NextResponse {
  const cookieHeader = ctx.request.headers.get('cookie') || '';
  const tokenMatch = cookieHeader.match(/mcu_session_token=([^;]+)/);
  const verified = tokenMatch?.[1] ? verifySessionToken(decodeURIComponent(tokenMatch[1])) : null;
  if (!verified) {
    return NextResponse.json(
      { success: false, error: 'กรุณาเข้าสู่ระบบใหม่อีกครั้งเพื่อจัดการเซสชัน' },
      { status: 401 }
    );
  }

  const rotatedUser = ctx.registerSession(verified, 'SESSION_RESET');
  const history = getUserLoginHistory(rotatedUser.id, rotatedUser.email, rotatedUser.gmail);
  const security = analyzeLoginSecurity(history, rotatedUser.sessionId);

  const resp = NextResponse.json({
    success: true,
    user: rotatedUser,
    history,
    security,
    message: 'ออกจากระบบทุกอุปกรณ์อื่นและรีเฟรชเซสชันปัจจุบันเรียบร้อยแล้ว',
  });
  ctx.attachAuthCookies(resp, rotatedUser);
  return resp;
}

export async function handleSyncSession(
  ctx: AuthRequestContext,
  body: Record<string, unknown>
): Promise<NextResponse> {
  const targetEmail = String(body.email || body.gmail || '').trim().toLowerCase();
  const targetId = String(body.identifier || body.id || '').trim().toLowerCase();
  if (!targetEmail && !targetId) {
    return NextResponse.json({ success: false, error: 'Missing account identifier' }, { status: 400 });
  }

  const instructors = await getInstructorAccounts();
  const matchedInst = instructors.find(
    (a) =>
      (targetEmail &&
        (a.email?.toLowerCase() === targetEmail ||
          a.gmail?.toLowerCase() === targetEmail ||
          a.aliases?.some((al) => al.toLowerCase() === targetEmail))) ||
      (targetId && a.id?.toLowerCase() === targetId)
  );

  if (matchedInst && matchedInst.isActive !== false) {
    const { password: _pw, ...safeInst } = matchedInst;
    const sessionUser = ctx.registerSession(
      {
        ...safeInst,
        email: safeInst.email || targetEmail,
        name: safeInst.name,
        role:
          safeInst.role ||
          (safeInst.email?.toLowerCase() === 'phaisal.dis@mcu.ac.th' ? 'SUPER_ADMIN' : 'INSTRUCTOR'),
        isSuperAdmin:
          safeInst.role === 'SUPER_ADMIN' ||
          Boolean(safeInst.isSuperAdmin) ||
          safeInst.email?.toLowerCase() === 'phaisal.dis@mcu.ac.th',
        isActingOfficer: Boolean(safeInst.isActingOfficer),
      },
      'SESSION_RESET'
    );
    const resp = NextResponse.json({
      success: true,
      authenticated: true,
      user: sessionUser,
    });
    ctx.attachAuthCookies(resp, sessionUser);
    return resp;
  }

  const cleanStudentCode = (targetId || targetEmail).replace(/@mcu\.ac\.th$/i, '').trim();
  const students = await getStudents();
  const matchedStudent = students.find(
    (s) =>
      (cleanStudentCode && (s.studentCode || '').toLowerCase() === cleanStudentCode) ||
      (targetEmail && (s.email || '').toLowerCase() === targetEmail)
  );

  if (matchedStudent && matchedStudent.isActive !== false) {
    const studentName =
      matchedStudent.fullName ||
      `${matchedStudent.title || ''}${matchedStudent.firstName || ''} ${matchedStudent.lastName || ''}`.trim() ||
      matchedStudent.studentCode;
    const sessionUser = ctx.registerSession(
      {
        id: matchedStudent.studentCode,
        studentCode: matchedStudent.studentCode,
        email: matchedStudent.email || `${matchedStudent.studentCode}@mcu.ac.th`,
        name: studentName,
        role: 'STUDENT',
        department: matchedStudent.major || matchedStudent.faculty || 'คณะพุทธศาสตร์',
        programType: matchedStudent.programType || 'THAI',
        isSuperAdmin: false,
        isActingOfficer: Boolean(matchedStudent.isActingOfficer),
      },
      'SESSION_RESET'
    );
    const resp = NextResponse.json({
      success: true,
      authenticated: true,
      user: sessionUser,
    });
    ctx.attachAuthCookies(resp, sessionUser);
    return resp;
  }

  return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
}
