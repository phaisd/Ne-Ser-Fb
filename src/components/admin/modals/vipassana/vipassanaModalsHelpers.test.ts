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
import {
  computeStudentEvaluationRow,
  formatCriteriaBroadcastLine,
  formatCriteriaShortSummary,
  resolveEvaluationCriteria,
  sanitizeEvaluationCriteria,
} from './evaluationCriteriaHelpers';
import {
  filterInterviewRowsForSave,
  findSavedMasterNameForGroup,
  resolveInterviewMasterForGroup,
} from './interviewMasterHelpers';
import {
  buildInterviewRowsForSession,
  buildInterviewSummaryData,
  evaluateStudentInterviewSummary,
} from './interviewSummaryHelpers';
import { buildAttendanceSummaryData } from './attendance-sheet/attendanceSummaryHelpers';
import type { StudentEvaluationRow } from '../evaluation';
import type { StudentAttendanceRow } from './attendance-sheet';
import type { EventRegistration, StudentEvent } from '@/types';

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

describe('evaluationCriteriaHelpers', () => {
  const baseEvent: Pick<StudentEvent, 'totalDays' | 'eventType' | 'meditationConfig'> = {
    totalDays: 10,
    eventType: 'MEDITATION',
    meditationConfig: {},
  };

  const makeRegWithDaily = (
    dailyAttendance: EventRegistration['dailyAttendance'],
    overrides: Partial<EventRegistration> = {}
  ): EventRegistration =>
    ({
      id: 'reg-eval-1',
      eventId: 'ev-1',
      studentCode: '6701001',
      studentName: 'พระทดสอบ วิปัสสนา',
      status: 'REGISTERED',
      createdAt: '2026-12-01T00:00:00.000Z',
      dailyAttendance,
      vipassanaInterviews: {
        s1: { sessionNumber: 1, checklist: {}, result: 'PASS' },
      },
      ...overrides,
    }) as EventRegistration;

  it('resolves legacy defaults when evaluationCriteria is unset', () => {
    const criteria = resolveEvaluationCriteria(baseEvent);
    expect(criteria).toMatchObject({
      totalDays: 10,
      periodsPerDay: 4,
      minAttendancePercent: 80,
      maxAbsentPeriodsForPass: 4,
      maxAbsentPeriodsBeforeFail: 8,
      sickPolicy: 'EXCLUDE_FROM_ATTENDED',
      latePolicy: 'COUNT_AS_PRESENT',
      allowPassByAbsentLimit: true,
    });
  });

  it('clamps invalid values and ensures maxAbsentPeriodsBeforeFail >= maxAbsentPeriodsForPass', () => {
    const sanitized = sanitizeEvaluationCriteria(
      {
        totalDays: 0,
        periodsPerDay: 9,
        minAttendancePercent: 150,
        maxAbsentPeriodsForPass: 6,
        maxAbsentPeriodsBeforeFail: 2,
      },
      baseEvent
    );
    expect(sanitized.totalDays).toBe(1);
    expect(sanitized.periodsPerDay).toBe(4);
    expect(sanitized.maxAbsentPeriodsForPass).toBe(4); // clamped to totalPeriods (1*4=4)
    expect(sanitized.maxAbsentPeriodsBeforeFail).toBe(4);
    expect(sanitized.minAttendancePercent).toBe(100);
  });

  it('applies SICK policies accurately (EXCLUDE_FROM_ATTENDED, COUNT_AS_ATTENDED, EXCLUDE_FROM_TOTAL)', () => {
    // 2-day event (8 periods): 5 PRESENT, 3 SICK, 0 ABSENT
    const reg = makeRegWithDaily({
      day_1: {
        p1: { status: 'PRESENT' },
        p2: { status: 'PRESENT' },
        p3: { status: 'PRESENT' },
        p4: { status: 'PRESENT' },
      },
      day_2: {
        p1: { status: 'PRESENT' },
        p2: { status: 'SICK' },
        p3: { status: 'SICK' },
        p4: { status: 'SICK' },
      },
    });

    const base2Day = sanitizeEvaluationCriteria(
      {
        totalDays: 2,
        periodsPerDay: 4,
        minAttendancePercent: 80,
        maxAbsentPeriodsForPass: 1,
        maxAbsentPeriodsBeforeFail: 2,
        allowPassByAbsentLimit: false,
      },
      baseEvent
    );

    const excluded = computeStudentEvaluationRow(reg, {
      ...base2Day,
      sickPolicy: 'EXCLUDE_FROM_ATTENDED',
    });
    expect(excluded.attendedPeriods).toBe(5);
    expect(excluded.sickPeriods).toBe(3);
    expect(excluded.attendancePercent).toBe(63);
    expect(excluded.attendancePassed).toBe(false);
    expect(excluded.overallStatus).toBe('REVIEW');

    const counted = computeStudentEvaluationRow(reg, {
      ...base2Day,
      sickPolicy: 'COUNT_AS_ATTENDED',
    });
    expect(counted.attendedPeriods).toBe(8);
    expect(counted.attendancePercent).toBe(100);
    expect(counted.attendancePassed).toBe(true);
    expect(counted.overallStatus).toBe('PASSED');

    const excludedTotal = computeStudentEvaluationRow(reg, {
      ...base2Day,
      sickPolicy: 'EXCLUDE_FROM_TOTAL',
    });
    expect(excludedTotal.attendedPeriods).toBe(5);
    expect(excludedTotal.effectiveTotalPeriods).toBe(5);
    expect(excludedTotal.attendancePercent).toBe(100);
    expect(excludedTotal.attendancePassed).toBe(true);
    expect(excludedTotal.overallStatus).toBe('PASSED');
  });

  it('applies LATE policies accurately (COUNT_AS_PRESENT, HALF_PERIOD, COUNT_AS_ABSENT)', () => {
    // 1-day event (4 periods): 2 PRESENT, 2 LATE
    const reg = makeRegWithDaily({
      day_1: {
        p1: { status: 'PRESENT' },
        p2: { status: 'PRESENT' },
        p3: { status: 'LATE' },
        p4: { status: 'LATE' },
      },
    });

    const base1Day = sanitizeEvaluationCriteria(
      {
        totalDays: 1,
        periodsPerDay: 4,
        minAttendancePercent: 80,
        maxAbsentPeriodsForPass: 1,
        maxAbsentPeriodsBeforeFail: 1,
        allowPassByAbsentLimit: false,
      },
      baseEvent
    );

    const asPresent = computeStudentEvaluationRow(reg, {
      ...base1Day,
      latePolicy: 'COUNT_AS_PRESENT',
    });
    expect(asPresent.attendedPeriods).toBe(4);
    expect(asPresent.attendancePercent).toBe(100);
    expect(asPresent.attendancePassed).toBe(true);

    const half = computeStudentEvaluationRow(reg, {
      ...base1Day,
      latePolicy: 'HALF_PERIOD',
    });
    expect(half.attendedPeriods).toBe(3);
    expect(half.attendancePercent).toBe(75);
    expect(half.attendancePassed).toBe(false);

    const asAbsent = computeStudentEvaluationRow(reg, {
      ...base1Day,
      latePolicy: 'COUNT_AS_ABSENT',
    });
    expect(asAbsent.attendedPeriods).toBe(2);
    expect(asAbsent.absentPeriods).toBe(2);
    expect(asAbsent.overallStatus).toBe('FAILED');
  });

  it('formats dynamic criteria summaries and LINE broadcast text accurately', () => {
    const custom = sanitizeEvaluationCriteria(
      {
        totalDays: 12,
        periodsPerDay: 3,
        minAttendancePercent: 85,
        maxAbsentPeriodsForPass: 3,
        maxAbsentPeriodsBeforeFail: 6,
        sickPolicy: 'COUNT_AS_ATTENDED',
        latePolicy: 'HALF_PERIOD',
      },
      baseEvent
    );

    const shortSummary = formatCriteriaShortSummary(custom);
    expect(shortSummary).toContain('ฐาน 12 วัน (36 รอบ)');
    expect(shortSummary).toContain('85%');
    expect(shortSummary).toContain('ขาดไม่เกิน 3 รอบ');

    const broadcastLine = formatCriteriaBroadcastLine(custom);
    expect(broadcastLine).toContain('3 ช่วงเวลาต่อวัน');
    expect(broadcastLine).toContain('อนุโลมลาป่วยนับเป็นเข้าเวลา');
    expect(broadcastLine).toContain('มาสายนับ 0.5 รอบ');

    const msg = buildLineBroadcastText(
      'โครงการวิปัสสนา 12 วัน',
      { total: 50, passed: 45, review: 3, certIssued: 40 },
      custom
    );
    expect(msg).toContain('ฐาน 12 วัน / 36 รอบ');
    expect(msg).toContain('>= 85%');
  });

  it('evaluates non-meditation events (culture/service/field trip) without requiring Vipassana interviews', () => {
    const generalCriteria = resolveEvaluationCriteria({
      eventType: 'CULTURE',
      totalDays: 1,
      meditationConfig: {},
    });

    const attendedReg = makeRegWithDaily(undefined, {
      status: 'ATTENDED',
      vipassanaInterviews: undefined,
    });
    const registeredOnlyReg = makeRegWithDaily(undefined, {
      status: 'REGISTERED',
      vipassanaInterviews: undefined,
    });

    const passedRow = computeStudentEvaluationRow(attendedReg, generalCriteria, undefined, {
      requireInterview: false,
    });
    expect(passedRow.overallStatus).toBe('PASSED');
    expect(passedRow.attendancePercent).toBe(100);

    const reviewRow = computeStudentEvaluationRow(registeredOnlyReg, generalCriteria, undefined, {
      requireInterview: false,
    });
    expect(reviewRow.overallStatus).toBe('REVIEW');

    const generalLine = buildLineBroadcastText(
      'โครงการส่งเสริมศิลปวัฒนธรรม',
      { total: 30, passed: 28, review: 2, certIssued: 25 },
      generalCriteria,
      { isMeditation: false, certTitleTh: 'เกียรติบัตร' }
    );
    expect(generalLine).toContain('โครงการส่งเสริมศิลปวัฒนธรรม');
    expect(generalLine).toContain('เกียรติบัตรดิจิทัล');
    expect(generalLine).not.toContain('สอบอารมณ์สติปัฏฐาน');
  });
});

