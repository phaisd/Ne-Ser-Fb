import { describe, it, expect } from 'vitest';
import {
  isPractitionerEnglish,
  formatBadgeGroupLabel,
  formatBadgeDegree,
  formatBadgeFooterLocation,
  bindNonBreakingYearPhrases,
  formatBadgeProjectTitle,
  getBadgeHolderSpec,
  getBadgePresetConfig,
  getBadgeLayoutShortLabel,
  DEFAULT_NO_QR_SETTINGS,
  DEFAULT_BACK_OFFSET_MM,
  MAX_BACK_OFFSET_MM,
  A4_WIDTH_MM,
  A4_HEIGHT_MM,
  A4_SHEET_WIDTH_PX,
  A4_SHEET_HEIGHT_PX,
  A4_BADGE_MARGIN_MM,
  A4_BADGE_MARGIN_PX,
  A4_BADGE_GAP_MM,
  A4_BADGE_GAP_PX,
  clampBadgeBackOffset,
  mmToA4SheetPx,
  getBadgeSheetFrameMetrics,
  getBadgeCropMarkPositionsMm,
  getBadgeFontScale,
  getBadgeGridLayout,
  getBadgeColumnsPerRow,
  buildBadgePageSlots,
  buildPrintableBadgeSheets,
  parseBadgeSearchTerms,
  matchesBadgeSearchQuery,
  filterBadgesForPrint,
  BADGE_FRAME_COLOR_OPTIONS,
  VALID_BADGE_FRAME_COLORS,
  getBadgeInnerFrameBorderClass,
} from './types';

