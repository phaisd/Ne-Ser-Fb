export type BadgeLayoutMode =
  | 'NINE_3X3_PER_PAGE'
  | 'TWELVE_4X3_PER_PAGE'
  | 'TWELVE_3X4_PER_PAGE'
  | 'EIGHT_PER_PAGE'
  | 'SIX_PER_PAGE'
  | 'FOUR_PER_PAGE'
  | 'TEN_PER_PAGE';

export type BadgeOrientation = 'VERTICAL' | 'HORIZONTAL';
export type BadgeHolderMode = 'PLASTIC_SLEEVE' | 'DIRECT_PUNCH';
export type BadgePrintSideMode = 'FRONT' | 'BACK_MIRROR' | 'DUPLEX_BOTH';
export type BadgePresetId = 'SLEEVE_DUPLEX' | 'PUNCH_DUPLEX' | 'SINGLE_FRONT';
export type BadgeDuplexBackStyle = 'NO_QR_TEXT' | 'SAME_AS_FRONT' | 'WITH_QR';
export type BadgeColorTheme = 'GOLD' | 'PURPLE' | 'NAVY' | 'CRIMSON' | 'CLASSIC_BLACK';
export type BadgeFrameColor =
  | 'EMERALD'
  | 'THEME'
  | 'GOLD'
  | 'PURPLE'
  | 'NAVY'
  | 'CRIMSON'
  | 'CLASSIC_BLACK';
export type BadgeFontSize = 'SMALL' | 'MEDIUM' | 'LARGE' | 'XLARGE' | 'XXLARGE';
export type QrScaleMode = '1X' | '1.5X' | '2X' | '2.5X';

export interface BadgeFrameColorOption {
  value: BadgeFrameColor;
  labelTh: string;
  swatchClass: string;
}

export const BADGE_FRAME_COLOR_OPTIONS: readonly BadgeFrameColorOption[] = [
  { value: 'EMERALD', labelTh: '🟢 สีเขียว (แบบในภาพ)', swatchClass: 'bg-emerald-500' },
  { value: 'THEME', labelTh: '🎨 ตามสีธีมป้าย', swatchClass: 'bg-gradient-to-tr from-amber-500 via-purple-600 to-blue-600' },
  { value: 'GOLD', labelTh: '🟡 เหลืองทอง', swatchClass: 'bg-amber-500' },
  { value: 'PURPLE', labelTh: '🟣 ม่วง มจร', swatchClass: 'bg-purple-600' },
  { value: 'NAVY', labelTh: '🔵 น้ำเงินกรมท่า', swatchClass: 'bg-blue-700' },
  { value: 'CRIMSON', labelTh: '🔴 แดงเลือดหมู', swatchClass: 'bg-rose-600' },
  { value: 'CLASSIC_BLACK', labelTh: '⚫ ดำคลาสสิก', swatchClass: 'bg-slate-900' },
] as const;

export const VALID_BADGE_FRAME_COLORS: ReadonlySet<BadgeFrameColor> = new Set(
  BADGE_FRAME_COLOR_OPTIONS.map((o) => o.value)
);

/**
 * Resolves the Tailwind border color class for the optional solid inner decorative frame.
 * When `frameColor === 'THEME'`, it automatically tracks the active badge `colorTheme`.
 */
export function getBadgeInnerFrameBorderClass(
  frameColor: BadgeFrameColor,
  colorTheme: BadgeColorTheme
): string {
  const effectiveColor = frameColor === 'THEME' ? colorTheme : frameColor;
  switch (effectiveColor) {
    case 'GOLD':
      return 'border-amber-500';
    case 'PURPLE':
      return 'border-purple-600';
    case 'NAVY':
      return 'border-blue-700';
    case 'CRIMSON':
      return 'border-rose-600';
    case 'CLASSIC_BLACK':
      return 'border-slate-900';
    case 'EMERALD':
    default:
      return 'border-emerald-500';
  }
}

