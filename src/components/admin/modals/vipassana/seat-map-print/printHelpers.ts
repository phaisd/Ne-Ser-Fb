import type {
  StudentEvent,
  EventRegistration,
  EventSeatingConfig,
  SeatZone,
} from '@/types/event';
import {
  detectParticipantStatus,
  normalizeSeatCode,
  type ParticipantStatusCategory,
} from '@/services/events/seatingUtils';
import { formatSeatCode, getZoneColumnSections, chunkRowIndices } from '../seat-map';
import { captureElementToCanvas } from '@/lib/utils/dom-capture';
import type {
  DocLanguageMode,
  GroupRosterItem,
  PrintMode,
  PrintOrientation,
  PrintSideFilter,
  SeatMapStats,
  ZonePrintPageItem,
} from './types';

export const DEFAULT_STUDENT_ROW_HEIGHT_PX = 34;
export const MIN_STUDENT_ROW_HEIGHT_PX = 22;
export const MAX_STUDENT_ROW_HEIGHT_PX = 56;

export const DEFAULT_ADVISOR_SIGN_HEIGHT_PX = 72;
export const MIN_ADVISOR_SIGN_HEIGHT_PX = 44;
export const MAX_ADVISOR_SIGN_HEIGHT_PX = 140;

export function clampStudentRowHeight(px: number): number {
  if (!Number.isFinite(px)) return DEFAULT_STUDENT_ROW_HEIGHT_PX;
  return Math.max(MIN_STUDENT_ROW_HEIGHT_PX, Math.min(MAX_STUDENT_ROW_HEIGHT_PX, Math.round(px)));
}

export function clampAdvisorSignHeight(px: number): number {
  if (!Number.isFinite(px)) return DEFAULT_ADVISOR_SIGN_HEIGHT_PX;
  return Math.max(MIN_ADVISOR_SIGN_HEIGHT_PX, Math.min(MAX_ADVISOR_SIGN_HEIGHT_PX, Math.round(px)));
}

/**
 * Computes the student row height (px) for a single A4 group roster sheet.
 * When `autoFit` is enabled, expands rows comfortably to utilize available A4 height
 * without spilling onto a second page (capped at 42px for small groups, min 24px for dense groups).
 */
export function computeEffectiveStudentRowHeight(params: {
  autoFit: boolean;
  manualHeightPx: number;
  studentCount: number;
  advisorSignHeightPx: number;
  orientation: PrintOrientation;
}): number {
  if (!params.autoFit) {
    return clampStudentRowHeight(params.manualHeightPx);
  }
  const pageBudgetPx = params.orientation === 'PORTRAIT' ? 970 : 660;
  const fixedOverheadPx = 215;
  const advisorPx = clampAdvisorSignHeight(params.advisorSignHeightPx);
  const availablePx = Math.max(240, pageBudgetPx - fixedOverheadPx - advisorPx);
  const count = Math.max(1, params.studentCount);
  const idealPx = Math.floor(availablePx / count);
  return Math.max(24, Math.min(42, idealPx));
}

export function isGroupEnglish(
  group: GroupRosterItem,
  docLanguage: DocLanguageMode
): boolean {
  if (docLanguage === 'EN') return true;
  if (docLanguage === 'TH') return false;
  const gNum = group.groupNumber || parseInt(group.groupId, 10);
  const inGroup = group.registrations;
  if (inGroup.length > 0) {
    const englishCount = inGroup.filter((r) => {
      const pt = String(r.programType || '').toUpperCase();
      if (pt === 'ENGLISH' || pt === 'INTER' || pt.includes('ENG') || pt.includes('INTER')) {
        return true;
      }
      if (
        r.groupSpecificCode &&
        (/^[A-Z]?\d*E/i.test(r.groupSpecificCode) || /^I/i.test(r.groupSpecificCode))
      ) {
        return true;
      }
      const m = String(r.major || '').toLowerCase();
      if (
        m.includes('buddhist studies') ||
        m.includes('english') ||
        m.includes('international') ||
        m.includes('inter')
      ) {
        return true;
      }
      const name = String(r.studentName || '').trim();
      if (name && !/[\u0E00-\u0E7F]/.test(name) && /[a-zA-Z]/.test(name)) return true;
      return false;
    }).length;
    return englishCount >= inGroup.length / 2;
  }
  return gNum !== undefined && gNum >= 4 && gNum <= 12;
}

