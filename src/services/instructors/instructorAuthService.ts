import { InstructorAccount, UserAccount, Student, UserRole } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getStudents } from '../studentService';
import { verifyPassword, hashPassword } from '@/lib/auth-security';
import { getInstructorAccounts, syncInstructorToSheet } from './instructorDirectoryService';
import { stripLeadingTitles } from '@/lib/utils/name-matcher';

export async function authenticateInstructor(
  emailOrUsername: string,
  passwordInput: string
): Promise<Omit<InstructorAccount, 'password'> | null> {
  const accounts = await getInstructorAccounts();
  const cleanInput = (emailOrUsername || '').trim().toLowerCase();
  const cleanInputVariants = [
    cleanInput,
    cleanInput.replace(/suppapan/g, 'supapan'),
    cleanInput.replace(/supapan/g, 'suppapan'),
  ];

  const found = accounts.find((a) => {
    const aEmail = a.email?.toLowerCase();
    const aGmail = a.gmail?.toLowerCase();
    const aName = a.name?.toLowerCase();
    const aNameEn = a.nameEn?.toLowerCase();
    const aId = a.id?.toLowerCase();
    return cleanInputVariants.some(
      (v) =>
        aEmail === v ||
        aGmail === v ||
        aName === v ||
        aNameEn === v ||
        aId === v ||
        a.previousIds?.some((p) => p.toLowerCase() === v) ||
        a.aliases?.some((al) => al.toLowerCase() === v)
    );
  });

  if (!found) {
    // If input is a student (numeric code or in students list), do not auto-create as instructor
    const codePart = cleanInput.replace(/@mcu\.ac\.th$/i, '').trim();
    const students = readLocalJson<Student[]>('students.json', []);
    const isStudent = students.some(
      (s) =>
        (s.studentCode || '').toLowerCase() === codePart ||
        (s.email || '').toLowerCase() === cleanInput ||
        (s.studentCode || '').toLowerCase() === cleanInput
    );
    if (isStudent || /^\d{5,12}$/.test(codePart)) {
      return null;
    }

    // If not found in pre-generated list but user provides an @mcu.ac.th or @gmail.com email
    if (cleanInput.endsWith('@mcu.ac.th') || cleanInput.endsWith('@gmail.com')) {
      if (passwordInput === 'mcu123456' || passwordInput.length >= 6) {
        const username = cleanInput.split('@')[0];
        const newAcc: InstructorAccount = {
          id: 'inst-' + Date.now(),
          name: `อาจารย์ (${username})`,
          email: cleanInput.endsWith('@mcu.ac.th') ? cleanInput : `${username}@mcu.ac.th`,
          gmail: cleanInput.endsWith('@gmail.com') ? cleanInput : `${username}@gmail.com`,
          password: passwordInput,
          defaultPassword: 'mcu123456',
          department: 'คณะพุทธศาสตร์ มจร',
          role: 'INSTRUCTOR',
          coursesCount: 0,
          isActive: true,
          isSuspended: false,
          createdAt: new Date().toISOString(),
        };
        const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
        list.push(newAcc);
        writeLocalJson('instructors.json', list);
        const { password: _, ...safe } = newAcc;
        return safe;
      }
    }
    return null;
  }

  // Check if suspended by admin
  if (found.isSuspended || found.isActive === false) {
    throw new Error('บัญชีผู้ใช้นี้ถูกระงับการใช้งานชั่วคราว โปรดติดต่อผู้ดูแลระบบสูงสุด (phaisal.dis@mcu.ac.th)');
  }

  // Check password
  const matchPass = await verifyPassword(passwordInput, found.password);
  const matchDefault = await verifyPassword(passwordInput, found.defaultPassword);
  const matchFallback = await verifyPassword(passwordInput, 'mcu123456');
  const valid = matchPass || matchDefault || matchFallback;

  if (!valid) return null;

  const { password: _, ...safeUser } = found;
  return safeUser;
}

export async function authenticateGoogleUser(gmailInput: string): Promise<Omit<InstructorAccount, 'password'> | null> {
  const accounts = await getInstructorAccounts();
  const clean = (gmailInput || '').trim().toLowerCase();
  if (!clean) return null;

  const found = accounts.find((a) => {
    return (
      a.gmail?.toLowerCase() === clean ||
      a.email?.toLowerCase() === clean ||
      a.aliases?.some((al) => al.toLowerCase() === clean)
    );
  });

  if (!found) {
    // Do not auto-create unknown external Gmail accounts; caller falls back to student check or rejects.
    return null;
  }

  if (found.isSuspended || found.isActive === false) {
    throw new Error('บัญชีผู้ใช้นี้ถูกระงับการใช้งานชั่วคราว โปรดติดต่อผู้ดูแลระบบสูงสุด (phaisal.dis@mcu.ac.th)');
  }

  const { password: _, ...safe } = found;
  return safe;
}

export interface AuthenticatedStudentSession {
  id: string;
  studentCode: string;
  name: string;
  email: string;
  department: string;
  degree: string;
  role: 'STUDENT';
  programType: string;
  yearLevel: number;
  hasChangedPassword: boolean;
  isActingOfficer: boolean;
  studentData: Student;
  [key: string]: unknown;
}

