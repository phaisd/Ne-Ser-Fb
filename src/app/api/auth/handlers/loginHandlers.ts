import { NextResponse } from 'next/server';
import {
  authenticateInstructor,
  authenticateGoogleUser,
  authenticateStudent,
  getInstructorAccounts,
  getSystemSettings,
} from '@/lib/data-store';
import { resetRateLimit } from '@/lib/auth-security';
import { verifyGoogleIdToken } from '@/lib/google-auth';
import { recordFailedLoginAttempt } from '@/lib/session-manager';
import type { AuthRequestContext, AuthSessionCandidate } from './sessionHelpers';

export async function handleGoogleLogin(
  ctx: AuthRequestContext,
  credential: unknown
): Promise<NextResponse> {
  if (!credential || typeof credential !== 'string') {
    return NextResponse.json(
      {
        success: false,
        error:
          'ไม่อนุญาตให้เข้าสู่ระบบด้วยอีเมลเพียงอย่างเดียว กรุณายืนยันตัวตนผ่าน Google OAuth หรือกรอกรหัสผ่านให้ถูกต้อง',
      },
      { status: 401 }
    );
  }

  const settings = await getSystemSettings();
  const expectedClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || settings?.googleClientId;
  const googleCheck = await verifyGoogleIdToken(credential, expectedClientId);

  if (!googleCheck.valid || !googleCheck.email) {
    return NextResponse.json(
      {
        success: false,
        error: googleCheck.error || 'โทเค็นยืนยันตัวตนจาก Google ไม่ถูกต้องหรือหมดอายุ',
      },
      { status: 401 }
    );
  }

  const targetGmail = googleCheck.email;

  let user: AuthSessionCandidate | null = await authenticateGoogleUser(targetGmail);
  if (!user) {
    user = await authenticateStudent(targetGmail);
  }

  if (!user) {
    return NextResponse.json(
      { success: false, error: 'ไม่พบบัญชีอาจารย์หรือนิสิตที่เชื่อมโยงกับอีเมลนี้' },
      { status: 404 }
    );
  }

  resetRateLimit(`auth:${ctx.clientIp}`);

  const sessionUser = ctx.registerSession(user, 'GOOGLE');
  const response = NextResponse.json({
    success: true,
    user: sessionUser,
    message: `เข้าสู่ระบบสำเร็จ: ยินดีต้อนรับ ${user.name} (${
      sessionUser.role === 'STUDENT' ? 'นิสิต' : 'อาจารย์'
    })`,
  });

  ctx.attachAuthCookies(response, sessionUser);
  return response;
}

export async function handlePasswordLogin(
  ctx: AuthRequestContext,
  email: string | undefined,
  password: string | undefined
): Promise<NextResponse> {
  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: 'กรุณากรอกรหัสนิสิต หรืออีเมล (@mcu.ac.th / Gmail) และรหัสผ่าน' },
      { status: 400 }
    );
  }

  let user: AuthSessionCandidate | null = await authenticateInstructor(email, password);
  if (!user) {
    user = await authenticateStudent(email, password);
  }

  if (!user) {
    try {
      const cleanLoginId = String(email || '').trim().toLowerCase();
      const instructors = await getInstructorAccounts();
      const matchedInstructor = instructors.find(
        (inst) =>
          inst.email?.toLowerCase() === cleanLoginId ||
          inst.gmail?.toLowerCase() === cleanLoginId ||
          inst.id?.toLowerCase() === cleanLoginId ||
          inst.name?.toLowerCase() === cleanLoginId
      );
      if (matchedInstructor) {
        recordFailedLoginAttempt(
          matchedInstructor.id || matchedInstructor.email,
          matchedInstructor.email,
          matchedInstructor.name,
          ctx.clientIp,
          ctx.userAgent,
          'รหัสผ่านไม่ถูกต้อง'
        );
      }
    } catch {}

    return NextResponse.json(
      {
        success: false,
        error: 'รหัสนิสิต อีเมล หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่อีกครั้ง',
      },
      { status: 401 }
    );
  }

  resetRateLimit(`auth:${ctx.clientIp}`);

  const settings = await getSystemSettings();
  const typedUser: AuthSessionCandidate = user;
  const isForceEnabled = settings.forcePasswordChangeOnFirstLogin !== false;
  const hasChanged = Boolean(typedUser.hasChangedPassword);
  const isDefaultPassword =
    password === 'mcu123456' ||
    password === typedUser.defaultPassword ||
    password === typedUser.studentCode ||
    password === '123456';

  const mustChangePassword = isForceEnabled && (!hasChanged || isDefaultPassword);
  const safeUserWithFlag = {
    ...user,
    hasChangedPassword: hasChanged,
    mustChangePassword,
  };

  const sessionUser = ctx.registerSession(safeUserWithFlag);
  const response = NextResponse.json({
    success: true,
    mustChangePassword,
    user: sessionUser,
    message: mustChangePassword
      ? 'กรุณากำหนดรหัสผ่านใหม่สำหรับการเข้าใช้งานครั้งแรกเพื่อความปลอดภัย'
      : `ยินดีต้อนรับ ${user.name}`,
  });

  ctx.attachAuthCookies(response, sessionUser);
  return response;
}
