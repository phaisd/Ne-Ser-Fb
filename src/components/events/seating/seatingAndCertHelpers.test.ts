import { describe, expect, it } from 'vitest';
import { toDateInputValue } from '@/components/certificates/form/certFormHelpers';
import { getZoneColumnSections } from './seatingLookupHelpers';
import type { SeatZone } from '@/types/event';

describe('toDateInputValue', () => {
  it('converts ISO and Buddhist Era years to yyyy-mm-dd', () => {
    expect(toDateInputValue('2026-05-09')).toBe('2026-05-09');
    expect(toDateInputValue('2569-5-9')).toBe('2026-05-09');
  });

  it('converts DD/MM/YYYY and DD-MM-BBBB formats', () => {
    expect(toDateInputValue('09/05/2026')).toBe('2026-05-09');
    expect(toDateInputValue('9-5-2569')).toBe('2026-05-09');
  });

  it('normalizes DCE typo and returns empty string for invalid/blank values', () => {
    expect(toDateInputValue('15 DCE 2026')).toBe('2026-12-15');
    expect(toDateInputValue('')).toBe('');
    expect(toDateInputValue('not-a-date')).toBe('');
  });
});

describe('getZoneColumnSections', () => {
  it('detects a central aisle column when >= 70% of seats in a column are disabled', () => {
    const zone: SeatZone = {
      id: 'z1',
      name: 'Zone A',
      prefix: 'M',
      rows: 4,
      cols: 7,
      color: 'amber',
    };
    const disabled = new Set(['MA-04', 'MB-04', 'MC-04', 'MD-04']);
    const sections = getZoneColumnSections(zone, disabled);

    expect(sections.hasAisle).toBe(true);
    expect(sections.aisleColIdx).toBe(3);
    expect(sections.section1Cols).toEqual([0, 1, 2]);
    expect(sections.section2Cols).toEqual([4, 5, 6]);
  });

  it('splits wide zones (> 8 cols) down the middle when no aisle exists', () => {
    const zone: SeatZone = {
      id: 'z2',
      name: 'Zone B',
      prefix: 'A',
      rows: 3,
      cols: 10,
      color: 'blue',
    };
    const sections = getZoneColumnSections(zone, new Set());
    expect(sections.hasAisle).toBe(false);
    expect(sections.section1Cols).toEqual([0, 1, 2, 3, 4]);
    expect(sections.section2Cols).toEqual([5, 6, 7, 8, 9]);
  });

  it('keeps narrow zones (<= 8 cols) unsplit when no aisle exists', () => {
    const zone: SeatZone = {
      id: 'z3',
      name: 'Small Zone',
      prefix: 'S',
      rows: 3,
      cols: 6,
      color: 'emerald',
    };
    const sections = getZoneColumnSections(zone, new Set());
    expect(sections.section1Cols).toEqual([0, 1, 2, 3, 4, 5]);
    expect(sections.section2Cols).toEqual([]);
  });
});
