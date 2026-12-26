import type {
  AdvisorAssignment,
  AdvisorAssignmentCriteria,
  AdvisorAssignmentMode,
  AdvisorOverridePolicy,
  AdvisorRoleType,
  DegreeCategory,
  InstructorAccount,
  ResolvedAdvisorContact,
  Student,
  StudentAdvisorSummary,
} from '@/types';

export const DEGREE_CATEGORY_OPTIONS: Array<{ value: DegreeCategory; label: string; shortLabel: string }> = [
  { value: 'ALL', label: 'ทุกระดับการศึกษา', shortLabel: 'ทุกระดับ' },
  { value: 'BACHELOR', label: 'ปริญญาตรี (B.A.)', shortLabel: 'ป.ตรี' },
  { value: 'MASTER', label: 'ปริญญาโท (M.A.)', shortLabel: 'ป.โท' },
  { value: 'DOCTORAL', label: 'ปริญญาเอก (Ph.D.)', shortLabel: 'ป.เอก' },
  { value: 'CERTIFICATE', label: 'ประกาศนียบัตร', shortLabel: 'ป.บ.' },
];

export const STANDARD_MAJOR_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'ALL', label: 'ทุกสาขาวิชา' },
  { key: 'BUDDHIST_STUDIES', label: 'พระพุทธศาสนา (Buddhist Studies)' },
  { key: 'PHILOSOPHY', label: 'ปรัชญา (Philosophy)' },
  { key: 'RELIGION_PHILOSOPHY', label: 'ศาสนาและปรัชญา (Religion and Philosophy)' },
  { key: 'TIPITAKA', label: 'พระไตรปิฎกศึกษา (Tipitaka Studies)' },
  { key: 'PALI_SANSKRIT', label: 'บาลีสันสกฤต (Pali & Sanskrit)' },
  { key: 'VIPASSANA', label: 'วิปัสสนาภาวนา (Vipassana Meditation)' },
];