describe('Vipassana Badges Formatting Helpers', () => {
  describe('isPractitionerEnglish', () => {
    it('detects english program from groupSpecificCode with E (e.g. B4E13)', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 4,
          groupSpecificCode: 'B4E13',
          studentName: 'DHAMMANANDA',
        })
      ).toBe(true);
    });

    it('detects english program from groupName containing English or อังกฤษ', () => {
      expect(
        isPractitionerEnglish({
          groupName: 'Group 4 (English)',
          studentCode: '6601001',
        })
      ).toBe(true);
      expect(
        isPractitionerEnglish({
          groupName: 'กลุ่ม 4 (อังกฤษ)',
          studentCode: '6601001',
        })
      ).toBe(true);
    });

    it('detects english program from major Buddhist Studies', () => {
      expect(
        isPractitionerEnglish({
          major: 'Buddhist Studies',
        })
      ).toBe(true);
    });

    it('returns false for standard Thai group and name', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 1,
          groupName: 'กลุ่ม 1',
          studentName: 'พระสมชาย สุทฺธิญาโณ',
          major: 'พระพุทธศาสนา',
        })
      ).toBe(false);
    });

    it('detects Group 12 English program properly when specified as English', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 12,
          groupName: 'กลุ่ม 12',
          programType: 'ENGLISH',
          groupSpecificCode: 'B12E01',
          studentName: 'Khanon Barua Purna',
        })
      ).toBe(true);
    });

    it('returns false for Group 13 Thai program', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 13,
          groupName: 'กลุ่ม 13',
          programType: 'THAI',
          studentName: 'แม่ชีสุวีรา',
          major: 'วิปัสสนาภาวนา',
        })
      ).toBe(false);
    });
  });

  describe('formatBadgeGroupLabel', () => {
    it('formats Group in English and กลุ่ม in Thai', () => {
      expect(formatBadgeGroupLabel(4, true)).toBe('Group 4');
      expect(formatBadgeGroupLabel(4, false)).toBe('กลุ่ม 4');
      expect(formatBadgeGroupLabel(undefined, true)).toBe('Group -');
      expect(formatBadgeGroupLabel(undefined, false)).toBe('กลุ่ม -');
    });
  });

  describe('formatBadgeDegree', () => {
    it('formats Bachelor of Arts for English badges', () => {
      expect(formatBadgeDegree('ปริญญาตรี', true)).toBe('Bachelor of Arts');
      expect(formatBadgeDegree(undefined, true)).toBe('Bachelor of Arts');
      expect(formatBadgeDegree("Bachelor's Degree", true)).toBe('Bachelor of Arts');
    });

    it('formats Master and Doctor in English', () => {
      expect(formatBadgeDegree('ปริญญาโท', true)).toBe('Master of Arts');
      expect(formatBadgeDegree('ปริญญาเอก', true)).toBe('Doctor of Philosophy');
    });

    it('keeps Thai degree for Thai badges', () => {
      expect(formatBadgeDegree('ปริญญาตรี', false)).toBe('ปริญญาตรี');
      expect(formatBadgeDegree('ปริญญาโท', false)).toBe('ปริญญาโท');
    });
  });

  describe('formatBadgeFooterLocation', () => {
    it('translates default and common locations for English badges', () => {
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ', true)).toBe('Meditation Venue');
      expect(formatBadgeFooterLocation('', true)).toBe('Meditation Venue');
      expect(formatBadgeFooterLocation(undefined, true)).toBe('Meditation Venue');
      expect(formatBadgeFooterLocation('ศาลาปฏิบัติธรรม', true)).toBe('Meditation Hall');
      expect(formatBadgeFooterLocation('หอประชุม', true)).toBe('Main Assembly Hall');
      expect(formatBadgeFooterLocation('ห้อง 1', true)).toBe('Meditation Hall 1');
    });

    it('preserves custom English text', () => {
      expect(formatBadgeFooterLocation('Main Meditation Hall', true)).toBe('Main Meditation Hall');
    });

    it('preserves Thai text for Thai badges and supports newline characters', () => {
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ', false)).toBe('สถานที่ปฏิบัติ');
      expect(formatBadgeFooterLocation('ศาลา 1', false)).toBe('ศาลา 1');
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ\\nอาคารวิปัสสนาธุระ', false)).toBe('สถานที่ปฏิบัติ\nอาคารวิปัสสนาธุระ');
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ|อาคารวิปัสสนาธุระ', false)).toBe('สถานที่ปฏิบัติ\nอาคารวิปัสสนาธุระ');
    });
  });

  describe('formatBadgeProjectTitle & bindNonBreakingYearPhrases', () => {
    it('binds year/edition phrases with non-breaking spaces so trailing numbers never orphan', () => {
      expect(bindNonBreakingYearPhrases('โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปี ๒๕๖๙')).toBe(
        'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปี\u00A0๒๕๖๙'
      );
      expect(bindNonBreakingYearPhrases('โครงการอบรม รุ่นที่ 12 พ.ศ. 2569')).toBe(
        'โครงการอบรม รุ่นที่\u00A012 พ.ศ.\u00A02569'
      );
      expect(bindNonBreakingYearPhrases('Annual Vipassana Practice 2026')).toBe(
        'Annual Vipassana Practice\u00A02026'
      );
    });

    it('falls back to localized Thai/English defaults when customTitle is blank', () => {
      expect(
        formatBadgeProjectTitle({
          customTitle: '',
          isEnglish: false,
          eventYearTh: '๒๕๖๙',
        })
      ).toBe('โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปี\u00A0๒๕๖๙');

      expect(
        formatBadgeProjectTitle({
          customTitle: '   ',
          isEnglish: true,
          eventYearTh: '๒๕๖๙',
          eventAcademicYear: '2026',
          variant: 'VERTICAL',
        })
      ).toBe('Annual Vipassana Practice\u00A02026');

      expect(
        formatBadgeProjectTitle({
          customTitle: '',
          isEnglish: true,
          eventYearTh: '๒๕๖๙',
          variant: 'HORIZONTAL',
        })
      ).toBe('Annual Vipassana Meditation');
    });

    it('supports admin custom title with explicit | or \\n line breaks and NBSP binding', () => {
      expect(
        formatBadgeProjectTitle({
          customTitle: 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน | ประจำปีการศึกษา ๒๕๖๙',
          isEnglish: false,
          eventYearTh: '๒๕๖๙',
        })
      ).toBe('โครงการปฏิบัติวิปัสสนากัมมัฏฐาน\nประจำปีการศึกษา\u00A0๒๕๖๙');

      expect(
        formatBadgeProjectTitle({
          customTitle: 'Vipassana Retreat\\nYear 2026',
          isEnglish: true,
          eventYearTh: '๒๕๖๙',
        })
      ).toBe('Vipassana Retreat\nYear\u00A02026');
    });
  });

  describe('getBadgeHolderSpec (Plastic Sleeve vs Direct Punch)', () => {
    it('returns full-bleed sleeve spec without top punch area for PLASTIC_SLEEVE', () => {
      const spec = getBadgeHolderSpec('PLASTIC_SLEEVE');
      expect(spec.mode).toBe('PLASTIC_SLEEVE');
      expect(spec.reservePunchArea).toBe(false);
      expect(spec.topClearanceMm).toBe(3);
    });

    it('reserves ~11mm top clearance with lanyard slot guide for DIRECT_PUNCH', () => {
      const spec = getBadgeHolderSpec('DIRECT_PUNCH');
      expect(spec.mode).toBe('DIRECT_PUNCH');
      expect(spec.reservePunchArea).toBe(true);
      expect(spec.topClearanceMm).toBeGreaterThanOrEqual(10);
    });
  });

  describe('getBadgePresetConfig & getBadgeLayoutShortLabel', () => {
    it('returns complete 1-click preset configs for sleeve duplex, punch duplex, and single front', () => {
      const sleeve = getBadgePresetConfig('SLEEVE_DUPLEX');
      expect(sleeve.layoutMode).toBe('NINE_3X3_PER_PAGE');
      expect(sleeve.holderMode).toBe('PLASTIC_SLEEVE');
      expect(sleeve.printSideMode).toBe('DUPLEX_BOTH');
      expect(sleeve.duplexBackStyle).toBe('NO_QR_TEXT');

      const punch = getBadgePresetConfig('PUNCH_DUPLEX');
      expect(punch.holderMode).toBe('DIRECT_PUNCH');
      expect(punch.printSideMode).toBe('DUPLEX_BOTH');

      const single = getBadgePresetConfig('SINGLE_FRONT');
      expect(single.printSideMode).toBe('FRONT');
      expect(single.showQrCode).toBe(true);
    });

    it('formats concise layout short labels for the compact toolbar chip', () => {
      expect(getBadgeLayoutShortLabel('NINE_3X3_PER_PAGE')).toBe('9/หน้า');
      expect(getBadgeLayoutShortLabel('TWELVE_4X3_PER_PAGE')).toBe('12/หน้า');
      expect(getBadgeLayoutShortLabel('SIX_PER_PAGE')).toBe('6/หน้า');
    });
  });

  describe('DEFAULT_NO_QR_SETTINGS', () => {
    it('provides recommended font multipliers, spacing, and uniform stacked group/code default', () => {
      expect(DEFAULT_NO_QR_SETTINGS.degreeScale).toBe(2.0);
      expect(DEFAULT_NO_QR_SETTINGS.majorScale).toBe(2.0);
      expect(DEFAULT_NO_QR_SETTINGS.groupScale).toBe(2.0);
      expect(DEFAULT_NO_QR_SETTINGS.codeScale).toBe(2.5);
      expect(DEFAULT_NO_QR_SETTINGS.nameScale).toBe(1.0);
      expect(DEFAULT_NO_QR_SETTINGS.lineGap).toBe(6);
      expect(DEFAULT_NO_QR_SETTINGS.groupCodeInline).toBe(false);
    });
  });

  describe('getBadgeFontScale', () => {
    it('supports XLARGE and XXLARGE tiers larger than LARGE for headerOrg and body text', () => {
      const parseFirstPx = (cls: string) => {
        const m = cls.match(/text-\[(\d+(?:\.\d+)?)px\]/);
        return m ? parseFloat(m[1]) : 0;
      };

      const small = getBadgeFontScale('SMALL');
      const medium = getBadgeFontScale('MEDIUM');
      const large = getBadgeFontScale('LARGE');
      const xlarge = getBadgeFontScale('XLARGE');
      const xxlarge = getBadgeFontScale('XXLARGE');

      expect(parseFirstPx(small.headerOrg)).toBeLessThan(parseFirstPx(medium.headerOrg));
      expect(parseFirstPx(medium.headerOrg)).toBeLessThan(parseFirstPx(large.headerOrg));
      expect(parseFirstPx(large.headerOrg)).toBeLessThan(parseFirstPx(xlarge.headerOrg));
      expect(parseFirstPx(xlarge.headerOrg)).toBeLessThan(parseFirstPx(xxlarge.headerOrg));

      expect(parseFirstPx(large.name)).toBeLessThan(parseFirstPx(xlarge.name));
      expect(parseFirstPx(xlarge.name)).toBeLessThan(parseFirstPx(xxlarge.name));
    });
  });

  describe('Duplex Back-Side Mirror Ordering (buildBadgePageSlots)', () => {
    it('resolves exact column counts per layout mode', () => {
      expect(getBadgeColumnsPerRow('NINE_3X3_PER_PAGE')).toBe(3);
      expect(getBadgeColumnsPerRow('TWELVE_3X4_PER_PAGE')).toBe(3);
      expect(getBadgeColumnsPerRow('TWELVE_4X3_PER_PAGE')).toBe(4);
      expect(getBadgeColumnsPerRow('FOUR_PER_PAGE')).toBe(2);
      expect(getBadgeColumnsPerRow('SIX_PER_PAGE')).toBe(2);
      expect(getBadgeColumnsPerRow('EIGHT_PER_PAGE')).toBe(2);
      expect(getBadgeColumnsPerRow('TEN_PER_PAGE')).toBe(2);
    });

    it('mirrors a full 3x3 page horizontally [3,2,1 / 6,5,4 / 9,8,7] while preserving original badge numbers', () => {
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const front = buildBadgePageSlots(items, 0, 3, 'FRONT');
      const back = buildBadgePageSlots(items, 0, 3, 'BACK_MIRROR');

      expect(front.map((s) => s.item)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(back.map((s) => s.item)).toEqual([3, 2, 1, 6, 5, 4, 9, 8, 7]);
      // Original indices follow each badge so #001 stays #001 on both sides
      expect(back.map((s) => s.originalIndex)).toEqual([2, 1, 0, 5, 4, 3, 8, 7, 6]);
    });

    it('pads incomplete last rows with null spacers BEFORE mirroring so front and back still align exactly', () => {
      // 3-col page with 4 items: Front = [1,2,3 / 4,null,null] -> Back = [3,2,1 / null,null,4]
      const back3Col = buildBadgePageSlots([1, 2, 3, 4], 9, 3, 'BACK_MIRROR');
      expect(back3Col.map((s) => s.item)).toEqual([3, 2, 1, null, null, 4]);
      expect(back3Col[5].originalIndex).toBe(12); // pageStartIndex(9) + 3

      // 2-col page with 3 items: Front = [1,2 / 3,null] -> Back = [2,1 / null,3]
      const back2Col = buildBadgePageSlots(['A', 'B', 'C'], 0, 2, 'BACK_MIRROR');
      expect(back2Col.map((s) => s.item)).toEqual(['B', 'A', null, 'C']);

      // 4-col page with 6 items: Front = [1,2,3,4 / 5,6,null,null] -> Back = [4,3,2,1 / null,null,6,5]
      const back4Col = buildBadgePageSlots([1, 2, 3, 4, 5, 6], 0, 4, 'BACK_MIRROR');
      expect(back4Col.map((s) => s.item)).toEqual([4, 3, 2, 1, null, null, 6, 5]);
    });

    it('interleaves Front and mirrored Back sheets in DUPLEX_BOTH mode for auto-duplex printing', () => {
      // 2 physical A4 sheets (9 on sheet 1, 2 on sheet 2) -> 4 interleaved printable pages
      const pages = [
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
        [10, 11],
      ];
      const sheets = buildPrintableBadgeSheets(pages, 9, 3, 'DUPLEX_BOTH');

      expect(sheets).toHaveLength(4);
      // Page 1: Sheet 1 Front
      expect(sheets[0].physicalSheetNumber).toBe(1);
      expect(sheets[0].side).toBe('FRONT');
      expect(sheets[0].slots.map((s) => s.item)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      // Page 2: Sheet 1 Back (mirrored)
      expect(sheets[1].physicalSheetNumber).toBe(1);
      expect(sheets[1].side).toBe('BACK');
      expect(sheets[1].slots.map((s) => s.item)).toEqual([3, 2, 1, 6, 5, 4, 9, 8, 7]);
      // Page 3: Sheet 2 Front
      expect(sheets[2].physicalSheetNumber).toBe(2);
      expect(sheets[2].side).toBe('FRONT');
      expect(sheets[2].slots.map((s) => s.item)).toEqual([10, 11]);
      // Page 4: Sheet 2 Back (padded + mirrored so #10 aligns behind #10, #11 behind #11)
      expect(sheets[3].physicalSheetNumber).toBe(2);
      expect(sheets[3].side).toBe('BACK');
      expect(sheets[3].slots.map((s) => s.item)).toEqual([null, 11, 10]);
      expect(sheets[3].slots.map((s) => s.originalIndex)).toEqual([-1, 10, 9]);
    });

    it('locks exact A4 portrait aspect ratio and symmetrical grid rows/cols across all badge layouts', () => {
      // Exact A4 portrait ratio: 210 / 297 ≈ 0.70707
      const ratio = A4_SHEET_WIDTH_PX / A4_SHEET_HEIGHT_PX;
      expect(Math.abs(ratio - 210 / 297)).toBeLessThan(0.001);

      const modes = [
        'NINE_3X3_PER_PAGE',
        'TWELVE_4X3_PER_PAGE',
        'TWELVE_3X4_PER_PAGE',
        'FOUR_PER_PAGE',
        'SIX_PER_PAGE',
        'EIGHT_PER_PAGE',
        'TEN_PER_PAGE',
      ] as const;

      for (const mode of modes) {
        const spec = getBadgeGridLayout(mode);
        expect(spec.cols * spec.rows).toBe(spec.badgesPerPage);
        expect(spec.gridClass).toContain(`grid-cols-${spec.cols}`);
        expect(spec.gridClass).toContain(`grid-rows-${spec.rows}`);

        // Verify 4-edge symmetry (Top === Bottom === Left === Right) and exact A4 total coverage
        const metrics = getBadgeSheetFrameMetrics(mode);
        expect(metrics.marginTopMm).toBe(A4_BADGE_MARGIN_MM);
        expect(metrics.marginBottomMm).toBe(A4_BADGE_MARGIN_MM);
        expect(metrics.marginLeftMm).toBe(A4_BADGE_MARGIN_MM);
        expect(metrics.marginRightMm).toBe(A4_BADGE_MARGIN_MM);

        const totalWidth =
          metrics.marginLeftMm +
          metrics.marginRightMm +
          metrics.cols * metrics.cardWidthMm +
          (metrics.cols - 1) * metrics.gapMm;
        const totalHeight =
          metrics.marginTopMm +
          metrics.marginBottomMm +
          metrics.rows * metrics.cardHeightMm +
          (metrics.rows - 1) * metrics.gapMm;

        expect(Math.abs(totalWidth - A4_WIDTH_MM)).toBeLessThan(0.01);
        expect(Math.abs(totalHeight - A4_HEIGHT_MM)).toBeLessThan(0.01);
      }

      // Verify screen/PDF pixel constants match physical print mm constants (< 0.02mm drift)
      const pdfMarginMm = (A4_BADGE_MARGIN_PX / A4_SHEET_WIDTH_PX) * A4_WIDTH_MM;
      const pdfGapMm = (A4_BADGE_GAP_PX / A4_SHEET_WIDTH_PX) * A4_WIDTH_MM;
      expect(Math.abs(pdfMarginMm - A4_BADGE_MARGIN_MM)).toBeLessThan(0.02);
      expect(Math.abs(pdfGapMm - A4_BADGE_GAP_MM)).toBeLessThan(0.02);
    });

    it('clamps and snaps back-side printer calibration offsets to 0.5mm increments and converts mm to A4 px', () => {
      expect(DEFAULT_BACK_OFFSET_MM).toEqual({ xMm: 0, yMm: 0 });
      expect(clampBadgeBackOffset({ xMm: 1.4, yMm: -2.6 })).toEqual({ xMm: 1.5, yMm: -2.5 });
      expect(clampBadgeBackOffset({ xMm: 12, yMm: -99 })).toEqual({
        xMm: MAX_BACK_OFFSET_MM,
        yMm: -MAX_BACK_OFFSET_MM,
      });
      expect(clampBadgeBackOffset({ xMm: -0.1, yMm: Number.NaN })).toEqual({ xMm: 0, yMm: 0 });
      expect(clampBadgeBackOffset(undefined)).toEqual({ xMm: 0, yMm: 0 });

      expect(mmToA4SheetPx(0)).toBe(0);
      expect(Math.abs(mmToA4SheetPx(210) - A4_SHEET_WIDTH_PX)).toBeLessThan(0.01);
      expect(mmToA4SheetPx(-1)).toBe(-3.78);
    });

    it('computes symmetrical guillotine crop mark coordinates in mm matching every card edge', () => {
      const marks3x3 = getBadgeCropMarkPositionsMm('NINE_3X3_PER_PAGE');
      expect(marks3x3.xLinesMm).toHaveLength(6); // 3 cols x 2 edges
      expect(marks3x3.yLinesMm).toHaveLength(6); // 3 rows x 2 edges
      expect(marks3x3.xLinesMm[0]).toBe(A4_BADGE_MARGIN_MM);
      expect(Math.abs(marks3x3.xLinesMm[5] - (A4_WIDTH_MM - A4_BADGE_MARGIN_MM))).toBeLessThan(0.01);
      expect(marks3x3.yLinesMm[0]).toBe(A4_BADGE_MARGIN_MM);
      expect(Math.abs(marks3x3.yLinesMm[5] - (A4_HEIGHT_MM - A4_BADGE_MARGIN_MM))).toBeLessThan(0.01);

      const marks2x4 = getBadgeCropMarkPositionsMm('EIGHT_PER_PAGE');
      expect(marks2x4.xLinesMm).toHaveLength(4);
      expect(marks2x4.yLinesMm).toHaveLength(8);
    });
  });

  describe('Multi-Person Cross-Group Reprint Queue & Multi-Search', () => {
    const sampleRegs = [
      { id: 'r1', groupNumber: 1, studentCode: '6801401003', groupSpecificCode: 'B1T01', studentName: 'พระวิชัย วิชโย', seatNumber: 'MA-01' },
      { id: 'r2', groupNumber: 6, studentCode: '6801501053', groupSpecificCode: 'B6E05', studentName: 'Sasanamuni', seatNumber: 'VC-04' },
      { id: 'r3', groupNumber: 12, studentCode: '6601501013', groupSpecificCode: 'M12T02', studentName: 'แม่ชีสุวีรา', seatNumber: 'DG-02' },
      { id: 'r4', groupNumber: 12, studentCode: '6601401002', groupSpecificCode: 'M12T03', studentName: 'นางสาวสายชล', seatNumber: 'DH-01' },
    ];

    it('parses comma, semicolon, and newline separated search terms', () => {
      expect(parseBadgeSearchTerms('B6E05, MA-01; แม่ชีสุวีรา\n6801401003')).toEqual([
        'b6e05',
        'ma-01',
        'แม่ชีสุวีรา',
        '6801401003',
      ]);
      expect(parseBadgeSearchTerms('   ')).toEqual([]);
    });

    it('matches multiple participants across different groups via comma-separated codes, names, or seats', () => {
      const matched = filterBadgesForPrint(sampleRegs, {
        selectedGroup: 'ALL',
        searchQuery: 'B6E05, dg02, พระวิชัย',
      });
      expect(matched.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
      expect(matchesBadgeSearchQuery(sampleRegs[1], 'VC04')).toBe(true);
    });

    it('combines selected participants from different groups onto 1 A4 sheet preserving pick order & duplex alignment', () => {
      // Pick 1 person from group 12, 1 from group 1, 1 from group 6 while selectedGroup is filtered to 1
      const combined = filterBadgesForPrint(sampleRegs, {
        selectedGroup: 1,
        searchQuery: '',
        selectedIds: ['r3', 'r1', 'r2'],
        showSelectedOnly: true,
      });
      expect(combined.map((r) => r.id)).toEqual(['r3', 'r1', 'r2']);

      // Fits on 1 A4 sheet (Front + mirrored Back) in 3x3 duplex mode
      const sheets = buildPrintableBadgeSheets([combined], 9, 3, 'DUPLEX_BOTH');
      expect(sheets).toHaveLength(2);
      expect(sheets[0].side).toBe('FRONT');
      expect(sheets[0].slots.map((s) => s.item?.id)).toEqual(['r3', 'r1', 'r2']);
      expect(sheets[1].side).toBe('BACK');
      expect(sheets[1].slots.map((s) => s.item?.id)).toEqual(['r2', 'r1', 'r3']);
    });
  });

  describe('Inner Decorative Frame & Color Mapping', () => {
    it('maps explicit frame colors directly regardless of active badge theme', () => {
      expect(getBadgeInnerFrameBorderClass('EMERALD', 'GOLD')).toBe('border-emerald-500');
      expect(getBadgeInnerFrameBorderClass('GOLD', 'PURPLE')).toBe('border-amber-500');
      expect(getBadgeInnerFrameBorderClass('PURPLE', 'GOLD')).toBe('border-purple-600');
      expect(getBadgeInnerFrameBorderClass('NAVY', 'GOLD')).toBe('border-blue-700');
      expect(getBadgeInnerFrameBorderClass('CRIMSON', 'GOLD')).toBe('border-rose-600');
      expect(getBadgeInnerFrameBorderClass('CLASSIC_BLACK', 'GOLD')).toBe('border-slate-900');
    });

    it('follows active badge colorTheme automatically when frameColor is THEME', () => {
      expect(getBadgeInnerFrameBorderClass('THEME', 'GOLD')).toBe('border-amber-500');
      expect(getBadgeInnerFrameBorderClass('THEME', 'PURPLE')).toBe('border-purple-600');
      expect(getBadgeInnerFrameBorderClass('THEME', 'NAVY')).toBe('border-blue-700');
      expect(getBadgeInnerFrameBorderClass('THEME', 'CRIMSON')).toBe('border-rose-600');
      expect(getBadgeInnerFrameBorderClass('THEME', 'CLASSIC_BLACK')).toBe('border-slate-900');
    });

    it('exposes all supported frame color options in VALID_BADGE_FRAME_COLORS', () => {
      expect(BADGE_FRAME_COLOR_OPTIONS.length).toBe(7);
      BADGE_FRAME_COLOR_OPTIONS.forEach((opt) => {
        expect(VALID_BADGE_FRAME_COLORS.has(opt.value)).toBe(true);
      });
    });
  });
});
