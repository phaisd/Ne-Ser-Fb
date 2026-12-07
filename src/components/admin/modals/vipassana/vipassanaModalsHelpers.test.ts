import { describe, expect, it } from 'vitest';
import {
  buildEvaluationExportRows,
  buildLineBroadcastText,
  EVALUATION_EXPORT_HEADERS,
  filterEvaluationRowsByMode,
} from './evaluationExportHelpers';
import {
  computeDailyAttendanceStats,
  computeEventDayDateInfo,
  computeEventTotalDays,
  evaluateLateAttendanceState,
  formatAttendanceNumeral,
  parseEventDateLocal,
  parseStartMinutes,
} from './attendanceEvalHelpers';
import type { StudentEvaluationRow } from '../evaluation';
import type { StudentAttendanceRow } from './attendance-sheet';
import type { EventRegistration } from '@/types';

const makeEvalRow = (overrides: Partial<StudentEvaluationRow> = {}): StudentEvaluationRow => ({
  id: 'reg-1',
  studentCode: '6701001',
  studentName: 'พระสมชาย กตปุญโญ',
  groupNumber: 1,
  groupSpecificCode: 'B01T01',
  vasa: '5',
  degreeLevel: 'ปริญญาตรี',
  programType: 'THAI',
  yearLevel: 2,
  attendedPeriods: 38,
  absentPeriods: 2,
  totalPeriodsRequired: 40,
  attendancePercent: 95,
  attendancePassed: true,
  interviewS1: 'PASS',
  interviewS2: 'PASS',
  interviewS3: 'PASS',
  interviewsPassed: true,
  overallStatus: 'PASSED',
  certificateIssued: true,
  certificateDocNo: '8002/001',
  registration: {
    id: 'reg-1',
    eventId: 'ev-1',
    studentCode: '6701001',
    studentName: 'พระสมชาย กตปุญโญ',
    major: 'พุทธศาสตร์',
    status: 'REGISTERED',
    createdAt: '2026-01-01T00:00:00.000Z',
  } as EventRegistration,
  ...overrides,
});

const makeAttendanceRow = (
  overrides: Partial<StudentAttendanceRow> = {}
): StudentAttendanceRow => ({
  registrationId: 'reg-1',
  studentCode: '6701001',
  studentName: 'พระสมชาย กตปุญโญ',
  groupNumber: 1,
  groupSpecificCode: 'B01T01',
  p1: 'UNCHECKED',
  p2: 'UNCHECKED',
  p3: 'UNCHECKED',
  p4: 'UNCHECKED',
  p1Time: '',
  p2Time: '',
  p3Time: '',
  p4Time: '',
  remark: '',
  ...overrides,
});

describe('evaluationExportHelpers', () => {
  it('filters evaluation rows by export mode', () => {
    const rows = [
      makeEvalRow({ id: 'r1', overallStatus: 'PASSED' }),
      makeEvalRow({ id: 'r2', overallStatus: 'FAILED' }),
      makeEvalRow({ id: 'r3', overallStatus: 'REVIEW' }),
    ];

    expect(filterEvaluationRowsByMode(rows, 'ALL')).toHaveLength(3);
    expect(filterEvaluationRowsByMode(rows, 'PASSED').map((r) => r.id)).toEqual(['r1']);
    expect(filterEvaluationRowsByMode(rows, 'FAILED').map((r) => r.id)).toEqual(['r2']);
    expect(filterEvaluationRowsByMode(rows, 'REVIEW').map((r) => r.id)).toEqual(['r3']);
  });

  it('builds export rows matching header length and reflects manual overrides', () => {
    const rows = [
      makeEvalRow({ id: 'r1', overallStatus: 'PASSED' }),
      makeEvalRow({
        id: 'r2',
        programType: 'ENGLISH',
        attendancePassed: false,
        interviewsPassed: false,
        overallStatus: 'REVIEW',
        certificateIssued: false,
        certificateDocNo: '',
      }),
    ];

    const exported = buildEvaluationExportRows(rows, { r1: 'PASS' });
    expect(exported).toHaveLength(2);
    expect(exported[0]).toHaveLength(EVALUATION_EXPORT_HEADERS.length);
    expect(exported[0][20]).toBe('มติผ่าน (ดุลยพินิจ)');
    expect(exported[1][7]).toBe('นานาชาติ (Inter)');
    expect(exported[1][19]).toBe('ดุลยพินิจ/รอผล');
    expect(exported[1][21]).toBe('ยังไม่ออก');
  });

  it('builds LINE broadcast summary text with stats', () => {
    const msg = buildLineBroadcastText('โครงการปฏิบัติวิปัสสนา 2569', {
      total: 120,
      passed: 110,
      review: 5,
      certIssued: 100,
    });
    expect(msg).toContain('โครงการปฏิบัติวิปัสสนา 2569');
    expect(msg).toContain('120 รูป/คน');
    expect(msg).toContain('110 รูป/คน');
    expect(msg).toContain('100 ฉบับ');
  });
});

