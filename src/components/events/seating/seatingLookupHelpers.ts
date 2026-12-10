import type { SeatZone } from '@/types/event';
import {
  normalizeSeatCode,
  type ParticipantStatusCategory,
} from '@/services/events/seatingUtils';

export interface ZoneSections {
  hasAisle: boolean;
  aisleColIdx: number;
  section1Cols: number[];
  section2Cols: number[];
  section1Label: string;
  section2Label: string;
  section1ShortLabel: string;
  section2ShortLabel: string;
}

export interface OccupiedSeatInfo {
  seatNumber?: string;
  isCheckedIn: boolean;
  groupNumber?: number;
  displayName: string;
  statusCategory?: ParticipantStatusCategory;
}

export interface MatchedParticipantInfo {
  studentCode?: string;
  studentName?: string;
  displayName?: string;
  groupSpecificCode?: string;
  groupNumber?: number;
  seatNumber?: string;
  seatZone?: string;
  seatZoneId?: string;
  seatCheckedIn?: boolean;
  isCheckedIn?: boolean;
  seatCheckInTime?: string;
  seatCheckinAt?: string;
  major?: string;
  vasa?: string | number;
  role?: string;
}

export interface MatchedEmptySeatInfo {
  seatNumber: string;
  zoneId: string;
  zoneName: string;
  isDisabled: boolean;
}

export interface InspectedSeatInfo {
  seatCode: string;
  occupant?: OccupiedSeatInfo | MatchedParticipantInfo;
  statusCategory?: ParticipantStatusCategory;
  designated?: ParticipantStatusCategory;
}

/**
 * Calculates left section (I) and right section (II) for a zone,
 * detecting any central aisle column or splitting down the middle.
 */
export function getZoneColumnSections(zone: SeatZone, disabledSet: Set<string>): ZoneSections {
  let aisleColIdx = -1;
  let prefix = (zone.prefix ?? '').trim().toUpperCase();
  if ((prefix === 'A' || prefix === 'A-') && zone.rows <= 26) {
    prefix = '';
  }

  for (let c = 1; c < zone.cols - 1; c++) {
    let disabledCount = 0;
    for (let r = 0; r < zone.rows; r++) {
      const rowChar = String.fromCharCode(65 + r);
      const colStr = c + 1 < 10 ? `0${c + 1}` : `${c + 1}`;
      const seatCode =
        zone.rows <= 26 ? `${prefix}${rowChar}-${colStr}` : `${prefix}${r + 1}-${colStr}`;
      const normSeat = normalizeSeatCode(seatCode);
      if (disabledSet.has(normSeat)) disabledCount++;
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
      section2Label: `คอลัมน์ ${s2Start < 10 ? `0${s2Start}` : s2Start} - ${zone.cols < 10 ? `0${zone.cols}` : zone.cols}`,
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
      section2Label: `คอลัมน์ ${mid + 1 < 10 ? `0${mid + 1}` : mid + 1} - ${zone.cols < 10 ? `0${zone.cols}` : zone.cols}`,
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

export const ZONE_COLORS: Record<
  string,
  { bg: string; border: string; text: string; lightBg: string }
> = {
  amber: {
    bg: 'bg-amber-500',
    border: 'border-amber-400',
    text: 'text-amber-900',
    lightBg: 'bg-amber-50',
  },
  blue: {
    bg: 'bg-blue-600',
    border: 'border-blue-400',
    text: 'text-blue-900',
    lightBg: 'bg-blue-50',
  },
  emerald: {
    bg: 'bg-emerald-600',
    border: 'border-emerald-400',
    text: 'text-emerald-900',
    lightBg: 'bg-emerald-50',
  },
  purple: {
    bg: 'bg-purple-600',
    border: 'border-purple-400',
    text: 'text-purple-900',
    lightBg: 'bg-purple-50',
  },
  rose: {
    bg: 'bg-rose-600',
    border: 'border-rose-400',
    text: 'text-rose-900',
    lightBg: 'bg-rose-50',
  },
  teal: {
    bg: 'bg-teal-600',
    border: 'border-teal-400',
    text: 'text-teal-900',
    lightBg: 'bg-teal-50',
  },
  indigo: {
    bg: 'bg-indigo-600',
    border: 'border-indigo-400',
    text: 'text-indigo-900',
    lightBg: 'bg-indigo-50',
  },
};