export function getEnglishStatusLabel(category: ParticipantStatusCategory): string {
  switch (category) {
    case 'MONK':
      return 'Monk';
    case 'BHIKKHUNI':
      return 'Bhikkhuni';
    case 'SAMANERA':
      return 'Novice';
    case 'MAECHI':
      return 'Maechi';
    case 'LAY_MALE':
      return 'Layman';
    case 'LAY_FEMALE':
      return 'Laywoman';
    default:
      return 'Participant';
  }
}

export function getVenueText(
  event: StudentEvent,
  config: EventSeatingConfig,
  isEn: boolean,
  customOverride?: string
): string {
  const override = (customOverride || '').trim();
  const raw = override || event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย';
  if (!isEn) return raw;
  // Preserve explicit custom English/mixed overrides as-is unless they are the default Thai MCU buildings
  if (override && !/[\u0E00-\u0E7F]/.test(override)) {
    return override;
  }
  if (raw.includes('วิปัสสนาธุระ') || raw.includes('สมเด็จพระพุฒาจารย์')) {
    return 'Vipassana Dhura Building (Somdej Phra Buddhacarya Building), MCU';
  }
  if (raw.includes('โพธิญาณมหาวิชชาลัย')) {
    return 'Bodhinyana Mahavijjalaya Building, MCU';
  }
  return raw;
}

export function getPeriodText(event: StudentEvent, isEn: boolean): string {
  if (!event.startDate) return '';
  if (!isEn) {
    const s = new Date(event.startDate).toLocaleDateString('th-TH');
    const e = event.endDate ? ` - ${new Date(event.endDate).toLocaleDateString('th-TH')}` : '';
    return `${s}${e}`;
  }
  const dStart = new Date(event.startDate);
  const s = dStart.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  if (!event.endDate) return s;
  const dEnd = new Date(event.endDate);
  const e = dEnd.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return `${s} - ${e}`;
}

function unwrapOuterParentheses(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith('(') || !trimmed.endsWith(')')) {
    return trimmed;
  }
  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth === 0 && i < trimmed.length - 1) {
      return trimmed;
    }
  }
  return depth === 0 ? trimmed.slice(1, -1).trim() : trimmed;
}

