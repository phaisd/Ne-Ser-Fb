import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { apiErrorResponse } from '@/lib/api-error';
import {
  createAdvisingAppointment,
  getAdvisingAppointments,
  getAdvisorAssignments,
  getInstructorAccounts,
  getStudents,
  getSystemSettings,
  updateAdvisingAppointment,
} from '@/lib/data-store';
import {
  isServerAdminOrOfficer,
  requireAuthenticatedUser,
} from '@/lib/server-auth-guard';
import { buildInstructorLookup, resolveAdvisorsForStudent } from '@/lib/advisor';
import type { AdvisingAppointmentStatus } from '@/types';

export const dynamic = 'force-dynamic';

async function notifyAdvisorBestEffort(params: {
  advisorEmail?: string;
  advisorName: string;
  studentCode: string;
  studentName: string;
  preferredDate: string;
  preferredTimeSlot: string;
  channel: string;
  message: string;
}): Promise<void> {
  try {
    const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER || '';
    const smtpPass =
      process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_PASSWORD || '';

    if (smtpUser && smtpPass && params.advisorEmail) {
      const host = process.env.SMTP_HOST || 'smtp.gmail.com';
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: `"ระบบอาจารย์ที่ปรึกษา คณะพุทธศาสตร์" <${smtpUser}>`,
        to: params.advisorEmail,
        subject: `📅 นิสิตขอนัดเข้าพบอาจารย์ที่ปรึกษา: ${params.studentName} (${params.studentCode})`,
        text: [
          `เรียน ${params.advisorName}`,
          '',
          `นิสิต ${params.studentName} (รหัส ${params.studentCode}) ได้ส่งคำขอนัดหมายเข้าพบอาจารย์ที่ปรึกษา`,
          `วันที่ต้องการเข้าพบ: ${params.preferredDate} เวลา ${params.preferredTimeSlot}`,
          `รูปแบบ: ${params.channel === 'ONLINE' ? 'ออนไลน์' : 'เข้าพบโดยตรง'}`,
          `รายละเอียด: ${params.message}`,
          '',
          'กรุณาตรวจสอบและยืนยันนัดหมายได้ที่หน้า /advisor ในระบบบริการการศึกษา คณะพุทธศาสตร์',
        ].join('\n'),
      });
    }

    const settings = await getSystemSettings();
    const lineToken = settings.lineChannelAccessToken || process.env.LINE_CHANNEL_ACCESS_TOKEN;
    const lineTarget = settings.lineTargetUserId || process.env.LINE_TARGET_USER_ID;
    if (lineToken && lineTarget) {
      const textMsg = [
        '📅 [คำขอนัดพบอาจารย์ที่ปรึกษา]',
        `อาจารย์: ${params.advisorName}`,
        `นิสิต: ${params.studentName} (${params.studentCode})`,
        `วัน-เวลา: ${params.preferredDate} (${params.preferredTimeSlot})`,
        `เรื่อง: ${params.message.slice(0, 120)}`,
      ].join('\n');

      await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${lineToken}`,
        },
        body: JSON.stringify({
          to: lineTarget,
          messages: [{ type: 'text', text: textMsg }],
        }),
      }).catch(() => {});
    }
  } catch {
    // Non-blocking best-effort notification
  }
}

export async function GET(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.trim() || undefined;
    const requestedAdvisorId = searchParams.get('advisorId')?.trim() || undefined;
    const requestedStudentCode = searchParams.get('studentCode')?.trim() || undefined;

    const isAdmin = isServerAdminOrOfficer(auth.user);
    const roleUpper = String(auth.user.role || '').toUpperCase();
    const isInstructor = roleUpper === 'INSTRUCTOR' || roleUpper === 'VIPASSANA_MASTER';

    if (!isAdmin && !isInstructor) {
      const ownCode = (auth.user.studentCode || auth.user.id || '').trim();
      const list = await getAdvisingAppointments({ studentCode: ownCode, status });
      return NextResponse.json({ success: true, count: list.length, data: list });
    }

    if (isAdmin) {
      const list = await getAdvisingAppointments({
        advisorId: requestedAdvisorId,
        studentCode: requestedStudentCode,
        status,
      });
      return NextResponse.json({ success: true, count: list.length, data: list });
    }

    // Instructor: strictly own appointment requests
    const instructors = await getInstructorAccounts();
    const userKeys = [auth.user.id, auth.user.email, auth.user.gmail]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    const matchedInst = instructors.find((i) =>
      [i.id, i.email, i.gmail, ...(i.previousIds || [])]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase())
        .some((k) => userKeys.includes(k))
    );

    const ownIds = new Set(
      [auth.user.id, matchedInst?.id, ...(matchedInst?.previousIds || [])].filter(Boolean) as string[]
    );
    const all = await getAdvisingAppointments({ status });
    const own = all.filter((a) => ownIds.has(a.advisorId));

    return NextResponse.json({ success: true, count: own.length, data: own });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const body = await request.json();
    const {
      advisorId,
      category = 'ACADEMIC',
      preferredDate,
      preferredTimeSlot,
      channel = 'IN_PERSON',
      message,
      studentCode: bodyStudentCode,
    } = body || {};

    if (!advisorId || !preferredDate || !preferredTimeSlot || !message?.trim()) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกข้อมูลวันที่ เวลา อาจารย์ และเรื่องที่ต้องการปรึกษาให้ครบถ้วน' },
        { status: 400 }
      );
    }

    const isAdmin = isServerAdminOrOfficer(auth.user);
    const targetCode = (
      isAdmin && bodyStudentCode ? bodyStudentCode : auth.user.studentCode || auth.user.id || ''
    ).trim();

    if (!targetCode) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสนิสิตสำหรับส่งคำขอนัดหมาย' },
        { status: 400 }
      );
    }

    const [students, assignments, instructors] = await Promise.all([
      getStudents(),
      getAdvisorAssignments(),
      getInstructorAccounts(),
    ]);

    const student = students.find(
      (s) => String(s.studentCode || '').trim().toLowerCase() === targetCode.toLowerCase()
    );
    if (!student) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบข้อมูลนิสิตในระบบทะเบียน' },
        { status: 404 }
      );
    }

    const lookup = buildInstructorLookup(instructors);
    const advisorSummary = resolveAdvisorsForStudent(student, assignments, lookup);
    const matchedAdvisor = advisorSummary.advisors.find((a) => a.advisorId === String(advisorId).trim());

    if (!matchedAdvisor && !isAdmin) {
      return NextResponse.json(
        { success: false, error: 'สามารถส่งคำขอนัดหมายได้เฉพาะอาจารย์ที่ปรึกษาของตนเองเท่านั้น' },
        { status: 403 }
      );
    }

    const instAcc = lookup.get(String(advisorId).trim());
    const advisorName = matchedAdvisor?.name || instAcc?.name || String(advisorId);
    const studentName =
      student.fullName || `${student.title || ''} ${student.firstName} ${student.lastName}`.trim();

    const created = await createAdvisingAppointment({
      studentCode: student.studentCode,
      studentName,
      advisorId: String(advisorId).trim(),
      advisorName,
      category,
      preferredDate: String(preferredDate).trim(),
      preferredTimeSlot: String(preferredTimeSlot).trim(),
      channel: channel === 'ONLINE' ? 'ONLINE' : 'IN_PERSON',
      message: String(message).trim(),
    });

    // Fire-and-forget notification
    void notifyAdvisorBestEffort({
      advisorEmail: instAcc?.email || instAcc?.gmail,
      advisorName,
      studentCode: student.studentCode,
      studentName,
      preferredDate: created.preferredDate,
      preferredTimeSlot: created.preferredTimeSlot,
      channel: created.channel,
      message: created.message,
    });

    return NextResponse.json(
      {
        success: true,
        data: created,
        message: `ส่งคำขอนัดหมายถึง ${advisorName} เรียบร้อยแล้ว`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const body = await request.json();
    const { id, status, advisorReply, meetingLocationOrLink, preferredDate, preferredTimeSlot, linkedLogId } =
      body || {};

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสคำขอนัดหมาย (id)' },
        { status: 400 }
      );
    }

    const all = await getAdvisingAppointments();
    const existing = all.find((a) => a.id === id);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบคำขอนัดหมายที่ต้องการแก้ไข' },
        { status: 404 }
      );
    }

    const isAdmin = isServerAdminOrOfficer(auth.user);
    const ownStudentCode = (auth.user.studentCode || auth.user.id || '').trim().toLowerCase();
    const isOwnerStudent =
      Boolean(ownStudentCode) &&
      String(existing.studentCode || '').trim().toLowerCase() === ownStudentCode;

    if (!isAdmin && isOwnerStudent) {
      if (status !== 'CANCELLED') {
        return NextResponse.json(
          { success: false, error: 'นิสิตสามารถทำได้เฉพาะการยกเลิกคำขอนัดหมายของตนเองเท่านั้น' },
          { status: 403 }
        );
      }
      const cancelled = await updateAdvisingAppointment(existing.id, { status: 'CANCELLED' });
      return NextResponse.json({
        success: true,
        data: cancelled,
        message: 'ยกเลิกคำขอนัดหมายเรียบร้อยแล้ว',
      });
    }

    // Verify advisor owns this appointment (unless admin)
    if (!isAdmin) {
      const instructors = await getInstructorAccounts();
      const userKeys = [auth.user.id, auth.user.email, auth.user.gmail]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase());
      const matchedInst = instructors.find((i) =>
        [i.id, i.email, i.gmail, ...(i.previousIds || [])]
          .filter(Boolean)
          .map((v) => String(v).trim().toLowerCase())
          .some((k) => userKeys.includes(k))
      );
      const isTargetAdvisor =
        existing.advisorId === auth.user.id ||
        existing.advisorId === matchedInst?.id ||
        Boolean(matchedInst?.previousIds?.includes(existing.advisorId));

      if (!isTargetAdvisor) {
        return NextResponse.json(
          { success: false, error: 'ท่านไม่มีสิทธิ์จัดการคำขอนัดหมายของอาจารย์ท่านอื่น' },
          { status: 403 }
        );
      }
    }

    const validStatuses: AdvisingAppointmentStatus[] = [
      'PENDING',
      'CONFIRMED',
      'RESCHEDULED',
      'COMPLETED',
      'CANCELLED',
    ];
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json({ success: false, error: 'สถานะคำขอนัดหมายไม่ถูกต้อง' }, { status: 400 });
    }

    const updated = await updateAdvisingAppointment(existing.id, {
      ...(status ? { status } : {}),
      ...(advisorReply !== undefined ? { advisorReply: String(advisorReply).trim() } : {}),
      ...(meetingLocationOrLink !== undefined
        ? { meetingLocationOrLink: String(meetingLocationOrLink).trim() }
        : {}),
      ...(preferredDate ? { preferredDate: String(preferredDate).trim() } : {}),
      ...(preferredTimeSlot ? { preferredTimeSlot: String(preferredTimeSlot).trim() } : {}),
      ...(linkedLogId ? { linkedLogId: String(linkedLogId).trim() } : {}),
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'อัปเดตสถานะการนัดหมายเรียบร้อยแล้ว',
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
