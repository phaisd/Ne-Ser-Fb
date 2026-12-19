import type {
  EventRegistration,
  EvaluationLatePolicy,
  EvaluationSickPolicy,
  StudentEvent,
  VipassanaEvaluationCriteria,
} from '@/types';
import type { StudentEvaluationRow } from '../evaluation';

export const SICK_POLICY_OPTIONS: Array<{
  value: EvaluationSickPolicy;
  label: string;
  description: string;
}> = [
  {
    value: 'EXCLUDE_FROM_ATTENDED',
    label: 'ไม่นับเป็นเวลาเข้า (ค่าเริ่มต้น)',
    description: 'รอบที่ลาป่วยไม่ถูกนับเป็น "ขาด" แต่ไม่ได้บวกเป็นรอบเข้าเวลา (% เวลาจะลดลงตามจริง)',
  },
  {
    value: 'COUNT_AS_ATTENDED',
    label: 'อนุโลมนับเป็นเข้าเวลา',
    description: 'รอบที่ลาป่วยถูกนับรวมเป็นรอบที่เข้าปฏิบัติ (+1 รอบ)',
  },
  {
    value: 'EXCLUDE_FROM_TOTAL',
    label: 'หักออกจากตัวหารทั้งหมด',
    description: 'ไม่นำรอบที่ลาป่วยมาคิดเป็นตัวหาร เช่น 40 รอบ ป่วย 4 รอบ จะคำนวณ % จากฐาน 36 รอบ',
  },
];

export const LATE_POLICY_OPTIONS: Array<{
  value: EvaluationLatePolicy;
  label: string;
  description: string;
}> = [
  {
    value: 'COUNT_AS_PRESENT',
    label: 'นับเป็นเข้าเวลาเต็ม 1 รอบ (ค่าเริ่มต้น)',
    description: 'รอบที่มาสายยังคงได้เวลาปฏิบัติเต็ม 1 รอบ',
  },
  {
    value: 'HALF_PERIOD',
    label: 'นับครึ่งรอบ (0.5 รอบ)',
    description: 'รอบที่มาสายคิดเป็น 0.5 รอบ (มาสาย 2 ครั้งเท่ากับเข้า 1 รอบ)',
  },
  {
    value: 'COUNT_AS_ABSENT',
    label: 'นับเป็นขาด (0 รอบ)',
    description: 'รอบที่มาสายไม่นับเป็นเวลาเข้า และบวกเพิ่มในจำนวนรอบที่ขาด',
  },
];

const PERIOD_KEYS: Array<'p1' | 'p2' | 'p3' | 'p4'> = ['p1', 'p2', 'p3', 'p4'];

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function getDefaultEventTotalDays(event: Pick<StudentEvent, 'totalDays' | 'eventType'>): number {
  if (event.totalDays && event.totalDays > 0) {
    return clampInt(event.totalDays, 1, 60, 10);
  }
  return event.eventType === 'MEDITATION' ? 10 : 1;
}

export function getDefaultEvaluationCriteria(
  event: Pick<StudentEvent, 'totalDays' | 'eventType'>
): VipassanaEvaluationCriteria {
  const totalDays = getDefaultEventTotalDays(event);
  return {
    totalDays,
    periodsPerDay: 4,
    minAttendancePercent: 80,
    maxAbsentPeriodsForPass: 4,
    maxAbsentPeriodsBeforeFail: 8,
    sickPolicy: 'EXCLUDE_FROM_ATTENDED',
    latePolicy: 'COUNT_AS_PRESENT',
    allowPassByAbsentLimit: true,
  };
}

export function sanitizeEvaluationCriteria(
  input: Partial<VipassanaEvaluationCriteria> | undefined,
  fallbackEvent: Pick<StudentEvent, 'totalDays' | 'eventType'>
): VipassanaEvaluationCriteria {
  const defaults = getDefaultEvaluationCriteria(fallbackEvent);
  const totalDays = clampInt(input?.totalDays, 1, 60, defaults.totalDays);
  const periodsPerDay = clampInt(input?.periodsPerDay, 1, 4, defaults.periodsPerDay);
  const totalPeriods = totalDays * periodsPerDay;
  const minAttendancePercent = clampInt(
    input?.minAttendancePercent,
    0,
    100,
    defaults.minAttendancePercent
  );
  const maxAbsentPeriodsForPass = clampInt(
    input?.maxAbsentPeriodsForPass,
    0,
    totalPeriods,
    Math.min(defaults.maxAbsentPeriodsForPass, totalPeriods)
  );
  const rawFail = clampInt(
    input?.maxAbsentPeriodsBeforeFail,
    0,
    totalPeriods,
    Math.min(Math.max(defaults.maxAbsentPeriodsBeforeFail, maxAbsentPeriodsForPass), totalPeriods)
  );
  const maxAbsentPeriodsBeforeFail = Math.max(maxAbsentPeriodsForPass, rawFail);

  const sickPolicy: EvaluationSickPolicy =
    input?.sickPolicy === 'COUNT_AS_ATTENDED' ||
    input?.sickPolicy === 'EXCLUDE_FROM_TOTAL' ||
    input?.sickPolicy === 'EXCLUDE_FROM_ATTENDED'
      ? input.sickPolicy
      : defaults.sickPolicy;

  const latePolicy: EvaluationLatePolicy =
    input?.latePolicy === 'HALF_PERIOD' ||
    input?.latePolicy === 'COUNT_AS_ABSENT' ||
    input?.latePolicy === 'COUNT_AS_PRESENT'
      ? input.latePolicy
      : defaults.latePolicy;

  const allowPassByAbsentLimit =
    typeof input?.allowPassByAbsentLimit === 'boolean'
      ? input.allowPassByAbsentLimit
      : defaults.allowPassByAbsentLimit;

  return {
    totalDays,
    periodsPerDay,
    minAttendancePercent,
    maxAbsentPeriodsForPass,
    maxAbsentPeriodsBeforeFail,
    sickPolicy,
    latePolicy,
    allowPassByAbsentLimit,
    updatedAt: input?.updatedAt,
  };
}