export interface BadgeHolderSpec {
  mode: BadgeHolderMode;
  reservePunchArea: boolean;
  topClearanceMm: number;
  labelTh: string;
}

/**
 * Returns physical mounting specs for plastic badge sleeve vs direct card slot punching.
 */
export function getBadgeHolderSpec(mode: BadgeHolderMode): BadgeHolderSpec {
  if (mode === 'DIRECT_PUNCH') {
    return {
      mode: 'DIRECT_PUNCH',
      reservePunchArea: true,
      topClearanceMm: 11,
      labelTh: 'เจาะรูที่บัตร',
    };
  }
  return {
    mode: 'PLASTIC_SLEEVE',
    reservePunchArea: false,
    topClearanceMm: 3,
    labelTh: 'ใส่ซองพลาสติก',
  };
}

export interface BadgePresetConfig {
  layoutMode: BadgeLayoutMode;
  orientation: BadgeOrientation;
  holderMode: BadgeHolderMode;
  printSideMode: BadgePrintSideMode;
  duplexBackStyle: BadgeDuplexBackStyle;
  showQrCode: boolean;
  showStudentName: boolean;
}

/**
 * Returns 1-click preset settings for the 3 most common badge printing workflows.
 */
export function getBadgePresetConfig(presetId: BadgePresetId): BadgePresetConfig {
  switch (presetId) {
    case 'PUNCH_DUPLEX':
      return {
        layoutMode: 'NINE_3X3_PER_PAGE',
        orientation: 'VERTICAL',
        holderMode: 'DIRECT_PUNCH',
        printSideMode: 'DUPLEX_BOTH',
        duplexBackStyle: 'NO_QR_TEXT',
        showQrCode: true,
        showStudentName: true,
      };
    case 'SINGLE_FRONT':
      return {
        layoutMode: 'NINE_3X3_PER_PAGE',
        orientation: 'VERTICAL',
        holderMode: 'PLASTIC_SLEEVE',
        printSideMode: 'FRONT',
        duplexBackStyle: 'NO_QR_TEXT',
        showQrCode: true,
        showStudentName: true,
      };
    case 'SLEEVE_DUPLEX':
    default:
      return {
        layoutMode: 'NINE_3X3_PER_PAGE',
        orientation: 'VERTICAL',
        holderMode: 'PLASTIC_SLEEVE',
        printSideMode: 'DUPLEX_BOTH',
        duplexBackStyle: 'NO_QR_TEXT',
        showQrCode: true,
        showStudentName: true,
      };
  }
}

/**
 * Compact badge layout summary chip label (e.g. "9/หน้า", "12/หน้า").
 */
export function getBadgeLayoutShortLabel(layoutMode: BadgeLayoutMode): string {
  return `${getBadgeGridLayout(layoutMode).badgesPerPage}/หน้า`;
}

export interface BadgeThemeStyles {
  headerOrg: string;
  headerUniv: string;
  headerProject: string;
  headerBorder: string;
  groupPill: string;
  degreeText: string;
  majorText: string;
  participantCode: string;
  participantName: string;
  qrBorder: string;
  footerBorder: string;
  footerLabel: string;
  footerIndex: string;
}

export interface BadgeFontScale {
  headerOrg: string;
  headerUniv: string;
  headerProject: string;
  groupPill: string;
  degree: string;
  major: string;
  code: string;
  name: string;
  footer: string;
}

export interface BadgeNoQrCustomSettings {
  degreeScale: number; // e.g. 1.0, 1.5, 2.0, 2.5
  majorScale: number;  // e.g. 1.0, 1.5, 2.0, 2.5
  groupScale: number;  // e.g. 1.0, 1.5, 2.0, 2.5
  codeScale: number;   // e.g. 1.5, 2.0, 2.5, 3.0
  nameScale: number;   // e.g. 0.8, 1.0, 1.25, 1.5
  lineGap: number;     // px spacing between lines (2, 4, 6, 8, 10, 14)
  groupCodeInline: boolean; // Place groupSpecificCode right after the group pill on the same row
}