describe('interviewMasterHelpers', () => {
  it('picks the selected group primary Vipassana Master even when another admin/master is logged in', () => {
    const resolved = resolveInterviewMasterForGroup({
      selectedGroup: 2,
      groupMasters: ['พระครูปลัดภานุวัฒน์ วทฺฒโน'],
      loggedInUserName: 'พระครูสมุห์จุติรักษ์ อภิวฑฺโฒ (Admin)',
      groupSavedMasterName: null,
    });
    expect(resolved).toBe('พระครูปลัดภานุวัฒน์ วทฺฒโน');
  });

  it('prefers the matching logged-in master when a group has multiple assigned masters', () => {
    const resolved = resolveInterviewMasterForGroup({
      selectedGroup: 3,
      groupMasters: ['พระอาจารย์ ก', 'พระอาจารย์ ข'],
      loggedInUserName: 'พระอาจารย์ ข (ผู้ดูแล)',
      groupSavedMasterName: 'พระอาจารย์ ก',
    });
    expect(resolved).toBe('พระอาจารย์ ข');
  });

  it('falls back to group-scoped saved master name when no group master is configured', () => {
    const regs = [
      {
        id: 'reg-g1',
        eventId: 'ev-1',
        studentCode: '6701001',
        studentName: 'นิสิตกลุ่ม 1',
        groupNumber: 1,
        status: 'REGISTERED',
        createdAt: '2026-01-01T00:00:00.000Z',
        vipassanaInterviews: {
          s1: {
            sessionNumber: 1,
            meditationMasterName: 'พระอาจารย์กลุ่ม 1',
            checklist: {},
            result: 'PASS',
          },
        },
      },
      {
        id: 'reg-g2',
        eventId: 'ev-1',
        studentCode: '6701002',
        studentName: 'นิสิตกลุ่ม 2',
        groupNumber: 2,
        status: 'REGISTERED',
        createdAt: '2026-01-01T00:00:00.000Z',
        vipassanaInterviews: {
          s1: {
            sessionNumber: 1,
            meditationMasterName: 'พระอาจารย์กลุ่ม 2',
            checklist: {},
            result: 'PASS',
          },
        },
      },
    ] as EventRegistration[];

    const savedG2 = findSavedMasterNameForGroup(regs, 2, 1);
    expect(savedG2).toBe('พระอาจารย์กลุ่ม 2');

    const resolved = resolveInterviewMasterForGroup({
      selectedGroup: 2,
      groupMasters: [],
      loggedInUserName: 'เจ้าหน้าที่แอดมิน',
      groupSavedMasterName: savedG2,
    });
    expect(resolved).toBe('พระอาจารย์กลุ่ม 2');

    const resolvedEmptyGroup = resolveInterviewMasterForGroup({
      selectedGroup: 4,
      groupMasters: [],
      loggedInUserName: 'เจ้าหน้าที่แอดมิน (Admin)',
      groupSavedMasterName: findSavedMasterNameForGroup(regs, 4, 1),
    });
    expect(resolvedEmptyGroup).toBe('เจ้าหน้าที่แอดมิน');
  });

  it('scopes saved rows strictly to the selected group so other groups are never overwritten', () => {
    const rows = [
      { regId: 'r1', groupNumber: 1 },
      { regId: 'r2', groupNumber: 2 },
      { regId: 'r3', groupNumber: 2 },
      { regId: 'r4', groupNumber: 3 },
    ];

    expect(filterInterviewRowsForSave(rows, 2).map((r) => r.regId)).toEqual(['r2', 'r3']);
    expect(filterInterviewRowsForSave(rows, 'ALL')).toHaveLength(4);
  });
});