const ZONE_PREFIX_PATTERN =
  /^(?:โซน(?:ที่)?|zone)(?:\s*[A-Za-z0-9]+(?:-[A-Za-z0-9]+)?|\s+[^\s(\-:–—•|/]+)?(?=$|[\s(\-:–—•|/])(?:\s*[-:–—•|/]\s*|\s*)/i;

/**
 * Formats a SeatZone title for printed seating charts.
 * When `showZonePrefix` is false, strips leading zone labels such as "โซน A", "โซนที่ 1", or "Zone B"
 * and cleanly unwraps outer parentheses (e.g. "โซน A (ห้อง 1)" -> "ห้อง 1").
 */
export function formatZoneDisplayName(
  zone: Pick<SeatZone, 'name' | 'description'>,
  showZonePrefix: boolean
): string {
  const rawName = (zone.name || '').trim();
  if (showZonePrefix) return rawName;

  const stripped = rawName.replace(ZONE_PREFIX_PATTERN, '').trim();
  const unwrapped = unwrapOuterParentheses(stripped);
  if (unwrapped) return unwrapped;

  const desc = (zone.description || '').trim();
  if (desc && !/^แถวผังที่นั่งโซน\s/i.test(desc)) {
    return desc;
  }
  return '';
}

export function computeSeatMapStats(
  zones: SeatZone[],
  disabledSet: Set<string>,
  registrations: EventRegistration[]
): SeatMapStats {
  let totalSlots = 0;
  const validGridSeats = new Set<string>();
  zones.forEach((z) => {
    totalSlots += z.rows * z.cols;
    for (let r = 0; r < z.rows; r++) {
      for (let c = 0; c < z.cols; c++) {
        validGridSeats.add(formatSeatCode(z, r, c).toUpperCase());
      }
    }
  });

  const activeDisabledSet = new Set(
    Array.from(disabledSet).filter((s) => validGridSeats.has(s))
  );
  const activeCapacity = totalSlots - activeDisabledSet.size;
  const assignedCount = registrations.filter((r) => Boolean(r.seatNumber)).length;
  const checkedInCount = registrations.filter((r) => Boolean(r.seatNumber && r.seatCheckinAt)).length;
  const occupiedActiveSeats = new Set<string>();

  const statusCounts: Record<ParticipantStatusCategory, number> = {
    MONK: 0,
    BHIKKHUNI: 0,
    SAMANERA: 0,
    MAECHI: 0,
    LAY_MALE: 0,
    LAY_FEMALE: 0,
    UNKNOWN: 0,
  };

  registrations.forEach((r) => {
    if (r.seatNumber) {
      const cat = detectParticipantStatus(r.studentName, r.role).category;
      statusCounts[cat] = (statusCounts[cat] || 0) + 1;
      const normSeat = normalizeSeatCode(r.seatNumber).toUpperCase();
      if (validGridSeats.has(normSeat) && !activeDisabledSet.has(normSeat)) {
        occupiedActiveSeats.add(normSeat);
      }
    }
  });

  const vacantCount = Math.max(0, activeCapacity - occupiedActiveSeats.size);

  return {
    totalSlots,
    activeCapacity,
    assignedCount,
    checkedInCount,
    vacantCount,
    disabledCount: activeDisabledSet.size,
    statusCounts,
  };
}

export function buildZonePrintPages(
  displayedZones: SeatZone[],
  disabledSet: Set<string>,
  sideFilter: PrintSideFilter,
  seatOccupantMap: Map<string, EventRegistration>,
  effectiveRowsPerPage: number
): ZonePrintPageItem[] {
  const pages: ZonePrintPageItem[] = [];

  displayedZones.forEach((zone) => {
    const sections = getZoneColumnSections(zone, disabledSet);
    const canSplit = sections.hasAisle || sections.section2Cols.length > 0;

    const slices: Array<{
      sideKey: 'FULL' | 'SEC1' | 'SEC2';
      sideBadge: string;
      colRangeLabel: string;
      colIndices: number[];
    }> = [];

    if (!canSplit || sideFilter === 'FULL') {
      slices.push({
        sideKey: 'FULL',
        sideBadge: '',
        colRangeLabel: `คอลัมน์ 01 - ${zone.cols < 10 ? `0${zone.cols}` : zone.cols}`,
        colIndices: Array.from({ length: zone.cols }, (_, i) => i),
      });
    } else if (sideFilter === 'SEC1') {
      slices.push({
        sideKey: 'SEC1',
        sideBadge: 'ฝั่ง I (ฝั่งซ้าย)',
        colRangeLabel: sections.section1Label,
        colIndices: sections.section1Cols,
      });
    } else if (sideFilter === 'SEC2') {
      if (sections.section2Cols.length > 0) {
        slices.push({
          sideKey: 'SEC2',
          sideBadge: 'ฝั่ง II (ฝั่งขวา)',
          colRangeLabel: sections.section2Label,
          colIndices: sections.section2Cols,
        });
      }
    } else if (sideFilter === 'SPLIT_PAGES') {
      slices.push({
        sideKey: 'SEC1',
        sideBadge: 'ฝั่ง I (ฝั่งซ้าย)',
        colRangeLabel: sections.section1Label,
        colIndices: sections.section1Cols,
      });
      if (sections.section2Cols.length > 0) {
        slices.push({
          sideKey: 'SEC2',
          sideBadge: 'ฝั่ง II (ฝั่งขวา)',
          colRangeLabel: sections.section2Label,
          colIndices: sections.section2Cols,
        });
      }
    }

    slices.forEach((slice) => {
      let sideCapacity = 0;
      let sideOccupants = 0;
      let sideCheckedIn = 0;

      for (let r = 0; r < zone.rows; r++) {
        for (const c of slice.colIndices) {
          const code = formatSeatCode(zone, r, c).toUpperCase();
          if (!disabledSet.has(code)) {
            sideCapacity++;
            const occ = seatOccupantMap.get(code);
            if (occ) {
              sideOccupants++;
              if (occ.seatCheckinAt) sideCheckedIn++;
            }
          }
        }
      }

      const rowChunks = chunkRowIndices(zone.rows, effectiveRowsPerPage);
      rowChunks.forEach((rowIndices, pIdx) => {
        pages.push({
          pageId: `seatmap-zone-page-${zone.id}-${slice.sideKey}-p${pIdx + 1}`,
          zone,
          sideKey: slice.sideKey,
          sideBadge: slice.sideBadge,
          colRangeLabel: slice.colRangeLabel,
          colIndices: slice.colIndices,
          rowIndices,
          pageIndexInSide: pIdx,
          totalPagesInSide: rowChunks.length,
          sideCapacity,
          sideOccupants,
          sideCheckedIn,
        });
      });
    });
  });

  return pages;
}

export function buildGroupRosterList(
  registrations: EventRegistration[],
  rosterGroupFilterSeated: boolean,
  groupAssignments?: NonNullable<StudentEvent['meditationConfig']>['groupAssignments']
): GroupRosterItem[] {
  const groupMap = new Map<string, GroupRosterItem>();

  const getGroupInfo = (r: EventRegistration) => {
    let gNum = r.groupNumber;
    if (!gNum && r.groupSpecificCode) {
      const match = r.groupSpecificCode.match(/^[A-Za-z]+0*(\d+)/);
      if (match) gNum = parseInt(match[1], 10);
    }
    const groupId = gNum !== undefined ? String(gNum) : r.groupName || 'OTHER';

    const configAssignment = groupAssignments?.[groupId];
    const groupName =
      configAssignment?.groupName || (gNum ? `กลุ่มที่ ${gNum}` : r.groupName || 'ไม่ระบุกลุ่ม');

    return { groupId, gNum, groupName };
  };

  registrations.forEach((r) => {
    if (rosterGroupFilterSeated && !r.seatNumber) return;

    const { groupId, gNum, groupName } = getGroupInfo(r);
    if (!groupMap.has(groupId)) {
      groupMap.set(groupId, {
        groupId,
        groupNumber: gNum,
        groupName,
        registrations: [],
      });
    }
    groupMap.get(groupId)!.registrations.push(r);
  });

  const groups = Array.from(groupMap.values()).sort((a, b) => {
    if (a.groupNumber !== undefined && b.groupNumber !== undefined) {
      return a.groupNumber - b.groupNumber;
    }
    if (a.groupNumber !== undefined) return -1;
    if (b.groupNumber !== undefined) return 1;
    return a.groupName.localeCompare(b.groupName, 'th', { numeric: true });
  });

  groups.forEach((g) => {
    g.registrations.sort((a, b) => {
      const codeA = a.groupSpecificCode || '';
      const codeB = b.groupSpecificCode || '';
      if (codeA && codeB) {
        return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
      }
      if (codeA) return -1;
      if (codeB) return 1;
      const seatA = a.seatNumber || '';
      const seatB = b.seatNumber || '';
      if (seatA && seatB) {
        return seatA.localeCompare(seatB, undefined, { numeric: true, sensitivity: 'base' });
      }
      if (seatA) return -1;
      if (seatB) return 1;
      return (a.studentName || '').localeCompare(b.studentName || '', 'th');
    });
  });

  return groups;
}

export function getEffectiveAdvisor(
  event: StudentEvent,
  groupAdvisorOverrides: Record<string, string>,
  groupId: string,
  groupNumber?: number
): { defaultAdvisor: string; effectiveAdvisor: string } {
  const assignment = event.meditationConfig?.groupAssignments?.[groupId];
  let defaultAdvisor = '';
  if (assignment?.advisors && assignment.advisors.length > 0) {
    defaultAdvisor = assignment.advisors.join(' / ');
  } else {
    const legacyGroups = event.meditationConfig?.groups;
    if (Array.isArray(legacyGroups)) {
      const lg = legacyGroups.find(
        (g) => g.groupNumber === groupNumber || String(g.id) === groupId
      );
      if (lg?.advisors && lg.advisors.length > 0) defaultAdvisor = lg.advisors.join(' / ');
      else if (lg?.advisorName) defaultAdvisor = lg.advisorName;
      else if (lg?.advisor) defaultAdvisor = lg.advisor;
    }
  }
  const override = groupAdvisorOverrides[groupId];
  const effectiveAdvisor = override !== undefined ? override : defaultAdvisor;
  return { defaultAdvisor, effectiveAdvisor };
}

export async function exportSeatMapToPng(params: {
  printMode: PrintMode;
  eventTitle: string;
  zonePrintPages: ZonePrintPageItem[];
  displayedGroupRosters: GroupRosterItem[];
  showZonePrefix?: boolean;
  zoneTitleOverrides?: Record<string, string>;
  onProgress: (msg: string) => void;
}): Promise<void> {
  const {
    printMode,
    eventTitle,
    zonePrintPages,
    displayedGroupRosters,
    showZonePrefix = true,
    zoneTitleOverrides,
    onProgress,
  } = params;
  const cleanEventTitle = eventTitle.replace(/[\/\\:*?"<>|]/g, '_').slice(0, 40);
  const today = new Date().toISOString().slice(0, 10);

  const captureAndDownload = async (el: HTMLElement, filename: string) => {
    const origBorder = el.style.border;
    const origShadow = el.style.boxShadow;
    const origRadius = el.style.borderRadius;
    el.style.border = 'none';
    el.style.boxShadow = 'none';
    el.style.borderRadius = '0';

    let canvas: HTMLCanvasElement;
    try {
      canvas = await captureElementToCanvas(el, {
        scale: 2,
        backgroundColor: '#ffffff',
      });
    } finally {
      el.style.border = origBorder;
      el.style.boxShadow = origShadow;
      el.style.borderRadius = origRadius;
    }

    const imgData = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = imgData;
    link.download = filename;
    link.click();
  };

  if (printMode === 'ALL_ZONES_OVERVIEW') {
    const el = document.getElementById('seatmap-all-zones-view');
    if (!el) throw new Error('ไม่พบองค์ประกอบผังที่นั่งรวม');
    onProgress('กำลังบันทึกภาพผังรวมทุกโซน...');
    await captureAndDownload(el, `ผังที่นั่งรวมทุกโซน_${cleanEventTitle}_${today}.png`);
  } else if (printMode === 'BY_ZONE') {
    for (let i = 0; i < zonePrintPages.length; i++) {
      const pg = zonePrintPages[i];
      const overrideTitle = zoneTitleOverrides?.[pg.zone.id]?.trim();
      const zoneTitle =
        overrideTitle || formatZoneDisplayName(pg.zone, showZonePrefix) || pg.zone.name;
      const sideSuffix =
        pg.sideKey === 'SEC1' ? '_ฝั่งI' : pg.sideKey === 'SEC2' ? '_ฝั่งII' : '';
      const pageSuffix = pg.totalPagesInSide > 1 ? `_หน้า${pg.pageIndexInSide + 1}` : '';
      onProgress(
        `กำลังบันทึกภาพ ${zoneTitle}${pg.sideBadge ? ` (${pg.sideBadge})` : ''}${
          pg.totalPagesInSide > 1 ? ` หน้า ${pg.pageIndexInSide + 1}/${pg.totalPagesInSide}` : ''
        } (${i + 1}/${zonePrintPages.length})...`
      );
      const el = document.getElementById(pg.pageId);
      if (el) {
        await captureAndDownload(
          el,
          `ผังที่นั่ง_${zoneTitle.replace(/[\/\\:*?"<>|\s]/g, '_')}${sideSuffix}${pageSuffix}_${today}.png`
        );
        if (zonePrintPages.length > 1) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }
  } else if (printMode === 'ROSTER_TABLE') {
    const el = document.getElementById('seatmap-roster-table-view');
    if (!el) throw new Error('ไม่พบองค์ประกอบตารางรายชื่อ');
    onProgress('กำลังบันทึกภาพบัญชีรายชื่อ...');
    await captureAndDownload(el, `บัญชีรายชื่อเรียงตามที่นั่ง_${cleanEventTitle}_${today}.png`);
  } else if (printMode === 'ROSTER_BY_GROUP') {
    for (let i = 0; i < displayedGroupRosters.length; i++) {
      const g = displayedGroupRosters[i];
      onProgress(`กำลังบันทึกภาพ ${g.groupName} (${i + 1}/${displayedGroupRosters.length})...`);
      const el = document.getElementById(`seatmap-group-page-${g.groupId}`);
      if (el) {
        await captureAndDownload(
          el,
          `บัญชีรายชื่อ_${g.groupName.replace(/[\/\\:*?"<>|\s]/g, '_')}_${cleanEventTitle}_${today}.png`
        );
        if (displayedGroupRosters.length > 1) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }
  }
}
