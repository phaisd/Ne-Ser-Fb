import { NextResponse } from 'next/server';
import {
  authenticateInstructor,
  authenticateStudent,
  getInstructorAccounts,
  getStudents,
  updateInstructorPassword,
  updateStudentPassword,
} from '@/lib/data-store';
import {
  requestPasswordReset,
  verifyResetTokenOrOtp,
  completePasswordReset,
} from '@/lib/password-reset';
import type { AuthRequestContext, AuthSessionCandidate } from './sessionHelpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuthPostBody = Record<string, any>;

export async function handlePasswordAction(
  ctx: AuthRequestContext,
  body: AuthPostBody
): Promise<NextResponse | null> {
  const { action, email, identifier, newPassword, confirmPassword, role } = body;

  // 1. Request Password Reset (Sends Token & 6-digit OTP to User's Actual Email)
  if (
    action === 'request-password-reset' ||
    (action === 'forgot-password' && !body.newPassword && !body.token && !body.otp)
  ) {
    const originUrl = ctx.request.headers.get('origin') || undefined;
    const res = await requestPasswordReset(body.identifier, originUrl);
    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      message: 'ระบบได้จัดส่งลิงก์และรหัสยืนยันไปยังอีเมลจริงของท่านเรียบร้อยแล้ว',
      name: res.name,
      userType: res.userType,
      maskedPrimaryEmail: res.maskedPrimaryEmail,
      maskedBackupEmail: res.maskedBackupEmail,
      expiresMinutes: res.expiresMinutes,
      sentEmail: res.sentEmail,
    });
  }

  // 2. Verify Reset Token or OTP
  if (action === 'verify-reset-token') {
    const { token, otp } = body;
    const target = token || otp;
    const res = await verifyResetTokenOrOtp(target);
    if (!res.valid || !res.record) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      name: res.record.name,
      userType: res.record.userType,
      maskedPrimaryEmail: res.record.primaryEmail
        ? `${res.record.primaryEmail.slice(0, 2)}***@${res.record.primaryEmail.split('@')[1] || ''}`
        : '',
      maskedBackupEmail: res.record.backupEmail
        ? `${res.record.backupEmail.slice(0, 2)}***@${res.record.backupEmail.split('@')[1] || ''}`
        : '',
    });
  }

  // 3. Complete Password Reset (via Token or OTP)
  if (action === 'complete-password-reset' || (action === 'forgot-password' && (body.token || body.otp))) {
    const { token, otp, tokenOrOtp } = body;
    const key = tokenOrOtp || token || otp;
    if (!key) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสยืนยัน (OTP) หรือลิงก์รีเซ็ต' },
        { status: 400 }
      );
    }
    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' },
        { status: 400 }
      );
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน' },
        { status: 400 }
      );
    }

    const res = await completePasswordReset(key, newPassword);
    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json({ success: true, message: res.message });
  }

  // 4. Legacy Self-Service Reset Handler (Backward Compatibility with verified backup Gmail)
  if (action === 'forgot-password' || action === 'self-reset-password') {
    const { verifyEmail } = body;
    if (!identifier || !verifyEmail || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          error: 'กรุณากรอกข้อมูลให้ครบถ้วน (อีเมลสถาบัน, อีเมลสำรอง Gmail, และรหัสผ่านใหม่)',
        },
        { status: 400 }
      );
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' },
        { status: 400 }
      );
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน' },
        { status: 400 }
      );
    }

    const cleanId = String(identifier).trim().toLowerCase();
    const cleanVerify = String(verifyEmail).trim().toLowerCase();

    const instructors = await getInstructorAccounts();
    const inst = instructors.find(
      (a) =>
        a.email?.toLowerCase() === cleanId ||
        a.id?.toLowerCase() === cleanId ||
        a.gmail?.toLowerCase() === cleanId ||
        a.aliases?.some((al) => al.toLowerCase() === cleanId) ||
        a.name?.toLowerCase().includes(cleanId)
    );

    if (inst) {
      const matchGmail = (inst.gmail || '').toLowerCase() === cleanVerify;
      const matchEmail = (inst.email || '').toLowerCase() === cleanVerify;
      if (!matchGmail && !matchEmail) {
        return NextResponse.json(
          {
            success: false,
            error:
              'อีเมลสำรอง (Gmail) ไม่ตรงกับที่บันทึกไว้ในระบบอาจารย์ กรุณาตรวจสอบหรือติดต่อผู้ดูแลระบบ',
          },
          { status: 400 }
        );
      }

      const ok = await updateInstructorPassword(inst.id || inst.email, newPassword);
      if (!ok) {
        return NextResponse.json(
          { success: false, error: 'ไม่สามารถรีเซ็ตรหัสผ่านได้ กรุณาติดต่อผู้ดูแลระบบ' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `รีเซ็ตรหัสผ่านสำหรับอาจารย์ ${inst.name} สำเร็จเรียบร้อยแล้ว ท่านสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที`,
        email: inst.email,
      });
    }

    const students = await getStudents();
    const student = students.find(
      (s) => s.studentCode?.toLowerCase() === cleanId || s.email?.toLowerCase() === cleanId
    );

    if (student) {
      const matchEmail = (student.email || '').toLowerCase() === cleanVerify;
      const matchPhone = (student.phoneNumber || '').slice(-4) === cleanVerify;
      if (!matchEmail && !matchPhone) {
        return NextResponse.json(
          {
            success: false,
            error: 'ข้อมูลยืนยันตัวตน (อีเมลหรือเบอร์โทรศัพท์) ไม่ตรงกับที่บันทึกไว้ในระบบนิสิต',
          },
          { status: 400 }
        );
      }

      const ok = await updateStudentPassword(student.studentCode, newPassword);
      if (!ok) {
        return NextResponse.json(
          { success: false, error: 'ไม่สามารถรีเซ็ตรหัสผ่านได้ กรุณาติดต่อผู้ดูแลระบบ' },
          { status: 500 }
        );
      }

      const studentDisplayName =
        student.fullName || `${student.firstName || ''} ${student.lastName || ''}`.trim();
      return NextResponse.json({
        success: true,
        message: `รีเซ็ตรหัสผ่านสำหรับนิสิต ${studentDisplayName} สำเร็จเรียบร้อยแล้ว`,
        email: student.studentCode,
      });
    }

    return NextResponse.json(
      {
        success: false,
        error: 'ไม่พบบัญชีผู้ใช้งานที่ระบุในระบบ กรุณาตรวจสอบอีเมลหรือติดต่อผู้ดูแลระบบ',
      },
      { status: 404 }
    );
  }

  // 5. First-Time Login Password Change Handler
  if (action === 'change-password-first-login' || action === 'force-change-password') {
    const targetId = identifier || email;
    if (!targetId || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุบัญชีผู้ใช้และรหัสผ่านใหม่' },
        { status: 400 }
      );
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' },
        { status: 400 }
      );
    }
    if (newPassword === 'mcu123456') {
      return NextResponse.json(
        {
          success: false,
          error: 'ไม่สามารถใช้รหัสผ่านเริ่มต้นของระบบได้ กรุณาตั้งรหัสผ่านใหม่ที่ปลอดภัย',
        },
        { status: 400 }
      );
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน' },
        { status: 400 }
      );
    }

    let updatedOk = false;
    let updatedUser: AuthSessionCandidate | null = null;

    if (role === 'STUDENT') {
      updatedOk = await updateStudentPassword(targetId, newPassword);
      if (updatedOk) {
        updatedUser = await authenticateStudent(targetId, newPassword);
      }
    } else {
      updatedOk = await updateInstructorPassword(targetId, newPassword);
      if (!updatedOk && email && email !== targetId) {
        updatedOk = await updateInstructorPassword(email, newPassword);
      }
      if (updatedOk) {
        updatedUser =
          (await authenticateInstructor(targetId, newPassword)) ||
          (email && email !== targetId ? await authenticateInstructor(email, newPassword) : null);
      }
    }

    if (!updatedOk || !updatedUser) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบัญชีผู้ใช้งาน หรือไม่สามารถเปลี่ยนรหัสผ่านได้' },
        { status: 404 }
      );
    }

    const sessionUser = ctx.registerSession({
      ...updatedUser,
      hasChangedPassword: true,
      mustChangePassword: false,
    });
    const response = NextResponse.json({
      success: true,
      user: sessionUser,
      message: 'เปลี่ยนรหัสผ่านสำหรับการเข้าใช้งานครั้งแรกเรียบร้อยแล้ว',
    });

    ctx.attachAuthCookies(response, sessionUser);
    return response;
  }

  return null;
}
