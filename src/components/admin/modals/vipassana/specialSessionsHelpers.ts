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

export const SPEAKER_LABEL_PRESETS = [
  'วิทยากร / ผู้บริหาร',
  'ประธานในพิธี',
  'องค์บรรยายพิเศษ',
  'องค์ปาฐกถา',
  'ผู้บรรยาย',
] as const;

const ROYAL_TITLE_MARKERS = [
  'พระบาทสมเด็จพระ',
  'สมเด็จพระนางเจ้า',
  'สมเด็จพระกนิษฐาธิราชเจ้า',
  'สมเด็จพระเจ้าลูกเธอ',
  'สมเด็จพระเจ้าลูกยาเธอ',
  'สมเด็จพระบรมโอรสาธิราช',
  'สมเด็จพระเทพรัตนราชสุดา',
  'สมเด็จพระเจ้าอยู่หัว',
  'สมเด็จพระอริยวงศาคตญาณ',
  'สมเด็จพระสังฆราช',
  'สมเด็จพระ',
];

const OFFICIAL_CLAUSE_MARKERS = [
  'อุทิศถวายเป็นพระราชกุศล',
  'เพื่อถวายเป็นพระราชกุศล',
  'ถวายเป็นพระราชกุศล',
  'เฉลิมพระเกียรติ',
  'เนื่องในโอกาส',
  'เนื่องในวัน',
  'ประจำปีการศึกษา',
  'ปีการศึกษา',
  'มหาวิทยาลัย',
  'คณะ',
];

function wrapSingleLineOfficialThai(line: string, maxCharsPerLine: number): string[] {
  const normalized = line.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxCharsPerLine) return [normalized];

  // 1. Prioritize keeping Royal Titles (พระนามาภิไธย) intact on their own line
  for (const marker of ROYAL_TITLE_MARKERS) {
    const idx = normalized.indexOf(marker);
    if (idx > 14) {
      const left = normalized.slice(0, idx).trim();
      const right = normalized.slice(idx).trim();
      if (left.length >= 10 && right.length >= marker.length) {
        return [
          ...wrapSingleLineOfficialThai(left, maxCharsPerLine),
          ...wrapSingleLineOfficialThai(right, maxCharsPerLine),
        ];
      }
    }
  }

  // 2. Break at natural Thai official clause markers closest to the midpoint
  const midpoint = normalized.length / 2;
  let bestClauseIdx = -1;
  let bestClauseDist = Infinity;

  for (const marker of OFFICIAL_CLAUSE_MARKERS) {
    let searchFrom = 12;
    while (searchFrom < normalized.length - 12) {
      const idx = normalized.indexOf(marker, searchFrom);
      if (idx === -1) break;
      const leftLen = normalized.slice(0, idx).trim().length;
      const rightLen = normalized.slice(idx).trim().length;
      if (leftLen >= 14 && rightLen >= 14) {
        const dist = Math.abs(idx - midpoint);
        if (dist < bestClauseDist) {
          bestClauseDist = dist;
          bestClauseIdx = idx;
        }
      }
      searchFrom = idx + marker.length;
    }
  }

  if (bestClauseIdx !== -1) {
    const left = normalized.slice(0, bestClauseIdx).trim();
    const right = normalized.slice(bestClauseIdx).trim();
    return [
      ...wrapSingleLineOfficialThai(left, maxCharsPerLine),
      ...wrapSingleLineOfficialThai(right, maxCharsPerLine),
    ];
  }

  // 3. Fallback: balanced wrapping strictly at whitespace boundaries so Thai words are never split mid-word
  const tokens = normalized.split(' ').filter(Boolean);
  if (tokens.length <= 1) return [normalized];

  const desiredLineCount = Math.ceil(normalized.length / maxCharsPerLine);
  const targetWidth = Math.ceil(normalized.length / desiredLineCount);
  const lines: string[] = [];
  let current = '';

  for (const token of tokens) {
    if (!current) {
      current = token;
      continue;
    }
    const candidate = `${current} ${token}`;
    if (candidate.length <= Math.max(targetWidth, maxCharsPerLine) && (candidate.length <= targetWidth + 8 || lines.length >= desiredLineCount - 1)) {
      current = candidate;
    } else {
      lines.push(current);
      current = token;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Formats official Thai document header lines:
 * - Preserves explicit user line breaks (`\n`) verbatim.
 * - Automatically wraps long single-line official/royal titles at proper Thai clause & royal title boundaries
 *   so royal titles (พระนามาภิไธย) are never awkwardly broken mid-word.
 */
export function formatOfficialThaiHeaderLines(
  rawText: string | undefined | null,
  maxCharsPerLine = 80
): string[] {
  if (!rawText) return [];
  const trimmed = String(rawText).trim();
  if (!trimmed) return [];

  if (trimmed.includes('\n')) {
    return trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }

  return wrapSingleLineOfficialThai(trimmed, maxCharsPerLine);
}

export function buildSuggestedOfficialSubtitle(rawText: string | undefined | null): string {
  return formatOfficialThaiHeaderLines(rawText, 80).join('\n');
}
