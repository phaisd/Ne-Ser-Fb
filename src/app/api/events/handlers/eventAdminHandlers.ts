import { NextResponse } from 'next/server';
import {
  requireAdminOrOfficer,
  requireStaffOrInstructor,
} from '@/lib/server-auth-guard';
import {
  registerStudentForEvent,
  checkInEventStudent,
  createEvent,
  updateEvent,
  deleteEvent,
  batchImportEventRegistrations,
  clearEventRegistrations,
  deduplicateEventRegistrations,
} from '@/services';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EventsPostBody = Record<string, any>;

export async function handleEventAdminAction(
  request: Request,
  body: EventsPostBody
): Promise<NextResponse | null> {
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

    const resolvedMode =
      mode === 'REPLACE_EVENT'
        ? 'REPLACE_EVENT'
        : mode === 'UPDATE_BY_STUDENT_CODE'
        ? 'UPDATE_BY_STUDENT_CODE'
        : 'APPEND';
    const result = await batchImportEventRegistrations(eventId, items, resolvedMode);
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

  // Clear all registrations for an event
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

    const result = await clearEventRegistrations(eventId);
    return NextResponse.json({
      success: true,
      data: result,
      message: `ล้างรายชื่อนิสิตในกิจกรรมสำเร็จ (${result.deletedCount} คน)`,
    });
  }

  // Deduplicate registrations for an event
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

    const result = await deduplicateEventRegistrations(eventId);
    return NextResponse.json({
      success: true,
      data: result,
      message: `รีเซ็ตล้างข้อมูลซ้ำซ้อนสำเร็จ คงเหลือผู้เข้าร่วม ${result.totalRemaining} คน (ลบรายการซ้ำ ${result.removedCount} รายการ)`,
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
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสโครงการที่ต้องการลบ (Missing event id)' },
        { status: 400 }
      );
    }
    const deleted = await deleteEvent(id);
    return NextResponse.json({
      success: true,
      deleted,
      message: 'ลบโครงการและข้อมูลที่เกี่ยวข้องเรียบร้อยแล้ว',
    });
  }

  return null;
}

export async function handleDefaultEventRegistration(body: EventsPostBody): Promise<NextResponse> {
  const {
    eventId,
    studentCode,
    studentName,
    major,
    yearLevel,
    department,
    groupName,
    degreeLevel,
    programType,
  } = body;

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
}
