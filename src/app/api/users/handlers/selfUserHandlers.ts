import { NextResponse } from 'next/server';
import {
  getInstructorAccounts,
  getStudents,
  updateStudent,
  updateStudentPassword,
  updateInstructorPassword,
  updateUserProfile,
} from '@/lib/data-store';
import { verifyPassword } from '@/lib/auth-security';
import {
  isSelfUserIdentity,
  isServerAdminOrOfficer,
  isServerSuperAdmin,
  type ServerAuthUser,
} from '@/lib/server-auth-guard';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UsersPostBody = Record<string, any>;

export async function handleSelfOrProfileUserAction(
  authUser: ServerAuthUser,
  body: UsersPostBody
): Promise<NextResponse | null> {
  const { action, userId, newPassword, updates } = body;

  // 1. Update Profile (Name, Email, Gmail, Department, Role)
  if (action === 'update-profile' || action === 'update-email') {
    const targetId = userId || updates?.id;
    if (!targetId) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุ userId ที่ต้องการแก้ไข' }, { status: 400 });
    }

    const isAdmin = isServerAdminOrOfficer(authUser);
    if (!isAdmin && !isSelfUserIdentity(authUser, targetId)) {
      return NextResponse.json({ success: false, error: 'ไม่มีสิทธิ์แก้ไขข้อมูลผู้ใช้งานอื่น' }, { status: 403 });
    }

    const rawUpdates = { ...(updates || body) };
    if (!isAdmin) {
      delete rawUpdates.role;
      delete rawUpdates.isSuperAdmin;
      delete rawUpdates.isActingOfficer;
      delete rawUpdates.isSuspended;
      delete rawUpdates.isActive;
    } else if (
      String(rawUpdates.role || '').toUpperCase() === 'SUPER_ADMIN' &&
      !isServerSuperAdmin(authUser)
    ) {
      return NextResponse.json(
        { success: false, error: 'เฉพาะ Super Admin เท่านั้นที่กำหนดบทบาท SUPER_ADMIN ได้' },
        { status: 403 }
      );
    }

    const updated = await updateUserProfile(targetId, rawUpdates);
    if (!updated) {
      const cleanCode = String(targetId).trim().toLowerCase().replace(/@mcu\.ac\.th$/i, '');
      const students = await getStudents();
      const foundStudent = students.find(
        (s) =>
          (s.studentCode || '').toLowerCase() === cleanCode ||
          (s.email || '').toLowerCase() === String(targetId).trim().toLowerCase() ||
          (rawUpdates.previousEmail &&
            (s.email || '').toLowerCase() === String(rawUpdates.previousEmail).trim().toLowerCase()) ||
          (rawUpdates.name &&
            (s.fullName || '').toLowerCase() === String(rawUpdates.name).trim().toLowerCase())
      );
      if (foundStudent) {
        const updatedStudent = await updateStudent(foundStudent.studentCode, {
          fullName: rawUpdates.name || foundStudent.fullName,
          email: rawUpdates.email || rawUpdates.gmail || foundStudent.email,
          department: rawUpdates.department || foundStudent.department,
          isActingOfficer:
            rawUpdates.isActingOfficer !== undefined
              ? Boolean(rawUpdates.isActingOfficer)
              : foundStudent.isActingOfficer,
        });
        if (updatedStudent) {
          return NextResponse.json({
            success: true,
            data: {
              id: updatedStudent.studentCode,
              studentCode: updatedStudent.studentCode,
              name: updatedStudent.fullName,
              email: updatedStudent.email || `${updatedStudent.studentCode}@mcu.ac.th`,
              department: updatedStudent.department || updatedStudent.major,
              role: 'STUDENT',
            },
            message: 'แก้ไขข้อมูลนิสิตสำเร็จ',
          });
        }
      }
      return NextResponse.json({ success: false, error: 'ไม่พบผู้ใช้ที่ระบุ' }, { status: 404 });
    }

    const { password: _password, ...safe } = updated;
    return NextResponse.json({
      success: true,
      data: safe,
      message: 'แก้ไขข้อมูลอีเมลและผู้ใช้งานสำเร็จ',
    });
  }

  // 2. Change Password (by self or Admin/Officer)
  if (action === 'change-password') {
    const targetId = userId || updates?.id || updates?.email || body.email;
    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุบัญชีผู้ใช้ที่ต้องการเปลี่ยนรหัสผ่าน' },
        { status: 400 }
      );
    }

    if (!isServerAdminOrOfficer(authUser) && !isSelfUserIdentity(authUser, targetId)) {
      return NextResponse.json(
        { success: false, error: 'ไม่มีสิทธิ์เปลี่ยนรหัสผ่านของบัญชีอื่น' },
        { status: 403 }
      );
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' },
        { status: 400 }
      );
    }

    if (body.oldPassword) {
      const accounts = await getInstructorAccounts();
      const clean = String(targetId).toLowerCase().trim();
      const found = accounts.find(
        (a) =>
          (a.id || '').toLowerCase() === clean ||
          (a.email || '').toLowerCase() === clean ||
          (a.gmail || '').toLowerCase() === clean
      );
      if (found) {
        const matchPass = await verifyPassword(body.oldPassword, found.password);
        const matchDef = await verifyPassword(body.oldPassword, found.defaultPassword || 'mcu123456');
        const matchFb = await verifyPassword(body.oldPassword, 'mcu123456');
        if (!matchPass && !matchDef && !matchFb) {
          return NextResponse.json({ success: false, error: 'รหัสผ่านเดิมไม่ถูกต้อง' }, { status: 400 });
        }
      }
    }

    let ok = await updateInstructorPassword(targetId, newPassword);
    if (!ok) {
      ok = await updateStudentPassword(targetId, newPassword);
    }
    if (!ok) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบผู้ใช้ หรือไม่สามารถเปลี่ยนรหัสผ่านได้' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: 'เปลี่ยนรหัสผ่านใหม่สำเร็จเรียบร้อยแล้ว' });
  }

  return null;
}