export const ADVISOR_MODE_META: Record<
  AdvisorAssignmentMode,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  FIXED_YEAR: {
    label: 'ประจำชั้นปีทุกปี (หมุนเวียนตามชั้นปี)',
    shortLabel: 'ประจำชั้นปี',
    description:
      'ดูแลนิสิตตามชั้นปีที่กำหนด เช่น เฉพาะปี 1 ทุกปีการศึกษา เมื่อนิสิตเลื่อนเป็นปี 2 จะย้ายไปอยู่กับอาจารย์ปี 2 อัตโนมัติ และนิสิตปี 1 ชุดใหม่จะเข้ามาแทน',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  COHORT_UNTIL_GRAD: {
    label: 'ดูแลกลุ่ม/รุ่นต่อเนื่องจนจบหลักสูตร',
    shortLabel: 'ดูแลตามรุ่นจนจบ',
    description:
      'ดูแลนิสิตกลุ่มเดิมต่อเนื่องจากปี 1 จนสำเร็จการศึกษา โดยอิงรหัสรุ่นเข้าศึกษา (เช่น รหัสขึ้นต้น 68) หรือรายชื่อนิสิตที่ตรึงเข้ากลุ่มไว้',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  INDIVIDUAL: {
    label: 'รายบุคคล / ที่ปรึกษาวิทยานิพนธ์ / เคสพิเศษ',
    shortLabel: 'รายบุคคล',
    description:
      'กำหนดอาจารย์ที่ปรึกษาให้นิสิตเป็นรายคน เหมาะกับ ป.โท–ป.เอก ที่ปรึกษาวิทยานิพนธ์ หรือกรณีขอย้ายอาจารย์ที่ปรึกษาเฉพาะราย',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
};

export const ADVISOR_ROLE_LABELS: Record<AdvisorRoleType, string> = {
  PRIMARY: 'อาจารย์ที่ปรึกษาหลัก',
  CO_ADVISOR: 'อาจารย์ที่ปรึกษาร่วม',
  THESIS_ADVISOR: 'อาจารย์ที่ปรึกษาวิทยานิพนธ์',
};

const INACTIVE_STATUS_KEYWORDS = [
  'GRADUATED',
  'RESIGNED',
  'RETIRED',
  'จบการศึกษา',
  'สำเร็จการศึกษา',
  'ลาออก',
  'พ้นสภาพ',
  'พ้นสถานภาพ',
  'จำหน่าย',
];

export function isStudentInactiveForAdvising(student: Student): boolean {
  if (student.isActive === false) return true;
  const status = String(student.studyStatus || '').trim().toUpperCase();
  if (!status) return false;
  return INACTIVE_STATUS_KEYWORDS.some((kw) => status.includes(kw.toUpperCase()));
}

/**
 * Normalizes messy degree strings from students.json into canonical degree categories.
 */
export function normalizeDegreeCategory(degree?: string | null): DegreeCategory | 'UNKNOWN' {
  const raw = String(degree || '').trim().toLowerCase();
  if (!raw) return 'UNKNOWN';
  if (
    raw.includes('เอก') ||
    raw.includes('ph.d') ||
    raw.includes('phd') ||
    raw.includes('ดุษฎี') ||
    raw.includes('doctoral')
  ) {
    return 'DOCTORAL';
  }
  if (
    raw.includes('โท') ||
    raw.includes('m.a') ||
    raw.includes('master') ||
    raw.includes('มหาบัณฑิต')
  ) {
    return 'MASTER';
  }
  if (raw.includes('ประกาศนียบัตร') || raw.includes('cert') || raw.includes('ป.บ.')) {
    return 'CERTIFICATE';
  }
  if (
    raw.includes('ตรี') ||
    raw.includes('b.a') ||
    raw.includes('bachelor') ||
    raw.includes('undergraduate') ||
    raw.includes('บัณฑิต')
  ) {
    return 'BACHELOR';
  }
  return 'UNKNOWN';
}

/**
 * Normalizes Thai & English major names so Thai/EN variants of the same major align cleanly.
 */
export function normalizeMajorKey(major?: string | null): string {
  const raw = String(major || '').trim().toLowerCase();
  if (!raw || raw === 'all' || raw === 'ทุกสาขา' || raw === 'ทุกสาขาวิชา') return 'ALL';

  const cleaned = raw
    .replace(/สาขาวิชา/g, '')
    .replace(/\(ภาคภาษาไทย\)/g, '')
    .replace(/\(ภาคภาษาอังกฤษ\)/g, '')
    .replace(/\(english program\)/g, '')
    .replace(/\(thai program\)/g, '')
    .replace(/\(international\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    cleaned.includes('ศาสนาและปรัชญา') ||
    cleaned.includes('religion and philosophy') ||
    cleaned.includes('religion & philosophy')
  ) {
    return 'RELIGION_PHILOSOPHY';
  }
  if (cleaned.includes('พระไตรปิฎก') || cleaned.includes('tipitaka')) {
    return 'TIPITAKA';
  }
  if (cleaned.includes('บาลี') || cleaned.includes('pali') || cleaned.includes('sanskrit')) {
    return 'PALI_SANSKRIT';
  }
  if (cleaned.includes('วิปัสสนา') || cleaned.includes('vipassana') || cleaned.includes('meditation')) {
    return 'VIPASSANA';
  }
  if (cleaned === 'ปรัชญา' || cleaned === 'philosophy') {
    return 'PHILOSOPHY';
  }
  if (cleaned.includes('พระพุทธศาสนา') || cleaned.includes('พุทธศาสตร์') || cleaned.includes('buddhist')) {
    return 'BUDDHIST_STUDIES';
  }
  return cleaned.toUpperCase();
}

export function normalizeCode(code?: string | null): string {
  return String(code || '').trim().toUpperCase();
}

export function extractCohortPrefix(studentCode?: string | null): string | null {
  const clean = String(studentCode || '').trim();
  const match = clean.match(/^(\d{2})/);
  return match ? match[1] : null;
}

export function getEffectiveOverridePolicy(assignment: AdvisorAssignment): AdvisorOverridePolicy {
  if (assignment.overridePolicy) return assignment.overridePolicy;
  if (assignment.roleType === 'THESIS_ADVISOR' || assignment.roleType === 'CO_ADVISOR') {
    return 'SUPPLEMENT';
  }
  return 'OVERRIDE';
}

function matchesCommonScope(student: Student, criteria: AdvisorAssignmentCriteria): boolean {
  if (criteria.degreeCategory && criteria.degreeCategory !== 'ALL') {
    const stuDeg = normalizeDegreeCategory(student.degree);
    if (stuDeg !== criteria.degreeCategory) return false;
  }

  if (criteria.majorKey && criteria.majorKey !== 'ALL') {
    const targetMajor = normalizeMajorKey(criteria.majorKey);
    const stuMajor = normalizeMajorKey(student.major);
    if (targetMajor !== 'ALL' && stuMajor !== targetMajor) return false;
  }

  if (criteria.programType && criteria.programType !== 'ALL') {
    const stuProg = String(student.programType || 'THAI').toUpperCase();
    if (stuProg !== criteria.programType) return false;
  }

  return true;
}

/**
 * Checks whether a single assignment rule directly matches a student (before priority resolution).
 */
export function doesAssignmentMatchStudent(
  student: Student,
  assignment: AdvisorAssignment
): boolean {
  if (!assignment.isActive) return false;

  const stuCode = normalizeCode(student.studentCode);
  if (!stuCode) return false;

  const criteria = assignment.criteria || {};
  const excludedSet = new Set((criteria.excludedStudentCodes || []).map(normalizeCode).filter(Boolean));
  if (excludedSet.has(stuCode)) return false;

  if (assignment.mode === 'INDIVIDUAL') {
    return Boolean(criteria.studentCode && normalizeCode(criteria.studentCode) === stuCode);
  }

  if (assignment.mode === 'COHORT_UNTIL_GRAD') {
    const strategy = criteria.cohortStrategy || (
      (criteria.pinnedStudentCodes?.length || 0) > 0 && (criteria.cohortCodePrefixes?.length || 0) > 0
        ? 'BOTH'
        : (criteria.pinnedStudentCodes?.length || 0) > 0
        ? 'PINNED_MEMBERS'
        : 'CODE_PREFIX'
    );

    const pinnedSet = new Set((criteria.pinnedStudentCodes || []).map(normalizeCode).filter(Boolean));
    const matchesPinned = pinnedSet.has(stuCode);

    const prefixes = (criteria.cohortCodePrefixes || [])
      .map((p) => String(p || '').trim().toUpperCase())
      .filter(Boolean);
    const matchesPrefix =
      prefixes.length > 0 &&
      prefixes.some((prefix) => stuCode.startsWith(prefix)) &&
      matchesCommonScope(student, criteria);

    if (strategy === 'PINNED_MEMBERS') return matchesPinned;
    if (strategy === 'CODE_PREFIX') return matchesPrefix;
    return matchesPinned || matchesPrefix;
  }

  // FIXED_YEAR
  if (assignment.mode === 'FIXED_YEAR') {
    if (criteria.yearLevel !== undefined && criteria.yearLevel !== null) {
      const stuYear = Number(student.yearLevel);
      if (!Number.isFinite(stuYear) || stuYear !== Number(criteria.yearLevel)) {
        return false;
      }
    }
    return matchesCommonScope(student, criteria);
  }

  return false;
}

function buildAdvisorContacts(
  assignment: AdvisorAssignment,
  instructorsById: Map<string, InstructorAccount>,
  options?: { includePrivatePhone?: boolean }
): ResolvedAdvisorContact[] {
  const results: ResolvedAdvisorContact[] = [];
  const ids = assignment.advisorIds || [];
  const snapshots = assignment.advisorNamesSnapshot || [];

  ids.forEach((advisorId, idx) => {
    const cleanId = String(advisorId || '').trim();
    if (!cleanId) return;
    const acc = instructorsById.get(cleanId);
    const name = acc?.name || snapshots[idx] || cleanId;
    const allowPhone = Boolean(options?.includePrivatePhone || acc?.showPhoneToAdvisees);

    results.push({
      advisorId: cleanId,
      name,
      nameEn: acc?.nameEn,
      ecclesiasticalTitle: acc?.ecclesiasticalTitle,
      department: acc?.department,
      email: acc?.email || acc?.gmail,
      phoneNumber: allowPhone ? acc?.phoneNumber || acc?.phone : undefined,
      advisorOfficeHours: acc?.advisorOfficeHours,
      advisorContactNote: acc?.advisorContactNote,
      roleType: assignment.roleType,
      mode: assignment.mode,
      assignmentId: assignment.id,
      assignmentTitle: assignment.title,
      orderNumber: assignment.orderNumber,
    });
  });

  return results;
}

/**
 * Resolves effective advisor(s) for a single student using strict precedence:
 * 1. INDIVIDUAL (OVERRIDE replaces group rules; SUPPLEMENT adds co-advisor/thesis advisor)
 * 2. COHORT_UNTIL_GRAD (overrides generic FIXED_YEAR rules)
 * 3. FIXED_YEAR (automatic rotation when student promotes yearLevel)
 */
export function resolveAdvisorsForStudent(
  student: Student,
  assignments: AdvisorAssignment[],
  instructorsById: Map<string, InstructorAccount>,
  options?: { includePrivatePhone?: boolean }
): StudentAdvisorSummary {
  const activeAssignments = assignments.filter((a) => a.isActive);
  const matched = activeAssignments.filter((a) => doesAssignmentMatchStudent(student, a));

  const individualMatches = matched.filter((a) => a.mode === 'INDIVIDUAL');
  const individualOverrides = individualMatches.filter(
    (a) => getEffectiveOverridePolicy(a) === 'OVERRIDE'
  );
  const individualSupplements = individualMatches.filter(
    (a) => getEffectiveOverridePolicy(a) === 'SUPPLEMENT'
  );
  const cohortMatches = matched.filter((a) => a.mode === 'COHORT_UNTIL_GRAD');
  const fixedYearMatches = matched.filter((a) => a.mode === 'FIXED_YEAR');

  let baseMatches: AdvisorAssignment[] = [];
  let effectiveMode: AdvisorAssignmentMode | null = null;

  if (individualOverrides.length > 0) {
    baseMatches = individualOverrides;
    effectiveMode = 'INDIVIDUAL';
  } else if (cohortMatches.length > 0) {
    baseMatches = cohortMatches;
    effectiveMode = 'COHORT_UNTIL_GRAD';
  } else if (fixedYearMatches.length > 0) {
    baseMatches = fixedYearMatches;
    effectiveMode = 'FIXED_YEAR';
  } else if (individualSupplements.length > 0) {
    effectiveMode = 'INDIVIDUAL';
  }

  const effectiveAssignments = [...baseMatches, ...individualSupplements];
  const seenKeys = new Set<string>();
  const advisors: ResolvedAdvisorContact[] = [];

  for (const assignment of effectiveAssignments) {
    const contacts = buildAdvisorContacts(assignment, instructorsById, options);
    for (const contact of contacts) {
      const dedupeKey = `${contact.advisorId}::${contact.roleType}::${contact.assignmentId}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        advisors.push(contact);
      }
    }
  }

  const primaryAdvisors = advisors.filter((a) => a.roleType === 'PRIMARY');
  const secondaryAdvisors = advisors.filter((a) => a.roleType !== 'PRIMARY');

  return {
    studentCode: student.studentCode,
    isAssigned: advisors.length > 0,
    advisors,
    primaryAdvisors,
    secondaryAdvisors,
    matchedAssignmentIds: effectiveAssignments.map((a) => a.id),
    effectiveMode,
  };
}

export function buildInstructorLookup(instructors: InstructorAccount[]): Map<string, InstructorAccount> {
  const map = new Map<string, InstructorAccount>();
  for (const inst of instructors) {
    if (inst.id) map.set(inst.id, inst);
  }
  return map;
}

export interface InstructorAdviseeMatch {
  student: Student;
  contact: ResolvedAdvisorContact;
}

/**
 * Resolves all students currently under the care of a specific instructor (by id / email / previousIds).
 */
export function resolveAdviseesForInstructor(
  instructor: Pick<InstructorAccount, 'id' | 'previousIds'> | string,
  students: Student[],
  assignments: AdvisorAssignment[],
  instructorsById: Map<string, InstructorAccount>,
  options?: { includeInactive?: boolean }
): InstructorAdviseeMatch[] {
  const idSet = new Set<string>();
  if (typeof instructor === 'string') {
    idSet.add(instructor.trim());
  } else {
    if (instructor.id) idSet.add(instructor.id.trim());
    for (const prev of instructor.previousIds || []) {
      if (prev) idSet.add(prev.trim());
    }
  }

  const results: InstructorAdviseeMatch[] = [];

  for (const student of students) {
    if (!options?.includeInactive && isStudentInactiveForAdvising(student)) {
      continue;
    }
    const summary = resolveAdvisorsForStudent(student, assignments, instructorsById, {
      includePrivatePhone: true,
    });
    const ownContact = summary.advisors.find((c) => idSet.has(c.advisorId));
    if (ownContact) {
      results.push({ student, contact: ownContact });
    }
  }

  return results;
}

export interface AssignmentPreviewResult {
  directMatchedCount: number;
  effectiveMatchedCount: number;
  overriddenCount: number;
  inactiveMatchedCount: number;
  sampleStudents: Array<{
    studentCode: string;
    fullName: string;
    yearLevel?: number;
    major?: string;
    programType?: string;
    overriddenByTitle?: string;
  }>;
}

/**
 * Previews which students a candidate assignment will match and whether another higher-priority rule overrides some of them.
 */
export function previewAssignmentMatches(
  candidate: AdvisorAssignment,
  existingAssignments: AdvisorAssignment[],
  students: Student[],
  instructorsById: Map<string, InstructorAccount>
): AssignmentPreviewResult {
  const combined = [
    ...existingAssignments.filter((a) => a.id !== candidate.id),
    { ...candidate, isActive: true },
  ];

  let directMatchedCount = 0;
  let effectiveMatchedCount = 0;
  let overriddenCount = 0;
  let inactiveMatchedCount = 0;
  const sampleStudents: AssignmentPreviewResult['sampleStudents'] = [];

  for (const stu of students) {
    if (!doesAssignmentMatchStudent(stu, { ...candidate, isActive: true })) continue;
    if (isStudentInactiveForAdvising(stu)) {
      inactiveMatchedCount++;
      continue;
    }

    directMatchedCount++;
    const resolved = resolveAdvisorsForStudent(stu, combined, instructorsById);
    const isEffective = resolved.matchedAssignmentIds.includes(candidate.id);
    if (isEffective) {
      effectiveMatchedCount++;
    } else {
      overriddenCount++;
    }

    if (sampleStudents.length < 15) {
      const winner = resolved.advisors[0];
      sampleStudents.push({
        studentCode: stu.studentCode,
        fullName: stu.fullName || `${stu.title || ''} ${stu.firstName} ${stu.lastName}`.trim(),
        yearLevel: stu.yearLevel,
        major: stu.major,
        programType: stu.programType,
        overriddenByTitle: isEffective ? undefined : winner?.assignmentTitle,
      });
    }
  }

  return {
    directMatchedCount,
    effectiveMatchedCount,
    overriddenCount,
    inactiveMatchedCount,
    sampleStudents,
  };
}

/**
 * Finds all active students who currently have NO advisor assigned.
 */
export function findUnassignedActiveStudents(
  students: Student[],
  assignments: AdvisorAssignment[],
  instructorsById: Map<string, InstructorAccount>
): Student[] {
  return students.filter((stu) => {
    if (isStudentInactiveForAdvising(stu)) return false;
    const summary = resolveAdvisorsForStudent(stu, assignments, instructorsById);
    return !summary.isAssigned;
  });
}
