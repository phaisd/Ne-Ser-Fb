import type { Course, Student, TimetableItem, UserAccount, UserRole } from '@/types';
import {
  compileInstructorMatcher,
  matchCompiledInstructor,
  type TeachingSlipCourseRow,
} from '@/lib/utils';

export type AdminUserFilterItem = Omit<UserAccount, 'role'> & {
  role?: UserRole | 'STUDENT';
  studentData?: Student & { gmail?: string };
};

export function normalizeTimeSlot(val?: string): string {
  if (!val) return '';
  let str = String(val).trim().replace(':', '.');
  if (/^\d{1,2}\.\d$/.test(str)) str += '0';
  if (/^\d{1,2}$/.test(str)) str += '.00';
  if (/^\d\./.test(str)) str = '0' + str;
  return str;
}

export function getDayLabelThai(day?: number | string): string {
  const d = Number(day);
  switch (d) {
    case 1:
      return 'วันจันทร์';
    case 2:
      return 'วันอังคาร';
    case 3:
      return 'วันพุธ';
    case 4:
      return 'วันพฤหัสบดี';
    case 5:
      return 'วันศุกร์';
    case 6:
      return 'วันเสาร์';
    case 7:
      return 'วันอาทิตย์';
    default:
      return '';
  }
}

export function getDayShortThai(day?: number | string): string {
  const d = Number(day);
  switch (d) {
    case 1:
      return 'จ.';
    case 2:
      return 'อ.';
    case 3:
      return 'พ.';
    case 4:
      return 'พฤ.';
    case 5:
      return 'ศ.';
    case 6:
      return 'ส.';
    case 7:
      return 'อา.';
    default:
      return '';
  }
}

export function buildCoursesForInstructor(params: {
  user: UserAccount | null | undefined;
  timetablesList: TimetableItem[];
  coursesList: Course[];
  filterYear?: string;
  filterSemester?: string;
}): TeachingSlipCourseRow[] {
  const { user, timetablesList, coursesList, filterYear = 'ALL', filterSemester = 'ALL' } = params;
  if (!user) return [];

  const matcher = compileInstructorMatcher(user);
  if (!matcher) return [];

  const normCode = (s?: string) => String(s || '').replace(/\s+/g, '').toUpperCase();

  const matchedTimetables = timetablesList.filter((t) => {
    if (
      filterYear !== 'ALL' &&
      t.academicYear &&
      String(t.academicYear).trim() !== String(filterYear).trim()
    )
      return false;
    if (
      filterSemester !== 'ALL' &&
      t.semester &&
      String(t.semester).trim() !== String(filterSemester).trim()
    )
      return false;
    return matchCompiledInstructor(matcher, t.instructor);
  });

  const matchedCourses = coursesList.filter((c) => {
    if (
      filterYear !== 'ALL' &&
      c.academicYear &&
      String(c.academicYear).trim() !== String(filterYear).trim()
    )
      return false;
    if (
      filterSemester !== 'ALL' &&
      c.semester &&
      String(c.semester).trim() !== String(filterSemester).trim()
    )
      return false;
    return matchCompiledInstructor(matcher, c.instructor);
  });

  const unique: TeachingSlipCourseRow[] = [];
  const seenSlot = new Set<string>();
  const scheduledCourseKeys = new Set<string>();

  matchedTimetables.forEach((c) => {
    const code = normCode(c.courseCode);
    const yr = String(c.academicYear || '2569').trim();
    const sem = String(c.semester || 1).trim();
    const day = String(c.dayOfWeek || 1).trim();
    const st = normalizeTimeSlot(c.startTime || '');
    const slotKey = `${code}-${yr}-${sem}-${day}-${st}`;
    if (!seenSlot.has(slotKey)) {
      seenSlot.add(slotKey);
      unique.push({
        ...c,
        academicYear: yr,
        semester: Number(sem) || 1,
        dayOfWeek: Number(day) || 1,
        startTime: normalizeTimeSlot(c.startTime || ''),
        endTime: normalizeTimeSlot(c.endTime || ''),
        dayLabel: getDayLabelThai(day),
        dayShort: getDayShortThai(day),
      });
      scheduledCourseKeys.add(`${code}-${yr}-${sem}`);
    }
  });

  matchedCourses.forEach((c) => {
    const code = normCode(c.courseCode);
    const yr = String(c.academicYear || '2569').trim();
    const sem = String(c.semester || 1).trim();
    const courseKey = `${code}-${yr}-${sem}`;
    if (scheduledCourseKeys.has(courseKey)) return;

    const day = String(c.dayOfWeek || 1).trim();
    const st = normalizeTimeSlot(c.startTime || '');
    const slotKey = `${code}-${yr}-${sem}-${day}-${st}`;
    if (!seenSlot.has(slotKey)) {
      seenSlot.add(slotKey);
      unique.push({
        academicYear: yr,
        semester: Number(sem) || 1,
        yearLevel: c.yearLevel || 1,
        timetableTitle: c.programType === 'ENGLISH' ? 'หลักสูตรนานาชาติ' : 'ภาคภาษาไทย',
        courseCode: c.courseCode,
        courseName: c.courseName,
        dayOfWeek: Number(day) || 1,
        startTime: normalizeTimeSlot(c.startTime || ''),
        endTime: normalizeTimeSlot(c.endTime || ''),
        room: c.room || '',
        instructor: c.instructor || user.name,
        periodLabel: '',
        dayLabel: getDayLabelThai(day),
        dayShort: getDayShortThai(day),
      });
      scheduledCourseKeys.add(courseKey);
    }
  });

  unique.sort((a, b) => {
    const semDiff = Number(a.semester || 1) - Number(b.semester || 1);
    if (semDiff !== 0) return semDiff;
    if ((a.dayOfWeek || 1) !== (b.dayOfWeek || 1)) return (a.dayOfWeek || 1) - (b.dayOfWeek || 1);
    return String(a.startTime || '').localeCompare(String(b.startTime || ''));
  });

  return unique;
}

