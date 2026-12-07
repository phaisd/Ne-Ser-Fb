import type {
  MeditationPeriodConfig,
  PeriodStats,
  PeriodStatus,
  StudentAttendanceRow,
} from './attendance-sheet';

export type AttendancePeriodKey = 'p1' | 'p2' | 'p3' | 'p4';

export type AttendanceStateMap = Record<
  string,
  { p1: PeriodStatus; p2: PeriodStatus; p3: PeriodStatus; p4: PeriodStatus }
>;

export type AttendanceTimeMap = Record<
  string,
  { p1?: string; p2?: string; p3?: string; p4?: string }
>;

export function parseStartMinutes(timeStr?: string, fallbackMin: number = 0): number {
  if (!timeStr) return fallbackMin;
  const s = timeStr.split('-')[0]?.trim().replace('.', ':');
  if (!s || !s.includes(':')) return fallbackMin;
  const [h, m] = s.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function evaluateLateAttendanceState(params: {
  prev: AttendanceStateMap;
  attendanceRows: StudentAttendanceRow[];
  timeState: AttendanceTimeMap;
  periods: {
    p1?: MeditationPeriodConfig;
    p2?: MeditationPeriodConfig;
    p3?: MeditationPeriodConfig;
    p4?: MeditationPeriodConfig;
  };
  lateGraceMinutes: number;
}): AttendanceStateMap {
  const { prev, attendanceRows, timeState, periods, lateGraceMinutes } = params;

  const periodStarts: Record<AttendancePeriodKey, number> = {
    p1: parseStartMinutes(periods.p1?.time, 4 * 60 + 30),
    p2: parseStartMinutes(periods.p2?.time, 8 * 60),
    p3: parseStartMinutes(periods.p3?.time, 12 * 60 + 30),
    p4: parseStartMinutes(periods.p4?.time, 17 * 60 + 30),
  };

  const updated: AttendanceStateMap = { ...prev };

  attendanceRows.forEach((row) => {
    const cur = updated[row.registrationId] || {
      p1: row.p1,
      p2: row.p2,
      p3: row.p3,
      p4: row.p4,
    };

    const evalPeriod = (pkey: AttendancePeriodKey): PeriodStatus => {
      const tStr = (
        timeState[row.registrationId]?.[pkey] !== undefined
          ? timeState[row.registrationId]?.[pkey]
          : row[`${pkey}Time` as keyof StudentAttendanceRow]
      ) as string | undefined;

      if (!tStr || !tStr.includes(':')) return cur[pkey];
      if (cur[pkey] === 'SICK') return 'SICK';
      const [h, m] = tStr.split(':').map(Number);
      const tTotal = (h || 0) * 60 + (m || 0);
      const startTotal = periodStarts[pkey];
      const diff = tTotal - startTotal;
      if (diff > lateGraceMinutes) return 'LATE';
      return 'PRESENT';
    };

    updated[row.registrationId] = {
      ...cur,
      p1: evalPeriod('p1'),
      p2: evalPeriod('p2'),
      p3: evalPeriod('p3'),
      p4: evalPeriod('p4'),
    };
  });

  return updated;
}

export function computeDailyAttendanceStats(
  attendanceRows: StudentAttendanceRow[]
): PeriodStats {
  let p1Present = 0;
  let p2Present = 0;
  let p3Present = 0;
  let p4Present = 0;
  let sickCount = 0;
  let riskCount = 0;

  attendanceRows.forEach((row) => {
    if (row.p1 === 'PRESENT' || row.p1 === 'LATE') p1Present++;
    if (row.p2 === 'PRESENT' || row.p2 === 'LATE') p2Present++;
    if (row.p3 === 'PRESENT' || row.p3 === 'LATE') p3Present++;
    if (row.p4 === 'PRESENT' || row.p4 === 'LATE') p4Present++;

    const sicks = [row.p1, row.p2, row.p3, row.p4].filter((s) => s === 'SICK').length;
    if (sicks > 0) sickCount++;

    const absences = [row.p1, row.p2, row.p3, row.p4].filter((s) => s === 'ABSENT').length;
    if (absences >= 2) riskCount++;
  });

  return {
    total: attendanceRows.length,
    p1Present,
    p2Present,
    p3Present,
    p4Present,
    sickCount,
    riskCount,
  };
}
