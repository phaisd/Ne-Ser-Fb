import type {
  MeditationPeriodConfig,
  PeriodStats,
  PeriodStatus,
  StudentAttendanceRow,
} from './attendance-sheet';
import { toThaiDigits } from '@/lib/utils/thai-formatters';

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
] as const;

const THAI_MONTHS_LONG = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
] as const;

const ENGLISH_MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export interface EventDayDateInfo {
  dayNumber: number;
  dayOfMonth: number;
  monthIndex: number;
  monthShortTh: string;
  monthLongTh: string;
  monthLongEn: string;
  yearCe: string;
  yearTh: string;
}

/**
 * Parses an event date string (`YYYY-MM-DD`, ISO timestamp, or `DD/MM/YYYY` CE/BE)
 * into a local Date without UTC midnight timezone drift.
 */
export function parseEventDateLocal(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return null;

  // 1. ISO date prefix: YYYY-MM-DD (or YYYY-MM-DDTHH:mm...)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    let year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (year > 2400) year -= 543;
    const d = new Date(year, month - 1, day);
    if (!isNaN(d.getTime())) return d;
  }

  // 2. Slash format: DD/MM/YYYY (supports Buddhist Era e.g. 12/12/2569)
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slashMatch) {
    const day = parseInt(slashMatch[1], 10);
    const month = parseInt(slashMatch[2], 10);
    let year = parseInt(slashMatch[3], 10);
    if (year > 2400) year -= 543;
    const d = new Date(year, month - 1, day);
    if (!isNaN(d.getTime())) return d;
  }

  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Computes exact calendar date info for Day N (1-based) of an event,
 * ensuring the dropdown selector, live scanner, and printed A4 sheet stay 100% synchronized.
 */
export function computeEventDayDateInfo(
  eventStartDate: string | undefined,
  dayNumber: number,
  fallbackYearCe: number = 2026
): EventDayDateInfo {
  const safeDay = Math.max(1, Math.floor(dayNumber || 1));
  const baseDate = parseEventDateLocal(eventStartDate) || new Date(fallbackYearCe, 11, 12); // Default: 12 Dec
  const target = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + (safeDay - 1));
  const monthIdx = target.getMonth();
  const yearCeNum = target.getFullYear();

  return {
    dayNumber: safeDay,
    dayOfMonth: target.getDate(),
    monthIndex: monthIdx,
    monthShortTh: THAI_MONTHS_SHORT[monthIdx] || 'ธ.ค.',
    monthLongTh: THAI_MONTHS_LONG[monthIdx] || 'ธันวาคม',
    monthLongEn: ENGLISH_MONTHS_LONG[monthIdx] || 'December',
    yearCe: String(yearCeNum),
    yearTh: String(yearCeNum + 543),
  };
}

/**
 * Computes how many day options should appear in the selector (at least minDays, up to 31).
 */
export function computeEventTotalDays(
  eventStartDate?: string,
  eventEndDate?: string,
  minDays: number = 12
): number {
  const start = parseEventDateLocal(eventStartDate);
  const end = parseEventDateLocal(eventEndDate);
  if (start && end && end >= start) {
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(minDays, Math.min(31, diffDays));
  }
  return minDays;
}

/**
 * Formats numbers as Thai numerals (๐-๙) or standard Arabic numerals (0-9).
 */
export function formatAttendanceNumeral(
  value: string | number | undefined | null,
  useThaiNumerals: boolean
): string {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return useThaiNumerals ? toThaiDigits(text) : text;
}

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
