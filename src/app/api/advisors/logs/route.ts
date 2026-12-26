import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import {
  createAdvisingLog,
  createGroupAdvisingLogs,
  deleteAdvisingLog,
  getAdvisorAssignments,
  getAdvisingLogs,
  getInstructorAccounts,
  getStudents,
  updateAdvisingLog,
} from '@/lib/data-store';
import {
  isServerAdminOnly,
  isServerAdminOrOfficer,
  isServerSuperAdmin,
  requireAuthenticatedUser,
  requireStaffOrInstructor,
} from '@/lib/server-auth-guard';
import { buildInstructorLookup, resolveAdviseesForInstructor } from '@/lib/advisor';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const studentCode = searchParams.get('studentCode')?.trim() || undefined;
    const academicYear = searchParams.get('academicYear')?.trim() || undefined;
    const semesterParam = searchParams.get('semester');
    const semester = semesterParam ? parseInt(semesterParam, 10) : undefined;
    const status = searchParams.get('status')?.trim() || undefined;

    const isSuper = isServerSuperAdmin(auth.user);
    const isAdmin = isServerAdminOrOfficer(auth.user);
    const roleUpper = String(auth.user.role || '').toUpperCase();
    const isInstructor = roleUpper === 'INSTRUCTOR' || roleUpper === 'VIPASSANA_MASTER';

    // Student can ONLY read their own SHARED_WITH_STUDENT logs
    if (!isAdmin && !isInstructor) {
      const ownCode = (auth.user.studentCode || auth.user.id || '').trim();
      const logs = await getAdvisingLogs({
        studentCode: ownCode,
        academicYear,
        semester,
        status,
      });
      const sharedOnly = logs.filter((l) => l.visibility === 'SHARED_WITH_STUDENT');
      return NextResponse.json({ success: true, count: sharedOnly.length, data: sharedOnly });
    }

    const allLogs = await getAdvisingLogs({ studentCode, academicYear, semester, status });

    if (isSuper) {
      return NextResponse.json({ success: true, count: allLogs.length, data: allLogs });
    }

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
    const ownAdvisorIds = new Set(
      [auth.user.id, matchedInst?.id, ...(matchedInst?.previousIds || [])].filter(Boolean) as string[]
    );

    if (isAdmin) {
      // Admin / Officer see own logs + non-ADVISOR_ONLY logs (preserving advisor confidentiality)
      const visible = allLogs.filter(
        (l) => ownAdvisorIds.has(l.advisorId) || l.visibility !== 'ADVISOR_ONLY'
      );
      return NextResponse.json({ success: true, count: visible.length, data: visible });
    }

    // Regular Instructor: see own authored logs OR non-ADVISOR_ONLY logs of their current advisees
    const [students, assignments] = await Promise.all([getStudents(), getAdvisorAssignments()]);
    const advisees = matchedInst
      ? resolveAdviseesForInstructor(
          matchedInst,
          students,
          assignments,
          buildInstructorLookup(instructors),
          { includeInactive: true }
        )
      : [];
    const adviseeCodes = new Set(
      advisees.map((a) => String(a.student.studentCode || '').trim().toLowerCase())
    );

    const visible = allLogs.filter((l) => {
      if (ownAdvisorIds.has(l.advisorId)) return true;
      const sc = String(l.studentCode || '').trim().toLowerCase();
      return adviseeCodes.has(sc) && l.visibility !== 'ADVISOR_ONLY';
    });

    return NextResponse.json({ success: true, count: visible.length, data: visible });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const auth = requireStaffOrInstructor(request);
    if (auth.response) return auth.response;

    const body = await request.json();
    const {
      studentCode,
      studentCodes,
      academicYear = '2569',
      semester = 1,
      sessionDate,
      channel = 'IN_PERSON',
      category = 'ACADEMIC',
      topic,
      summary,
      actionPlan,
      nextFollowUpDate,
      status = 'RESOLVED',
      visibility = 'SHARED_WITH_STUDENT',
      triggeredByWarning,
      meetingLocation,
      photoUrls,
    } = body || {};

    if (!topic?.trim() || !summary?.trim()) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุหัวข้อและสรุปผลการให้คำปรึกษา' },
        { status: 400 }
      );
    }

    const targetCodes: string[] = Array.isArray(studentCodes) && studentCodes.length > 0
      ? studentCodes.map((c: string) => String(c).trim()).filter(Boolean)
      : studentCode
      ? [String(studentCode).trim()]
      : [];

    if (targetCodes.length === 0) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเลือกนิสิตอย่างน้อย 1 รูป/คน' },
        { status: 400 }
      );
    }

    const [students, instructors, assignments] = await Promise.all([
      getStudents(),
      getInstructorAccounts(),
      getAdvisorAssignments(),
    ]);

    const userKeys = [auth.user.id, auth.user.email, auth.user.gmail]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    const matchedInst = instructors.find((i) =>
      [i.id, i.email, i.gmail, ...(i.previousIds || [])]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase())
        .some((k) => userKeys.includes(k))
    );

    const advisorId = matchedInst?.id || auth.user.id || auth.user.email;
    const advisorNameSnapshot = matchedInst?.name || auth.user.name || auth.user.email;

    // Non-admin instructors may only log for students under their advisement
    if (!isServerAdminOrOfficer(auth.user)) {
      const advisees = matchedInst
        ? resolveAdviseesForInstructor(
            matchedInst,
            students,
            assignments,
            buildInstructorLookup(instructors),
            { includeInactive: true }
          )
        : [];
      const allowedCodes = new Set(
        advisees.map((a) => String(a.student.studentCode || '').trim().toLowerCase())
      );
      const unauthorized = targetCodes.find((c) => !allowedCodes.has(c.toLowerCase()));
      if (unauthorized) {
        return NextResponse.json(
          {
            success: false,
            error: `นิสิตรหัส ${unauthorized} ไม่ได้อยู่ในความดูแลของท่าน`,
          },
          { status: 403 }
        );
      }
    }

    const studentMap = new Map(
      students.map((s) => [String(s.studentCode || '').trim().toLowerCase(), s])
    );

    const resolvedStudents = targetCodes.map((code) => {
      const stu = studentMap.get(code.toLowerCase());
      const name = stu
        ? stu.fullName || `${stu.title || ''} ${stu.firstName} ${stu.lastName}`.trim()
        : code;
      return { studentCode: stu?.studentCode || code, studentName: name };
    });

    const sharedPayload = {
      advisorId,
      advisorNameSnapshot,
      academicYear: String(academicYear).trim(),
      semester: Number(semester) || 1,
      sessionDate: sessionDate || new Date().toISOString().slice(0, 10),
      channel,
      category,
      topic: String(topic).trim(),
      summary: String(summary).trim(),
      actionPlan: actionPlan ? String(actionPlan).trim() : undefined,
      nextFollowUpDate: nextFollowUpDate ? String(nextFollowUpDate).trim() : undefined,
      status,
      visibility,
      triggeredByWarning: Array.isArray(triggeredByWarning) ? triggeredByWarning : undefined,
      meetingLocation: meetingLocation ? String(meetingLocation).trim() : undefined,
      photoUrls: Array.isArray(photoUrls)
        ? photoUrls.map((u: unknown) => String(u || '').trim()).filter(Boolean).slice(0, 6)
        : undefined,
    };

    if (resolvedStudents.length === 1) {
      const created = await createAdvisingLog({
        ...sharedPayload,
        studentCode: resolvedStudents[0].studentCode,
        studentNameSnapshot: resolvedStudents[0].studentName,
      });
      return NextResponse.json(
        {
          success: true,
          data: created,
          message: 'บันทึกการให้คำปรึกษาเรียบร้อยแล้ว',
        },
        { status: 201 }
      );
    }

    const createdList = await createGroupAdvisingLogs(resolvedStudents, {
      ...sharedPayload,
      channel: channel || 'GROUP_MEETING',
    });

    return NextResponse.json(
      {
        success: true,
        count: createdList.length,
        data: createdList,
        message: `บันทึกการให้คำปรึกษาแบบกลุ่มจำนวน ${createdList.length} รูป/คน เรียบร้อยแล้ว`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = requireStaffOrInstructor(request);
    if (auth.response) return auth.response;

    const body = await request.json();
    const { id, ...updates } = body || {};
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสบันทึก (id)' },
        { status: 400 }
      );
    }

    const allLogs = await getAdvisingLogs();
    const existing = allLogs.find((l) => l.id === id);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบันทึกการให้คำปรึกษาที่ต้องการแก้ไข' },
        { status: 404 }
      );
    }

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
    const isAuthor =
      existing.advisorId === auth.user.id ||
      existing.advisorId === matchedInst?.id ||
      Boolean(matchedInst?.previousIds?.includes(existing.advisorId));

    if (!isAuthor && !isServerAdminOrOfficer(auth.user)) {
      return NextResponse.json(
        { success: false, error: 'ท่านไม่มีสิทธิ์แก้ไขบันทึกการให้คำปรึกษาของอาจารย์ท่านอื่น' },
        { status: 403 }
      );
    }

    const updated = await updateAdvisingLog(String(id), updates);
    return NextResponse.json({
      success: true,
      data: updated,
      message: 'อัปเดตบันทึกการให้คำปรึกษาเรียบร้อยแล้ว',
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = requireStaffOrInstructor(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสบันทึก (id) ที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const allLogs = await getAdvisingLogs();
    const existing = allLogs.find((l) => l.id === id);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบันทึกที่ต้องการลบ' },
        { status: 404 }
      );
    }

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
    const isAuthor =
      existing.advisorId === auth.user.id ||
      existing.advisorId === matchedInst?.id ||
      Boolean(matchedInst?.previousIds?.includes(existing.advisorId));

    if (!isAuthor && !isServerAdminOnly(auth.user)) {
      return NextResponse.json(
        { success: false, error: 'สงวนสิทธิ์การลบบันทึกเฉพาะผู้บันทึกหรือผู้ดูแลระบบเท่านั้น' },
        { status: 403 }
      );
    }

    await deleteAdvisingLog(id);
    return NextResponse.json({
      success: true,
      message: 'ลบบันทึกการให้คำปรึกษาเรียบร้อยแล้ว',
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