export async function authenticateStudent(
  identifier: string,
  passwordInput?: string
): Promise<AuthenticatedStudentSession | null> {
  const students = await getStudents();
  const clean = (identifier || '').trim().toLowerCase();
  if (!clean) return null;

  // Extract student code if email is provided (e.g. 6001501014@mcu.ac.th -> 6001501014)
  const codeOnly = clean.replace(/@mcu\.ac\.th$/i, '').trim();

  const found = students.find((s) => {
    const sId = (s.id || '').toLowerCase();
    const sCode = (s.studentCode || '').toLowerCase();
    const sEmail = (s.email || '').toLowerCase();
    return sCode === codeOnly || sEmail === clean || sCode === clean || (sId !== '' && sId === clean);
  });

  if (!found) return null;

  if (found.isActive === false) {
    throw new Error('สถานภาพนิสิตไม่ปกติหรือถูกระงับการใช้งาน โปรดติดต่อสำนักงานคณะพุทธศาสตร์');
  }

  // Password check: Default password for students is 'mcu123456' or studentCode, or 'mcu' + last 4 digits
  let hasChangedPassword = Boolean(found.hasChangedPassword);
  if (passwordInput) {
    const last4 = (found.studentCode || '').slice(-4);
    const customPass = found.password;
    const isCustomMatch = customPass ? await verifyPassword(passwordInput, customPass) : false;
    const isDefaultMatch =
      passwordInput === 'mcu123456' ||
      passwordInput === found.studentCode ||
      passwordInput === `mcu${last4}` ||
      passwordInput === (found.passportNo || '') ||
      passwordInput === '123456';

    if (!isCustomMatch && !isDefaultMatch) return null;

    if (isCustomMatch && !isDefaultMatch) {
      hasChangedPassword = true;
    }
  }

  return {
    id: found.id || found.studentCode,
    studentCode: found.studentCode,
    name: found.fullName || `${found.title || ''}${found.firstName} ${found.lastName}`.trim(),
    email: found.email || `${found.studentCode}@mcu.ac.th`,
    department: found.major || 'คณะพุทธศาสตร์',
    degree: found.degree || 'ปริญญาตรี',
    role: 'STUDENT',
    programType: found.programType || 'THAI',
    yearLevel: found.yearLevel || 1,
    hasChangedPassword,
    isActingOfficer: Boolean(found.isActingOfficer),
    studentData: found,
  };
}


export async function resetUserPassword(userId: string, newPassword: string = 'mcu123456'): Promise<boolean> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const cleanId = (userId || '').trim().toLowerCase();
  let idx = list.findIndex(
    (u) =>
      (u.id || '').toLowerCase() === cleanId ||
      (u.email || '').toLowerCase() === cleanId ||
      (u.gmail || '').toLowerCase() === cleanId ||
      u.previousIds?.some((p) => p.toLowerCase() === cleanId)
  );

  if (idx === -1) {
    const allInstructors = await getInstructorAccounts();
    const matched = allInstructors.find(
      (u) =>
        (u.id || '').toLowerCase() === cleanId ||
        (u.email || '').toLowerCase() === cleanId ||
        (u.gmail || '').toLowerCase() === cleanId ||
        u.previousIds?.some((p) => p.toLowerCase() === cleanId)
    );
    if (matched) {
      list.push({ ...matched });
      idx = list.length - 1;
    }
  }

  if (idx === -1) return false;
  if (list[idx].email === 'phaisal.dis@mcu.ac.th' || list[idx].isSuperAdmin) {
    return false; // ไม่อนุญาตให้รีเซ็ตรหัสผ่านบัญชี Super Admin ผ่านปุ่มนี้
  }
  list[idx].password = newPassword;
  list[idx].defaultPassword = newPassword;
  list[idx].hasChangedPassword = false;
  list[idx].updatedAt = new Date().toISOString();
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(list[idx]);
  return true;
}

export async function updateInstructorPassword(userId: string, newPassword: string): Promise<boolean> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const cleanId = (userId || '').trim().toLowerCase();
  if (!cleanId) return false;

  const matchesAccount = (u: InstructorAccount) =>
    (u.id || '').toLowerCase() === cleanId ||
    (u.email || '').toLowerCase() === cleanId ||
    (u.gmail || '').toLowerCase() === cleanId ||
    u.previousIds?.some((p) => p.toLowerCase() === cleanId) ||
    u.aliases?.some((al) => al.toLowerCase() === cleanId);

  let idx = list.findIndex(matchesAccount);

  // Cloud fallback for Vercel serverless / freshly imported accounts (e.g. Vipassana Masters in Google Sheets)
  if (idx === -1) {
    const allInstructors = await getInstructorAccounts();
    const matched = allInstructors.find(matchesAccount);
    if (matched) {
      list.push({ ...matched });
      idx = list.length - 1;
    }
  }

  if (idx === -1) return false;

  const hashedPassword = await hashPassword(newPassword);
  list[idx].password = hashedPassword;
  list[idx].hasChangedPassword = true;
  list[idx].updatedAt = new Date().toISOString();
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(list[idx]);
  return true;
}


export { updateUserRole, updateUserProfile, toggleActingOfficer, toggleUserSuspension } from './instructorProfileService';
export { createUserAccount, deleteInstructorAccount, mergeDuplicateInstructors } from './instructorCrudService';