export const DEFAULT_NO_QR_SETTINGS: BadgeNoQrCustomSettings = {
  degreeScale: 2.0,
  majorScale: 2.0,
  groupScale: 2.0,
  codeScale: 2.5,
  nameScale: 1.0,
  lineGap: 6,
  groupCodeInline: false,
};

/**
 * Typography scaling configuration for badge header & body across 5 size tiers.
 */
export function getBadgeFontScale(fontSize: BadgeFontSize): BadgeFontScale {
  switch (fontSize) {
    case 'XXLARGE':
      return {
        headerOrg: 'text-[14.5px] sm:text-[16.5px]',
        headerUniv: 'text-[10px] sm:text-[11px]',
        headerProject: 'text-[11.5px] sm:text-[13px]',
        groupPill: 'text-[12.5px] sm:text-[14px] px-3 py-0.5',
        degree: 'text-[13.5px] sm:text-[15px] font-extrabold',
        major: 'text-[10.5px] sm:text-[12px]',
        code: 'text-[15px] sm:text-[17px]',
        name: 'text-[14.5px] sm:text-[16px]',
        footer: 'text-[10px] sm:text-[11px]',
      };
    case 'XLARGE':
      return {
        headerOrg: 'text-[12.5px] sm:text-[14px]',
        headerUniv: 'text-[9.5px] sm:text-[10.5px]',
        headerProject: 'text-[10.5px] sm:text-[12px]',
        groupPill: 'text-[12px] sm:text-[13px] px-2.5 py-0.5',
        degree: 'text-[12.5px] sm:text-[14px] font-extrabold',
        major: 'text-[9.5px] sm:text-[11px]',
        code: 'text-[14px] sm:text-[15.5px]',
        name: 'text-[13.5px] sm:text-[15px]',
        footer: 'text-[9.5px] sm:text-[10.5px]',
      };
    case 'LARGE':
      return {
        headerOrg: 'text-[11px] sm:text-[12px]',
        headerUniv: 'text-[8.5px] sm:text-[9.5px]',
        headerProject: 'text-[9.5px] sm:text-[10.5px]',
        groupPill: 'text-[11px] sm:text-[12px] px-2.5 py-0.5',
        degree: 'text-[11.5px] sm:text-[12.5px] font-extrabold',
        major: 'text-[8.5px] sm:text-[9.5px]',
        code: 'text-[13px] sm:text-[14.5px]',
        name: 'text-[12px] sm:text-[13.5px]',
        footer: 'text-[9px] sm:text-[9.5px]',
      };
    case 'SMALL':
      return {
        headerOrg: 'text-[8.5px] sm:text-[9px]',
        headerUniv: 'text-[7px] sm:text-[7.5px]',
        headerProject: 'text-[7.5px] sm:text-[8px]',
        groupPill: 'text-[9.5px] sm:text-[10px] px-2 py-0.5',
        degree: 'text-[9.5px] sm:text-[10.5px] font-bold',
        major: 'text-[7px] sm:text-[7.5px]',
        code: 'text-[11px] sm:text-[12px]',
        name: 'text-[10.5px] sm:text-[11px]',
        footer: 'text-[7.5px] sm:text-[8px]',
      };
    case 'MEDIUM':
    default:
      return {
        headerOrg: 'text-[9.5px] sm:text-[10px]',
        headerUniv: 'text-[8px] sm:text-[8.5px]',
        headerProject: 'text-[8.5px] sm:text-[9.2px]',
        groupPill: 'text-[10px] sm:text-[11px] px-2.5 py-0.5',
        degree: 'text-[10.5px] sm:text-[11.5px] font-extrabold',
        major: 'text-[8px] sm:text-[8.5px]',
        code: 'text-[12px] sm:text-[13px]',
        name: 'text-[11.5px] sm:text-[12.5px]',
        footer: 'text-[8px] sm:text-[8.5px]',
      };
  }
}

/**
 * Detect if practitioner is in an English or International program/group.
 */
