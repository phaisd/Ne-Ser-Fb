import type { EventRegistration, StudentEvent, VipassanaEvaluationCriteria } from '@/types/event';
import { resolveEvaluationCriteria } from '../evaluationCriteriaHelpers';
import { extractGroupNumber } from '../interviewSummaryHelpers';
import type { PeriodStatus } from './types';

export type AttendanceSummaryStatus = 'PASS' | 'BELOW_TARGET' | 'NOT_PASS' | 'NO_SYSTEM_DATA';

export interface LocalDayAttendanceOverlay {
  [dayKey: string]: Record<
    string,
    {
      p1: PeriodStatus;
      p2: PeriodStatus;
      p3: PeriodStatus;
      p4: PeriodStatus;
      remark?: string;
    }
  >;
}

export interface StudentAttendanceSummaryRow {
  regId: string;
  studentCode: string;
  groupSpecificCode?: string;
  studentName: string;
  groupNumber?: number;
  yearLevel?: number;
  vasa?: string | number;
  major?: string;
  presentCount: number;
  lateCount: number;
  sickCount: number;
  absentCount: number;
  attendedPeriods: number;
  effectiveTotalPeriods: number;
  totalPeriodsRequired: number;
  daysAttendedAny: number;
  fullDaysCompleted: number;
  attendancePercent: number;
  status: AttendanceSummaryStatus;
  remarks: string;
  isGroupNotUsingSystem: boolean;
}

export interface GroupAttendanceSummaryStats {
  groupNumber: number;
  groupLabel: string;
  advisors: string[];
  vipassanaMasters: string[];
  groupNotes: string;
  totalStudents: number;
  recordedDaysCount: number;
  isNotUsingSystem: boolean;
  totalPresent: number;
  totalLate: number;
  totalSick: number;
  totalAbsent: number;
  avgAttendancePercent: number;
  passedCount: number;
  belowTargetCount: number;
  notPassedCount: number;
  noSystemDataCount: number;
}

const PERIOD_KEYS = ['p1', 'p2', 'p3', 'p4'] as const;

