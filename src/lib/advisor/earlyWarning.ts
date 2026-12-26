import type {
  AdviseeCourseAttendanceSummary,
  AdviseeCourseGradeSummary,
  AdvisingLogEntry,
  AttendanceRecord,
  CourseGradeSheet,
  EarlyWarningFlag,
  EarlyWarningSeverity,
  EventRegistration,
  Student,
} from '@/types';
import { evaluateStudentEligibility } from '@/lib/attendance/attendanceEvaluator';
import { normalizeDegreeCategory } from './advisorMatcher';

export interface EarlyWarningEvaluationInput {
  student: Student;
  attendanceRecords: AttendanceRecord[];
  gradesMap: Record<string, CourseGradeSheet>;
  advisingLogs: AdvisingLogEntry[];
  eventRegistrations: EventRegistration[];
  now?: Date;
  visaWarningDays?: number;
  gpaWarningThreshold?: number;
}

export interface EarlyWarningEvaluationOutput {
  warnings: EarlyWarningFlag[];
  highestSeverity: EarlyWarningSeverity | 'NONE';
  attendanceSummaries: AdviseeCourseAttendanceSummary[];
  gradeSummaries: AdviseeCourseGradeSummary[];
  eventsAttendedCount: number;
}

const RISK_GRADES = new Set(['F', 'I', 'U', 'W', 'ขาดสอบ', 'หมดสิทธิ์สอบ']);