export function resolveEvaluationCriteria(
  event: Pick<StudentEvent, 'totalDays' | 'eventType' | 'meditationConfig'>
): VipassanaEvaluationCriteria {
  return sanitizeEvaluationCriteria(event.meditationConfig?.evaluationCriteria, event);
}

export function computeStudentEvaluationRow(
  r: EventRegistration,
  criteria: VipassanaEvaluationCriteria,
  statusOverride?: 'PASS' | 'NOT_PASS' | 'RESET',
  options?: { requireInterview?: boolean }
): StudentEvaluationRow {
  const requireInterview = options?.requireInterview ?? true;
  const activePeriodKeys = PERIOD_KEYS.slice(0, criteria.periodsPerDay);
  const totalPeriodsRequired = criteria.totalDays * criteria.periodsPerDay;

  let attendedPeriods = 0;
  let absentPeriods = 0;
  let sickPeriods = 0;
  let latePeriods = 0;

  if (r.dailyAttendance) {
    Object.values(r.dailyAttendance).forEach((day) => {
      if (!day) return;
      activePeriodKeys.forEach((pKey) => {
        const p = day[pKey];
        if (!p) return;
        if (p.status === 'PRESENT') {
          attendedPeriods += 1;
        } else if (p.status === 'LATE') {
          latePeriods += 1;
          if (criteria.latePolicy === 'COUNT_AS_PRESENT') {
            attendedPeriods += 1;
          } else if (criteria.latePolicy === 'HALF_PERIOD') {
            attendedPeriods += 0.5;
          } else if (criteria.latePolicy === 'COUNT_AS_ABSENT') {
            absentPeriods += 1;
          }
        } else if (p.status === 'SICK') {
          sickPeriods += 1;
          if (criteria.sickPolicy === 'COUNT_AS_ATTENDED') {
            attendedPeriods += 1;
          }
        } else if (p.status === 'ABSENT') {
          absentPeriods += 1;
        }
      });
    });
  }

  // Round to at most 1 decimal place to avoid floating point artifacts
  attendedPeriods = Math.round(attendedPeriods * 10) / 10;

  const effectiveTotalPeriods =
    criteria.sickPolicy === 'EXCLUDE_FROM_TOTAL'
      ? Math.max(0, totalPeriodsRequired - sickPeriods)
      : totalPeriodsRequired;

  const attendancePercent =
    effectiveTotalPeriods > 0
      ? Math.min(100, Math.round((attendedPeriods / effectiveTotalPeriods) * 100))
      : attendedPeriods > 0 || sickPeriods > 0
      ? 100
      : 0;

  const meetsPercent = attendancePercent >= criteria.minAttendancePercent;
  const meetsPeriodFloor =
    Boolean(criteria.allowPassByAbsentLimit) &&
    effectiveTotalPeriods > 0 &&
    attendedPeriods > 0 &&
    attendedPeriods >= Math.max(0, effectiveTotalPeriods - criteria.maxAbsentPeriodsForPass);

  const attendancePassed =
    absentPeriods <= criteria.maxAbsentPeriodsForPass && (meetsPercent || meetsPeriodFloor);

  // 2. Calculate Interviews (required only for Vipassana Meditation events)
  // Passing at least 1 session (1/1, 1/2, 2/2, 1/3, 2/3, 3/3) counts as interview PASS;
  // failing all taken sessions (2/2, 3/3) or having no exam results counts as NOT_PASS.
  const s1 = r.vipassanaInterviews?.s1?.result;
  const s2 = r.vipassanaInterviews?.s2?.result;
  const s3 = r.vipassanaInterviews?.s3?.result;

  const anyFail = s1 === 'NOT_PASS' || s2 === 'NOT_PASS' || s3 === 'NOT_PASS';
  const hasPass =
    s1 === 'PASS' || s2 === 'PASS' || s3 === 'PASS' || r.passedMeditation === true;
  const interviewsPassed = requireInterview ? hasPass : true;
  const interviewFailedAll = requireInterview && !hasPass && anyFail;

  // For non-meditation events, a direct ATTENDED check-in also satisfies participation
  const nonMeditationAttended = !requireInterview && r.status === 'ATTENDED';
  const effectiveAttendancePassed = attendancePassed || nonMeditationAttended;

  // 3. Combined Decision with Committee Override
  let overallStatus: 'PASSED' | 'REVIEW' | 'FAILED' = 'REVIEW';

  if (statusOverride === 'PASS' || (!statusOverride && r.finalMeditationResult === 'PASS')) {
    overallStatus = 'PASSED';
  } else if (
    statusOverride === 'NOT_PASS' ||
    (!statusOverride && r.finalMeditationResult === 'NOT_PASS')
  ) {
    overallStatus = 'FAILED';
  } else if (requireInterview ? attendancePassed && interviewsPassed : effectiveAttendancePassed) {
    overallStatus = 'PASSED';
  } else if (interviewFailedAll || absentPeriods > criteria.maxAbsentPeriodsBeforeFail) {
    overallStatus = 'FAILED';
  } else {
    overallStatus = 'REVIEW';
  }

  const gNum =
    r.groupNumber ||
    (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : undefined);

  return {
    registration: r,
    id: r.id,
    studentCode: r.studentCode,
    groupSpecificCode: r.groupSpecificCode,
    studentName: r.studentName,
    groupNumber: gNum,
    degreeLevel: r.degreeLevel,
    programType: r.programType,
    yearLevel: r.yearLevel,
    vasa: r.vasa,
    totalPeriodsRequired,
    effectiveTotalPeriods,
    attendedPeriods,
    absentPeriods,
    sickPeriods,
    latePeriods,
    attendancePercent: nonMeditationAttended && attendancePercent === 0 ? 100 : attendancePercent,
    attendancePassed: effectiveAttendancePassed,
    interviewS1: s1,
    interviewS2: s2,
    interviewS3: s3,
    interviewsPassed,
    overallStatus,
    certificateIssued: Boolean(r.certificateIssued || r.certificateDocNo),
    certificateDocNo: r.certificateDocNo,
  };
}

