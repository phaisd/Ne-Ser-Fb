import { describe, it, expect } from 'vitest';
import type { AdvisorAssignment, InstructorAccount, Student } from '@/types';
import {
  buildInstructorLookup,
  findUnassignedActiveStudents,
  normalizeDegreeCategory,
  normalizeMajorKey,
  previewAssignmentMatches,
  resolveAdviseesForInstructor,
  resolveAdvisorsForStudent,
} from './advisorMatcher';

const instructors: InstructorAccount[] = [
  {
    id: 'inst-y1',
    name: 'พระมหาสมชาย (ประจำปี 1)',
    email: 'somchai@mcu.ac.th',
    phoneNumber: '0811111111',
    showPhoneToAdvisees: false,
    advisorOfficeHours: 'จันทร์ 13:00-15:00',
  },
  {
    id: 'inst-y2',
    name: 'ดร.วิชัย (ประจำปี 2)',
    email: 'wichai@mcu.ac.th',
    phoneNumber: '0822222222',
    showPhoneToAdvisees: true,
  },
  {
    id: 'inst-cohort68',
    name: 'ผศ.ดร.สุชาติ (ดูแลรุ่น 68 จนจบ)',
    email: 'suchart@mcu.ac.th',
  },
  {
    id: 'inst-thesis',
    name: 'รศ.ดร.ประเสริฐ (ที่ปรึกษาวิทยานิพนธ์)',
    email: 'prasert@mcu.ac.th',
  },
];

const lookup = buildInstructorLookup(instructors);

const makeAssignment = (partial: Partial<AdvisorAssignment>): AdvisorAssignment => ({
  id: 'asgn-1',
  title: 'Test',
  mode: 'FIXED_YEAR',
  roleType: 'PRIMARY',
  advisorIds: ['inst-y1'],
  criteria: {},
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  createdBy: 'admin',
  updatedAt: '2026-01-01T00:00:00Z',
  ...partial,
});

describe('advisorMatcher normalization', () => {
  it('normalizes messy Thai and English degree labels consistently', () => {
    expect(normalizeDegreeCategory('ปริญญาตรี (B.A. English Program)')).toBe('BACHELOR');
    expect(normalizeDegreeCategory('ป.ตรี (B.A. English Program)')).toBe('BACHELOR');
    expect(normalizeDegreeCategory('Bachelor of Arts Program (4-Year Undergraduate Program)')).toBe('BACHELOR');
    expect(normalizeDegreeCategory('ป.โท (M.A.)')).toBe('MASTER');
    expect(normalizeDegreeCategory('ปริญญาเอก (Ph.D.)')).toBe('DOCTORAL');
    expect(normalizeDegreeCategory('ปริญญาเอก (พุทธศาสตรดุษฎีบัณฑิต)')).toBe('DOCTORAL');
  });

  it('normalizes Thai and English major variants to identical canonical keys', () => {
    expect(normalizeMajorKey('สาขาวิชาปรัชญา')).toBe('PHILOSOPHY');
    expect(normalizeMajorKey('Philosophy')).toBe('PHILOSOPHY');
    expect(normalizeMajorKey('ศาสนาและปรัชญา (ภาคภาษาอังกฤษ)')).toBe('RELIGION_PHILOSOPHY');
    expect(normalizeMajorKey('Religion and Philosophy (English Program)')).toBe('RELIGION_PHILOSOPHY');
    expect(normalizeMajorKey('พระพุทธศาสนา (ภาคภาษาอังกฤษ)')).toBe('BUDDHIST_STUDIES');
    expect(normalizeMajorKey('Buddhist Studies')).toBe('BUDDHIST_STUDIES');
  });
});