export function buildAttendanceSummaryData(params: {
  registrations: EventRegistration[];
  event: StudentEvent;
  localAttendanceByDay?: LocalDayAttendanceOverlay;
  criteriaOverride?: VipassanaEvaluationCriteria;
}): {
  criteria: VipassanaEvaluationCriteria;
  studentSummaries: StudentAttendanceSummaryRow[];
  groupSummaries: GroupAttendanceSummaryStats[];
} {
  const { registrations, event, localAttendanceByDay = {}, criteriaOverride } = params;
  const criteria = criteriaOverride || resolveEvaluationCriteria(event);
  const activePeriodKeys = PERIOD_KEYS.slice(0, criteria.periodsPerDay);
  const totalPeriodsRequired = criteria.totalDays * criteria.periodsPerDay;

  // Track which dayKeys have at least 1 recorded status per group
  const recordedDaysByGroup = new Map<number, Set<string>>();

  // Pass 1: Merge saved dailyAttendance with any unsaved local edits per student
  const mergedPerStudent = registrations.map((r) => {
    const groupNumber = extractGroupNumber(r);
    const gKey = groupNumber ?? 0;
    if (!recordedDaysByGroup.has(gKey)) recordedDaysByGroup.set(gKey, new Set<string>());
    const groupDaysSet = recordedDaysByGroup.get(gKey)!;

    // Collect union of dayKeys from server + local overlays
    const allDayKeys = new Set<string>(Object.keys(r.dailyAttendance || {}));
    Object.keys(localAttendanceByDay).forEach((dk) => {
      if (localAttendanceByDay[dk]?.[r.id]) allDayKeys.add(dk);
    });

    let presentCount = 0;
    let lateCount = 0;
    let sickCount = 0;
    let absentCount = 0;
    let attendedPeriods = 0;
    let daysAttendedAny = 0;
    let fullDaysCompleted = 0;
    let latestRemark = r.remarks || '';

    allDayKeys.forEach((dk) => {
      const savedDay = r.dailyAttendance?.[dk];
      const localDay = localAttendanceByDay[dk]?.[r.id];
      if (localDay?.remark !== undefined && localDay.remark !== '') {
        latestRemark = localDay.remark;
      }

      let dayAttendedPeriods = 0;
      let dayHadAnyRecord = false;

      activePeriodKeys.forEach((pKey) => {
        const rawStatus =
          localDay && localDay[pKey] && localDay[pKey] !== 'UNCHECKED'
            ? localDay[pKey]
            : localDay && localDay[pKey] === 'UNCHECKED'
            ? 'UNCHECKED'
            : savedDay?.[pKey]?.status || 'UNCHECKED';

        if (rawStatus === 'PRESENT') {
          presentCount += 1;
          attendedPeriods += 1;
          dayAttendedPeriods += 1;
          dayHadAnyRecord = true;
        } else if (rawStatus === 'LATE') {
          lateCount += 1;
          dayAttendedPeriods += 1;
          dayHadAnyRecord = true;
          if (criteria.latePolicy === 'COUNT_AS_PRESENT') {
            attendedPeriods += 1;
          } else if (criteria.latePolicy === 'HALF_PERIOD') {
            attendedPeriods += 0.5;
          } else if (criteria.latePolicy === 'COUNT_AS_ABSENT') {
            absentCount += 1;
          }
        } else if (rawStatus === 'SICK') {
          sickCount += 1;
          dayHadAnyRecord = true;
          if (criteria.sickPolicy === 'COUNT_AS_ATTENDED') {
            attendedPeriods += 1;
            dayAttendedPeriods += 1;
          }
        } else if (rawStatus === 'ABSENT') {
          absentCount += 1;
          dayHadAnyRecord = true;
        }
      });

      if (dayHadAnyRecord) {
        groupDaysSet.add(dk);
      }
      if (dayAttendedPeriods > 0) {
        daysAttendedAny += 1;
      }
      if (dayAttendedPeriods >= criteria.periodsPerDay) {
        fullDaysCompleted += 1;
      }
    });

    attendedPeriods = Math.round(attendedPeriods * 10) / 10;

    return {
      reg: r,
      groupNumber,
      presentCount,
      lateCount,
      sickCount,
      absentCount,
      attendedPeriods,
      daysAttendedAny,
      fullDaysCompleted,
      remarks: latestRemark,
    };
  });

  // Pass 2: Evaluate student statuses with group-level system usage awareness
  const studentSummaries: StudentAttendanceSummaryRow[] = mergedPerStudent.map((item) => {
    const gKey = item.groupNumber ?? 0;
    const groupRecordedDays = recordedDaysByGroup.get(gKey)?.size || 0;
    const isGroupNotUsingSystem = groupRecordedDays === 0;

    const effectiveTotalPeriods =
      criteria.sickPolicy === 'EXCLUDE_FROM_TOTAL'
        ? Math.max(0, totalPeriodsRequired - item.sickCount)
        : totalPeriodsRequired;

    const attendancePercent =
      effectiveTotalPeriods > 0
        ? Math.min(100, Math.round((item.attendedPeriods / effectiveTotalPeriods) * 100))
        : item.attendedPeriods > 0 || item.sickCount > 0
        ? 100
        : 0;

    const meetsPercent = attendancePercent >= criteria.minAttendancePercent;
    const meetsPeriodFloor =
      Boolean(criteria.allowPassByAbsentLimit) &&
      effectiveTotalPeriods > 0 &&
      item.attendedPeriods > 0 &&
      item.attendedPeriods >= Math.max(0, effectiveTotalPeriods - criteria.maxAbsentPeriodsForPass);

    const attendancePassed =
      item.absentCount <= criteria.maxAbsentPeriodsForPass && (meetsPercent || meetsPeriodFloor);

    let status: AttendanceSummaryStatus;
    if (isGroupNotUsingSystem) {
      status = 'NO_SYSTEM_DATA';
    } else if (attendancePassed) {
      status = 'PASS';
    } else if (item.absentCount > criteria.maxAbsentPeriodsForPass) {
      status = 'NOT_PASS';
    } else {
      status = 'BELOW_TARGET';
    }

    return {
      regId: item.reg.id,
      studentCode: item.reg.studentCode,
      groupSpecificCode: item.reg.groupSpecificCode,
      studentName: item.reg.studentName,
      groupNumber: item.groupNumber,
      yearLevel: item.reg.yearLevel,
      vasa: item.reg.vasa,
      major: item.reg.major,
      presentCount: item.presentCount,
      lateCount: item.lateCount,
      sickCount: item.sickCount,
      absentCount: item.absentCount,
      attendedPeriods: item.attendedPeriods,
      effectiveTotalPeriods,
      totalPeriodsRequired,
      daysAttendedAny: item.daysAttendedAny,
      fullDaysCompleted: item.fullDaysCompleted,
      attendancePercent,
      status,
      remarks: item.remarks,
      isGroupNotUsingSystem,
    };
  });

  // Pass 3: Aggregate per-group statistics
  const buckets = new Map<number, StudentAttendanceSummaryRow[]>();
  studentSummaries.forEach((row) => {
    const gNum = row.groupNumber ?? 0;
    const arr = buckets.get(gNum) || [];
    arr.push(row);
    buckets.set(gNum, arr);
  });

  const assignments = event.meditationConfig?.groupAssignments || {};
  const groupSummaries: GroupAttendanceSummaryStats[] = Array.from(buckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([gNum, members]) => {
      const recordedDaysCount = recordedDaysByGroup.get(gNum)?.size || 0;
      const isNotUsingSystem = recordedDaysCount === 0;
      const gConf = gNum > 0 ? assignments[String(gNum)] : undefined;
      const customName = gConf?.groupName?.trim();
      const isRedundant =
        customName && new RegExp(`^(กลุ่ม(ที่)?|group)\\s*0*${gNum}$`, 'i').test(customName);
      const groupLabel =
        gNum > 0
          ? customName && !isRedundant
            ? `กลุ่ม ${gNum} (${customName})`
            : `กลุ่ม ${gNum}`
          : 'ยังไม่ระบุกลุ่ม';

      const totalPresent = members.reduce((s, m) => s + m.presentCount, 0);
      const totalLate = members.reduce((s, m) => s + m.lateCount, 0);
      const totalSick = members.reduce((s, m) => s + m.sickCount, 0);
      const totalAbsent = members.reduce((s, m) => s + m.absentCount, 0);
      const avgAttendancePercent =
        !isNotUsingSystem && members.length > 0
          ? Math.round(members.reduce((s, m) => s + m.attendancePercent, 0) / members.length)
          : 0;

      return {
        groupNumber: gNum,
        groupLabel,
        advisors: (gConf?.advisors || []).filter(Boolean),
        vipassanaMasters: (gConf?.vipassanaMasters || []).filter(Boolean),
        groupNotes: gConf?.notes || '',
        totalStudents: members.length,
        recordedDaysCount,
        isNotUsingSystem,
        totalPresent,
        totalLate,
        totalSick,
        totalAbsent,
        avgAttendancePercent,
        passedCount: members.filter((m) => m.status === 'PASS').length,
        belowTargetCount: members.filter((m) => m.status === 'BELOW_TARGET').length,
        notPassedCount: members.filter((m) => m.status === 'NOT_PASS').length,
        noSystemDataCount: members.filter((m) => m.status === 'NO_SYSTEM_DATA').length,
      };
    });

  return { criteria, studentSummaries, groupSummaries };
}
