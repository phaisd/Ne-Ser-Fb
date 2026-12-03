import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import { 
  getEvents, 
  getEventRegistrations, 
  registerStudentForEvent, 
  checkInEventStudent,
  createEvent,
  updateEvent,
  deleteEvent
} from '@/services';
import {
  requireAdminOrOfficer,
  requireAdminOnly,
  requireStaffOrInstructor,
  requireAuthenticatedUser,
  getAuthenticatedUserFromRequest,
  isServerStaffOrInstructor,
  isSelfUserIdentity,
} from '@/lib/server-auth-guard';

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
      const { getPublicSeatingData } = await import('@/services');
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
      registrations: regs 
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;

    // Checkin / Toggle registration status
    if (action === 'checkin') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { registrationId, status } = body;
      if (!registrationId) {
        return NextResponse.json({ success: false, error: 'Missing registrationId' }, { status: 400 });
      }
      await checkInEventStudent(registrationId, status || 'ATTENDED');
      return NextResponse.json({ success: true, message: 'Check-in status updated' });
    }

    // Save Vipassana 4-Period Daily Attendance
    if (action === 'save_vipassana_attendance') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, dayKey, records } = body;
      if (!eventId || !dayKey || !records || !Array.isArray(records)) {
        return NextResponse.json(
          { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, dayKey, records)' },
          { status: 400 }
        );
      }
      const { saveVipassanaAttendance } = await import('@/services');
      await saveVipassanaAttendance(eventId, dayKey, records);
      return NextResponse.json({ success: true, message: 'บันทึกเวลาปฏิบัติวิปัสสนากัมมัฏฐาน 4 รอบเรียบร้อยแล้ว' });
    }

    // Realtime Vipassana Scan Check-in
    if (action === 'vipassana_scan_checkin') {
      let staffAuth = requireStaffOrInstructor(request);
      let scannerName = staffAuth.user?.name || staffAuth.user?.email;
      if (staffAuth.response) {
        if (body.recordedBy && String(body.recordedBy).trim()) {
          scannerName = String(body.recordedBy).trim();
          staffAuth = { user: { name: scannerName, email: '', role: 'OFFICER', id: 'mobile_scanner' } as any };
        } else {
          return staffAuth.response;
        }
      }

      const { eventId, studentCodeOrId, dayKey, periodKey, status, checkInTime } = body;
      if (!eventId || !studentCodeOrId || !dayKey || !periodKey) {
        return NextResponse.json(
          { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, studentCodeOrId, dayKey, periodKey)' },
          { status: 400 }
        );
      }

      const { recordVipassanaScanCheckin } = await import('@/services');
      const result = await recordVipassanaScanCheckin({
        eventId,
        studentCodeOrId,
        dayKey,
        periodKey,
        status: status || 'PRESENT',
        checkInTime,
        recordedBy: scannerName || 'STAFF_SCANNER',
      });

      if (!result.success) {
        return NextResponse.json({ success: false, error: result.error }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        isAlreadyCheckedIn: result.isAlreadyCheckedIn,
        scanCount: result.scanCount,
        isOverDuplicateLimit: result.isOverDuplicateLimit,
        isExcessiveScan: result.isExcessiveScan,
        firstCheckInTime: result.firstCheckInTime,
        registration: result.registration,
        message: result.isExcessiveScan
          ? `🚨 นิสิต ${result.registration?.studentName} สแกนซ้ำผิดปกติเกิน 3 ครั้ง (ครั้งที่ ${result.scanCount}) ระบบบันทึกในหมายเหตุว่า 'ไม่ตั้งใจปฏิบัติ' เรียบร้อย`
          : result.isOverDuplicateLimit
          ? `นิสิต ${result.registration?.studentName} มีการสแกนซ้ำเกิน 2 ครั้ง (ครั้งที่ ${result.scanCount}) บันทึกสถานะสแกนซ้ำเรียบร้อย`
          : result.isAlreadyCheckedIn
          ? `นิสิต ${result.registration?.studentName} เช็คชื่อรอบนี้ไปแล้ว (${result.registration?.dailyAttendance?.[dayKey]?.[periodKey]?.checkInTime || ''})`
          : `เช็คชื่อสำเร็จ: ${result.registration?.studentName} (รอบ ${periodKey})`,
      });
    }

    // Batch import grouped participants into an event
    if (action === 'batch_import_registrations') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, items, mode } = body;
      if (!eventId || !Array.isArray(items) || items.length === 0) {
        return NextResponse.json(
          { success: false, error: 'กรุณาระบุกิจกรรมและรายชื่อนิสิตที่ต้องการนำเข้า' },
          { status: 400 }
        );
      }

      const { batchImportEventRegistrations } = await import('@/services');
      const resolvedMode =
        mode === 'REPLACE_EVENT'
          ? 'REPLACE_EVENT'
          : mode === 'UPDATE_BY_STUDENT_CODE'
          ? 'UPDATE_BY_STUDENT_CODE'
          : 'APPEND';
      const result = await batchImportEventRegistrations(
        eventId,
        items,
        resolvedMode
      );
      const parts: string[] = [];
      if (result.importedCount > 0) parts.push(`เพิ่มใหม่ ${result.importedCount} คน`);
      if ((result.updatedCount || 0) > 0) parts.push(`อัปเดตกลุ่ม/ข้อมูลเดิม ${result.updatedCount} คน`);
      if (result.skippedCount > 0) parts.push(`ข้ามแถวซ้ำ/ว่าง ${result.skippedCount} แถว`);
      const successMsg = parts.length > 0 ? `นำเข้าสำเร็จ: ${parts.join(', ')}` : 'บันทึกข้อมูลสำเร็จ';

      return NextResponse.json({
        success: true,
        data: result,
        message: successMsg,
      });
    }

    // Clear all registrations for an event (ล้างรายชื่อผู้เข้าร่วมทั้งหมดของโครงการ)
    if (action === 'clear_event_registrations') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId } = body;
      if (!eventId) {
        return NextResponse.json(
          { success: false, error: 'กรุณาระบุกิจกรรมที่ต้องการล้างรายชื่อ' },
          { status: 400 }
        );
      }

      const { clearEventRegistrations } = await import('@/services');
      const result = await clearEventRegistrations(eventId);
      return NextResponse.json({
        success: true,
        data: result,
        message: `ล้างรายชื่อนิสิตในกิจกรรมสำเร็จ (${result.deletedCount} คน)`,
      });
    }

    // Deduplicate registrations for an event (รีเซ็ตล้างข้อมูลที่ซ้ำซ้อน)
    if (action === 'deduplicate_registrations') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId } = body;
      if (!eventId) {
        return NextResponse.json(
          { success: false, error: 'กรุณาระบุ eventId ที่ต้องการรีเซ็ตข้อมูลซ้ำซ้อน' },
          { status: 400 }
        );
      }

      const { deduplicateEventRegistrations } = await import('@/services');
      const result = await deduplicateEventRegistrations(eventId);
      return NextResponse.json({
        success: true,
        data: result,
        message: `รีเซ็ตล้างข้อมูลซ้ำซ้อนสำเร็จ คงเหลือผู้เข้าร่วม ${result.totalRemaining} คน (ลบรายการซ้ำ ${result.removedCount} รายการ)`,
      });
    }

    // Save Vipassana Interview (สติปัฏฐาน 4) evaluation results
    if (action === 'save_vipassana_interview') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, sessionNumber, sessionDate, meditationMasterName, entries } = body;
      if (!eventId || !sessionNumber || !Array.isArray(entries)) {
        return NextResponse.json(
          { success: false, error: 'ข้อมูลการสอบอารมณ์ไม่ครบถ้วน' },
          { status: 400 }
        );
      }

      const { saveVipassanaInterview } = await import('@/services');
      const result = await saveVipassanaInterview({
        eventId,
        sessionNumber,
        sessionDate,
        meditationMasterName,
        entries,
      });

      return NextResponse.json({
        success: true,
        data: result,
        message: `บันทึกผลสอบอารมณ์ครั้งที่ ${sessionNumber} สำเร็จ (${result.updatedCount} รูป/คน)`,
      });
    }

    // Batch Sync Offline Scans from Live Scanner
    if (action === 'vipassana_batch_offline_sync') {
      let staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) {
        if (body.recordedBy || (Array.isArray(body.items) && body.items.length > 0)) {
          staffAuth = { user: { name: body.recordedBy || 'OFFLINE_SYNC', email: '', role: 'OFFICER', id: 'mobile_sync' } as any };
        } else {
          return staffAuth.response;
        }
      }

      const { eventId, items } = body;
      if (!eventId || !Array.isArray(items)) {
        return NextResponse.json({ success: false, error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
      }

      const { batchVipassanaOfflineSync } = await import('@/services');
      const result = await batchVipassanaOfflineSync(eventId, items);
      return NextResponse.json({
        success: true,
        data: result,
        message: `ซิงค์ข้อมูลออฟไลน์สำเร็จ ${result.syncedCount} รายการ`,
      });
    }

    // Batch Approve & Issue Digital Certificates
    if (action === 'batch_approve_and_issue_certificates') {
      const adminAuth = requireAdminOrOfficer(request);
      if (adminAuth.response) return adminAuth.response;

      const { eventId, registrationIds, docNoPrefix, issueDateTh, issueDateEn, signerNameTh, signerTitleTh } = body;
      if (!eventId || !Array.isArray(registrationIds) || registrationIds.length === 0) {
        return NextResponse.json({ success: false, error: 'กรุณาเลือกนิสิตอย่างน้อย 1 รายการ' }, { status: 400 });
      }

      const { batchApproveAndIssueVipassanaCertificates } = await import('@/services');
      const result = await batchApproveAndIssueVipassanaCertificates({
        eventId,
        registrationIds,
        docNoPrefix,
        issueDateTh,
        issueDateEn,
        signerNameTh,
        signerTitleTh,
      });

      return NextResponse.json({
        success: result.success,
        data: result,
        message: `อนุมัติและออกวุฒิบัตรสำเร็จ ${result.issuedCount} รายการ`,
      });
    }

    // Update Vipassana Evaluation Status (ดุลยพินิจ ผลรวมโครงการ: ผ่าน / ไม่ผ่าน / คืนค่า)
    if (action === 'update_vipassana_evaluation_status') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, registrationId, registrationIds, decision } = body;
      if (!eventId || (!registrationId && (!Array.isArray(registrationIds) || registrationIds.length === 0))) {
        return NextResponse.json({ success: false, error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 });
      }

      const { updateVipassanaEvaluationStatus } = await import('@/services');
      const result = await updateVipassanaEvaluationStatus({
        eventId,
        registrationId,
        registrationIds,
        decision,
      });

      return NextResponse.json({
        success: result.success,
        data: result,
        message:
          decision === 'PASS'
            ? `ปรับผลการประเมินเป็น "ผ่านโครงการ" สำเร็จ (${result.updatedCount} รายการ)`
            : decision === 'NOT_PASS'
            ? `ปรับผลการประเมินเป็น "ไม่ผ่าน" สำเร็จ (${result.updatedCount} รายการ)`
            : `คืนค่าผลการประเมินเป็นคำนวณตามเกณฑ์สำเร็จ (${result.updatedCount} รายการ)`,
      });
    }

    // Save Event Seating Config
    if (action === 'save_seating_config') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, config } = body;
      if (!eventId || !config) {
        return NextResponse.json({ success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, config)' }, { status: 400 });
      }

      const { saveEventSeatingConfig } = await import('@/services');
      const updated = await saveEventSeatingConfig(eventId, config);
      return NextResponse.json({ success: true, data: updated, message: 'บันทึกการตั้งค่าแผนผังที่นั่งเรียบร้อยแล้ว' });
    }

    // Auto Assign Seats
    if (action === 'assign_seats_auto') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, options } = body;
      if (!eventId) {
        return NextResponse.json({ success: false, error: 'กรุณาระบุ eventId' }, { status: 400 });
      }

      const { assignSeatsAuto } = await import('@/services');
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

      const { updateParticipantSeat } = await import('@/services');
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

      const { batchImportSeatingFromRows } = await import('@/services');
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

      const { clearEventSeats } = await import('@/services');
      const count = await clearEventSeats(eventId);
      return NextResponse.json({ success: true, count, message: `ล้างที่นั่งทั้งหมด ${count} รายการเรียบร้อยแล้ว` });
    }

    // Seat Scan Rapid Check-in
    if (action === 'seat_scan_checkin') {
      let staffAuth = requireStaffOrInstructor(request);
      let scannerName = staffAuth.user?.name || staffAuth.user?.email;
      if (staffAuth.response) {
        if (body.recordedBy && String(body.recordedBy).trim()) {
          scannerName = String(body.recordedBy).trim();
          staffAuth = { user: { name: scannerName, email: '', role: 'OFFICER', id: 'seat_scanner' } as any };
        } else {
          return staffAuth.response;
        }
      }

      const { eventId, studentCodeOrId } = body;
      if (!eventId || !studentCodeOrId) {
        return NextResponse.json({ success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, studentCodeOrId)' }, { status: 400 });
      }

      const { recordSeatCheckin } = await import('@/services');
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

    // Record Daily & Period Seat Inspection (สุ่มตรวจที่นั่งประจำวัน/รอบ - ตรวจนิสิตสแกนแต่ไม่เข้านั่ง)
    if (action === 'record_daily_seat_inspection') {
      const staffAuth = requireStaffOrInstructor(request);
      if (staffAuth.response) return staffAuth.response;

      const { eventId, dayKey, periodKey, records } = body;
      if (!eventId || !dayKey || !periodKey || !Array.isArray(records)) {
        return NextResponse.json(
          { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, dayKey, periodKey, records)' },
          { status: 400 }
        );
      }

      const { recordDailySeatInspection } = await import('@/services');
      const result = await recordDailySeatInspection({
        eventId,
        dayKey,
        periodKey,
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

    // Create a new event
    if (action === 'create_event' || action === 'add_event') {
      const adminAuth = requireAdminOrOfficer(request);
      if (adminAuth.response) return adminAuth.response;

      const { eventData } = body;
      if (!eventData || !eventData.title) {
        return NextResponse.json({ success: false, error: 'กรุณาระบุชื่อโครงการ/กิจกรรม' }, { status: 400 });
      }
      const created = await createEvent(eventData);
      return NextResponse.json({ success: true, data: created });
    }

    // Update an event
    if (action === 'update_event') {
      const adminAuth = requireAdminOrOfficer(request);
      if (adminAuth.response) return adminAuth.response;

      const { id, updates, eventData } = body;
      const actualUpdates = updates || eventData;
      if (!id) {
        return NextResponse.json({ success: false, error: 'Missing event id' }, { status: 400 });
      }
      const updated = await updateEvent(id, actualUpdates);
      if (!updated) {
        return NextResponse.json({ success: false, error: 'ไม่พบกิจกรรมที่ต้องการแก้ไข' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: updated });
    }

    // Delete an event
    if (action === 'delete_event') {
      const adminAuth = requireAdminOrOfficer(request);
      if (adminAuth.response) return adminAuth.response;
      const { id } = body;
      if (!id) {
        return NextResponse.json({ success: false, error: 'กรุณาระบุรหัสโครงการที่ต้องการลบ (Missing event id)' }, { status: 400 });
      }
      const deleted = await deleteEvent(id);
      return NextResponse.json({ success: true, deleted, message: 'ลบโครงการและข้อมูลที่เกี่ยวข้องเรียบร้อยแล้ว' });
    }

    // Default action: Register student
    const { eventId, studentCode, studentName, major, yearLevel, department, groupName, degreeLevel, programType } = body;

    if (!eventId || !studentCode || !studentName) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุกิจกรรม รหัสนิสิต และชื่อ-สกุล' },
        { status: 400 }
      );
    }

    const newReg = await registerStudentForEvent({
      eventId,
      studentCode,
      studentName,
      major: major || '',
      yearLevel: yearLevel ? parseInt(yearLevel, 10) : 1,
      department: department || '',
      groupName: groupName || 'ทั่วไป',
      degreeLevel: degreeLevel || 'ปริญญาตรี',
      programType: programType || 'THAI',
    });

    return NextResponse.json({ success: true, data: newReg });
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
