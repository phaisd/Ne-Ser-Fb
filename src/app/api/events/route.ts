import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import {
  getEvents,
  getEventRegistrations,
  deleteEvent,
  getPublicSeatingData,
} from '@/services';
import {
  requireAdminOnly,
  requireAuthenticatedUser,
  getAuthenticatedUserFromRequest,
  isServerStaffOrInstructor,
  isSelfUserIdentity,
} from '@/lib/server-auth-guard';
import { handleVipassanaAction } from './handlers/vipassanaHandlers';
import { handleSeatingAction } from './handlers/seatingHandlers';
import {
  handleEventAdminAction,
  handleDefaultEventRegistration,
} from './handlers/eventAdminHandlers';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const eventId = searchParams.get('eventId') || undefined;
    const studentCode = searchParams.get('studentCode') || undefined;

    // Public Seating Data Lookup (No auth required)
    if (action === 'public_seating') {
      if (!eventId) {
        return NextResponse.json({ success: false, error: 'กรุณาระบุ eventId' }, { status: 400 });
      }
      const query = searchParams.get('query') || undefined;
      const data = await getPublicSeatingData(eventId, query);
      return NextResponse.json({ success: true, ...data });
    }

    if (action === 'registrations') {
      const auth = requireAuthenticatedUser(request);
      if (auth.response) return auth.response;

      const regs = await getEventRegistrations(eventId, studentCode);
      const visibleRegs = isServerStaffOrInstructor(auth.user)
        ? regs
        : regs.filter((r) => isSelfUserIdentity(auth.user, r.studentCode));
      return NextResponse.json({ success: true, count: visibleRegs.length, data: visibleRegs });
    }

    const events = await getEvents();
    const authUser = getAuthenticatedUserFromRequest(request);
    let regs: Awaited<ReturnType<typeof getEventRegistrations>> = [];
    if (authUser) {
      const allRegs = await getEventRegistrations(eventId, studentCode);
      regs = isServerStaffOrInstructor(authUser)
        ? allRegs
        : allRegs.filter((r) => isSelfUserIdentity(authUser, r.studentCode));
    }

    return NextResponse.json({
      success: true,
      events,
      registrations: regs,
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const adminRes = await handleEventAdminAction(request, body);
    if (adminRes) return adminRes;

    const vipassanaRes = await handleVipassanaAction(request, body);
    if (vipassanaRes) return vipassanaRes;

    const seatingRes = await handleSeatingAction(request, body);
    if (seatingRes) return seatingRes;

    return await handleDefaultEventRegistration(body);
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const adminAuth = requireAdminOnly(request);
    if (adminAuth.response) return adminAuth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing id parameter' }, { status: 400 });
    }
    const success = await deleteEvent(id);
    return NextResponse.json({ success });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