export function isPractitionerEnglish(reg: {
  groupNumber?: number;
  groupName?: string;
  programType?: string;
  groupSpecificCode?: string;
  studentCode?: string;
  major?: string;
  studentName?: string;
}): boolean {
  const pt = String(reg.programType || '').toUpperCase();
  if (pt === 'ENGLISH' || pt === 'INTER' || pt.includes('ENG') || pt.includes('INTER')) return true;
  if (pt === 'THAI' || pt === 'ไทย') {
    const gName = String(reg.groupName || '').toLowerCase();
    if (gName.includes('english') || gName.includes('inter') || gName.includes('อังกฤษ')) {
      return true;
    }
    return false;
  }

  if (reg.groupSpecificCode && (/^[A-Z]?\d*E/i.test(reg.groupSpecificCode) || /^I/i.test(reg.groupSpecificCode))) {
    return true;
  }

  const gName = String(reg.groupName || '').toLowerCase();
  if (gName.includes('english') || gName.includes('inter') || gName.includes('อังกฤษ')) {
    return true;
  }

  const m = String(reg.major || '').toLowerCase();
  if (m.includes('buddhist studies') || m.includes('international') || m.includes('english') || m.includes('inter')) {
    return true;
  }

  const gNum = reg.groupNumber || (reg.groupName ? parseInt(reg.groupName.replace(/\D/g, ''), 10) : undefined);
  if (gNum && gNum >= 4 && gNum <= 12) {
    return true;
  }

  const name = String(reg.studentName || '').trim();
  if (name && !/[\u0E00-\u0E7F]/.test(name) && /[a-zA-Z]/.test(name)) {
    return true;
  }

  return false;
}

/**
 * Format group label (e.g. Group 4 vs กลุ่ม 4)
 */
export function formatBadgeGroupLabel(gNum: number | string | undefined, isEnglish: boolean): string {
  const numStr = gNum ? String(gNum) : '-';
  return isEnglish ? `Group ${numStr}` : `กลุ่ม ${numStr}`;
}

/**
 * Format degree level (e.g. Bachelor of Arts vs ปริญญาตรี)
 */
export function formatBadgeDegree(degree: string | undefined, isEnglish: boolean): string {
  if (!isEnglish) {
    return degree || 'ปริญญาตรี';
  }
  const d = String(degree || '').toLowerCase();
  if (d.includes('โท') || d.includes('master')) {
    return 'Master of Arts';
  }
  if (d.includes('เอก') || d.includes('doctor') || d.includes('ph.d')) {
    return 'Doctor of Philosophy';
  }
  return 'Bachelor of Arts';
}

/**
 * Format footer location text (e.g. Meditation Venue vs สถานที่ปฏิบัติ)
 * Supports explicit line breaks using \n, literal \n, or |
 */
export function formatBadgeFooterLocation(locationText: string | undefined, isEnglish: boolean): string {
  const text = (locationText || '').replace(/\\n|\|/g, '\n').trim();
  if (!isEnglish) {
    return text || 'สถานที่ปฏิบัติ';
  }
  if (!text || text === 'สถานที่ปฏิบัติ') {
    return 'Meditation Venue';
  }
  if (text === 'ศาลาปฏิบัติธรรม') return 'Meditation Hall';
  if (text.includes('หอประชุม')) return 'Main Assembly Hall';
  if (text.includes('ห้อง 1') || text.includes('ห้อง1')) return 'Meditation Hall 1';
  if (text.includes('ห้อง 2') || text.includes('ห้อง2')) return 'Meditation Hall 2';
  if (text.startsWith('สถานที่ปฏิบัติ')) {
    return text.replace(/^สถานที่ปฏิบัติ\s*:?\s*/, 'Meditation Venue:\n');
  }
  return text;
}

/**
 * Binds year/edition/batch keywords to their trailing number using a non-breaking space (\u00A0)
 * so browsers never orphan a lonely year/number (e.g. "๒๕๖๙") on a second line.
 */
