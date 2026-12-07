import { describe, expect, it } from 'vitest';
import {
  applyPromotionActionToCandidate,
  buildInitialPromotionDraft,
  filterAdminStudents,
  findInactiveRegistryStudents,
} from './studentPromotionHelpers';
import type { Student } from '@/types';

const makeStudent = (overrides: Partial<Student>): Student =>
  ({
    id: 's1',
    studentCode: '6701001',
    firstName: 'สมชาย',
    lastName: 'ใจดี',
    fullName: 'พระสมชาย ใจดี',
    yearLevel: 2,
    studyStatus: 'ปกติ',
    programType: 'THAI',
    nationality: 'ไทย',
    ...overrides,
  }) as Student;

describe('studentPromotionHelpers', () => {
  it('auto-computes promotion defaults for year 1-3, year 4, and already finished students', () => {
    const draft = buildInitialPromotionDraft([
      makeStudent({ studentCode: '101', yearLevel: 2, studyStatus: 'ปกติ' }),
      makeStudent({ studentCode: '102', yearLevel: 4, studyStatus: 'ปกติ' }),
      makeStudent({ studentCode: '103', yearLevel: 4, studyStatus: 'สำเร็จการศึกษา' }),
    ]);

    expect(draft['101'].actionType).toBe('PROMOTE');
    expect(draft['101'].newYear).toBe(3);
    expect(draft['101'].selected).toBe(true);

    expect(draft['102'].actionType).toBe('GRADUATE');
    expect(draft['102'].newStatus).toBe('สำเร็จการศึกษา');
    expect(draft['102'].selected).toBe(true);

    expect(draft['103'].selected).toBe(false);
  });

  it('applies REPEAT and DROP actions preserving current year', () => {
    const draft = buildInitialPromotionDraft([makeStudent({ studentCode: '101', yearLevel: 2 })]);
    const repeated = applyPromotionActionToCandidate(draft['101'], 'REPEAT');
    expect(repeated.newYear).toBe(2);
    expect(repeated.newStatus).toBe('ซ้ำชั้น');

    const dropped = applyPromotionActionToCandidate(draft['101'], 'DROP');
    expect(dropped.newStatus).toBe('รักษาสภาพ');
  });

  it('filters students by program, year, and search and detects inactive students', () => {
    const list = [
      makeStudent({ studentCode: '6701', programType: 'THAI', yearLevel: 1, studyStatus: 'ปกติ' }),
      makeStudent({
        studentCode: '6702',
        programType: 'ENGLISH',
        yearLevel: 2,
        nationality: 'Myanmar',
        studyStatus: 'ลาออก',
      }),
    ];

    const filtered = filterAdminStudents({
      studentsList: list,
      studentProgramFilter: 'ENGLISH',
      studentStatusFilter: 'ALL',
      studentYearFilter: '2',
      studentSearch: 'myanmar',
    });
    expect(filtered.map((s) => s.studentCode)).toEqual(['6702']);
    expect(findInactiveRegistryStudents(list).map((s) => s.studentCode)).toEqual(['6702']);
  });
});
