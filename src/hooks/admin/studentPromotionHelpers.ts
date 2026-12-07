import type { Student } from '@/types';
import type { PromotionCandidate } from '@/components/admin/modals/BulkPromotionModal';

export const INACTIVE_STUDENT_KEYWORDS = [
  'สำเร็จการศึกษา',
  'จบการศึกษา',
  'พ้นสภาพ',
  'ลาออก',
  'ย้ายออก',
  'จำหน่าย',
];

export function isEnglishProgramStudent(s: Student): boolean {
  const p = String(s.programType || '').toUpperCase().trim();
  if (p === 'ENGLISH') return true;
  if (p === 'THAI') return false;
  const cName = String(s.curriculumName || '').toLowerCase();
  const major = String(s.major || '').toLowerCase();
  const remarks = String(s.remarks || '').toLowerCase();
  return (
    cName.includes('english') ||
    cName.includes('international') ||
    cName.includes('inter') ||
    cName.includes('ภาษาอังกฤษ') ||
    cName.includes('นานาชาติ') ||
    major.includes('english') ||
    major.includes('international') ||
    major.includes('ภาษาอังกฤษ') ||
    major.includes('นานาชาติ') ||
    remarks.includes('english') ||
    remarks.includes('inter') ||
    remarks.includes('ภาษาอังกฤษ')
  );
}

export function filterAdminStudents(params: {
  studentsList: Student[];
  studentProgramFilter: 'ALL' | 'THAI' | 'ENGLISH';
  studentStatusFilter: string;
  studentYearFilter: string;
  studentSearch: string;
}): Student[] {
  const {
    studentsList,
    studentProgramFilter,
    studentStatusFilter,
    studentYearFilter,
    studentSearch,
  } = params;

  return studentsList.filter((s) => {
    const isEnglish =
      s.programType === 'ENGLISH' ||
      (s.nationality !== 'ไทย' && s.nationality !== 'Thai' && Boolean(s.passportNo));
    if (studentProgramFilter === 'THAI' && isEnglish) return false;
    if (studentProgramFilter === 'ENGLISH' && !isEnglish) return false;
    if (studentStatusFilter !== 'ALL' && s.studyStatus !== studentStatusFilter) return false;
    if (studentYearFilter !== 'ALL' && String(s.yearLevel) !== studentYearFilter) return false;
    if (studentSearch.trim()) {
      const q = studentSearch.toLowerCase();
      const fullName = (s.fullName || `${s.firstName || ''} ${s.lastName || ''}`).toLowerCase();
      return (
        s.studentCode?.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        s.passportNo?.toLowerCase().includes(q) ||
        s.nationality?.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function buildInitialPromotionDraft(
  studentsList: Student[]
): Record<string, PromotionCandidate> {
  const draft: Record<string, PromotionCandidate> = {};
  studentsList.forEach((s) => {
    const currentYear = Number(s.yearLevel) || 1;
    const currentStatus = s.studyStatus || 'ปกติ';
    const isFinished = currentStatus === 'สำเร็จการศึกษา' || currentStatus === 'พ้นสภาพ';
    const fullName =
      s.fullName || `${s.title || ''} ${s.firstName || ''} ${s.lastName || ''}`.trim();

    if (isFinished) {
      draft[s.studentCode] = {
        studentCode: s.studentCode,
        fullName,
        currentYear,
        currentStatus,
        programType: s.programType,
        degree: s.degree,
        major: s.major,
        selected: false,
        actionType: currentStatus === 'สำเร็จการศึกษา' ? 'GRADUATE' : 'RETIRE',
        newYear: currentYear,
        newStatus: currentStatus,
        note: `สถานะเดิม: ${currentStatus}`,
      };
    } else if (currentYear >= 4) {
      draft[s.studentCode] = {
        studentCode: s.studentCode,
        fullName,
        currentYear,
        currentStatus,
        programType: s.programType,
        degree: s.degree,
        major: s.major,
        selected: true,
        actionType: 'GRADUATE',
        newYear: 4,
        newStatus: 'สำเร็จการศึกษา',
        note: 'ปี 4 สำเร็จการศึกษาตามหลักสูตร',
      };
    } else {
      draft[s.studentCode] = {
        studentCode: s.studentCode,
        fullName,
        currentYear,
        currentStatus,
        programType: s.programType,
        degree: s.degree,
        major: s.major,
        selected: true,
        actionType: 'PROMOTE',
        newYear: currentYear + 1,
        newStatus: 'ปกติ',
        note: `เลื่อนจากชั้นปี ${currentYear} สู่ชั้นปี ${currentYear + 1}`,
      };
    }
  });
  return draft;
}

export function applyPromotionActionToCandidate(
  current: PromotionCandidate,
  actionType: 'PROMOTE' | 'GRADUATE' | 'REPEAT' | 'DROP' | 'RETIRE' | 'CUSTOM'
): PromotionCandidate {
  let newYear = current.newYear;
  let newStatus = current.newStatus;
  let note = current.note;

  if (actionType === 'PROMOTE') {
    if (current.currentYear >= 4) {
      newYear = 4;
      newStatus = 'สำเร็จการศึกษา';
      note = 'ปี 4 สำเร็จการศึกษาตามหลักสูตร';
    } else {
      newYear = current.currentYear + 1;
      newStatus = 'ปกติ';
      note = `เลื่อนจากชั้นปี ${current.currentYear} สู่ชั้นปี ${current.currentYear + 1}`;
    }
  } else if (actionType === 'REPEAT') {
    newYear = current.currentYear;
    newStatus = 'ซ้ำชั้น';
    note = `ซ้ำชั้นปีที่ ${current.currentYear} (ไม่เลื่อนชั้นปี)`;
  } else if (actionType === 'DROP') {
    newYear = current.currentYear;
    newStatus = 'รักษาสภาพ';
    note = `รักษาสภาพนิสิต / ดรอปเรียน ชั้นปีที่ ${current.currentYear}`;
  } else if (actionType === 'GRADUATE') {
    newYear = current.currentYear;
    newStatus = 'สำเร็จการศึกษา';
    note = 'สำเร็จการศึกษา';
  } else if (actionType === 'RETIRE') {
    newYear = current.currentYear;
    newStatus = 'พ้นสภาพ';
    note = 'พ้นสภาพนิสิต';
  }

  return {
    ...current,
    actionType,
    newYear,
    newStatus,
    note,
  };
}

export function findInactiveRegistryStudents(studentsList: Student[]): Student[] {
  return studentsList.filter((s) => {
    const st = (s.studyStatus || '').trim();
    return INACTIVE_STUDENT_KEYWORDS.some((kw) => st === kw || st.includes(kw));
  });
}