export function bindNonBreakingYearPhrases(text: string): string {
  return text
    .replace(/(ปีการศึกษา|ประจำปีการศึกษา|ประจำปี|ปี|พ\.ศ\.|ค\.ศ\.|รุ่นที่|รุ่น|ครั้งที่)\s+([0-9๐-๙]+)/g, '$1\u00A0$2')
    .replace(/\b(Year|Practice|Meditation|Batch|Edition|No\.)\s+(\d+)/gi, '$1\u00A0$2');
}

/**
 * Formats the badge header project title for Thai/English cards:
 * - Uses admin custom text when provided (supports `|` or `\n` for manual 2-line breaks)
 * - Falls back to the localized default project title when blank
 * - Applies non-breaking spaces to year/edition tokens to prevent awkward orphan wrapping
 */
export function formatBadgeProjectTitle(params: {
  customTitle?: string;
  isEnglish: boolean;
  eventYearTh: string;
  eventAcademicYear?: string;
  variant?: 'VERTICAL' | 'HORIZONTAL';
}): string {
  const { customTitle, isEnglish, eventYearTh, eventAcademicYear, variant = 'VERTICAL' } = params;
  const normalizedCustom = (customTitle || '')
    .replace(/\\n|\|/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && idx < arr.length - 1))
    .join('\n')
    .trim();

  const defaultThai = `โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปี ${eventYearTh}`;
  const defaultEnglish =
    variant === 'HORIZONTAL'
      ? 'Annual Vipassana Meditation'
      : `Annual Vipassana Practice ${eventAcademicYear || '2026'}`;

  if (!normalizedCustom) {
    return bindNonBreakingYearPhrases(isEnglish ? defaultEnglish : defaultThai);
  }

  // If custom text exactly matches the standard Thai title, still localize English cards automatically
  if (isEnglish && normalizedCustom.replace(/\s+/g, ' ') === defaultThai.replace(/\s+/g, ' ')) {
    return bindNonBreakingYearPhrases(defaultEnglish);
  }

  return bindNonBreakingYearPhrases(normalizedCustom);
}

/**
 * Exact A4 portrait physical & canvas dimensions (210mm x 297mm -> 794px x 1123px at 96 DPI).
 * Both screen/PDF capture and @media print use identical 4-edge symmetrical margins (7mm)
 * and grid gaps (2.65mm / 10px) so Front (With QR) and Back (No QR) frames align with 0mm
 * geometric drift across Top, Bottom, Left, and Right edges.
 */
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const A4_SHEET_WIDTH_PX = 794;
export const A4_SHEET_HEIGHT_PX = 1123;
export const A4_BADGE_MARGIN_MM = 7;
export const A4_BADGE_MARGIN_PX = Number(
  ((A4_BADGE_MARGIN_MM / A4_WIDTH_MM) * A4_SHEET_WIDTH_PX).toFixed(2)
);
export const A4_BADGE_GAP_MM = 2.65;
export const A4_BADGE_GAP_PX = 10;

export interface BadgeBackOffsetMm {
  /** Horizontal shift for BACK side in mm (+ moves right, - moves left) */
  xMm: number;
  /** Vertical shift for BACK side in mm (+ moves down, - moves up) */
  yMm: number;
}

export const DEFAULT_BACK_OFFSET_MM: BadgeBackOffsetMm = {
  xMm: 0,
  yMm: 0,
};

export const MAX_BACK_OFFSET_MM = 5;

/**
 * Clamps and snaps printer back-side calibration offsets to 0.5 mm increments within [-5, +5] mm.
 */
export function clampBadgeBackOffset(
  offset: Partial<BadgeBackOffsetMm> | null | undefined
): BadgeBackOffsetMm {
  const snap = (val: unknown): number => {
    const num = typeof val === 'number' && Number.isFinite(val) ? val : 0;
    const clamped = Math.max(-MAX_BACK_OFFSET_MM, Math.min(MAX_BACK_OFFSET_MM, num));
    const rounded = Math.round(clamped * 2) / 2;
    return Object.is(rounded, -0) ? 0 : rounded;
  };
  return {
    xMm: snap(offset?.xMm),
    yMm: snap(offset?.yMm),
  };
}

