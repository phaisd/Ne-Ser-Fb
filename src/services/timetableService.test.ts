import { beforeEach, describe, expect, it, vi } from 'vitest';

const localFixtures: Record<string, unknown> = {};

vi.mock('./storageHelper', () => ({
  readLocalJson: vi.fn((file: string, fallback: unknown) =>
    file in localFixtures ? structuredClone(localFixtures[file]) : structuredClone(fallback)
  ),
  getSheetsClient: vi.fn(() => null),
}));

vi.mock('./courseService', () => ({
  getCourses: vi.fn(async () => [
    { courseCode: '000 101', instructor: 'พระมหาสมชาย / ดร.วิชัย*' },
  ]),
}));

import {
  formatTimeSlotString,
  parseTimetableMetadata,
  getTimetables,
  getInstructors,
} from './timetableService';

describe('timetableService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const k of Object.keys(localFixtures)) delete localFixtures[k];
  });

  it('normalizes time slot strings across formats', () => {
    expect(formatTimeSlotString('9')).toBe('09.00');
    expect(formatTimeSlotString('11.3')).toBe('11.30');
    expect(formatTimeSlotString('13:00')).toBe('13.00');
    expect(formatTimeSlotString('15:15')).toBe('15.15');
    expect(formatTimeSlotString('')).toBe('');
  });

  it('extracts degreeLevel, programType, and major from timetable titles', () => {
    expect(
      parseTimetableMetadata('ตารางสอนพุทธศาสตรบัณฑิต สาขาวิชาพระพุทธศาสนา (ภาคปกติ)')
    ).toEqual({
      degreeLevel: 'ปริญญาตรี',
      programType: 'THAI',
      major: 'พระพุทธศาสนา',
    });

    expect(
      parseTimetableMetadata('พุทธศาสตรมหาบัณฑิต (หลักสูตรภาษาอังกฤษ)', 'Master of Arts in Buddhism')
    ).toEqual({
      degreeLevel: 'ปริญญาโท',
      programType: 'ENGLISH',
      major: 'พระพุทธศาสนา',
    });

    expect(parseTimetableMetadata('พุทธศาสตรดุษฎีบัณฑิต วิปัสสนาภาวนา')).toEqual({
      degreeLevel: 'ปริญญาเอก',
      programType: 'THAI',
      major: 'วิปัสสนาภาวนา',
    });
  });

  it('flattens local timetables, enriches instructors from courses, and deduplicates instructors', async () => {
    localFixtures['courses.json'] = [
      { courseCode: '101 201', academicYear: '2569', semester: 1, instructor: 'พระครูกิตติ' },
    ];
    localFixtures['timetables.json'] = [
      {
        academicYear: '2569',
        semester: 1,
        yearLevel: 2,
        titleTh: 'ตารางสอนพุทธศาสตรบัณฑิต สาขาวิชาศาสนาและปรัชญา',
        room: 'B201',
        scheduleData: [
          {
            courseCode: '101 201',
            courseName: 'ปรัชญาอินเดีย',
            dayOfWeek: 1,
            startTime: '9',
            endTime: '11.3',
          },
          // Duplicate slot should be deduplicated
          {
            courseCode: '101 201',
            courseName: 'ปรัชญาอินเดีย',
            dayOfWeek: 1,
            startTime: '09:00',
            endTime: '11.30',
          },
        ],
      },
    ];

    const items = await getTimetables();
    const matched = items.filter((i) => i.courseCode === '101 201' && i.room === 'B201');
    expect(matched).toHaveLength(1);
    expect(matched[0].startTime).toBe('09.00');
    expect(matched[0].endTime).toBe('11.30');
    expect(matched[0].instructor).toBe('พระครูกิตติ');

    const instructors = await getInstructors();
    expect(instructors).toContain('พระครูกิตติ');
    expect(instructors).toContain('พระมหาสมชาย');
    expect(instructors).toContain('ดร.วิชัย');
  });
});