export function formatPeriodsAsDaysText(periods: number, periodsPerDay: number): string {
  if (periodsPerDay <= 0) return '';
  const days = periods / periodsPerDay;
  if (Number.isInteger(days)) {
    return `${days} วัน`;
  }
  return `${days.toFixed(1)} วัน`;
}

export function formatCriteriaShortSummary(criteria: VipassanaEvaluationCriteria): string {
  const totalPeriods = criteria.totalDays * criteria.periodsPerDay;
  const absentDayHint = formatPeriodsAsDaysText(
    criteria.maxAbsentPeriodsForPass,
    criteria.periodsPerDay
  );
  return `ฐาน ${criteria.totalDays} วัน (${totalPeriods} รอบ) • เข้าเวลา ≥ ${criteria.minAttendancePercent}% • ขาดไม่เกิน ${criteria.maxAbsentPeriodsForPass} รอบ (${absentDayHint}) • ไม่ผ่านเมื่อขาด > ${criteria.maxAbsentPeriodsBeforeFail} รอบ`;
}

export function formatCriteriaBroadcastLine(criteria: VipassanaEvaluationCriteria): string {
  const totalPeriods = criteria.totalDays * criteria.periodsPerDay;
  const absentDayHint = formatPeriodsAsDaysText(
    criteria.maxAbsentPeriodsForPass,
    criteria.periodsPerDay
  );
  const policyNotes: string[] = [];
  if (criteria.sickPolicy === 'COUNT_AS_ATTENDED') {
    policyNotes.push('อนุโลมลาป่วยนับเป็นเข้าเวลา');
  } else if (criteria.sickPolicy === 'EXCLUDE_FROM_TOTAL') {
    policyNotes.push('หักรอบลาป่วยออกจากตัวหาร');
  }
  if (criteria.latePolicy === 'HALF_PERIOD') {
    policyNotes.push('มาสายนับ 0.5 รอบ');
  } else if (criteria.latePolicy === 'COUNT_AS_ABSENT') {
    policyNotes.push('มาสายนับเป็นขาด');
  }
  const extra = policyNotes.length > 0 ? ` (${policyNotes.join(', ')})` : '';
  return `การบันทึกเวลา ${criteria.periodsPerDay} ช่วงเวลาต่อวัน (ฐาน ${criteria.totalDays} วัน / ${totalPeriods} รอบ): เข้าเวลา >= ${criteria.minAttendancePercent}% และขาดได้ไม่เกิน ${criteria.maxAbsentPeriodsForPass} ช่วงเวลา (${absentDayHint})${extra}`;
}

export function formatCriteriaExecutiveBadge(criteria: VipassanaEvaluationCriteria): string {
  return `เวลา >= ${criteria.minAttendancePercent}%, ขาดไม่เกิน ${criteria.maxAbsentPeriodsForPass} รอบ และสอบอารมณ์ผ่าน`;
}
