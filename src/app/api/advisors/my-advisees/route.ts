import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import {
  getAdvisorAssignments,
  getAdvisingLogs,
  getAttendanceRecords,
  getCertificateRequests,
  getEventRegistrations,
  getInstructorAccounts,
  getStudents,
  getSystemSettings,
  readLocalJson,
  writeLocalJson,
} from '@/lib/data-store';
import {
  isServerAdminOrOfficer,
  requireStaffOrInstructor,
  type ServerAuthUser,
} from '@/lib/server-auth-guard';
import {
  buildInstructorLookup,
  evaluateAdviseeEarlyWarnings,
  resolveAdviseesForInstructor,
} from '@/lib/advisor';
import type { AdviseeOverviewItem, CourseGradeSheet, InstructorAccount } from '@/types';

export const dynamic = 'force-dynamic';

function findInstructorForAuthUser(
  user: ServerAuthUser,
  instructors: InstructorAccount[],
  requestedInstructorId?: string | null
): InstructorAccount | null {
  const isAdmin = isServerAdminOrOfficer(user);
  if (isAdmin && requestedInstructorId) {
    const target = requestedInstructorId.trim().toLowerCase();
    return (
      instructors.find(
        (i) =>
          i.id.toLowerCase() === target ||
          i.email.toLowerCase() === target ||
          (i.gmail || '').toLowerCase() === target
      ) || null
    );
  }

  const userKeys = [user.id, user.email, user.gmail]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());

  return (
    instructors.find((inst) => {
      const instKeys = [inst.id, inst.email, inst.gmail, ...(inst.previousIds || [])]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase());
      return instKeys.some((k) => userKeys.includes(k));
    }) || null
  );
}

