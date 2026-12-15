import { NextResponse } from 'next/server';
import {
  requireAdminOrOfficer,
  requireStaffOrInstructor,
} from '@/lib/server-auth-guard';
import {
  saveEventSeatingConfig,
  assignSeatsAuto,
  updateParticipantSeat,
  batchImportSeatingFromRows,
  clearEventSeats,
  recordSeatCheckin,
  recordDailySeatInspection,
} from '@/services';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EventsPostBody = Record<string, any>;

export async function handleSeatingAction(
  request: Request,
  body: EventsPostBody
): Promise<NextResponse | null> {
  const { action } = body;

  // Save Event Seating Config
  if (action === 'save_seating_config') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { eventId, config } = body;
    if (!eventId || !config) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, config)' },
        { status: 400 }
      );
    }

    const updated = await saveEventSeatingConfig(eventId, config);
    return NextResponse.json({
      success: true,
      data: updated,
      message: 'บันทึกการตั้งค่าแผนผังที่นั่งเรียบร้อยแล้ว',
    });
  }

  // Auto Assign Seats
  if (action === 'assign_seats_auto') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { eventId, options } = body;
    if (!eventId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ eventId' }, { status: 400 });
    }

    const result = await assignSeatsAuto(eventId, options);
    return NextResponse.json({
      success: true,
      data: result,
      message: `จัดที่นั่งอัตโนมัติสำเร็จ ${result.assignedCount} ที่นั่ง (เกินความจุ ${result.unassignedCount} คน)`,
    });
  }

  // Update / Swap Participant Seat
  if (action === 'update_participant_seat') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { registrationId, seatNumber, seatZone } = body;
    if (!registrationId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ registrationId' }, { status: 400 });
    }

    const updated = await updateParticipantSeat(registrationId, seatNumber, seatZone);
    return NextResponse.json({
      success: true,
      data: updated,
      message: seatNumber ? `กำหนดที่นั่ง ${seatNumber} สำเร็จ` : 'ยกเลิกการกำหนดที่นั่งสำเร็จ',
    });
  }

  // Batch Import Custom Seating from Excel / CSV
  if (action === 'batch_import_seating') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { eventId, rows, resetExistingSeats } = body;
    if (!eventId || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId และรายการที่นั่ง rows)' },
        { status: 400 }
      );
    }

    const result = await batchImportSeatingFromRows(eventId, rows, { resetExistingSeats });
    return NextResponse.json({
      success: true,
      data: result,
      message: `นำเข้าข้อมูลผังที่นั่งสำเร็จ ${result.matchedCount} รายการ${
        result.unmatchedCount > 0 ? ` (ไม่พบรหัสตรงกัน ${result.unmatchedCount} รายการ)` : ''
      }`,
    });
  }

  // Clear All Event Seats
  if (action === 'clear_event_seats') {
    const adminAuth = requireAdminOrOfficer(request);
    if (adminAuth.response) return adminAuth.response;

    const { eventId } = body;
    if (!eventId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ eventId' }, { status: 400 });
    }

    const count = await clearEventSeats(eventId);
    return NextResponse.json({
      success: true,
      count,
      message: `ล้างที่นั่งทั้งหมด ${count} รายการเรียบร้อยแล้ว`,
    });
  }

  // Seat Scan Rapid Check-in
  if (action === 'seat_scan_checkin') {
    const staffAuth = requireStaffOrInstructor(request);
    let scannerName = staffAuth.user?.name || staffAuth.user?.email;
    if (staffAuth.response) {
      if (body.recordedBy && String(body.recordedBy).trim()) {
        scannerName = String(body.recordedBy).trim();
      } else {
        return staffAuth.response;
      }
    }

    const { eventId, studentCodeOrId } = body;
    if (!eventId || !studentCodeOrId) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, studentCodeOrId)' },
        { status: 400 }
      );
    }

    const result = await recordSeatCheckin({
      eventId,
      studentCodeOrId,
      recordedBy: scannerName || 'STAFF_SEAT_SCANNER',
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      isAlreadyCheckedIn: result.isAlreadyCheckedIn,
      registration: result.registration,
      message: result.isAlreadyCheckedIn
        ? `นิสิต ${result.registration?.studentName} เช็คชื่อเข้าที่นั่งไปแล้ว (${result.registration?.seatNumber || 'ไม่มีเลขที่นั่ง'})`
        : `เช็คชื่อเข้าที่นั่งสำเร็จ: ${result.registration?.studentName} (ที่นั่ง ${result.registration?.seatNumber || '-'})`,
    });
  }

  // Record Daily & Period Seat Inspection
  if (action === 'record_daily_seat_inspection') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { eventId, dayKey, periodKey, records, syncAttendance } = body;
    if (!eventId || !dayKey || !periodKey || !Array.isArray(records)) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, dayKey, periodKey, records)' },
        { status: 400 }
      );
    }

    const result = await recordDailySeatInspection({
      eventId,
      dayKey,
      periodKey,
      syncAttendance: Boolean(syncAttendance),
      records,
      recordedBy: staffAuth.user?.name || staffAuth.user?.email || 'STAFF_INSPECTOR',
    });

    return NextResponse.json({
      success: true,
      data: result,
      message: `บันทึกการตรวจที่นั่งสำเร็จ (${result.updatedCount} ท่าน${
        result.emptySeatCount > 0 ? `, พบที่นั่งว่าง ${result.emptySeatCount} ท่าน` : ''
      })`,
    });
  }

  return null;
}