export function buildInstructorLineMessage(params: {
  user: UserAccount;
  courses: TeachingSlipCourseRow[];
  yearToUse: string;
  selectedSemester?: string;
  targetUrl: string;
}): string {
  const { user, courses, yearToUse, selectedSemester, targetUrl } = params;
  const semToUse =
    selectedSemester && selectedSemester !== 'ALL' ? `ภาคการศึกษาที่ ${selectedSemester} ` : '';

  const coursesText =
    courses.length > 0
      ? courses
          .map((c, i) => {
            const semLabel =
              !selectedSemester || selectedSemester === 'ALL' ? `[ภาค ${c.semester || 1}] ` : '';
            const dayLabel = c.dayLabel
              ? `${c.dayLabel} `
              : c.dayOfWeek
              ? `${getDayLabelThai(c.dayOfWeek)} `
              : '';
            const timeLabel = c.startTime
              ? `เวลา ${c.startTime}-${c.endTime || ''} น.`
              : 'เวลาตามตารางสอน';
            const roomLabel = c.room ? `ห้อง ${c.room}` : 'ห้องเรียนตามตาราง';
            const programTag = /inter|eng|english|นานาชาติ/i.test(c.timetableTitle || '')
              ? ' (หลักสูตรนานาชาติ)'
              : '';

            return `${i + 1}. ${semLabel}[${c.courseCode}] ${c.courseName}${programTag} (ชั้นปีที่ ${c.yearLevel || 1}, ${dayLabel}${timeLabel}, ${roomLabel})`;
          })
          .join('\n')
      : '• (ไม่พบรายวิชาที่ระบุในตารางสอน หรืออยู่ระหว่างจัดตารางสอน)';

  return `เรียน ${user.name}
คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย

ฝ่ายทะเบียนและวิชาการ ขอแจ้งข้อมูลภาระงานสอนและบัญชีเข้าสู่ระบบตรวจเช็คชื่อนิสิตเข้าชั้นเรียน ${semToUse}ประจำปีการศึกษา ${yearToUse} ดังนี้ครับ:

📚 รายวิชาที่ท่านรับผิดชอบบรรยาย:
${coursesText}

🔑 ข้อมูลเข้าสู่ระบบตรวจเช็คชื่อนิสิต (Attendance System):
• ลิงก์เข้าใช้งาน: ${targetUrl}
• อีเมลเข้าสู่ระบบ (Username): ${user.email || user.gmail}
• รหัสผ่านเริ่มต้น (Default Password): ${user.defaultPassword || 'mcu123456'}
(หรือสามารถกดปุ่ม "เข้าสู่ระบบด้วย Google / บัญชี มจร." ได้โดยตรงทันที)

* หมายเหตุ: ระบบจำกัดสิทธิ์ให้อาจารย์ตรวจเช็คชื่อได้เฉพาะรายวิชาที่ท่านรับผิดชอบบรรยายเท่านั้น หากพบว่ารายวิชาคลาดเคลื่อน โปรดติดต่อสำนักงานคณะพุทธศาสตร์ครับ`;
}

