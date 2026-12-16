import type { StudentEvaluationRow } from '../evaluation';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import type { EventRegistration, StudentEvent } from '@/types';

export const UNASSIGNED_GROUP_KEY = 0;

const THAI_DIGIT_MAP: Record<string, string> = {
  '๐': '0',
  '๑': '1',
  '๒': '2',
  '๓': '3',
  '๔': '4',
  '๕': '5',
  '๖': '6',
  '๗': '7',
  '๘': '8',
  '๙': '9',
};

const ARABIC_TO_THAI_DIGITS = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];

export function normalizeThaiDigits(input: string): string {
  return input.replace(/[๐-๙]/g, (ch) => THAI_DIGIT_MAP[ch] ?? ch);
}

export function toThaiDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => ARABIC_TO_THAI_DIGITS[Number(d)] ?? d);
}

/**
 * Parse a group filter expression like:
 *  - "" / "all" / "ทั้งหมด" -> null (all groups)
 *  - "1" -> [1]
 *  - "1, 3, 5" or "๑, ๓" -> [1, 3, 5]
 *  - "1-4, 7" -> [1, 2, 3, 4, 7]
 *  - "0" or "ไม่ระบุ" -> [0] (unassigned)
 *
 * When `availableGroups` is provided, range bounds are clamped to existing groups
 * if reasonable, while explicit numbers are still returned (sorted & deduplicated).
 */
export function parseGroupFilterInput(
  rawInput: string,
  availableGroups?: number[]
): {
  mode: 'ALL' | 'SELECTED';
  groups: number[];
  invalidTokens: string[];
} {
  const normalized = normalizeThaiDigits(rawInput || '')
    .trim()
    .replace(/(?:กลุ่มที่|กลุ่ม|group)\s*(?=\d)/gi, '');
  if (
    !normalized ||
    /^(all|ทุกกลุ่ม|ทั้งหมด|\*)$/i.test(normalized)
  ) {
    return { mode: 'ALL', groups: [], invalidTokens: [] };
  }

  const tokens = normalized
    .split(/[,;\s、]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const selected = new Set<number>();
  const invalidTokens: string[] = [];

  for (const token of tokens) {
    // Support Thai keywords like "กลุ่ม1", "กลุ่มที่2", "g3"
    const cleaned = token
      .replace(/^(กลุ่มที่|กลุ่ม|group|g)/i, '')
      .trim();

    if (/^(ยังไม่ระบุ|ไม่ระบุ|ไม่มีกลุ่ม|unassigned|none)$/i.test(cleaned)) {
      selected.add(UNASSIGNED_GROUP_KEY);
      continue;
    }

    const rangeMatch = cleaned.match(/^(\d+)\s*[-–—ถึง]\s*(\d+)$/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (Number.isFinite(start) && Number.isFinite(end)) {
        const low = Math.min(start, end);
        const high = Math.max(start, end);
        if (high - low <= 200) {
          if (availableGroups && availableGroups.length > 0) {
            const matchedInRange = availableGroups.filter((g) => g >= low && g <= high);
            if (matchedInRange.length > 0) {
              matchedInRange.forEach((g) => selected.add(g));
            } else {
              for (let g = low; g <= high; g++) selected.add(g);
            }
          } else {
            for (let g = low; g <= high; g++) selected.add(g);
          }
          continue;
        }
      }
      invalidTokens.push(token);
      continue;
    }

    if (/^\d+$/.test(cleaned)) {
      const num = parseInt(cleaned, 10);
      if (Number.isFinite(num) && num >= 0 && num <= 9999) {
        selected.add(num);
        continue;
      }
    }

    invalidTokens.push(token);
  }

  if (selected.size === 0) {
    return { mode: 'ALL', groups: [], invalidTokens };
  }

  return {
    mode: 'SELECTED',
    groups: Array.from(selected).sort((a, b) => a - b),
    invalidTokens,
  };
}

/**
 * Format an array of group numbers back into compact input string, e.g. [1,2,3,5] -> "1-3, 5"
 */
export function formatGroupsToInput(groups: number[]): string {
  if (!groups || groups.length === 0) return '';
  const sorted = Array.from(new Set(groups)).sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    const start = sorted[i];
    if (start === UNASSIGNED_GROUP_KEY) {
      parts.push('ไม่ระบุ');
      i += 1;
      continue;
    }
    let end = start;
    while (i + 1 < sorted.length && sorted[i + 1] === end + 1) {
      i += 1;
      end = sorted[i];
    }
    if (end - start >= 2) {
      parts.push(`${start}-${end}`);
    } else if (end - start === 1) {
      parts.push(`${start}`, `${end}`);
    } else {
      parts.push(`${start}`);
    }
    i += 1;
  }
  return parts.join(', ');
}

/**
 * Filter evaluation rows by selected group numbers (empty array = all groups).
 * Group 0 matches rows without a groupNumber.
 */
export function filterEvaluationRowsByGroups(
  rows: StudentEvaluationRow[],
  selectedGroups: number[]
): StudentEvaluationRow[] {
  if (!selectedGroups || selectedGroups.length === 0) return rows;
  const set = new Set(selectedGroups);
  return rows.filter((row) => {
    const g = row.groupNumber && row.groupNumber > 0 ? row.groupNumber : UNASSIGNED_GROUP_KEY;
    return set.has(g);
  });
}

/**
 * Filter registrations by selected group numbers (empty array = all groups).
 */
export function filterRegistrationsByGroups(
  registrations: EventRegistration[],
  selectedGroups: number[]
): EventRegistration[] {
  if (!selectedGroups || selectedGroups.length === 0) return registrations;
  const set = new Set(selectedGroups);
  return registrations.filter((reg) => {
    const g = reg.groupNumber && reg.groupNumber > 0 ? reg.groupNumber : UNASSIGNED_GROUP_KEY;
    return set.has(g);
  });
}

/**
 * Compute evaluation summary KPI stats for a list of rows.
 */
export function computeEvaluationStats(rows: StudentEvaluationRow[]): {
  total: number;
  passed: number;
  review: number;
  failed: number;
  certIssued: number;
} {
  let passed = 0;
  let review = 0;
  let failed = 0;
  let certIssued = 0;

  for (const r of rows) {
    if (r.overallStatus === 'PASSED') passed += 1;
    else if (r.overallStatus === 'FAILED') failed += 1;
    else review += 1;
    if (r.certificateIssued) certIssued += 1;
  }

  return {
    total: rows.length,
    passed,
    review,
    failed,
    certIssued,
  };
}

/**
 * Format human-readable Thai description of the selected groups for headings & printouts.
 */
export function formatSelectedGroupsLabel(
  selectedGroups: number[],
  registrations: EventRegistration[],
  event?: StudentEvent
): string {
  if (!selectedGroups || selectedGroups.length === 0) {
    return 'ทุกกลุ่ม (ภาพรวมทั้งโครงการ)';
  }
  const sorted = Array.from(new Set(selectedGroups)).sort((a, b) => a - b);
  if (sorted.length === 1) {
    const g = sorted[0];
    if (g === UNASSIGNED_GROUP_KEY) return 'กลุ่มยังไม่ระบุกลุ่ม';
    return formatGroupDisplay(
      g,
      registrations,
      event?.meditationConfig?.groupAssignments?.[String(g)]?.groupName
    );
  }
  const compact = formatGroupsToInput(sorted);
  return `กลุ่มที่ ${compact} (รวม ${sorted.length} กลุ่ม)`;
}
