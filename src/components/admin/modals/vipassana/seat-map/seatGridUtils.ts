import type { SeatZone } from '@/types/event';
import { normalizeSeatCode } from '@/services/events/seatingUtils';

export { normalizeSeatCode };

/**
 * Helper: Parse a seat code within a zone (e.g. D-03, AD-03, G-12, Q-3) to { rIdx, cIdx }
 */
export function parseSeatCode(seatCode: string, zone: SeatZone): { rIdx: number; cIdx: number } | null {
  let code = normalizeSeatCode(seatCode);
  let prefix = (zone.prefix ?? '').trim().toUpperCase();
  if (prefix === 'A' && zone.rows <= 26) {
    prefix = '';
  }

  if (prefix && code.startsWith(prefix)) {
    const withoutPrefix = code.slice(prefix.length).replace(/^-+/, '');
    if (/^[A-Z0-9]+-\d+$/.test(withoutPrefix)) {
      code = withoutPrefix;
    }
  }
  const parts = code.split('-');
  if (parts.length !== 2) return null;
  const rowPart = parts[0];
  const colPart = parts[1];

  let rIdx = -1;
  if (/^[A-Z]$/.test(rowPart)) {
    rIdx = rowPart.charCodeAt(0) - 65;
  } else {
    rIdx = parseInt(rowPart, 10) - 1;
  }

  const cIdx = parseInt(colPart, 10) - 1;

  if (rIdx >= 0 && rIdx < zone.rows && cIdx >= 0 && cIdx < zone.cols) {
    return { rIdx, cIdx };
  }
  return null;
}

/**
 * Helper: Format { rIdx, cIdx } back to standard seatCode for a zone
 */
export function formatSeatCode(zone: SeatZone, rIdx: number, cIdx: number): string {
  let prefix = (zone.prefix ?? '').trim().toUpperCase();
  if (prefix === 'A' && zone.rows <= 26) {
    prefix = '';
  }
  const rowChar = String.fromCharCode(65 + rIdx);
  const colStr = cIdx + 1 < 10 ? `0${cIdx + 1}` : `${cIdx + 1}`;
  return zone.rows <= 26 ? `${prefix}${rowChar}-${colStr}` : `${prefix}${rIdx + 1}-${colStr}`;
}

/**
 * Helper: Calculate bounding box of seats between seat1 and seat2 in a zone
 */
export function getSeatsInRectangle(seat1: string, seat2: string, zone: SeatZone): string[] {
  const p1 = parseSeatCode(seat1, zone);
  const p2 = parseSeatCode(seat2, zone);
  if (!p1 || !p2) return [seat1.trim().toUpperCase(), seat2.trim().toUpperCase()];

  const minR = Math.min(p1.rIdx, p2.rIdx);
  const maxR = Math.max(p1.rIdx, p2.rIdx);
  const minC = Math.min(p1.cIdx, p2.cIdx);
  const maxC = Math.max(p1.cIdx, p2.cIdx);

  const result: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      result.push(formatSeatCode(zone, r, c).toUpperCase());
    }
  }
  return result;
}

export interface ZoneColumnSections {
  hasAisle: boolean;
  aisleColIdx: number;
  section1Cols: number[];
  section2Cols: number[];
  section1Label: string;
  section2Label: string;
  section1ShortLabel: string;
  section2ShortLabel: string;
}

/**
 * Calculates left section (I) and right section (II) for a zone,
 * detecting any central aisle column or splitting down the middle.
 */
export function getZoneColumnSections(
  zone: SeatZone,
  disabledSet: Set<string>
): ZoneColumnSections {
  let aisleColIdx = -1;
  for (let c = 1; c < zone.cols - 1; c++) {
    let disabledCount = 0;
    for (let r = 0; r < zone.rows; r++) {
      const code = formatSeatCode(zone, r, c).toUpperCase();
      if (disabledSet.has(code)) disabledCount++;
    }
    if (disabledCount >= zone.rows * 0.7) {
      aisleColIdx = c;
      break;
    }
  }

  if (aisleColIdx !== -1) {
    const s1 = Array.from({ length: aisleColIdx }, (_, i) => i);
    const s2 = Array.from({ length: zone.cols - aisleColIdx - 1 }, (_, i) => aisleColIdx + 1 + i);
    const s1End = aisleColIdx;
    const s2Start = aisleColIdx + 2;
    return {
      hasAisle: true,
      aisleColIdx,
      section1Cols: s1,
      section2Cols: s2,
      section1Label: `คอลัมน์ 01 - ${s1End < 10 ? `0${s1End}` : s1End}`,
      section2Label: `คอลัมน์ ${s2Start < 10 ? `0${s2Start}` : s2Start} - ${
        zone.cols < 10 ? `0${zone.cols}` : zone.cols
      }`,
      section1ShortLabel: 'ฝั่ง I',
      section2ShortLabel: 'ฝั่ง II',
    };
  }

  if (zone.cols > 8) {
    const mid = Math.floor(zone.cols / 2);
    const s1 = Array.from({ length: mid }, (_, i) => i);
    const s2 = Array.from({ length: zone.cols - mid }, (_, i) => mid + i);
    return {
      hasAisle: false,
      aisleColIdx: -1,
      section1Cols: s1,
      section2Cols: s2,
      section1Label: `คอลัมน์ 01 - ${mid < 10 ? `0${mid}` : mid}`,
      section2Label: `คอลัมน์ ${mid + 1 < 10 ? `0${mid + 1}` : mid + 1} - ${
        zone.cols < 10 ? `0${zone.cols}` : zone.cols
      }`,
      section1ShortLabel: 'ฝั่ง I',
      section2ShortLabel: 'ฝั่ง II',
    };
  }

  return {
    hasAisle: false,
    aisleColIdx: -1,
    section1Cols: Array.from({ length: zone.cols }, (_, i) => i),
    section2Cols: [],
    section1Label: 'ผังทั้งหมด',
    section2Label: '',
    section1ShortLabel: 'ผังรวม',
    section2ShortLabel: '',
  };
}

/**
 * Splits row indices (0..totalRows-1) into page chunks when rows exceed maxRowsPerPage.
 * Passing maxRowsPerPage <= 0 keeps all rows in a single chunk.
 */
export function chunkRowIndices(totalRows: number, maxRowsPerPage: number): number[][] {
  if (totalRows <= 0) return [];
  if (maxRowsPerPage <= 0 || totalRows <= maxRowsPerPage) {
    return [Array.from({ length: totalRows }, (_, i) => i)];
  }
  const chunks: number[][] = [];
  for (let start = 0; start < totalRows; start += maxRowsPerPage) {
    const len = Math.min(maxRowsPerPage, totalRows - start);
    chunks.push(Array.from({ length: len }, (_, i) => start + i));
  }
  return chunks;
}

export function formatRowLabel(zone: SeatZone, rIdx: number): string {
  return zone.rows <= 26 ? String.fromCharCode(65 + rIdx) : String(rIdx + 1);
}
