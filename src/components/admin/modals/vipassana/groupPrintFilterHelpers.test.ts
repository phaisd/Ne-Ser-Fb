import { describe, expect, it } from 'vitest';
import {
  computeEvaluationStats,
  filterEvaluationRowsByGroups,
  formatGroupsToInput,
  formatSelectedGroupsLabel,
  normalizeThaiDigits,
  parseGroupFilterInput,
  toThaiDigits,
  UNASSIGNED_GROUP_KEY,
} from './groupPrintFilterHelpers';
import type { StudentEvaluationRow } from '../evaluation';
import type { EventRegistration } from '@/types';

const makeRow = (overrides: Partial<StudentEvaluationRow> = {}): StudentEvaluationRow => ({
  id: 'r-1',
  studentCode: '6701001',
  studentName: 'พระสมชาย กตปุญโญ',
  groupNumber: 1,
  degreeLevel: 'ปริญญาตรี',
  programType: 'THAI',
  yearLevel: 1,
  attendedPeriods: 40,
  absentPeriods: 0,
  totalPeriodsRequired: 40,
  attendancePercent: 100,
  attendancePassed: true,
  interviewS1: 'PASS',
  interviewS2: 'PASS',
  interviewS3: 'PASS',
  interviewsPassed: true,
  overallStatus: 'PASSED',
  certificateIssued: false,
  registration: {
    id: 'r-1',
    eventId: 'ev-1',
    studentCode: '6701001',
    studentName: 'พระสมชาย กตปุญโญ',
    groupNumber: 1,
    status: 'REGISTERED',
    createdAt: '2026-01-01T00:00:00.000Z',
  } as EventRegistration,
  ...overrides,
});

describe('groupPrintFilterHelpers', () => {
  it('normalizes Thai numerals and converts back to Thai numerals', () => {
    expect(normalizeThaiDigits('กลุ่ม ๑-๓, ๕')).toBe('กลุ่ม 1-3, 5');
    expect(toThaiDigits(2569)).toBe('๒๕๖๙');
  });

  it('parses empty or all inputs as ALL mode', () => {
    expect(parseGroupFilterInput('')).toEqual({ mode: 'ALL', groups: [], invalidTokens: [] });
    expect(parseGroupFilterInput('ทุกกลุ่ม')).toEqual({ mode: 'ALL', groups: [], invalidTokens: [] });
    expect(parseGroupFilterInput('ALL')).toEqual({ mode: 'ALL', groups: [], invalidTokens: [] });
  });

  it('parses single numbers, comma lists, Thai digits, ranges, and unassigned keyword', () => {
    expect(parseGroupFilterInput('3')).toEqual({
      mode: 'SELECTED',
      groups: [3],
      invalidTokens: [],
    });

    expect(parseGroupFilterInput('กลุ่ม ๑, กลุ่มที่ 3, 5-7')).toEqual({
      mode: 'SELECTED',
      groups: [1, 3, 5, 6, 7],
      invalidTokens: [],
    });

    expect(parseGroupFilterInput('1-5', [1, 2, 4, 5, 8])).toEqual({
      mode: 'SELECTED',
      groups: [1, 2, 4, 5],
      invalidTokens: [],
    });

    expect(parseGroupFilterInput('ไม่ระบุ, 2')).toEqual({
      mode: 'SELECTED',
      groups: [UNASSIGNED_GROUP_KEY, 2],
      invalidTokens: [],
    });
  });

  it('formats group lists into compact range strings', () => {
    expect(formatGroupsToInput([])).toBe('');
    expect(formatGroupsToInput([1, 2, 3, 5, 7, 8])).toBe('1-3, 5, 7, 8');
    expect(formatGroupsToInput([0, 2])).toBe('ไม่ระบุ, 2');
  });

  it('filters evaluation rows by selected groups including unassigned', () => {
    const rows = [
      makeRow({ id: 'a', groupNumber: 1, overallStatus: 'PASSED' }),
      makeRow({ id: 'b', groupNumber: 2, overallStatus: 'REVIEW' }),
      makeRow({ id: 'c', groupNumber: undefined, overallStatus: 'FAILED' }),
    ];

    expect(filterEvaluationRowsByGroups(rows, [])).toHaveLength(3);
    expect(filterEvaluationRowsByGroups(rows, [1]).map((r) => r.id)).toEqual(['a']);
    expect(filterEvaluationRowsByGroups(rows, [1, 2]).map((r) => r.id)).toEqual(['a', 'b']);
    expect(filterEvaluationRowsByGroups(rows, [UNASSIGNED_GROUP_KEY]).map((r) => r.id)).toEqual(['c']);
  });

  it('computes accurate KPI stats for filtered rows', () => {
    const rows = [
      makeRow({ id: '1', overallStatus: 'PASSED', certificateIssued: true }),
      makeRow({ id: '2', overallStatus: 'PASSED', certificateIssued: false }),
      makeRow({ id: '3', overallStatus: 'REVIEW', certificateIssued: false }),
      makeRow({ id: '4', overallStatus: 'FAILED', certificateIssued: false }),
    ];

    expect(computeEvaluationStats(rows)).toEqual({
      total: 4,
      passed: 2,
      review: 1,
      failed: 1,
      certIssued: 1,
    });
  });

  it('formats selected group labels cleanly', () => {
    const regs = [
      { id: '1', groupNumber: 1, programType: 'THAI', studentName: 'พระสมชาย' } as EventRegistration,
    ];
    expect(formatSelectedGroupsLabel([], regs)).toBe('ทุกกลุ่ม (ภาพรวมทั้งโครงการ)');
    expect(formatSelectedGroupsLabel([1], regs)).toContain('กลุ่ม 1');
    expect(formatSelectedGroupsLabel([1, 2, 3], regs)).toBe('กลุ่มที่ 1-3 (รวม 3 กลุ่ม)');
  });
});
