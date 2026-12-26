import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import {
  getAdvisorAssignments,
  getAdvisingLogs,
  getAttendanceRecords,
  getEventRegistrations,
  getInstructorAccounts,
  getStudents,
  getSystemSettings,
  readLocalJson,
} from '@/lib/data-store';
import {
  isServerAdminOrOfficer,
  requireAuthenticatedUser,
} from '@/lib/server-auth-guard';
import {
  buildInstructorLookup,
  evaluateAdviseeEarlyWarnings,
  resolveAdvisorsForStudent,
} from '@/lib/advisor';
import type { CourseGradeSheet } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const auth = requireAuthenticatedUser(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const requestedCode = searchParams.get('studentCode')?.trim();
    const isAdmin = isServerAdminOrOfficer(auth.user);

    const targetCode = (
      isAdmin && requestedCode
        ? requestedCode
        : auth.user.studentCode || auth.user.id || ''
    )
      .trim()
      .toLowerCase();

    if (!targetCode) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสนิสิตสำหรับตรวจสอบอาจารย์ที่ปรึกษา' },
        { status: 400 }
      );
    }

    const [students, assignments, instructors, logs, attendanceRecords, eventRegistrations, settings] =
      await Promise.all([
        getStudents(),
        getAdvisorAssignments(),
        getInstructorAccounts(),
        getAdvisingLogs({ studentCode: targetCode }),
        getAttendanceRecords(),
        getEventRegistrations(),
        getSystemSettings(),
      ]);

    const student = students.find(
      (s) => String(s.studentCode || '').trim().toLowerCase() === targetCode
    );

    if (!student) {
      return NextResponse.json({
        success: true,
        data: null,
        sharedLogs: [],
        warnings: [],
      });
    }

    const instructorsById = buildInstructorLookup(instructors);
    // Never leak advisor private phone unless showPhoneToAdvisees is true (or admin viewing)
    const advisorSummary = resolveAdvisorsForStudent(student, assignments, instructorsById, {
      includePrivatePhone: isAdmin,
    });

    const sharedLogs = logs
      .filter((l) => l.visibility === 'SHARED_WITH_STUDENT')
      .map((l) => ({
        id: l.id,
        sessionDate: l.sessionDate,
        academicYear: l.academicYear,
        semester: l.semester,
        advisorNameSnapshot: l.advisorNameSnapshot,
        category: l.category,
        channel: l.channel,
        topic: l.topic,
        summary: l.summary,
        actionPlan: l.actionPlan,
        nextFollowUpDate: l.nextFollowUpDate,
        status: l.status,
      }));

    const gradesMap = readLocalJson<Record<string, CourseGradeSheet>>('course-grades.json', {});
    const warningEval = evaluateAdviseeEarlyWarnings({
      student,
      attendanceRecords,
      gradesMap,
      advisingLogs: logs.filter((l) => l.visibility === 'SHARED_WITH_STUDENT'),
      eventRegistrations,
      visaWarningDays: settings.visaWarningDays ?? 60,
      gpaWarningThreshold: settings.gpaWarningThreshold ?? 2.0,
    });

    return NextResponse.json({
      success: true,
      data: advisorSummary,
      sharedLogs,
      warnings: warningEval.warnings,
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
