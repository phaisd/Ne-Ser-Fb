import { describe, it, expect } from 'vitest';
import type { EventRegistration, SeatZone, StudentEvent, EventSeatingConfig } from '@/types/event';
import { chunkRowIndices, formatSeatCode, getZoneColumnSections } from './seat-map/seatGridUtils';
import {
  DEFAULT_STUDENT_ROW_HEIGHT_PX,
  DEFAULT_ADVISOR_SIGN_HEIGHT_PX,
  MIN_STUDENT_ROW_HEIGHT_PX,
  MAX_STUDENT_ROW_HEIGHT_PX,
  MIN_ADVISOR_SIGN_HEIGHT_PX,
  MAX_ADVISOR_SIGN_HEIGHT_PX,
  clampStudentRowHeight,
  clampAdvisorSignHeight,
  computeEffectiveStudentRowHeight,
  computeSeatMapStats,
  buildZonePrintPages,
  buildGroupRosterList,
  isGroupEnglish,
  getEnglishStatusLabel,
  getVenueText,
  getEffectiveAdvisor,
  formatZoneDisplayName,
} from './seat-map-print/printHelpers';

// Test grouping and sorting logic used in ROSTER_BY_GROUP mode
describe('Vipassana SeatMap Print Modal - Group Roster Logic', () => {
  const dummyRegistrations: EventRegistration[] = [
    {
      id: 'r1',
      eventId: 'ev1',
      studentCode: '6701001',
      studentName: 'พระวิชัย วิชโย',
      role: 'พระภิกษุ',
      groupNumber: 1,
      groupSpecificCode: 'B01T02',
      seatNumber: 'A-02',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r2',
      eventId: 'ev1',
      studentCode: '6701002',
      studentName: 'พระมหากุศล กุสลจิตโต',
      role: 'พระภิกษุ',
      groupNumber: 1,
      groupSpecificCode: 'B01T01',
      seatNumber: 'A-01',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r3',
      eventId: 'ev1',
      studentCode: '6701003',
      studentName: 'พระดำรงพล กตปุญฺโญ',
      role: 'พระภิกษุ',
      groupNumber: 2,
      groupSpecificCode: 'B02T01',
      seatNumber: 'B-01',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r4',
      eventId: 'ev1',
      studentCode: '6701004',
      studentName: 'สามเณรสมหวัง',
      role: 'สามเณร',
      groupNumber: 2,
      groupSpecificCode: 'B02T03',
      seatNumber: '', // unseated
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r5',
      eventId: 'ev1',
      studentCode: '6701005',
      studentName: 'พระสุรชัย สุรเตโช',
      role: 'พระภิกษุ',
      groupNumber: 2,
      groupSpecificCode: 'B02T02',
      seatNumber: 'B-02',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
  ];

  it('correctly groups registrations by group number', () => {
    const groupMap = new Map<string, EventRegistration[]>();
    dummyRegistrations.forEach((r) => {
      const g = String(r.groupNumber || 'OTHER');
      if (!groupMap.has(g)) groupMap.set(g, []);
      groupMap.get(g)!.push(r);
    });

    expect(Array.from(groupMap.keys())).toEqual(['1', '2']);
    expect(groupMap.get('1')?.length).toBe(2);
    expect(groupMap.get('2')?.length).toBe(3);
  });

  it('sorts participants within a group by groupSpecificCode', () => {
    const g1 = dummyRegistrations.filter((r) => r.groupNumber === 1);
    g1.sort((a, b) => {
      const codeA = a.groupSpecificCode || '';
      const codeB = b.groupSpecificCode || '';
      return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
    });

    expect(g1[0].groupSpecificCode).toBe('B01T01');
    expect(g1[1].groupSpecificCode).toBe('B01T02');

    const g2 = dummyRegistrations.filter((r) => r.groupNumber === 2);
    g2.sort((a, b) => {
      const codeA = a.groupSpecificCode || '';
      const codeB = b.groupSpecificCode || '';
      return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
    });

    expect(g2.map((x) => x.groupSpecificCode)).toEqual(['B02T01', 'B02T02', 'B02T03']);
  });

  it('correctly filters seated only vs all participants', () => {
    const allG2 = dummyRegistrations.filter((r) => r.groupNumber === 2);
    const seatedG2 = dummyRegistrations.filter((r) => r.groupNumber === 2 && Boolean(r.seatNumber));

    expect(allG2.length).toBe(3);
    expect(seatedG2.length).toBe(2);
  });

  it('handles custom date placeholder and override string', () => {
    const defaultPlaceholder = 'วันที่.......เดือน .................... พ.ศ. ........';
    expect(defaultPlaceholder).toContain('วันที่.......เดือน');
    expect(defaultPlaceholder).toContain('พ.ศ.');

    const customDate = 'วันที่ 15 เดือน ธันวาคม พ.ศ. 2569';
    expect(customDate).toBe('วันที่ 15 เดือน ธันวาคม พ.ศ. 2569');
  });

  it('retrieves advisor from group assignments and allows manual override', () => {
    const mockAssignments: Record<string, { advisors: string[] }> = {
      '1': { advisors: ['พระอาจารย์สมคิด', 'พระมหาดำรง'] },
      '2': { advisors: [] },
    };

    const getAdvisor = (groupId: string, override?: string) => {
      if (override !== undefined) return override;
      return mockAssignments[groupId]?.advisors?.join(' / ') || '';
    };

    expect(getAdvisor('1')).toBe('พระอาจารย์สมคิด / พระมหาดำรง');
    expect(getAdvisor('2')).toBe('');
    expect(getAdvisor('2', 'พระครูวิจิตรธรรมสาร')).toBe('พระครูวิจิตรธรรมสาร');
    expect(getAdvisor('1', 'อาจารย์พิเศษ')).toBe('อาจารย์พิเศษ');
  });

  describe('Zone Left/Right Side Split & Multi-page Row Pagination', () => {
    it('detects central aisle column and splits into Section I (left) and Section II (right)', () => {
      const zoneA: SeatZone = { id: 'zone-a', name: 'โซน A', prefix: 'A', rows: 19, cols: 14, color: 'amber' };
      const disabled = new Set<string>();
      for (let r = 0; r < zoneA.rows; r++) {
        disabled.add(formatSeatCode(zoneA, r, 7).toUpperCase()); // column 08 aisle
      }

      const sections = getZoneColumnSections(zoneA, disabled);
      expect(sections.hasAisle).toBe(true);
      expect(sections.aisleColIdx).toBe(7);
      expect(sections.section1Cols).toEqual([0, 1, 2, 3, 4, 5, 6]);
      expect(sections.section2Cols).toEqual([8, 9, 10, 11, 12, 13]);
      expect(sections.section1Label).toBe('คอลัมน์ 01 - 07');
      expect(sections.section2Label).toBe('คอลัมน์ 09 - 14');
    });

    it('chunks overflowing zone rows into balanced A4 pages', () => {
      expect(chunkRowIndices(19, 8)).toEqual([
        [0, 1, 2, 3, 4, 5, 6, 7],
        [8, 9, 10, 11, 12, 13, 14, 15],
        [16, 17, 18],
      ]);
      expect(chunkRowIndices(19, 0)).toEqual([Array.from({ length: 19 }, (_, i) => i)]);
      expect(chunkRowIndices(6, 12)).toEqual([[0, 1, 2, 3, 4, 5]]);
    });
  });

  describe('Extracted seat-map-print pure helpers', () => {
    it('computes active capacity, vacant count, and participant status counts accurately', () => {
      const zone: SeatZone = { id: 'z1', name: 'Zone A', prefix: 'A', rows: 2, cols: 3, color: 'amber' };
      const disabled = new Set(['A-02', 'STALE-99']); // stale seat outside grid should not reduce capacity
      const stats = computeSeatMapStats([zone], disabled, dummyRegistrations.slice(0, 2));

      expect(stats.totalSlots).toBe(6);
      expect(stats.disabledCount).toBe(1);
      expect(stats.activeCapacity).toBe(5);
      expect(stats.assignedCount).toBe(2);
      expect(stats.statusCounts.MONK).toBe(2);
      // A-01 is active occupied; A-02 is disabled -> 1 occupied active seat -> 4 vacant
      expect(stats.vacantCount).toBe(4);
    });

    it('builds grouped and sorted rosters with seated-only filter and bilingual detection', () => {
      const allGroups = buildGroupRosterList(dummyRegistrations, false);
      expect(allGroups.map((g) => g.groupId)).toEqual(['1', '2']);
      expect(allGroups[0].registrations.map((r) => r.groupSpecificCode)).toEqual(['B01T01', 'B01T02']);
      expect(allGroups[1].registrations).toHaveLength(3);

      const seatedOnly = buildGroupRosterList(dummyRegistrations, true);
      expect(seatedOnly[1].registrations).toHaveLength(2);

      expect(isGroupEnglish(allGroups[0], 'AUTO')).toBe(false);
      expect(isGroupEnglish(allGroups[0], 'EN')).toBe(true);
      expect(getEnglishStatusLabel('MONK')).toBe('Monk');
      expect(getEnglishStatusLabel('SAMANERA')).toBe('Novice');
    });

    it('builds split-side zone print pages and resolves venue text & advisor overrides', () => {
      const zone: SeatZone = { id: 'z1', name: 'Zone A', prefix: 'A', rows: 4, cols: 5, color: 'amber' };
      const disabled = new Set(['A-03', 'B-03', 'C-03', 'D-03']);
      const occMap = new Map<string, EventRegistration>([['A-01', dummyRegistrations[1]]]);
      const pages = buildZonePrintPages([zone], disabled, 'SPLIT_PAGES', occMap, 2);

      // 2 sides (SEC1 + SEC2) x 2 row chunks = 4 pages
      expect(pages).toHaveLength(4);
      expect(pages[0].sideKey).toBe('SEC1');
      expect(pages[0].sideOccupants).toBe(1);
      expect(pages[2].sideKey).toBe('SEC2');

      const mockEvent: StudentEvent = {
        id: 'ev1',
        title: 'Vipassana',
        location: 'อาคารโพธิญาณมหาวิชชาลัย',
        meditationConfig: {
          groupAssignments: { '1': { groupNumber: 1, advisors: ['พระอาจารย์ ก'] } },
        },
      };
      const mockConfig: EventSeatingConfig = { enabled: true, zones: [zone] };
      expect(getVenueText(mockEvent, mockConfig, true)).toContain('Bodhinyana');
      expect(getVenueText(mockEvent, mockConfig, false, 'ห้องปฏิบัติธรรม D500')).toBe('ห้องปฏิบัติธรรม D500');
      expect(getVenueText(mockEvent, mockConfig, true, 'Meditation Hall D500, MCU')).toBe('Meditation Hall D500, MCU');
      expect(getEffectiveAdvisor(mockEvent, {}, '1', 1).effectiveAdvisor).toBe('พระอาจารย์ ก');
      expect(getEffectiveAdvisor(mockEvent, { '1': 'อาจารย์ใหม่' }, '1', 1).effectiveAdvisor).toBe('อาจารย์ใหม่');
    });

    it('clamps student row & advisor sign-off heights and computes A4 auto-fit row height', () => {
      expect(clampStudentRowHeight(10)).toBe(MIN_STUDENT_ROW_HEIGHT_PX);
      expect(clampStudentRowHeight(99)).toBe(MAX_STUDENT_ROW_HEIGHT_PX);
      expect(clampStudentRowHeight(Number.NaN)).toBe(DEFAULT_STUDENT_ROW_HEIGHT_PX);

      expect(clampAdvisorSignHeight(20)).toBe(MIN_ADVISOR_SIGN_HEIGHT_PX);
      expect(clampAdvisorSignHeight(250)).toBe(MAX_ADVISOR_SIGN_HEIGHT_PX);
      expect(clampAdvisorSignHeight(Number.POSITIVE_INFINITY)).toBe(DEFAULT_ADVISOR_SIGN_HEIGHT_PX);

      // 18 students in A4 portrait with default 72px advisor box: floor((970 - 215 - 72) / 18) = 37px
      expect(
        computeEffectiveStudentRowHeight({
          autoFit: true,
          manualHeightPx: 34,
          studentCount: 18,
          advisorSignHeightPx: DEFAULT_ADVISOR_SIGN_HEIGHT_PX,
          orientation: 'PORTRAIT',
        })
      ).toBe(37);

      // Small group (5 students) caps at comfortable 42px
      expect(
        computeEffectiveStudentRowHeight({
          autoFit: true,
          manualHeightPx: 34,
          studentCount: 5,
          advisorSignHeightPx: 72,
          orientation: 'PORTRAIT',
        })
      ).toBe(42);

      // Dense group (35 students) floors at compact 24px
      expect(
        computeEffectiveStudentRowHeight({
          autoFit: true,
          manualHeightPx: 34,
          studentCount: 35,
          advisorSignHeightPx: 72,
          orientation: 'PORTRAIT',
        })
      ).toBe(24);

      // Manual mode respects admin's chosen height (clamped)
      expect(
        computeEffectiveStudentRowHeight({
          autoFit: false,
          manualHeightPx: 46,
          studentCount: 18,
          advisorSignHeightPx: 96,
          orientation: 'PORTRAIT',
        })
      ).toBe(46);
    });

    it('formats zone display names with or without leading zone prefix (e.g. "โซน A")', () => {
      const zoneWithParens = {
        name: 'โซน A (ที่นั่งปฏิบัติและทำวัตร ห้อง 1)',
        description: 'ที่นั่งปฏิบัติและทำวัตร ห้อง 1',
      };
      expect(formatZoneDisplayName(zoneWithParens, true)).toBe(
        'โซน A (ที่นั่งปฏิบัติและทำวัตร ห้อง 1)'
      );
      expect(formatZoneDisplayName(zoneWithParens, false)).toBe('ที่นั่งปฏิบัติและทำวัตร ห้อง 1');

      // Handles nested parentheses cleanly
      expect(
        formatZoneDisplayName({ name: 'โซน A (อาคารวิปัสสนา (ห้อง 1))' }, false)
      ).toBe('อาคารวิปัสสนา (ห้อง 1)');

      // Preserves separate sibling parenthetical groups without corrupting brackets
      expect(formatZoneDisplayName({ name: 'โซน B (ห้อง 2) (ชั้น 1)' }, false)).toBe(
        '(ห้อง 2) (ชั้น 1)'
      );

      // Handles hyphen/colon separators and English Zone prefix
      expect(formatZoneDisplayName({ name: 'โซน A - ห้องปฏิบัติธรรม 1' }, false)).toBe(
        'ห้องปฏิบัติธรรม 1'
      );
      expect(formatZoneDisplayName({ name: 'Zone B: Meditation Hall 2' }, false)).toBe(
        'Meditation Hall 2'
      );
      expect(formatZoneDisplayName({ name: 'โซนที่ 1 (ห้อง 1)' }, false)).toBe('ห้อง 1');
      expect(formatZoneDisplayName({ name: 'โซน A-1 (ห้อง 1)' }, false)).toBe('ห้อง 1');

      // Falls back to meaningful description when zone name is only "โซน A"
      expect(
        formatZoneDisplayName({ name: 'โซน A', description: 'ที่นั่งปฏิบัติและทำวัตร ห้อง 1' }, false)
      ).toBe('ที่นั่งปฏิบัติและทำวัตร ห้อง 1');

      // Ignores auto-generated boilerplate description containing "โซน"
      expect(
        formatZoneDisplayName({ name: 'โซน B', description: 'แถวผังที่นั่งโซน B' }, false)
      ).toBe('');

      // Leaves non-prefixed names and Thai compound words intact
      expect(formatZoneDisplayName({ name: 'ห้องปฏิบัติธรรม 1' }, false)).toBe('ห้องปฏิบัติธรรม 1');
      expect(formatZoneDisplayName({ name: 'โซนปฏิบัติธรรม' }, false)).toBe('โซนปฏิบัติธรรม');
    });
  });
});
