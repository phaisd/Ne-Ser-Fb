import { NextResponse } from 'next/server';
import {
  requireAdminOrOfficer,
  requireStaffOrInstructor,
} from '@/lib/server-auth-guard';
import {
  saveVipassanaAttendance,
  recordVipassanaScanCheckin,
  saveVipassanaInterview,
  batchVipassanaOfflineSync,
  batchApproveAndIssueVipassanaCertificates,
  updateVipassanaEvaluationStatus,
  saveSpecialSessionAttendance,
  recordSpecialSessionScanCheckin,
  saveVipassanaRemarks,
} from '@/services';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EventsPostBody = Record<string, any>;

export async function handleVipassanaAction(
  request: Request,
  body: EventsPostBody
): Promise<NextResponse | null> {
  const { action } = body;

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
    await saveVipassanaAttendance(eventId, dayKey, records);
    return NextResponse.json({
      success: true,
      message: 'บันทึกเวลาปฏิบัติวิปัสสนากัมมัฏฐาน 4 รอบเรียบร้อยแล้ว',
    });
  }

  // Save editable participant remarks from Attendance Summary (without touching period records)
  if (action === 'save_vipassana_remarks') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { eventId, records } = body;
    if (!eventId || !Array.isArray(records)) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId และ records)' },
        { status: 400 }
      );
    }

    const result = await saveVipassanaRemarks(eventId, records);
    return NextResponse.json({
      success: result.success,
      data: result,
      message: `บันทึกหมายเหตุเรียบร้อยแล้ว (${result.updatedCount} รายการ)`,
    });
  }

  // Realtime Vipassana Scan Check-in
  if (action === 'vipassana_scan_checkin') {
    const staffAuth = requireStaffOrInstructor(request);
    let scannerName = staffAuth.user?.name || staffAuth.user?.email;
    if (staffAuth.response) {
      if (body.recordedBy && String(body.recordedBy).trim()) {
        scannerName = String(body.recordedBy).trim();
      } else {
        return staffAuth.response;
      }
    }

    const { eventId, studentCodeOrId, dayKey, periodKey, status, checkInTime } = body;
    if (!eventId || !studentCodeOrId || !dayKey || !periodKey) {
      return NextResponse.json(
        {
          success: false,
          error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, studentCodeOrId, dayKey, periodKey)',
        },
        { status: 400 }
      );
    }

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

    if (result.sheetsSynced === false) {
      return NextResponse.json(
        {
          success: false,
          retryable: true,
          error: result.syncWarning || 'Google Sheets sync busy, queued for retry',
          registration: result.registration,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      sheetsSynced: true,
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
    const staffAuth = requireStaffOrInstructor(request);
    let scannerName = staffAuth.user?.name || staffAuth.user?.email;
    if (staffAuth.response) {
      if (body.recordedBy && String(body.recordedBy).trim()) {
        scannerName = String(body.recordedBy).trim();
      } else if (Array.isArray(body.items) && body.items.length > 0) {
        scannerName = 'OFFLINE_SYNC';
      } else {
        return staffAuth.response;
      }
    }

    const { eventId, items } = body;
    if (!eventId || !Array.isArray(items)) {
      return NextResponse.json({ success: false, error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
    }

    const result = await batchVipassanaOfflineSync(eventId, items, scannerName);
    if (!result.success || result.sheetsSynced === false) {
      return NextResponse.json(
        {
          success: false,
          retryable: true,
          error: result.syncWarning || 'Google Sheets sync busy, will retry',
          data: result,
        },
        { status: 503 }
      );
    }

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
      return NextResponse.json(
        { success: false, error: 'กรุณาเลือกนิสิตอย่างน้อย 1 รายการ' },
        { status: 400 }
      );
    }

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

  // Save Special Session Attendance (พิธีเปิด / รับบัตรวันแรก / บรรยายพิเศษ)
  if (action === 'save_special_session_attendance') {
    const staffAuth = requireStaffOrInstructor(request);
    if (staffAuth.response) return staffAuth.response;

    const { eventId, sessionId, records, recordedBy } = body;
    if (!eventId || !sessionId || !Array.isArray(records)) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, sessionId, records)' },
        { status: 400 }
      );
    }

    const result = await saveSpecialSessionAttendance({
      eventId,
      sessionId,
      recordedBy: recordedBy || staffAuth.user?.name || staffAuth.user?.email || 'STAFF',
      records,
    });

    return NextResponse.json({
      success: result.success,
      data: result,
      message: `บันทึกข้อมูลการเข้าร่วมกิจกรรมพิเศษสำเร็จ (${result.updatedCount} รายการ)`,
    });
  }

  // Live QR Scan for Special Session (พิธีเปิด / รับบัตร / บรรยายพิเศษ)
  if (action === 'special_session_scan_checkin') {
    const staffAuth = requireStaffOrInstructor(request);
    let scannerName = staffAuth.user?.name || staffAuth.user?.email;
    if (staffAuth.response) {
      if (body.recordedBy && String(body.recordedBy).trim()) {
        scannerName = String(body.recordedBy).trim();
      } else {
        return staffAuth.response;
      }
    }

    const { eventId, sessionId, studentCodeOrId, mode, checkInTime } = body;
    if (!eventId || !sessionId || !studentCodeOrId) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId, sessionId, studentCodeOrId)' },
        { status: 400 }
      );
    }

    const result = await recordSpecialSessionScanCheckin({
      eventId,
      sessionId,
      studentCodeOrId,
      mode: mode === 'BADGE' || mode === 'BOTH' ? mode : 'CHECKIN',
      checkInTime,
      recordedBy: scannerName || 'STAFF_SCANNER',
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 404 });
    }

    if (result.sheetsSynced === false) {
      return NextResponse.json(
        {
          success: false,
          retryable: true,
          error: result.syncWarning || 'Google Sheets sync busy, queued for retry',
          registration: result.registration,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      sheetsSynced: true,
      isAlreadyCheckedIn: result.isAlreadyCheckedIn,
      firstCheckInTime: result.firstCheckInTime,
      registration: result.registration,
      message: result.isAlreadyCheckedIn
        ? `นิสิต ${result.registration?.studentName} บันทึกในรอบนี้ไปแล้ว (${result.firstCheckInTime || ''})`
        : `บันทึกสำเร็จ: ${result.registration?.studentName}`,
    });
  }

  return null;
}
