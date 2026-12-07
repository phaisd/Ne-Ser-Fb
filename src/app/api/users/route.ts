import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import { getInstructorAccounts, getArchivedInstructors } from '@/lib/data-store';
import { requireAdminOrOfficer, requireAuthenticatedUser } from '@/lib/server-auth-guard';
import { handleSelfOrProfileUserAction } from './handlers/selfUserHandlers';
import { handleAdminUserAction } from './handlers/adminUserHandlers';

export async function GET(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');
    const query = searchParams.get('q')?.toLowerCase() || '';
    const archived = searchParams.get('archived') === 'true';

    if (archived) {
      const adminAuth = requireAdminOrOfficer(request);
      if (adminAuth.response) return adminAuth.response;

      const archivedList = await getArchivedInstructors();
      const safeArchived = archivedList.map(({ password: _password, ...safe }) => safe);
      return NextResponse.json({ success: true, count: safeArchived.length, data: safeArchived });
    }

    let accounts = await getInstructorAccounts();

    const targetId = searchParams.get('id') || searchParams.get('userId') || searchParams.get('email');
    if (targetId) {
      const cleanTarget = targetId.trim().toLowerCase();
      const user = accounts.find(
        (a) =>
          (a.id || '').toLowerCase() === cleanTarget ||
          (a.email || '').toLowerCase() === cleanTarget ||
          (a.gmail || '').toLowerCase() === cleanTarget ||
          a.previousIds?.some((p) => p.toLowerCase() === cleanTarget) ||
          a.aliases?.some((al) => al.toLowerCase() === cleanTarget)
      );
      if (user) {
        const { password: _password, ...safeUser } = user;
        return NextResponse.json({ success: true, user: safeUser, data: [safeUser] });
      }
    }

    if (role && role !== 'ALL') {
      accounts = accounts.filter((a) => a.role === role);
    }

    if (query) {
      accounts = accounts.filter(
        (a) =>
          a.name?.toLowerCase().includes(query) ||
          a.email?.toLowerCase().includes(query) ||
          a.gmail?.toLowerCase().includes(query) ||
          a.department?.toLowerCase().includes(query)
      );
    }

    const safeAccounts = accounts.map(({ password: _password, ...safe }) => safe);
    return NextResponse.json({ success: true, count: safeAccounts.length, data: safeAccounts });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const body = await request.json();

    const selfRes = await handleSelfOrProfileUserAction(auth.user, body);
    if (selfRes) return selfRes;

    const adminAuth = requireAdminOrOfficer(request);
    if (adminAuth.response) return adminAuth.response;

    return await handleAdminUserAction(adminAuth.user, body);
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