export function filterAdminUsers(params: {
  users: UserAccount[];
  studentsList: (Student & { gmail?: string })[];
  userRoleFilter: string;
  userSearch: string;
  isOfficer: boolean;
}): AdminUserFilterItem[] {
  const { users, studentsList, userRoleFilter, userSearch, isOfficer } = params;
  let baseUsers = users;
  if (isOfficer) {
    baseUsers = users.filter(
      (u) =>
        u.role !== 'SUPER_ADMIN' &&
        u.role !== 'ADMIN' &&
        !u.isSuperAdmin &&
        u.email !== 'phaisal.dis@mcu.ac.th'
    );
  }

  const mapStudentToUserItem = (s: Student & { gmail?: string }): AdminUserFilterItem => ({
    id: s.studentCode || s.id || '',
    name: s.fullName || `${s.title || ''}${s.firstName || ''} ${s.lastName || ''}`.trim(),
    email: s.email || `${s.studentCode}@mcu.ac.th`,
    gmail: s.gmail || '',
    department: `${s.major || s.faculty || 'คณะพุทธศาสตร์'}${s.degree ? ` (${s.degree})` : ''}`,
    role: 'STUDENT' as const,
    isSuspended: s.studyStatus === 'พ้นสภาพ' || s.isActive === false,
    isActive: s.isActive !== false,
    isSuperAdmin: false,
    isActingOfficer: Boolean(s.isActingOfficer),
    studentData: s,
  });

  if (userRoleFilter === 'STUDENT') {
    const q = userSearch.trim().toLowerCase();
    return (studentsList || [])
      .filter((s) => {
        if (!q) return true;
        return (
          (s.fullName || '').toLowerCase().includes(q) ||
          (s.studentCode || '').toLowerCase().includes(q) ||
          (s.email || '').toLowerCase().includes(q) ||
          (s.major || '').toLowerCase().includes(q) ||
          (s.degree || '').toLowerCase().includes(q)
        );
      })
      .map(mapStudentToUserItem);
  }

  if (userRoleFilter === 'ACTING_OFFICER') {
    const q = userSearch.trim().toLowerCase();
    const actingInstructors = baseUsers.filter((u) => {
      if (!u.isActingOfficer) return false;
      if (!q) return true;
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.gmail?.toLowerCase().includes(q) ||
        u.department?.toLowerCase().includes(q)
      );
    });
    const actingStudents = (studentsList || [])
      .filter((s) => {
        if (!s.isActingOfficer) return false;
        if (!q) return true;
        return (
          (s.fullName || '').toLowerCase().includes(q) ||
          (s.studentCode || '').toLowerCase().includes(q) ||
          (s.email || '').toLowerCase().includes(q) ||
          (s.major || '').toLowerCase().includes(q)
        );
      })
      .map(mapStudentToUserItem);

    return [...actingInstructors, ...actingStudents];
  }

  return baseUsers.filter((u) => {
    if (userRoleFilter === 'SUSPENDED') {
      if (!u.isSuspended && u.isActive !== false) return false;
    } else if (userRoleFilter === 'SUPER_ADMIN') {
      if (u.role !== 'SUPER_ADMIN' && !u.isSuperAdmin && u.email !== 'phaisal.dis@mcu.ac.th')
        return false;
    } else if (userRoleFilter === 'ADMIN') {
      if (u.role !== 'ADMIN' || u.isSuperAdmin || u.email === 'phaisal.dis@mcu.ac.th') return false;
    } else if (userRoleFilter === 'INSTRUCTOR') {
      if ((u.role || 'INSTRUCTOR') !== 'INSTRUCTOR') return false;
    } else if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) {
      return false;
    }

    if (userSearch.trim()) {
      const q = userSearch.toLowerCase();
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.gmail?.toLowerCase().includes(q) ||
        u.department?.toLowerCase().includes(q)
      );
    }
    return true;
  });
}
