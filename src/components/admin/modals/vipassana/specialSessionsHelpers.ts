import type {
  EventRegistration,
  SpecialSessionAttendanceEntry,
  SpecialSessionConfig,
  SpecialSessionType,
  StudentEvent,
} from '@/types/event';
import { formatAttendanceNumeral } from './attendanceEvalHelpers';

export const DEFAULT_OPENING_SESSION_ID = 'opening_day1';

const THAI_MONTHS_LONG = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export const SPECIAL_SESSION_TYPE_META: Record<
  SpecialSessionType,
  { labelTh: string; icon: string; badgeClass: string }
> = {
  OPENING: {
    labelTh: 'พิธีเปิด & รับบัตรวันแรก',
    icon: '🙏',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  SPECIAL_LECTURE: {
    labelTh: 'บรรยายพิเศษ / ผู้บริหาร',
    icon: '🎤',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
  CLOSING: {
    labelTh: 'พิธีปิดโครงการฯ',
    icon: '🎓',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  CUSTOM: {
    labelTh: 'กิจกรรมพิเศษอื่น ๆ',
    icon: '✨',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
  },
};

export function getDefaultOpeningSession(event: Pick<StudentEvent, 'startDate' | 'location'>): SpecialSessionConfig {
  const startDate = event.startDate ? String(event.startDate).substring(0, 10) : new Date().toISOString().substring(0, 10);
  return {
    id: DEFAULT_OPENING_SESSION_ID,
    type: 'OPENING',
    title: 'ลงทะเบียนรับบัตรคล้องคอ & พิธีเปิดโครงการปฏิบัติวิปัสสนากัมมัฏฐาน',
    speaker: '',
    date: startDate,
    timeRange: '08.00 - 11.00 น.',
    location: event.location || 'อาคารวิปัสสนาธุระ (อาคารสมเด็จพระพุฒาจารย์ (อาจ อาสภมหาเถร)) มจร',
    trackBadgePickup: true,
    notes: 'ตรวจเช็คการมารายงานตัว รับป้ายชื่อคล้องคอ และเข้าร่วมพิธีเปิดโครงการฯ ในวันแรก',
  };
}

export function resolveEventSpecialSessions(
  event: Pick<StudentEvent, 'startDate' | 'location' | 'meditationConfig'>
): SpecialSessionConfig[] {
  const existing = event.meditationConfig?.specialSessions;
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  return [getDefaultOpeningSession(event)];
}

export function createNewLectureTemplate(
  event: Pick<StudentEvent, 'startDate' | 'location'>,
  type: SpecialSessionType = 'SPECIAL_LECTURE'
): SpecialSessionConfig {
  const todayIso = new Date().toISOString().substring(0, 10);
  const defaultDate = todayIso || (event.startDate ? String(event.startDate).substring(0, 10) : '2026-12-12');
  const titleByType: Record<SpecialSessionType, string> = {
    OPENING: 'ลงทะเบียนรับบัตรคล้องคอ & พิธีเปิดโครงการฯ',
    SPECIAL_LECTURE: 'การบรรยายพิเศษโดยผู้บริหาร',
    CLOSING: 'พิธีปิดโครงการปฏิบัติวิปัสสนากัมมัฏฐาน',
    CUSTOM: 'กิจกรรมพิเศษประจำวัน',
  };
  return {
    id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    title: titleByType[type],
    speaker: '',
    date: defaultDate,
    timeRange: type === 'SPECIAL_LECTURE' ? '13.30 - 15.30 น.' : '09.00 - 11.00 น.',
    location: event.location || 'อาคารวิปัสสนาธุระ มจร',
    trackBadgePickup: type === 'OPENING',
    notes: '',
  };
}

export function formatThaiDateDisplay(
  isoDate?: string,
  options?: { shortMonth?: boolean; useThaiNumerals?: boolean }
): string {
  if (!isoDate) return '............................';
  const match = String(isoDate).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return isoDate;
  const yearCe = parseInt(match[1], 10);
  const monthIdx = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  if (monthIdx < 0 || monthIdx > 11 || isNaN(day) || isNaN(yearCe)) return isoDate;
  const yearBe = yearCe < 2400 ? yearCe + 543 : yearCe;
  const monthName = options?.shortMonth ? THAI_MONTHS_SHORT[monthIdx] : THAI_MONTHS_LONG[monthIdx];
  const raw = `${day} ${monthName} ${yearBe}`;
  return formatAttendanceNumeral(raw, Boolean(options?.useThaiNumerals));
}

export type SpecialSessionFilterMode =
  | 'ALL'
  | 'PENDING_BADGE'
  | 'RECEIVED_BADGE'
  | 'CHECKED_IN'
  | 'NOT_CHECKED_IN';

export interface SpecialSessionStats {
  total: number;
  checkedInCount: number;
  notCheckedInCount: number;
  badgeReceivedCount: number;
  badgePendingCount: number;
  bothDoneCount: number;
}

export function getEntryForSession(
  reg: EventRegistration,
  sessionId: string,
  overrides?: Record<string, SpecialSessionAttendanceEntry>
): SpecialSessionAttendanceEntry {
  if (overrides && overrides[reg.id]) {
    return overrides[reg.id];
  }
  return reg.specialSessions?.[sessionId] || {};
}

export function computeSpecialSessionStats(
  registrations: EventRegistration[],
  sessionId: string,
  overrides?: Record<string, SpecialSessionAttendanceEntry>
): SpecialSessionStats {
  let checkedInCount = 0;
  let badgeReceivedCount = 0;
  let bothDoneCount = 0;

  for (const reg of registrations) {
    const entry = getEntryForSession(reg, sessionId, overrides);
    const isChecked = Boolean(entry.checkedIn);
    const isBadge = Boolean(entry.badgeReceived);
    if (isChecked) checkedInCount++;
    if (isBadge) badgeReceivedCount++;
    if (isChecked && isBadge) bothDoneCount++;
  }

  const total = registrations.length;
  return {
    total,
    checkedInCount,
    notCheckedInCount: total - checkedInCount,
    badgeReceivedCount,
    badgePendingCount: total - badgeReceivedCount,
    bothDoneCount,
  };
}

export function filterRegistrationsForSpecialSession(
  registrations: EventRegistration[],
  sessionId: string,
  filterMode: SpecialSessionFilterMode,
  searchQuery: string,
  overrides?: Record<string, SpecialSessionAttendanceEntry>
): EventRegistration[] {
  const q = searchQuery.trim().toLowerCase();

  return registrations.filter((reg) => {
    const entry = getEntryForSession(reg, sessionId, overrides);
    if (filterMode === 'PENDING_BADGE' && entry.badgeReceived) return false;
    if (filterMode === 'RECEIVED_BADGE' && !entry.badgeReceived) return false;
    if (filterMode === 'CHECKED_IN' && !entry.checkedIn) return false;
    if (filterMode === 'NOT_CHECKED_IN' && entry.checkedIn) return false;

    if (q) {
      const hay = [
        reg.studentName,
        reg.studentCode,
        reg.groupSpecificCode,
        reg.seatNumber,
        reg.major,
        reg.groupName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}