describe('advisorMatcher 3-mode resolution & academic year promotion', () => {
  it('rotates students automatically for FIXED_YEAR when yearLevel advances from 1 to 2', () => {
    const assignments: AdvisorAssignment[] = [
      makeAssignment({
        id: 'fixed-y1',
        title: 'ป.ตรี ปรัชญา ปี 1 (ประจำชั้นปี)',
        mode: 'FIXED_YEAR',
        advisorIds: ['inst-y1'],
        criteria: { degreeCategory: 'BACHELOR', majorKey: 'PHILOSOPHY', yearLevel: 1 },
      }),
      makeAssignment({
        id: 'fixed-y2',
        title: 'ป.ตรี ปรัชญา ปี 2 (ประจำชั้นปี)',
        mode: 'FIXED_YEAR',
        advisorIds: ['inst-y2'],
        criteria: { degreeCategory: 'BACHELOR', majorKey: 'PHILOSOPHY', yearLevel: 2 },
      }),
    ];

    const studentYear1: Student = {
      studentCode: '6801501001',
      firstName: 'สมชาย',
      lastName: 'ใจดี',
      degree: 'ปริญญาตรี (B.A. Thai Program)',
      major: 'สาขาวิชาปรัชญา',
      yearLevel: 1,
      programType: 'THAI',
      studyStatus: 'ปกติ',
    };

    // Year 1 -> Advisor Y1
    const resY1 = resolveAdvisorsForStudent(studentYear1, assignments, lookup);
    expect(resY1.primaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-y1']);
    expect(resY1.effectiveMode).toBe('FIXED_YEAR');
    // Phone privacy respected when showPhoneToAdvisees is false
    expect(resY1.primaryAdvisors[0].phoneNumber).toBeUndefined();

    // After promotion to Year 2 -> rotates automatically to Advisor Y2, new Year 1 joins Advisor Y1
    const promotedStudent: Student = { ...studentYear1, yearLevel: 2 };
    const newFreshman: Student = { ...studentYear1, studentCode: '6901501001', yearLevel: 1 };

    const resPromoted = resolveAdvisorsForStudent(promotedStudent, assignments, lookup);
    expect(resPromoted.primaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-y2']);
    expect(resPromoted.primaryAdvisors[0].phoneNumber).toBe('0822222222');

    const y1Advisees = resolveAdviseesForInstructor('inst-y1', [promotedStudent, newFreshman], assignments, lookup);
    expect(y1Advisees.map((x) => x.student.studentCode)).toEqual(['6901501001']);
  });

  it('keeps COHORT_UNTIL_GRAD students with the same advisor across year promotions and overrides FIXED_YEAR', () => {
    const assignments: AdvisorAssignment[] = [
      makeAssignment({
        id: 'fixed-y1',
        title: 'ประจำปี 1',
        mode: 'FIXED_YEAR',
        advisorIds: ['inst-y1'],
        criteria: { degreeCategory: 'BACHELOR', majorKey: 'BUDDHIST_STUDIES', yearLevel: 1 },
      }),
      makeAssignment({
        id: 'cohort-68',
        title: 'ดูแลรุ่น 68 จนจบ',
        mode: 'COHORT_UNTIL_GRAD',
        advisorIds: ['inst-cohort68'],
        criteria: {
          degreeCategory: 'BACHELOR',
          majorKey: 'BUDDHIST_STUDIES',
          cohortStrategy: 'CODE_PREFIX',
          cohortCodePrefixes: ['68'],
        },
      }),
    ];

    const stu68Year1: Student = {
      studentCode: '6801502005',
      firstName: 'Aung',
      lastName: 'Min',
      degree: 'ป.ตรี (B.A. English Program)',
      major: 'Buddhist Studies',
      yearLevel: 1,
      programType: 'ENGLISH',
      studyStatus: 'ปกติ',
    };

    // Cohort overrides Fixed Year even while in Year 1
    const atY1 = resolveAdvisorsForStudent(stu68Year1, assignments, lookup);
    expect(atY1.primaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-cohort68']);
    expect(atY1.effectiveMode).toBe('COHORT_UNTIL_GRAD');

    // Still with inst-cohort68 in Year 4!
    const atY4 = resolveAdvisorsForStudent({ ...stu68Year1, yearLevel: 4 }, assignments, lookup);
    expect(atY4.primaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-cohort68']);

    // Once graduated, excluded from active advisees unless includeInactive=true
    const graduated: Student = { ...stu68Year1, studyStatus: 'GRADUATED' };
    expect(resolveAdviseesForInstructor('inst-cohort68', [graduated], assignments, lookup)).toHaveLength(0);
    expect(
      resolveAdviseesForInstructor('inst-cohort68', [graduated], assignments, lookup, { includeInactive: true })
    ).toHaveLength(1);
  });

  it('handles INDIVIDUAL OVERRIDE vs SUPPLEMENT (thesis advisor) and pinned cohort members', () => {
    const assignments: AdvisorAssignment[] = [
      makeAssignment({
        id: 'cohort-pinned',
        title: 'กลุ่ม ป.เอก รุ่นพิเศษ',
        mode: 'COHORT_UNTIL_GRAD',
        advisorIds: ['inst-cohort68'],
        criteria: {
          cohortStrategy: 'PINNED_MEMBERS',
          pinnedStudentCodes: ['231001'],
        },
      }),
      makeAssignment({
        id: 'thesis-1',
        title: 'ที่ปรึกษาวิทยานิพนธ์',
        mode: 'INDIVIDUAL',
        roleType: 'THESIS_ADVISOR',
        overridePolicy: 'SUPPLEMENT',
        advisorIds: ['inst-thesis'],
        criteria: { studentCode: '231001' },
      }),
    ];

    const phdStudent: Student = {
      studentCode: '231001',
      firstName: 'จาตุรงค์',
      lastName: 'อาจารสุโภ',
      degree: 'ปริญญาเอก (Ph.D.)',
      major: 'สาขาวิชาปรัชญา',
      yearLevel: 1,
      studyStatus: 'ปกติ',
    };

    const resolved = resolveAdvisorsForStudent(phdStudent, assignments, lookup);
    expect(resolved.primaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-cohort68']);
    expect(resolved.secondaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-thesis']);

    // Adding an INDIVIDUAL OVERRIDE replaces cohort primary advisor while preserving supplement thesis advisor
    const overrideAsgn = makeAssignment({
      id: 'ind-override',
      title: 'ย้ายอาจารย์เฉพาะราย',
      mode: 'INDIVIDUAL',
      roleType: 'PRIMARY',
      overridePolicy: 'OVERRIDE',
      advisorIds: ['inst-y2'],
      criteria: { studentCode: '231001' },
    });

    const afterOverride = resolveAdvisorsForStudent(phdStudent, [...assignments, overrideAsgn], lookup);
    expect(afterOverride.primaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-y2']);
    expect(afterOverride.secondaryAdvisors.map((a) => a.advisorId)).toEqual(['inst-thesis']);
  });

  it('previews conflicts accurately and identifies unassigned active students', () => {
    const students: Student[] = [
      {
        studentCode: '6801501001',
        firstName: 'A',
        lastName: 'B',
        degree: 'ปริญญาตรี',
        major: 'ปรัชญา',
        yearLevel: 1,
        studyStatus: 'ปกติ',
      },
      {
        studentCode: '6701501002',
        firstName: 'C',
        lastName: 'D',
        degree: 'ปริญญาตรี',
        major: 'บาลีสันสกฤต',
        yearLevel: 2,
        studyStatus: 'ปกติ',
      },
    ];

    const existing = [
      makeAssignment({
        id: 'cohort-68',
        title: 'รุ่น 68',
        mode: 'COHORT_UNTIL_GRAD',
        advisorIds: ['inst-cohort68'],
        criteria: { cohortStrategy: 'CODE_PREFIX', cohortCodePrefixes: ['68'] },
      }),
    ];

    const candidateFixedY1 = makeAssignment({
      id: '__preview__',
      title: 'ประจำปี 1',
      mode: 'FIXED_YEAR',
      advisorIds: ['inst-y1'],
      criteria: { degreeCategory: 'BACHELOR', yearLevel: 1 },
    });

    const preview = previewAssignmentMatches(candidateFixedY1, existing, students, lookup);
    expect(preview.directMatchedCount).toBe(1);
    expect(preview.effectiveMatchedCount).toBe(0);
    expect(preview.overriddenCount).toBe(1);

    const unassigned = findUnassignedActiveStudents(students, existing, lookup);
    expect(unassigned.map((s) => s.studentCode)).toEqual(['6701501002']);
  });
});