describe('interviewSummaryHelpers', () => {
  it('passes students who pass 1/1, 1/2, 2/2, 1/3, 2/3, or 3/3 sessions', () => {
    // 1 of 1
    expect(
      evaluateStudentInterviewSummary({ s1: 'PASS', groupHeldSessions: [1] })
    ).toMatchObject({ finalStatus: 'PASS', passedCount: 1, denominator: 1 });

    // 1 of 2 (with 1 fail)
    expect(
      evaluateStudentInterviewSummary({
        s1: 'NOT_PASS',
        s2: 'PASS',
        groupHeldSessions: [1, 2],
      })
    ).toMatchObject({ finalStatus: 'PASS', passedCount: 1, denominator: 2 });

    // 1 of 3 (with 2 fails)
    expect(
      evaluateStudentInterviewSummary({
        s1: 'NOT_PASS',
        s2: 'PASS',
        s3: 'NOT_PASS',
        groupHeldSessions: [1, 2, 3],
      })
    ).toMatchObject({ finalStatus: 'PASS', passedCount: 1, denominator: 3 });

    // 2 of 3
    expect(
      evaluateStudentInterviewSummary({
        s1: 'PASS',
        s2: 'NOT_PASS',
        s3: 'PASS',
        groupHeldSessions: [1, 2, 3],
      })
    ).toMatchObject({ finalStatus: 'PASS', passedCount: 2, denominator: 3 });

    // 3 of 3
    expect(
      evaluateStudentInterviewSummary({
        s1: 'PASS',
        s2: 'PASS',
        s3: 'PASS',
        groupHeldSessions: [1, 2, 3],
      })
    ).toMatchObject({ finalStatus: 'PASS', passedCount: 3, denominator: 3 });
  });

  it('fails students who fail 3/3, fail 2/2, fail 1/1, or are absent/have no exam results', () => {
    // Failed 3 of 3
    expect(
      evaluateStudentInterviewSummary({
        s1: 'NOT_PASS',
        s2: 'NOT_PASS',
        s3: 'NOT_PASS',
        groupHeldSessions: [1, 2, 3],
      })
    ).toMatchObject({ finalStatus: 'NOT_PASS', failReason: 'NOT_PASS_ALL', denominator: 3 });

    // Failed 2 of 2
    expect(
      evaluateStudentInterviewSummary({
        s1: 'NOT_PASS',
        s2: 'NOT_PASS',
        groupHeldSessions: [1, 2],
      })
    ).toMatchObject({ finalStatus: 'NOT_PASS', failReason: 'NOT_PASS_ALL', denominator: 2 });

    // Absent / no exam results in a 2-session group
    expect(
      evaluateStudentInterviewSummary({
        s1: 'PENDING',
        s2: 'PENDING',
        s3: 'PENDING',
        groupHeldSessions: [1, 2],
      })
    ).toMatchObject({ finalStatus: 'NOT_PASS', failReason: 'ABSENT_NO_EXAM', denominator: 2 });

    // Whole group has 0 recorded exam sessions -> NO_SYSTEM_DATA (paper ledger used instead)
    expect(
      evaluateStudentInterviewSummary({ groupHeldSessions: [] })
    ).toMatchObject({
      finalStatus: 'NO_SYSTEM_DATA',
      failReason: 'GROUP_NOT_USING_SYSTEM',
      isGroupNotUsingSystem: true,
      denominator: 0,
    });
  });

  it('builds accurate per-group summary stats when Group 1 holds 2 sessions, Group 2 holds 3 sessions, and Group 7 does not use the system', () => {
    const mockEvent = {
      id: 'ev-1',
      title: 'วิปัสสนากรรมฐาน',
      meditationConfig: {
        groupAssignments: {
          '1': { groupName: 'ไทย', vipassanaMasters: ['พระมหาไพศาล ดิษฐพันธ์'] },
          '2': { groupName: 'ไทย', vipassanaMasters: ['พระครูปลัดภานุวัฒน์'] },
          '7': { groupName: 'กลุ่มที่ 7', vipassanaMasters: ['พระครูสังฆรักษ์ธนวัฒน์'] },
        },
      },
    } as unknown as StudentEvent;

    const regs = [
      // Group 1 (2 sessions held): 1 pass (1/2), 1 fail (0/2), 1 absent
      {
        id: 'g1-1',
        eventId: 'ev-1',
        studentCode: '6701',
        studentName: 'พระ ก',
        groupNumber: 1,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        vipassanaInterviews: {
          s1: { sessionNumber: 1, checklist: {}, result: 'NOT_PASS' },
          s2: { sessionNumber: 2, checklist: {}, result: 'PASS' },
        },
      },
      {
        id: 'g1-2',
        eventId: 'ev-1',
        studentCode: '6702',
        studentName: 'พระ ข',
        groupNumber: 1,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        vipassanaInterviews: {
          s1: { sessionNumber: 1, checklist: {}, result: 'NOT_PASS' },
          s2: { sessionNumber: 2, checklist: {}, result: 'NOT_PASS' },
        },
      },
      {
        id: 'g1-3',
        eventId: 'ev-1',
        studentCode: '6703',
        studentName: 'พระ ค',
        groupNumber: 1,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
      // Group 2 (3 sessions held): 1 pass (2/3), 1 fail (0/3)
      {
        id: 'g2-1',
        eventId: 'ev-1',
        studentCode: '6704',
        studentName: 'พระ ง',
        groupNumber: 2,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        vipassanaInterviews: {
          s1: { sessionNumber: 1, checklist: {}, result: 'PASS' },
          s2: { sessionNumber: 2, checklist: {}, result: 'NOT_PASS' },
          s3: { sessionNumber: 3, checklist: {}, result: 'PASS' },
        },
      },
      {
        id: 'g2-2',
        eventId: 'ev-1',
        studentCode: '6705',
        studentName: 'พระ จ',
        groupNumber: 2,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        vipassanaInterviews: {
          s1: { sessionNumber: 1, checklist: {}, result: 'NOT_PASS' },
          s2: { sessionNumber: 2, checklist: {}, result: 'NOT_PASS' },
          s3: { sessionNumber: 3, checklist: {}, result: 'NOT_PASS' },
        },
      },
      // Group 7 (0 sessions held in system -> paper ledger / NO_SYSTEM_DATA)
      {
        id: 'g7-1',
        eventId: 'ev-1',
        studentCode: '6707',
        studentName: 'Soriya',
        groupNumber: 7,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
      {
        id: 'g7-2',
        eventId: 'ev-1',
        studentCode: '6708',
        studentName: 'Wicitta',
        groupNumber: 7,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
    ] as EventRegistration[];

    const { studentSummaries, groupSummaries } = buildInterviewSummaryData({
      registrations: regs,
      event: mockEvent,
    });

    expect(groupSummaries).toHaveLength(3);
    expect(groupSummaries[0]).toMatchObject({
      groupNumber: 1,
      isNotUsingSystem: false,
      heldSessions: [1, 2],
      total: 3,
      passed: 1,
      notPassed: 2,
      noSystemData: 0,
      failedByExam: 1,
      failedByAbsent: 1,
    });
    expect(groupSummaries[1]).toMatchObject({
      groupNumber: 2,
      isNotUsingSystem: false,
      heldSessions: [1, 2, 3],
      total: 2,
      passed: 1,
      notPassed: 1,
      noSystemData: 0,
      failedByExam: 1,
      failedByAbsent: 0,
    });
    expect(groupSummaries[2]).toMatchObject({
      groupNumber: 7,
      groupLabel: 'กลุ่ม 7',
      isNotUsingSystem: true,
      heldSessions: [],
      total: 2,
      passed: 0,
      notPassed: 0,
      noSystemData: 2,
    });

    expect(studentSummaries.find((s) => s.regId === 'g1-1')?.finalStatus).toBe('PASS');
    expect(studentSummaries.find((s) => s.regId === 'g1-2')?.finalStatus).toBe('NOT_PASS');
    expect(studentSummaries.find((s) => s.regId === 'g1-3')?.finalStatus).toBe('NOT_PASS');
    expect(studentSummaries.find((s) => s.regId === 'g2-1')?.finalStatus).toBe('PASS');
    expect(studentSummaries.find((s) => s.regId === 'g2-2')?.finalStatus).toBe('NOT_PASS');
    expect(studentSummaries.find((s) => s.regId === 'g7-1')?.finalStatus).toBe('NO_SYSTEM_DATA');
    expect(studentSummaries.find((s) => s.regId === 'g7-2')?.isGroupNotUsingSystem).toBe(true);
  });

  it('strictly isolates session 1, 2, and 3 rows so switching to session 2 starts fresh for all 10 students without leaking session 1 results', () => {
    // 10 students in Group 1: Session 1 has 7 PASS and 3 NOT_PASS; Session 2 has not been recorded yet
    const regs: EventRegistration[] = Array.from({ length: 10 }, (_, idx) => {
      const n = idx + 1;
      const isPassS1 = n <= 7;
      return {
        id: `s-${n}`,
        eventId: 'ev-1',
        studentCode: `67010${String(n).padStart(2, '0')}`,
        studentName: `นิสิต ${n}`,
        groupNumber: 1,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        vipassanaInterviews: {
          s1: {
            sessionNumber: 1,
            date: '2026-12-10',
            checklist: { standing: true, sitting: isPassS1 },
            result: isPassS1 ? 'PASS' : 'NOT_PASS',
            remarks: isPassS1 ? 'ผ่านรอบ 1' : 'ยังไม่ผ่านรอบ 1',
          },
        },
      } as EventRegistration;
    });

    // Load Session 1
    const s1Rows = buildInterviewRowsForSession({
      registrations: regs,
      sessionNumber: 1,
    });
    expect(Object.values(s1Rows).filter((r) => r.result === 'PASS')).toHaveLength(7);
    expect(Object.values(s1Rows).filter((r) => r.result === 'NOT_PASS')).toHaveLength(3);

    // Switch to Session 2 passing Session 1's rows as previousRows -> MUST NOT leak Session 1!
    const s2Rows = buildInterviewRowsForSession({
      registrations: regs,
      sessionNumber: 2,
      previousRows: s1Rows,
      previousSessionNumber: 1,
    });
    expect(Object.values(s2Rows)).toHaveLength(10);
    expect(Object.values(s2Rows).filter((r) => r.result === 'PENDING')).toHaveLength(10);
    expect(Object.values(s2Rows).filter((r) => r.result === 'PASS')).toHaveLength(0);
    expect(Object.values(s2Rows).filter((r) => r.result === 'NOT_PASS')).toHaveLength(0);
    expect(s2Rows['s-1'].checklist).toEqual({});
    expect(s2Rows['s-1'].remarks).toBe('');
    expect(s2Rows['s-10'].remarks).toBe('');

    // Refreshing registrations while STAYING on Session 2 preserves unsaved Session 2 drafts
    const s2Drafts = {
      ...s2Rows,
      's-8': {
        ...s2Rows['s-8'],
        result: 'PASS' as const,
        checklist: { sitting: true },
        remarks: 'ผ่านในครั้งที่ 2',
      },
    };
    const s2AfterSameSessionRefresh = buildInterviewRowsForSession({
      registrations: regs,
      sessionNumber: 2,
      previousRows: s2Drafts,
      previousSessionNumber: 2,
    });
    expect(s2AfterSameSessionRefresh['s-8'].result).toBe('PASS');
    expect(s2AfterSameSessionRefresh['s-8'].remarks).toBe('ผ่านในครั้งที่ 2');
    expect(s2AfterSameSessionRefresh['s-1'].result).toBe('PENDING');

    // Switching from Session 2 (with draft) to Session 3 MUST start clean again
    const s3Rows = buildInterviewRowsForSession({
      registrations: regs,
      sessionNumber: 3,
      previousRows: s2Drafts,
      previousSessionNumber: 2,
    });
    expect(Object.values(s3Rows).filter((r) => r.result === 'PENDING')).toHaveLength(10);
    expect(s3Rows['s-8'].result).toBe('PENDING');

    // Summary reflects Session 1 (saved) + Session 2 (independent draft) without cross-contamination
    const mockEvent = { id: 'ev-1', title: 'วิปัสสนา' } as StudentEvent;
    const summary = buildInterviewSummaryData({
      registrations: regs,
      event: mockEvent,
      activeSession: 2,
      localRows: s2Drafts,
    });
    // s-1 passed S1, still PENDING (absent so far) in S2 -> PASS (1/2)
    expect(summary.studentSummaries.find((s) => s.regId === 's-1')).toMatchObject({
      s1: 'PASS',
      s2: 'PENDING',
      s3: 'PENDING',
      finalStatus: 'PASS',
      passedCount: 1,
    });
    // s-8 failed S1, passed S2 -> PASS (1/2)
    expect(summary.studentSummaries.find((s) => s.regId === 's-8')).toMatchObject({
      s1: 'NOT_PASS',
      s2: 'PASS',
      s3: 'PENDING',
      finalStatus: 'PASS',
      passedCount: 1,
    });
    // s-9 failed S1, PENDING in S2 -> NOT_PASS
    expect(summary.studentSummaries.find((s) => s.regId === 's-9')).toMatchObject({
      s1: 'NOT_PASS',
      s2: 'PENDING',
      finalStatus: 'NOT_PASS',
    });
  });
});

describe('attendanceSummaryHelpers', () => {
  it('computes cumulative 4-period attendance per student and per group, preserving remarks and detecting non-system groups', () => {
    const mockEvent = {
      id: 'ev-att',
      title: 'วิปัสสนา 2 วัน',
      totalDays: 2,
      meditationConfig: {
        evaluationCriteria: {
          totalDays: 2,
          periodsPerDay: 4,
          minAttendancePercent: 75,
          maxAbsentPeriodsForPass: 2,
          maxAbsentPeriodsBeforeFail: 4,
          sickPolicy: 'EXCLUDE_FROM_ATTENDED',
          latePolicy: 'COUNT_AS_PRESENT',
          allowPassByAbsentLimit: false,
        },
        groupAssignments: {
          '1': { groupName: 'ไทย', advisors: ['อ.ผู้ดูแล 1'], notes: 'บันทึกครบทุกวัน' },
          '5': { groupName: 'กลุ่มที่ 5', advisors: ['อ.ผู้ดูแล 5'] },
        },
      },
    } as unknown as StudentEvent;

    const regs = [
      {
        id: 'a1',
        eventId: 'ev-att',
        studentCode: '6701',
        studentName: 'พระ ก',
        groupNumber: 1,
        remarks: 'ตั้งใจปฏิบัติมาก',
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        dailyAttendance: {
          day_1: {
            p1: { status: 'PRESENT' },
            p2: { status: 'PRESENT' },
            p3: { status: 'PRESENT' },
            p4: { status: 'LATE' },
          },
          day_2: {
            p1: { status: 'PRESENT' },
            p2: { status: 'PRESENT' },
            p3: { status: 'SICK' },
            p4: { status: 'ABSENT' },
          },
        },
      },
      {
        id: 'a2',
        eventId: 'ev-att',
        studentCode: '6702',
        studentName: 'พระ ข',
        groupNumber: 1,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
        dailyAttendance: {
          day_1: {
            p1: { status: 'ABSENT' },
            p2: { status: 'ABSENT' },
            p3: { status: 'ABSENT' },
            p4: { status: 'PRESENT' },
          },
        },
      },
      {
        id: 'a3',
        eventId: 'ev-att',
        studentCode: '6703',
        studentName: 'พระ ค',
        groupNumber: 5,
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
    ] as EventRegistration[];

    const { studentSummaries, groupSummaries } = buildAttendanceSummaryData({
      registrations: regs,
      event: mockEvent,
    });

    const s1 = studentSummaries.find((s) => s.regId === 'a1')!;
    expect(s1).toMatchObject({
      presentCount: 5,
      lateCount: 1,
      sickCount: 1,
      absentCount: 1,
      attendedPeriods: 6,
      attendancePercent: 75,
      fullDaysCompleted: 1,
      status: 'PASS',
      remarks: 'ตั้งใจปฏิบัติมาก',
    });

    const s2 = studentSummaries.find((s) => s.regId === 'a2')!;
    expect(s2).toMatchObject({
      absentCount: 3,
      status: 'NOT_PASS',
    });

    const s3 = studentSummaries.find((s) => s.regId === 'a3')!;
    expect(s3).toMatchObject({
      status: 'NO_SYSTEM_DATA',
      isGroupNotUsingSystem: true,
    });

    expect(groupSummaries).toHaveLength(2);
    expect(groupSummaries[0]).toMatchObject({
      groupNumber: 1,
      recordedDaysCount: 2,
      passedCount: 1,
      notPassedCount: 1,
      groupNotes: 'บันทึกครบทุกวัน',
    });
    expect(groupSummaries[1]).toMatchObject({
      groupNumber: 5,
      groupLabel: 'กลุ่ม 5',
      isNotUsingSystem: true,
      noSystemDataCount: 1,
    });
  });
});
