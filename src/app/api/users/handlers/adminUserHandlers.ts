import { NextResponse } from 'next/server';
import {
  scanTimetableInstructors,
  batchProvisionInstructors,
  batchImportInstructors,
  updateUserRole,
  toggleActingOfficer,
  resetUserPassword,
  createUserAccount,
  deleteInstructorAccount,
  mergeDuplicateInstructors,
  toggleUserSuspension,
  archiveInstructors,
  restoreInstructor,
  deleteInstructorPermanent,
} from '@/lib/data-store';
import { isServerSuperAdmin, type ServerAuthUser } from '@/lib/server-auth-guard';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UsersPostBody = Record<string, any>;

export async function handleAdminUserAction(
  adminUser: ServerAuthUser,
  body: UsersPostBody
): Promise<NextResponse> {
  const { action, userId, newRole, newPassword, userData, isSuspended, reason } = body;

  if (action === 'toggle-suspend' || action === 'suspend-user') {
    if (!userId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ userId' }, { status: 400 });
    }
    const shouldSuspend = isSuspended !== undefined ? Boolean(isSuspended) : true;
    const result = await toggleUserSuspension(userId, shouldSuspend, reason);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 400 });
    }
    return NextResponse.json({ success: true, message: result.message, user: result.user });
  }

  if (action === 'update-role') {
    if (!userId || !newRole) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ userId และ newRole' }, { status: 400 });
    }
    if (String(newRole).toUpperCase() === 'SUPER_ADMIN' && !isServerSuperAdmin(adminUser)) {
      return NextResponse.json(
        { success: false, error: 'เฉพาะ Super Admin เท่านั้นที่กำหนดบทบาท SUPER_ADMIN ได้' },
        { status: 403 }
      );
    }
    const ok = await updateUserRole(userId, newRole);
    return NextResponse.json({ success: ok, message: ok ? 'เปลี่ยนบทบาทผู้ใช้สำเร็จ' : 'ไม่พบผู้ใช้' });
  }

  if (action === 'toggle-acting-officer') {
    if (!userId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ userId' }, { status: 400 });
    }
    const callerRole = String(adminUser.role || '').toUpperCase();
    const canManageActingOfficer =
      isServerSuperAdmin(adminUser) || callerRole === 'SUPER_ADMIN' || callerRole === 'ADMIN';
    if (!canManageActingOfficer) {
      return NextResponse.json(
        {
          success: false,
          error: 'เฉพาะผู้ดูแลระบบ (Admin / Super Admin) เท่านั้นที่สามารถกำหนดหรือยกเลิกสิทธิ์ช่วยงานเจ้าหน้าที่ได้',
        },
        { status: 403 }
      );
    }

    const result = await toggleActingOfficer(userId, Boolean(body.isActingOfficer), body.userType);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: result.message, data: result.data });
  }

  if (action === 'reset-password') {
    if (!userId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ userId' }, { status: 400 });
    }
    const ok = await resetUserPassword(userId, newPassword || 'mcu123456');
    return NextResponse.json({
      success: ok,
      message: ok ? 'รีเซ็ตรหัสผ่านสำเร็จ (รหัสเริ่มต้น: mcu123456)' : 'ไม่พบผู้ใช้',
    });
  }

  if (action === 'create-user' || userData) {
    const dataToCreate = userData || body;
    const created = await createUserAccount(dataToCreate);
    const { password: _password, ...safe } = created;
    return NextResponse.json({ success: true, data: safe, message: 'สร้างบัญชีผู้ใช้ใหม่เรียบร้อยแล้ว' });
  }

  if (action === 'scan-timetables') {
    const scanResult = await scanTimetableInstructors();
    return NextResponse.json({ success: true, ...scanResult });
  }

  if (action === 'batch-provision-instructors') {
    const { candidates, links } = body;
    const result = await batchProvisionInstructors(candidates || [], links || []);
    return NextResponse.json({
      success: true,
      message: `สร้างบัญชีอาจารย์ใหม่สำเร็จ ${result.createdCount} ท่าน และผูกชื่อเข้ากับบัญชีเดิม ${result.linkedCount} รายการ`,
      ...result,
    });
  }

  if (action === 'batch-import-instructors') {
    const { instructors: items } = body;
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'กรุณาส่งรายการข้อมูลอาจารย์ที่ต้องการนำเข้า' },
        { status: 400 }
      );
    }
    const result = await batchImportInstructors(items);
    return NextResponse.json({
      success: true,
      message: `ประมวลผลสำเร็จ: เพิ่มอาจารย์ใหม่ ${result.createdCount} ท่าน, อัปเดตข้อมูลอาจารย์เดิม ${result.updatedCount} ท่าน`,
      ...result,
    });
  }

  if (action === 'delete-user') {
    const targetId = userId || body.id;
    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสผู้ใช้งานที่ต้องการลบ' },
        { status: 400 }
      );
    }
    const result = await deleteInstructorAccount(targetId);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  }

  if (action === 'merge-duplicate-users') {
    const { primaryId, duplicateId } = body;
    if (!primaryId || !duplicateId) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุ primaryId และ duplicateId ที่ต้องการรวม' },
        { status: 400 }
      );
    }
    const result = await mergeDuplicateInstructors(primaryId, duplicateId);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  }

  if (action === 'archive-user') {
    const ids: string[] = Array.isArray(body.userIds) ? body.userIds : userId ? [userId] : [];
    if (ids.length === 0) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสผู้ใช้งานที่ต้องการย้ายเข้าแฟ้มประวัติ' },
        { status: 400 }
      );
    }

    const archiveReason = reason || body.archiveReason || 'เกษียณอายุ/ลาออก/จำหน่ายออกจากระบบ';
    const archivedBy = body.archivedBy || 'ผู้ดูแลระบบ (Admin)';
    const result = await archiveInstructors(ids, archiveReason, archivedBy);
    return NextResponse.json({
      success: result.archivedCount > 0,
      message: result.message,
      ...result,
    });
  }

  if (action === 'restore-user') {
    const targetId = userId || body.id;
    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสอาจารย์ที่ต้องการกู้คืน' },
        { status: 400 }
      );
    }

    const restored = await restoreInstructor(targetId);
    if (!restored) {
      return NextResponse.json({ success: false, error: 'ไม่พบข้อมูลอาจารย์ในแฟ้มประวัติ' }, { status: 404 });
    }

    const { password: _password, ...safe } = restored;
    return NextResponse.json({
      success: true,
      data: safe,
      message: `กู้คืนบัญชี ${restored.name} กลับสู่ระบบผู้ใช้งานปกติเรียบร้อยแล้ว`,
    });
  }

  if (action === 'permanent-delete') {
    const targetId = userId || body.id;
    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสอาจารย์ที่ต้องการลบถาวร' },
        { status: 400 }
      );
    }

    const ok = await deleteInstructorPermanent(targetId);
    return NextResponse.json({
      success: ok,
      message: ok ? 'ลบข้อมูลออกจากแฟ้มประวัติถาวรเรียบร้อยแล้ว' : 'ไม่พบข้อมูลอาจารย์ในแฟ้มประวัติ',
    });
  }

  return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
}