/**
 * Converts physical millimeters to exact A4 canvas pixels (794px = 210mm).
 */
export function mmToA4SheetPx(mm: number): number {
  const px = Number(((mm / A4_WIDTH_MM) * A4_SHEET_WIDTH_PX).toFixed(2));
  return Object.is(px, -0) ? 0 : px;
}

export interface BadgeSheetFrameMetrics {
  cols: number;
  rows: number;
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  gapMm: number;
  cardWidthMm: number;
  cardHeightMm: number;
}

/**
 * Computes exact physical millimeter dimensions of every badge cell on an A4 sheet.
 * Guaranteed 4-edge symmetrical: marginLeft === marginRight and marginTop === marginBottom.
 */
export function getBadgeSheetFrameMetrics(layoutMode: BadgeLayoutMode): BadgeSheetFrameMetrics {
  const { cols, rows } = getBadgeGridLayout(layoutMode);
  const margin = A4_BADGE_MARGIN_MM;
  const gap = A4_BADGE_GAP_MM;
  const cardWidthMm = Number(((A4_WIDTH_MM - 2 * margin - (cols - 1) * gap) / cols).toFixed(3));
  const cardHeightMm = Number(((A4_HEIGHT_MM - 2 * margin - (rows - 1) * gap) / rows).toFixed(3));

  return {
    cols,
    rows,
    marginTopMm: margin,
    marginBottomMm: margin,
    marginLeftMm: margin,
    marginRightMm: margin,
    gapMm: gap,
    cardWidthMm,
    cardHeightMm,
  };
}

export interface BadgeCropMarkPositionsMm {
  /** Exact X positions (mm from left edge of A4) for left/right edges of every badge column */
  xLinesMm: number[];
  /** Exact Y positions (mm from top edge of A4) for top/bottom edges of every badge row */
  yLinesMm: number[];
}

/**
 * Computes exact physical millimeter coordinates for guillotine crop marks in the 7mm A4 outer margins.
 */
export function getBadgeCropMarkPositionsMm(
  layoutMode: BadgeLayoutMode
): BadgeCropMarkPositionsMm {
  const { cols, rows, marginLeftMm, marginTopMm, gapMm, cardWidthMm, cardHeightMm } =
    getBadgeSheetFrameMetrics(layoutMode);

  const xLinesMm: number[] = [];
  for (let c = 0; c < cols; c++) {
    const left = marginLeftMm + c * (cardWidthMm + gapMm);
    xLinesMm.push(Number(left.toFixed(3)));
    xLinesMm.push(Number((left + cardWidthMm).toFixed(3)));
  }

  const yLinesMm: number[] = [];
  for (let r = 0; r < rows; r++) {
    const top = marginTopMm + r * (cardHeightMm + gapMm);
    yLinesMm.push(Number(top.toFixed(3)));
    yLinesMm.push(Number((top + cardHeightMm).toFixed(3)));
  }

  return { xLinesMm, yLinesMm };
}

export interface BadgeGridLayoutSpec {
  cols: number;
  rows: number;
  badgesPerPage: number;
  gridClass: string;
}

/**
 * Returns the exact symmetrical grid rows, columns, and Tailwind classes for each A4 badge layout.
 */