function parseDateSafe(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  // Handle YYYY-MM-DD directly as UTC midnight to avoid timezone drift
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    let year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (year > 2400) year -= 543; // Buddhist Era conversion
    const d = new Date(year, month, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Handle DD/MM/YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    let year = parseInt(dmyMatch[3], 10);
    if (year > 2400) year -= 543;
    const d = new Date(year, month, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function diffDays(target: Date, now: Date): number {
  const startOfNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  return Math.round((startOfTarget - startOfNow) / (1000 * 60 * 60 * 24));
}

function isInternationalStudent(student: Student): boolean {
  const nat = String(student.nationality || '').trim().toLowerCase();
  if (!nat) return student.programType === 'ENGLISH' && Boolean(student.passportNo || student.visaExpireDate);
  if (nat === 'ไทย' || nat === 'thai' || nat === 'thailand') return false;
  return true;
}

const SEVERITY_RANK: Record<EarlyWarningSeverity | 'NONE', number> = {
  NONE: 0,
  INFO: 1,
  WARNING: 2,
  CRITICAL: 3,
};

export function evaluateAdviseeEarlyWarnings(
  input: EarlyWarningEvaluationInput
): EarlyWarningEvaluationOutput {
  const {
    student,
    attendanceRecords,
    gradesMap,
    advisingLogs,
    eventRegistrations,
    now = new Date(),
    visaWarningDays = 60,
    gpaWarningThreshold = 2.0,
  } = input;

  const warnings: EarlyWarningFlag[] = [];
  const code = String(student.studentCode || '').trim();
  const codeLower = code.toLowerCase();

  // 1. Attendance evaluation grouped by courseCode
  const studentAttRecords = attendanceRecords.filter(
    (r) => String(r.studentCode || '').trim().toLowerCase() === codeLower && r.courseCode
  );
  const byCourse = new Map<string, AttendanceRecord[]>();
  for (const rec of studentAttRecords) {
    const course = String(rec.courseCode || '').trim();
    if (!byCourse.has(course)) byCourse.set(course, []);
    byCourse.get(course)!.push(rec);
  }

  const attendanceSummaries: AdviseeCourseAttendanceSummary[] = [];
  for (const [courseCode, records] of byCourse.entries()) {
    const uniqueDates = new Set(records.map((r) => `${r.date}_${r.sessionId || ''}`));
    const result = evaluateStudentEligibility(code, records, Math.max(uniqueDates.size, records.length));
    attendanceSummaries.push({
      courseCode,
      present: result.counts.present,
      late: result.counts.late,
      leave: result.counts.leave,
      absent: result.counts.absent,
      attendedPercent: result.attendedPercent,
      status: result.status,
      reason: result.reason,
    });

    if (result.status === 'INELIGIBLE') {
      warnings.push({
        code: 'ATTENDANCE_INELIGIBLE',
        severity: 'CRITICAL',
        title: `หมดสิทธิ์สอบวิชา ${courseCode}`,
        detail: result.reason,
        courseCode,
      });
    } else if (result.status === 'WARNING') {
      warnings.push({
        code: 'ATTENDANCE_WARNING',
        severity: 'WARNING',
        title: `เสี่ยงหมดสิทธิ์สอบวิชา ${courseCode}`,
        detail: result.reason,
        courseCode,
      });
    }
  }

  // 2. Grades & GPA evaluation
  const gradeSummaries: AdviseeCourseGradeSummary[] = [];
  for (const [sheetKey, sheet] of Object.entries(gradesMap || {})) {
    if (!sheet?.scores) continue;
    const scoreEntry =
      sheet.scores[code] ||
      Object.values(sheet.scores).find(
        (s) => String(s?.studentCode || '').trim().toLowerCase() === codeLower
      );
    if (!scoreEntry) continue;

    const effectiveGrade = String(scoreEntry.gradeOverride || scoreEntry.grade || '').trim();
    const courseCode = sheet.courseCode || sheetKey;
    gradeSummaries.push({
      courseCode,
      courseName: sheet.courseName,
      totalScore: scoreEntry.totalScore,
      grade: effectiveGrade || undefined,
      remark: scoreEntry.remark,
    });

    if (effectiveGrade && RISK_GRADES.has(effectiveGrade.toUpperCase())) {
      warnings.push({
        code: 'GRADE_RISK',
        severity: effectiveGrade.toUpperCase() === 'F' || effectiveGrade === 'หมดสิทธิ์สอบ' ? 'CRITICAL' : 'WARNING',
        title: `ผลการเรียนเสี่ยง (${effectiveGrade}) วิชา ${courseCode}`,
        detail: scoreEntry.remark || `ได้ระดับคะแนน ${effectiveGrade}`,
        courseCode,
      });
    }
  }

  const parsedGpa =
    student.gpa !== undefined && student.gpa !== null && String(student.gpa).trim() !== ''
      ? Number(student.gpa)
      : NaN;
  const degreeCat = normalizeDegreeCategory(student.degree);
  const effectiveGpaThreshold =
    degreeCat === 'MASTER' || degreeCat === 'DOCTORAL' ? 3.0 : gpaWarningThreshold;

  if (Number.isFinite(parsedGpa) && parsedGpa > 0 && parsedGpa < effectiveGpaThreshold) {
    warnings.push({
      code: 'LOW_GPA',
      severity: parsedGpa < effectiveGpaThreshold - 0.25 ? 'CRITICAL' : 'WARNING',
      title: `เกรดเฉลี่ยต่ำกว่าเกณฑ์ (${parsedGpa.toFixed(2)})`,
      detail: `เกณฑ์เฝ้าระวังระดับ${degreeCat === 'MASTER' || degreeCat === 'DOCTORAL' ? 'บัณฑิตศึกษา' : 'ปริญญาตรี'}คือ ${effectiveGpaThreshold.toFixed(2)}`,
    });
  }

  // 3. International student Visa & Passport expiry
  if (isInternationalStudent(student)) {
    const visaDate = parseDateSafe(student.visaExpireDate);
    if (visaDate) {
      const days = diffDays(visaDate, now);
      if (days < 0) {
        warnings.push({
          code: 'VISA_EXPIRED',
          severity: 'CRITICAL',
          title: 'วีซ่าหมดอายุแล้ว',
          detail: `หมดอายุเมื่อ ${student.visaExpireDate} (เลยกำหนด ${Math.abs(days)} วัน)`,
          daysRemaining: days,
        });
      } else if (days <= 30) {
        warnings.push({
          code: 'VISA_EXPIRING_CRITICAL',
          severity: 'CRITICAL',
          title: `วีซ่าใกล้หมดอายุ (เหลือ ${days} วัน)`,
          detail: `ครบกำหนดวันที่ ${student.visaExpireDate} ควรรีบยื่นขอหนังสือรับรองต่อวีซ่า`,
          daysRemaining: days,
        });
      } else if (days <= visaWarningDays) {
        warnings.push({
          code: 'VISA_EXPIRING_SOON',
          severity: 'WARNING',
          title: `วีซ่าใกล้หมดอายุ (เหลือ ${days} วัน)`,
          detail: `ครบกำหนดวันที่ ${student.visaExpireDate} แนะนำให้เตรียมเอกสารต่อวีซ่า`,
          daysRemaining: days,
        });
      }
    }

    const passportDate = parseDateSafe(student.passportExpireDate);
    if (passportDate) {
      const days = diffDays(passportDate, now);
      if (days < 0) {
        warnings.push({
          code: 'PASSPORT_EXPIRED',
          severity: 'CRITICAL',
          title: 'หนังสือเดินทาง (Passport) หมดอายุแล้ว',
          detail: `หมดอายุเมื่อ ${student.passportExpireDate} (เลยกำหนด ${Math.abs(days)} วัน)`,
          daysRemaining: days,
        });
      } else if (days <= Math.max(visaWarningDays, 90)) {
        warnings.push({
          code: 'PASSPORT_EXPIRING_SOON',
          severity: days <= 30 ? 'CRITICAL' : 'WARNING',
          title: `Passport ใกล้หมดอายุ (เหลือ ${days} วัน)`,
          detail: `ครบกำหนดวันที่ ${student.passportExpireDate}`,
          daysRemaining: days,
        });
      }
    }
  }

  // 4. Advising Follow-up due
  const dueFollowUps = advisingLogs.filter((log) => {
    if (String(log.studentCode || '').trim().toLowerCase() !== codeLower) return false;
    if (log.status !== 'FOLLOW_UP' || !log.nextFollowUpDate) return false;
    const dueDate = parseDateSafe(log.nextFollowUpDate);
    return dueDate ? diffDays(dueDate, now) <= 0 : false;
  });

  if (dueFollowUps.length > 0) {
    warnings.push({
      code: 'FOLLOW_UP_DUE',
      severity: 'INFO',
      title: `มีนัดติดตามผล ${dueFollowUps.length} เคสครบกำหนด`,
      detail: dueFollowUps[0].topic,
    });
  }

  // 5. Event / Vipassana participation count
  const studentEvents = eventRegistrations.filter(
    (reg) => String(reg.studentCode || '').trim().toLowerCase() === codeLower
  );

  // Sort warnings by severity descending
  warnings.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);

  const highestSeverity: EarlyWarningSeverity | 'NONE' =
    warnings.length > 0 ? warnings[0].severity : 'NONE';

  return {
    warnings,
    highestSeverity,
    attendanceSummaries,
    gradeSummaries,
    eventsAttendedCount: studentEvents.length,
  };
}