describe('attendanceEvalHelpers', () => {
  it('parses period start times with dot or colon separators and fallback', () => {
    expect(parseStartMinutes('04.30-06.00 น.', 0)).toBe(270);
    expect(parseStartMinutes('08:15 - 10:00', 0)).toBe(495);
    expect(parseStartMinutes(undefined, 120)).toBe(120);
  });

  it('evaluates LATE vs PRESENT while preserving SICK status', () => {
    const rows = [
      makeAttendanceRow({
        registrationId: 'reg-1',
        p1: 'PRESENT',
        p2: 'SICK',
        p3: 'UNCHECKED',
        p4: 'UNCHECKED',
        p1Time: '04:40',
        p2Time: '08:45',
        p3Time: '13:00',
      }),
    ];

    const next = evaluateLateAttendanceState({
      prev: {},
      attendanceRows: rows,
      timeState: {},
      periods: {
        p1: { id: 'p1', nameTh: 'เช้ามืด', nameEn: 'Dawn', time: '04.30-06.00' },
        p2: { id: 'p2', nameTh: 'เช้า', nameEn: 'Morning', time: '08.00-10.30' },
        p3: { id: 'p3', nameTh: 'บ่าย', nameEn: 'Afternoon', time: '12.30-15.00' },
        p4: { id: 'p4', nameTh: 'ค่ำ', nameEn: 'Evening', time: '17.30-20.00' },
      },
      lateGraceMinutes: 15,
    });

    expect(next['reg-1'].p1).toBe('PRESENT'); // +10m <= 15m
    expect(next['reg-1'].p2).toBe('SICK'); // SICK preserved
    expect(next['reg-1'].p3).toBe('LATE'); // +30m > 15m
    expect(next['reg-1'].p4).toBe('UNCHECKED'); // no time
  });

  it('computes daily attendance stats accurately', () => {
    const stats = computeDailyAttendanceStats([
      makeAttendanceRow({
        registrationId: 'r1',
        p1: 'PRESENT',
        p2: 'LATE',
        p3: 'PRESENT',
        p4: 'SICK',
      }),
      makeAttendanceRow({
        registrationId: 'r2',
        p1: 'ABSENT',
        p2: 'ABSENT',
        p3: 'PRESENT',
        p4: 'UNCHECKED',
      }),
    ]);

    expect(stats).toEqual({
      total: 2,
      p1Present: 1,
      p2Present: 1,
      p3Present: 2,
      p4Present: 0,
      sickCount: 1,
      riskCount: 1,
    });
  });

  it('parses event start dates without timezone shift and syncs Day 1 to Dec 12 (not Dec 11)', () => {
    const parsedIso = parseEventDateLocal('2026-12-12');
    expect(parsedIso?.getFullYear()).toBe(2026);
    expect(parsedIso?.getMonth()).toBe(11); // December
    expect(parsedIso?.getDate()).toBe(12);

    const parsedThaiSlash = parseEventDateLocal('12/12/2569');
    expect(parsedThaiSlash?.getFullYear()).toBe(2026);
    expect(parsedThaiSlash?.getDate()).toBe(12);

    const day1 = computeEventDayDateInfo('2026-12-12', 1);
    expect(day1.dayOfMonth).toBe(12);
    expect(day1.monthShortTh).toBe('ธ.ค.');
    expect(day1.monthLongTh).toBe('ธันวาคม');
    expect(day1.monthLongEn).toBe('December');
    expect(day1.yearTh).toBe('2569');

    const day10 = computeEventDayDateInfo('2026-12-12', 10);
    expect(day10.dayOfMonth).toBe(21);

    // Fallback when startDate is missing also starts at Dec 12
    expect(computeEventDayDateInfo(undefined, 1).dayOfMonth).toBe(12);

    // Total days calculation
    expect(computeEventTotalDays('2026-12-12', '2026-12-21', 12)).toBe(12);
    expect(computeEventTotalDays('2026-12-12', '2026-12-26', 12)).toBe(15);
  });

  it('formats numerals in Thai or Arabic depending on toggle', () => {
    expect(formatAttendanceNumeral('12', true)).toBe('๑๒');
    expect(formatAttendanceNumeral('04.00-04.30', true)).toBe('๐๔.๐๐-๐๔.๓๐');
    expect(formatAttendanceNumeral('2569', true)).toBe('๒๕๖๙');
    expect(formatAttendanceNumeral('12', false)).toBe('12');
    expect(formatAttendanceNumeral(3, true)).toBe('๓');
  });
});