export function getBadgeGridLayout(layoutMode: BadgeLayoutMode): BadgeGridLayoutSpec {
  switch (layoutMode) {
    case 'NINE_3X3_PER_PAGE':
      return { cols: 3, rows: 3, badgesPerPage: 9, gridClass: 'grid-cols-3 grid-rows-3' };
    case 'TWELVE_4X3_PER_PAGE':
      return { cols: 4, rows: 3, badgesPerPage: 12, gridClass: 'grid-cols-4 grid-rows-3' };
    case 'TWELVE_3X4_PER_PAGE':
      return { cols: 3, rows: 4, badgesPerPage: 12, gridClass: 'grid-cols-3 grid-rows-4' };
    case 'FOUR_PER_PAGE':
      return { cols: 2, rows: 2, badgesPerPage: 4, gridClass: 'grid-cols-2 grid-rows-2' };
    case 'SIX_PER_PAGE':
      return { cols: 2, rows: 3, badgesPerPage: 6, gridClass: 'grid-cols-2 grid-rows-3' };
    case 'EIGHT_PER_PAGE':
      return { cols: 2, rows: 4, badgesPerPage: 8, gridClass: 'grid-cols-2 grid-rows-4' };
    case 'TEN_PER_PAGE':
      return { cols: 2, rows: 5, badgesPerPage: 10, gridClass: 'grid-cols-2 grid-rows-5' };
    default:
      return { cols: 3, rows: 3, badgesPerPage: 9, gridClass: 'grid-cols-3 grid-rows-3' };
  }
}

/**
 * Returns the number of columns per row for each A4 badge grid layout.
 */
export function getBadgeColumnsPerRow(layoutMode: BadgeLayoutMode): number {
  return getBadgeGridLayout(layoutMode).cols;
}

export interface BadgePageSlot<T> {
  item: T | null;
  originalIndex: number;
}

/**
 * Arranges a single A4 page's badges into grid slots for single-sided or duplex printing.
 * - FRONT: normal left-to-right order (e.g. 1-2-3 / 4-5-6 / 7-8-9)
 * - BACK_MIRROR: mirrors each row horizontally (e.g. 3-2-1 / 6-5-4 / 9-8-7), padding incomplete
 *   last rows with `null` spacers BEFORE reversing so every badge aligns directly behind its
 *   front-side counterpart when the A4 sheet is flipped along the long edge.
 */
export function buildBadgePageSlots<T>(
  pageItems: T[],
  pageStartIndex: number,
  cols: number,
  sideMode: BadgePrintSideMode
): BadgePageSlot<T>[] {
  if (sideMode !== 'BACK_MIRROR' || cols <= 1) {
    return pageItems.map((item, idx) => ({
      item,
      originalIndex: pageStartIndex + idx,
    }));
  }

  const slots: BadgePageSlot<T>[] = [];
  for (let rowStart = 0; rowStart < pageItems.length; rowStart += cols) {
    const rowSlice: BadgePageSlot<T>[] = [];
    for (let c = 0; c < cols; c++) {
      const idx = rowStart + c;
      if (idx < pageItems.length) {
        rowSlice.push({ item: pageItems[idx], originalIndex: pageStartIndex + idx });
      } else {
        rowSlice.push({ item: null, originalIndex: -1 });
      }
    }
    rowSlice.reverse();
    slots.push(...rowSlice);
  }
  return slots;
}

export interface PrintableBadgeSheet<T> {
  sheetKey: string;
  physicalSheetNumber: number; // 1-based physical A4 sheet number (Sheet 1, Sheet 2, ...)
  side: 'FRONT' | 'BACK';
  badgeCount: number;
  slots: BadgePageSlot<T>[];
}

/**
 * Builds the sequence of printable A4 sheets for single-sided or automatic duplex printing.
 * - FRONT: [Sheet 1 Front, Sheet 2 Front, ...]
 * - BACK_MIRROR: [Sheet 1 Back (mirrored), Sheet 2 Back (mirrored), ...]
 * - DUPLEX_BOTH: [Sheet 1 Front, Sheet 1 Back (mirrored), Sheet 2 Front, Sheet 2 Back (mirrored), ...]
 *   Ready for one-click automatic duplex printing with "Two-sided: Flip on long edge".
 */