export async function GET(request: Request) {
  try {
    const auth = requireStaffOrInstructor(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const requestedInstructorId = searchParams.get('instructorId');
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const [
      instructors,
      assignments,
      students,
      attendanceRecords,
      advisingLogs,
      eventRegistrations,
      certificateRequests,
      settings,
    ] = await Promise.all([
      getInstructorAccounts(),
      getAdvisorAssignments(),
      getStudents(),
      getAttendanceRecords(),
      getAdvisingLogs(),
      getEventRegistrations(),
      getCertificateRequests(),
      getSystemSettings(),
    ]);

    const gradesMap = readLocalJson<Record<string, CourseGradeSheet>>('course-grades.json', {});
    const targetInstructor = findInstructorForAuthUser(auth.user, instructors, requestedInstructorId);

    if (!targetInstructor) {
      return NextResponse.json({
        success: true,
        instructor: null,
        assignments: [],
        advisees: [],
        summary: {
          totalAdvisees: 0,
          criticalCount: 0,
          warningCount: 0,
          infoCount: 0,
          openFollowUps: 0,
          totalLogsCount: 0,
        },
      });
    }

    const instructorsById = buildInstructorLookup(instructors);
    const ownIdSet = new Set([targetInstructor.id, ...(targetInstructor.previousIds || [])]);

    const ownAssignments = assignments.filter(
      (a) => a.isActive && a.advisorIds.some((id) => ownIdSet.has(id))
    );

    const matchedAdvisees = resolveAdviseesForInstructor(
      targetInstructor,
      students,
      assignments,
      instructorsById,
      { includeInactive }
    );

    const visaWarningDays = settings.visaWarningDays ?? 60;
    const gpaWarningThreshold = settings.gpaWarningThreshold ?? 2.0;

    const adviseeItems: AdviseeOverviewItem[] = matchedAdvisees.map(({ student, contact }) => {
      const stuCodeLower = String(student.studentCode || '').trim().toLowerCase();
      const studentLogs = advisingLogs.filter((l) => {
        if (String(l.studentCode || '').trim().toLowerCase() !== stuCodeLower) return false;
        // Advisor sees own logs + FACULTY_ADMIN logs + SHARED_WITH_STUDENT logs for their advisee
        return ownIdSet.has(l.advisorId) || l.visibility !== 'ADVISOR_ONLY';
      });

      const evaluation = evaluateAdviseeEarlyWarnings({
        student,
        attendanceRecords,
        gradesMap,
        advisingLogs: studentLogs,
        eventRegistrations,
        visaWarningDays,
        gpaWarningThreshold,
      });

      const studentCerts = certificateRequests.filter(
        (c) => String(c.studentCode || '').trim().toLowerCase() === stuCodeLower
      );

      // Strip sensitive password before sending over wire
      const safeStudent = { ...student };
      delete safeStudent.password;

      return {
        student: safeStudent,
        assignmentId: contact.assignmentId,
        assignmentTitle: contact.assignmentTitle,
        assignmentMode: contact.mode,
        roleType: contact.roleType,
        warnings: evaluation.warnings,
        highestSeverity: evaluation.highestSeverity,
        attendanceSummaries: evaluation.attendanceSummaries,
        gradeSummaries: evaluation.gradeSummaries,
        recentLogsCount: studentLogs.length,
        openFollowUpsCount: studentLogs.filter((l) => l.status === 'FOLLOW_UP' || l.status === 'OPEN').length,
        lastAdvisedAt: studentLogs[0]?.sessionDate || studentLogs[0]?.createdAt,
        eventsAttendedCount: evaluation.eventsAttendedCount,
        certificatesCount: studentCerts.length,
      };
    });

    // Sort: CRITICAL first, then WARNING, then INFO, then NONE; within same severity by studentCode
    const sevOrder = { CRITICAL: 0, WARNING: 1, INFO: 2, NONE: 3 };
    adviseeItems.sort((a, b) => {
      const diff = sevOrder[a.highestSeverity] - sevOrder[b.highestSeverity];
      if (diff !== 0) return diff;
      return String(a.student.studentCode).localeCompare(String(b.student.studentCode));
    });

    const summary = {
      totalAdvisees: adviseeItems.length,
      criticalCount: adviseeItems.filter((x) => x.highestSeverity === 'CRITICAL').length,
      warningCount: adviseeItems.filter((x) => x.highestSeverity === 'WARNING').length,
      infoCount: adviseeItems.filter((x) => x.highestSeverity === 'INFO').length,
      openFollowUps: adviseeItems.reduce((acc, x) => acc + x.openFollowUpsCount, 0),
      totalLogsCount: advisingLogs.filter((l) => ownIdSet.has(l.advisorId)).length,
    };

    return NextResponse.json({
      success: true,
      instructor: {
        id: targetInstructor.id,
        name: targetInstructor.name,
        nameEn: targetInstructor.nameEn,
        ecclesiasticalTitle: targetInstructor.ecclesiasticalTitle,
        department: targetInstructor.department,
        email: targetInstructor.email,
        phoneNumber: targetInstructor.phoneNumber || targetInstructor.phone,
        advisorOfficeHours: targetInstructor.advisorOfficeHours || '',
        advisorContactNote: targetInstructor.advisorContactNote || '',
        showPhoneToAdvisees: Boolean(targetInstructor.showPhoneToAdvisees),
      },
      assignments: ownAssignments,
      advisees: adviseeItems,
      summary,
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

/**
 * Allows an advisor to update their own advising profile (Office Hours, Contact Note, Phone Visibility).
 */
export async function PATCH(request: Request) {
  try {
    const auth = requireStaffOrInstructor(request);
    if (auth.response) return auth.response;

    const body = await request.json();
    const { advisorOfficeHours, advisorContactNote, showPhoneToAdvisees, instructorId } = body || {};

    const instructors = readLocalJson<InstructorAccount[]>('instructors.json', []);
    const target = findInstructorForAuthUser(auth.user, instructors, instructorId);

    if (!target) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบัญชีอาจารย์ผู้ใช้งานในระบบ' },
        { status: 404 }
      );
    }

    const idx = instructors.findIndex((i) => i.id === target.id);
    if (idx === -1) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบัญชีอาจารย์ในฐานข้อมูล' },
        { status: 404 }
      );
    }

    instructors[idx] = {
      ...instructors[idx],
      advisorOfficeHours:
        advisorOfficeHours !== undefined ? String(advisorOfficeHours).trim() : instructors[idx].advisorOfficeHours,
      advisorContactNote:
        advisorContactNote !== undefined ? String(advisorContactNote).trim() : instructors[idx].advisorContactNote,
      showPhoneToAdvisees:
        showPhoneToAdvisees !== undefined ? Boolean(showPhoneToAdvisees) : instructors[idx].showPhoneToAdvisees,
      updatedAt: new Date().toISOString(),
    };

    writeLocalJson('instructors.json', instructors);

    return NextResponse.json({
      success: true,
      data: {
        id: instructors[idx].id,
        advisorOfficeHours: instructors[idx].advisorOfficeHours || '',
        advisorContactNote: instructors[idx].advisorContactNote || '',
        showPhoneToAdvisees: Boolean(instructors[idx].showPhoneToAdvisees),
      },
      message: 'บันทึกข้อมูลเวลาให้คำปรึกษาและช่องทางติดต่อสำหรับนิสิตเรียบร้อยแล้ว',
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