export function buildPrintableBadgeSheets<T>(
  pages: T[][],
  badgesPerPage: number,
  cols: number,
  sideMode: BadgePrintSideMode
): PrintableBadgeSheet<T>[] {
  const sheets: PrintableBadgeSheet<T>[] = [];
  pages.forEach((pageItems, pageIdx) => {
    const startIndex = pageIdx * badgesPerPage;
    if (sideMode === 'DUPLEX_BOTH') {
      sheets.push({
        sheetKey: `sheet-${pageIdx}-front`,
        physicalSheetNumber: pageIdx + 1,
        side: 'FRONT',
        badgeCount: pageItems.length,
        slots: buildBadgePageSlots(pageItems, startIndex, cols, 'FRONT'),
      });
      sheets.push({
        sheetKey: `sheet-${pageIdx}-back`,
        physicalSheetNumber: pageIdx + 1,
        side: 'BACK',
        badgeCount: pageItems.length,
        slots: buildBadgePageSlots(pageItems, startIndex, cols, 'BACK_MIRROR'),
      });
    } else {
      sheets.push({
        sheetKey: `sheet-${pageIdx}-${sideMode.toLowerCase()}`,
        physicalSheetNumber: pageIdx + 1,
        side: sideMode === 'BACK_MIRROR' ? 'BACK' : 'FRONT',
        badgeCount: pageItems.length,
        slots: buildBadgePageSlots(pageItems, startIndex, cols, sideMode),
      });
    }
  });
  return sheets;
}

/**
 * Splits a badge search string into individual terms by comma, semicolon, or newline.
 * Enables quick multi-person reprint lookup such as "B6E05, T102, 6801401003" or "VC-04, MA-01".
 */
export function parseBadgeSearchTerms(rawQuery: string): string[] {
  if (!rawQuery || !rawQuery.trim()) return [];
  return rawQuery
    .split(/[,;\n\r]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Returns true if the participant matches ANY comma/newline-separated search term
 * across studentCode, groupSpecificCode, studentName, or seatNumber.
 */
export function matchesBadgeSearchQuery(
  reg: {
    studentCode?: string;
    groupSpecificCode?: string;
    studentName?: string;
    seatNumber?: string;
  },
  rawQuery: string
): boolean {
  const terms = parseBadgeSearchTerms(rawQuery);
  if (terms.length === 0) return true;

  const sCode = (reg.studentCode || '').trim().toLowerCase();
  const gCode = (reg.groupSpecificCode || '').trim().toLowerCase();
  const sName = (reg.studentName || '').trim().toLowerCase();
  const seat = (reg.seatNumber || '').trim().toLowerCase();
  const seatCompact = seat.replace(/[\s\-_]+/g, '');

  return terms.some((term) => {
    const termCompact = term.replace(/[\s\-_]+/g, '');
    return (
      (sCode && sCode.includes(term)) ||
      (gCode && gCode.includes(term)) ||
      (sName && sName.includes(term)) ||
      (seat && (seat.includes(term) || (termCompact.length >= 2 && seatCompact === termCompact)))
    );
  });
}

/**
 * Filters badge registrations for printing, supporting either:
 * 1. Cross-group custom reprint queue (showSelectedOnly=true with selectedIds), preserving selection order
 * 2. Group filter + multi-term search query (comma/newline separated)
 */
export function filterBadgesForPrint<
  T extends {
    id: string;
    groupNumber?: number;
    groupName?: string;
    studentCode?: string;
    groupSpecificCode?: string;
    studentName?: string;
    seatNumber?: string;
  },
>(
  registrations: T[],
  options: {
    selectedGroup: number | 'ALL';
    searchQuery: string;
    selectedIds?: string[];
    showSelectedOnly?: boolean;
  }
): T[] {
  const { selectedGroup, searchQuery, selectedIds = [], showSelectedOnly = false } = options;

  if (showSelectedOnly && selectedIds.length > 0) {
    const byId = new Map(registrations.map((r) => [r.id, r]));
    const picked: T[] = [];
    for (const id of selectedIds) {
      const found = byId.get(id);
      if (found) picked.push(found);
    }
    return picked;
  }

  return registrations.filter((r) => {
    if (selectedGroup !== 'ALL') {
      const gNum =
        r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : 0);
      if (gNum !== selectedGroup) return false;
    }
    return matchesBadgeSearchQuery(r, searchQuery);
  });
}


