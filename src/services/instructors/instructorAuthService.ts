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

export async function authenticateStudent(
  identifier: string,
  passwordInput?: string
): Promise<any | null> {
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

export async function updateUserRole(
  userId: string,
  newRole: UserRole
): Promise<boolean> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const cleanId = (userId || '').trim().toLowerCase();
  let idx = list.findIndex(
    (u) =>
      (u.id || '').toLowerCase() === cleanId ||
      (u.email || '').toLowerCase() === cleanId ||
      u.previousIds?.some((p) => p.toLowerCase() === cleanId)
  );

  if (idx === -1) {
    const allInstructors = await getInstructorAccounts();
    const matched = allInstructors.find(
      (u) =>
        (u.id || '').toLowerCase() === cleanId ||
        (u.email || '').toLowerCase() === cleanId
    );
    if (matched) {
      list.push({ ...matched });
      idx = list.length - 1;
    }
  }

  if (idx === -1) return false;
  const target = list[idx];
  if (!target) return false;

  if (target.email === 'phaisal.dis@mcu.ac.th' || target.role === 'SUPER_ADMIN' || target.isSuperAdmin) {
    return false; // ห้ามลดสิทธิ์หรือเปลี่ยนแปลงบัญชี Super Admin
  }

  if (newRole === 'ACTING_OFFICER') {
    target.role = 'INSTRUCTOR';
    target.isActingOfficer = true;
    if (target.instructorType && !target.instructorType.includes('ผู้ช่วย')) {
      target.instructorType = 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)';
    }
  } else {
    target.role = newRole;
    target.isActingOfficer = false;
  }

  target.updatedAt = new Date().toISOString();
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(target);
  return true;
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<InstructorAccount> & {
    previousEmail?: string;
    previousGmail?: string;
    previousName?: string;
  }
): Promise<InstructorAccount | null> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const cleanId = (userId || '').trim().toLowerCase();
  const cleanPrevEmail = (updates.previousEmail || '').trim().toLowerCase();
  const cleanPrevGmail = (updates.previousGmail || '').trim().toLowerCase();
  const cleanPrevName = (updates.previousName || '').trim().toLowerCase();

  let idx = list.findIndex(
    (u) =>
      (cleanId && (u.id || '').toLowerCase() === cleanId) ||
      (cleanId && (u.email || '').toLowerCase() === cleanId) ||
      (cleanId && (u.gmail || '').toLowerCase() === cleanId) ||
      (cleanPrevEmail && (u.email || '').toLowerCase() === cleanPrevEmail) ||
      (cleanPrevGmail && (u.gmail || '').toLowerCase() === cleanPrevGmail) ||
      (cleanPrevName && (u.name || '').toLowerCase() === cleanPrevName) ||
      (cleanPrevName && stripLeadingTitles(u.name || '').toLowerCase() === stripLeadingTitles(cleanPrevName)) ||
      u.previousIds?.some((p) => p.toLowerCase() === cleanId) ||
      u.aliases?.some((al) => al.toLowerCase() === cleanId)
  );

  // If not found in local instructors.json, search persistent Google Sheets via getInstructorAccounts()
  if (idx === -1) {
    const allInstructors = await getInstructorAccounts();
    const matched = allInstructors.find(
      (u) =>
        (cleanId && (u.id || '').toLowerCase() === cleanId) ||
        (cleanId && (u.email || '').toLowerCase() === cleanId) ||
        (cleanId && (u.gmail || '').toLowerCase() === cleanId) ||
        (cleanId && (u.name || '').toLowerCase() === cleanId) ||
        (cleanPrevEmail && (u.email || '').toLowerCase() === cleanPrevEmail) ||
        (cleanPrevGmail && (u.gmail || '').toLowerCase() === cleanPrevGmail) ||
        (cleanPrevName && (u.name || '').toLowerCase() === cleanPrevName) ||
        (cleanPrevName && stripLeadingTitles(u.name || '').toLowerCase() === stripLeadingTitles(cleanPrevName)) ||
        (updates.name && (u.name || '').toLowerCase() === updates.name.trim().toLowerCase()) ||
        (updates.name && stripLeadingTitles(u.name || '').toLowerCase() === stripLeadingTitles(updates.name.trim())) ||
        (updates.email && (u.email || '').toLowerCase() === updates.email.trim().toLowerCase()) ||
        (updates.gmail && (u.gmail || '').toLowerCase() === updates.gmail.trim().toLowerCase()) ||
        (cleanId && stripLeadingTitles(u.name || '').toLowerCase() === stripLeadingTitles(cleanId)) ||
        u.previousIds?.some((p) => p.toLowerCase() === cleanId) ||
        u.aliases?.some((al) => al.toLowerCase() === cleanId)
    );
    if (matched) {
      list.push({ ...matched });
      idx = list.length - 1;
    }
  }

  // Also check if cleanId or updates.name matches existing list by name or title
  if (idx === -1) {
    idx = list.findIndex(
      (u) =>
        (cleanId && (u.name || '').toLowerCase() === cleanId) ||
        (cleanId && stripLeadingTitles(u.name || '').toLowerCase() === stripLeadingTitles(cleanId)) ||
        (updates.name && (u.name || '').toLowerCase() === updates.name.trim().toLowerCase()) ||
        (updates.name && stripLeadingTitles(u.name || '').toLowerCase() === stripLeadingTitles(updates.name.trim()))
    );
  }

  // If still not found, but an admin/officer is explicitly saving/updating this account,
  // gracefully auto-provision into list so admin's work is never lost!
  if (idx === -1 && (updates.name || cleanId)) {
    const effectiveName = updates.name?.trim() || updates.previousName?.trim() || cleanId;
    const effectiveEmail = (updates.email && updates.email.trim())
      ? updates.email.trim().toLowerCase()
      : (updates.gmail && updates.gmail.trim() ? updates.gmail.trim().toLowerCase() : `${cleanId.replace(/[^a-zA-Z0-9]/g, '') || 'officer'}@mcu.ac.th`);
    const newAcc: InstructorAccount = {
      id: userId && userId.startsWith('inst-') ? userId : 'inst-' + Date.now(),
      name: effectiveName,
      nameEn: updates.nameEn?.trim() || '',
      email: effectiveEmail,
      gmail: updates.gmail?.trim() || (effectiveEmail.endsWith('@gmail.com') ? effectiveEmail : ''),
      department: updates.department?.trim() || 'สำนักงานคณบดี คณะพุทธศาสตร์',
      instructorType: updates.instructorType?.trim() || 'เจ้าหน้าที่',
      role: updates.role || 'OFFICER',
      isActingOfficer: Boolean(updates.isActingOfficer),
      isProjectCoordinator: Boolean(updates.isProjectCoordinator),
      isActive: true,
      isSuspended: false,
      password: 'Fb8323mcu',
      defaultPassword: 'Fb8323mcu',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      aliases: [effectiveName, effectiveEmail, updates.previousEmail].filter(Boolean) as string[],
    };
    list.push(newAcc);
    idx = list.length - 1;
  }

  if (idx === -1) return null;

  const current = list[idx];
  // Ensure Super Admin status is preserved if modifying phaisal.dis@mcu.ac.th
  const isSuper = current.isSuperAdmin || current.email === 'phaisal.dis@mcu.ac.th';

  const newEmail = (updates.email && updates.email.trim()) 
    ? updates.email.trim().toLowerCase() 
    : ((updates.gmail && updates.gmail.trim()) ? updates.gmail.trim().toLowerCase() : current.email);
  const newGmail = updates.gmail !== undefined ? updates.gmail.trim().toLowerCase() : current.gmail;

  // Prevent email duplicate collision with other instructor accounts
  if (newEmail && current.email && newEmail !== current.email.toLowerCase()) {
    const duplicate = list.find((u, i) => i !== idx && u.email?.toLowerCase() === newEmail);
    if (duplicate) {
      throw new Error(`อีเมล "${newEmail}" มีอยู่ในระบบแล้ว กรุณาตรวจสอบหรือใช้อีเมลอื่น`);
    }
  }

  // Preserve previous email in aliases so course mappings and searches never break
  const aliasesList = Array.isArray(updates.aliases)
    ? [...updates.aliases]
    : typeof updates.aliases === 'string'
    ? (updates.aliases as string).split(',').map((s) => s.trim()).filter(Boolean)
    : [...(current.aliases || [])];

  if (current.email && current.email !== newEmail && !aliasesList.includes(current.email)) {
    aliasesList.push(current.email);
  }
  if (newEmail && !aliasesList.includes(newEmail)) {
    aliasesList.push(newEmail);
  }
  if (newGmail && !aliasesList.includes(newGmail)) {
    aliasesList.push(newGmail);
  }

  const oldName = current.name ? current.name.trim() : '';
  const newName = updates.name !== undefined ? updates.name.trim() : current.name;
  const oldNameEn = current.nameEn ? current.nameEn.trim() : '';
  const newNameEn = updates.nameEn !== undefined ? updates.nameEn.trim() : (current.nameEn || '');

  // Cascade update instructor name in courses.json and timetables.json
  if (oldName && newName && oldName !== newName) {
    try {
      const courses = readLocalJson<any[]>('courses.json', []);
      let coursesModified = false;
      courses.forEach((c) => {
        if (c.instructor && typeof c.instructor === 'string' && c.instructor.includes(oldName)) {
          c.instructor = c.instructor.replaceAll(oldName, newName);
          coursesModified = true;
        }
      });
      if (coursesModified) {
        writeLocalJson('courses.json', courses);
      }

      const timetables = readLocalJson<any[]>('timetables.json', []);
      let timetablesModified = false;
      timetables.forEach((t) => {
        if (t.instructor && typeof t.instructor === 'string' && t.instructor.includes(oldName)) {
          t.instructor = t.instructor.replaceAll(oldName, newName);
          timetablesModified = true;
        }
      });
      if (timetablesModified) {
        writeLocalJson('timetables.json', timetables);
      }
    } catch (cascadeErr) {
      console.warn('Cascade instructor rename error:', cascadeErr);
    }
  }

  // Also cascade English name if changed
  if (oldNameEn && newNameEn && oldNameEn !== newNameEn) {
    try {
      const courses = readLocalJson<any[]>('courses.json', []);
      let coursesModified = false;
      courses.forEach((c) => {
        if (c.instructor && typeof c.instructor === 'string' && c.instructor.includes(oldNameEn)) {
          c.instructor = c.instructor.replaceAll(oldNameEn, newNameEn);
          coursesModified = true;
        }
      });
      if (coursesModified) {
        writeLocalJson('courses.json', courses);
      }
    } catch {}
  }

  const updated: InstructorAccount = {
    ...current,
    name: newName,
    nameEn: newNameEn,
    aliases: Array.from(new Set(aliasesList.filter(Boolean))),
    email: newEmail,
    gmail: newGmail,
    department: updates.department !== undefined ? updates.department.trim() : current.department,
    instructorType: updates.instructorType !== undefined ? updates.instructorType.trim() : current.instructorType,
    ecclesiasticalTitle:
      updates.ecclesiasticalTitle !== undefined
        ? updates.ecclesiasticalTitle.trim()
        : current.ecclesiasticalTitle,
    contactAddress:
      updates.contactAddress !== undefined
        ? updates.contactAddress.trim()
        : current.contactAddress,
    role: updates.role || current.role,
    isSuperAdmin: isSuper || updates.isSuperAdmin || false,
    isActingOfficer:
      updates.isActingOfficer !== undefined
        ? Boolean(updates.isActingOfficer)
        : Boolean(current.isActingOfficer),
    isProjectCoordinator:
      updates.isProjectCoordinator !== undefined
        ? Boolean(updates.isProjectCoordinator)
        : Boolean(current.isProjectCoordinator),
    updatedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(updated);
  return updated;
}

export async function toggleActingOfficer(
  targetId: string,
  isActingOfficer: boolean,
  userType?: 'STUDENT' | 'INSTRUCTOR'
): Promise<{ success: boolean; message: string; data?: UserAccount | Student }> {
  const cleanId = (targetId || '').trim().toLowerCase();
  if (!cleanId) {
    return { success: false, message: 'กรุณาระบุรหัสผู้ใช้งาน' };
  }

  // 1. Handle Student if explicitly STUDENT or if not found in instructors
  if (userType !== 'INSTRUCTOR') {
    const codeOnly = cleanId.replace(/@mcu\.ac\.th$/i, '').trim();
    const localStudents = readLocalJson<Student[]>('students.json', []);
    let sIdx = localStudents.findIndex(
      (s) =>
        (s.studentCode || '').trim().toLowerCase() === cleanId ||
        (s.studentCode || '').trim().toLowerCase() === codeOnly ||
        (s.id || '').trim().toLowerCase() === cleanId ||
        (s.email || '').trim().toLowerCase() === cleanId
    );

    if (sIdx === -1 && userType === 'STUDENT') {
      const allStudents = await getStudents();
      const matched = allStudents.find(
        (s) =>
          (s.studentCode || '').trim().toLowerCase() === cleanId ||
          (s.studentCode || '').trim().toLowerCase() === codeOnly ||
          (s.id || '').trim().toLowerCase() === cleanId ||
          (s.email || '').trim().toLowerCase() === cleanId
      );
      if (matched) {
        localStudents.push({ ...matched });
        sIdx = localStudents.length - 1;
      }
    }

    if (sIdx !== -1 && (userType === 'STUDENT' || /^\d{5,12}$/.test(codeOnly))) {
      localStudents[sIdx].isActingOfficer = isActingOfficer;
      localStudents[sIdx].updatedAt = new Date().toISOString();
      writeLocalJson('students.json', localStudents);

      const resolvedCode = String(localStudents[sIdx].studentCode || codeOnly).trim();
      const gClient = getSheetsClient();
      if (gClient && resolvedCode) {
        try {
          const rows = await gClient.getValues('Students!A1:A');
          if (rows && rows.length > 0) {
            const rowIndex = rows.findIndex(
              (r) => String(r[0] || '').trim().toLowerCase() === resolvedCode.toLowerCase()
            );
            if (rowIndex !== -1) {
              const sheetRowNum = rowIndex + 1;
              await gClient.updateValues(`Students!U${sheetRowNum}`, [[isActingOfficer ? 'TRUE' : 'FALSE']]);
            }
          }
        } catch (err) {
          console.warn('Google Sheets update student acting officer failed:', err);
        }
      }

      const displayName =
        localStudents[sIdx].fullName ||
        `${localStudents[sIdx].title || ''}${localStudents[sIdx].firstName || ''} ${localStudents[sIdx].lastName || ''}`.trim() ||
        resolvedCode;

      return {
        success: true,
        message: isActingOfficer
          ? `☑️ กำหนดสิทธิ์ "ช่วยงานเจ้าหน้าที่" ให้แก่นิสิต "${displayName}" เรียบร้อยแล้ว`
          : `ยกเลิกสิทธิ์ "ช่วยงานเจ้าหน้าที่" ของนิสิต "${displayName}" เรียบร้อยแล้ว`,
        data: localStudents[sIdx],
      };
    }
  }

  // 2. Handle Instructor
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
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
        (u.gmail || '').toLowerCase() === cleanId
    );
    if (matched) {
      list.push({ ...matched });
      idx = list.length - 1;
    }
  }

  if (idx === -1) {
    return { success: false, message: 'ไม่พบบัญชีอาจารย์หรือนิสิตที่ระบุ' };
  }

  list[idx].isActingOfficer = isActingOfficer;
  list[idx].updatedAt = new Date().toISOString();
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(list[idx]);

  const { password: _, ...safe } = list[idx];
  return {
    success: true,
    message: isActingOfficer
      ? `☑️ กำหนดสิทธิ์ "ช่วยงานเจ้าหน้าที่" ให้แก่ "${list[idx].name}" เรียบร้อยแล้ว (คงสถานะอาจารย์ผู้สอนและตารางสอนเดิมครบถ้วน)`
      : `ยกเลิกสิทธิ์ "ช่วยงานเจ้าหน้าที่" ของ "${list[idx].name}" เรียบร้อยแล้ว`,
    data: safe,
  };
}

export async function toggleUserSuspension(
  userId: string,
  suspend: boolean,
  reason?: string
): Promise<{ success: boolean; message: string; user?: InstructorAccount }> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const cleanId = (userId || '').trim().toLowerCase();
  let idx = list.findIndex(
    (u) =>
      (u.id || '').toLowerCase() === cleanId ||
      (u.email || '').toLowerCase() === cleanId ||
      (u.gmail || '').toLowerCase() === cleanId
  );

  if (idx === -1) {
    const allInstructors = await getInstructorAccounts();
    const matched = allInstructors.find(
      (u) =>
        (u.id || '').toLowerCase() === cleanId ||
        (u.email || '').toLowerCase() === cleanId ||
        (u.gmail || '').toLowerCase() === cleanId
    );
    if (matched) {
      list.push({ ...matched });
      idx = list.length - 1;
    }
  }

  if (idx === -1) {
    return { success: false, message: 'ไม่พบบัญชีผู้ใช้งานที่ระบุ' };
  }

  const target = list[idx];
  if (target.email === 'phaisal.dis@mcu.ac.th' || target.isSuperAdmin) {
    return {
      success: false,
      message: 'ไม่สามารถระงับการใช้งานบัญชีผู้ดูแลระบบสูงสุด (Super Admin: phaisal.dis@mcu.ac.th) ได้',
    };
  }

  target.isSuspended = suspend;
  target.isActive = !suspend;
  target.suspendReason = suspend ? (reason || 'ถูกระงับการใช้งานโดยผู้ดูแลระบบ') : '';
  target.updatedAt = new Date().toISOString();

  list[idx] = target;
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(target);

  return {
    success: true,
    message: suspend ? `ระงับการใช้งานบัญชี ${target.name} เรียบร้อยแล้ว` : `ปลดระงับการใช้งานบัญชี ${target.name} ให้ใช้งานได้ตามปกติแล้ว`,
    user: target,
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

export async function createUserAccount(accountData: Partial<InstructorAccount>): Promise<InstructorAccount> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const cleanEmail = (accountData.email || '').trim().toLowerCase();
  const cleanGmail = (accountData.gmail || '').trim().toLowerCase();

  // Primary email can be either an @mcu.ac.th, an external gmail, or generated fallback
  const primaryEmail = cleanEmail || cleanGmail || `user${Date.now()}@gmail.com`;
  const gmail = cleanGmail || (primaryEmail.endsWith('@gmail.com') ? primaryEmail : '');

  const newAccount: InstructorAccount = {
    id: 'user-' + Date.now(),
    name: accountData.name ? accountData.name.trim() : 'ผู้ใช้งานใหม่',
    nameEn: accountData.nameEn ? accountData.nameEn.trim() : '',
    email: primaryEmail,
    gmail: gmail,
    password: accountData.password || 'mcu123456',
    defaultPassword: 'mcu123456',
    department: accountData.department ? accountData.department.trim() : 'คณะพุทธศาสตร์ มจร',
    instructorType: accountData.instructorType ? accountData.instructorType.trim() : 'อาจารย์ประจำ',
    ecclesiasticalTitle: accountData.ecclesiasticalTitle ? accountData.ecclesiasticalTitle.trim() : undefined,
    contactAddress: accountData.contactAddress ? accountData.contactAddress.trim() : undefined,
    role: accountData.role || 'INSTRUCTOR',
    isActingOfficer: Boolean(accountData.isActingOfficer),
    coursesCount: 0,
    isActive: true,
    isSuspended: false,
    hasChangedPassword: false,
    aliases: [accountData.name, accountData.nameEn, primaryEmail, gmail].filter(Boolean) as string[],
    previousIds: [],
    createdAt: new Date().toISOString(),
  };
  list.unshift(newAccount);
  writeLocalJson('instructors.json', list);
  await syncInstructorToSheet(newAccount);
  return newAccount;
}

/**
 * Permanently deletes an instructor account from instructors.json and clears its row in Google Sheets.
 */
export async function deleteInstructorAccount(
  userId: string
): Promise<{ success: boolean; message: string; deleted?: InstructorAccount }> {
  const cleanId = String(userId).trim().toLowerCase();
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const idx = list.findIndex(
    (i) =>
      (i.id || '').trim().toLowerCase() === cleanId ||
      (i.email || '').trim().toLowerCase() === cleanId ||
      (i.gmail || '').trim().toLowerCase() === cleanId
  );

  if (idx === -1) {
    return { success: false, message: 'ไม่พบบัญชีผู้ใช้งานที่ต้องการลบ' };
  }

  const target = list[idx];
  // Security check: cannot delete super admin or main admin email
  if (
    target.isSuperAdmin ||
    target.email?.toLowerCase() === 'phaisal.dis@mcu.ac.th' ||
    target.role === 'SUPER_ADMIN'
  ) {
    return { success: false, message: 'ไม่อนุญาตให้ลบบัญชีผู้ดูแลระบบสูงสุด (Super Admin)' };
  }

  // Remove from local JSON
  list.splice(idx, 1);
  writeLocalJson('instructors.json', list);

  // Remove / clear row from Google Sheets Instructors tab
  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('Instructors!A2:E');
      if (rows && rows.length > 0) {
        for (let i = 0; i < rows.length; i++) {
          const rId = (rows[i][0] || '').trim().toLowerCase();
          const rEmail = (rows[i][2] || '').includes('@')
            ? (rows[i][2] || '').trim().toLowerCase()
            : (rows[i][3] || '').trim().toLowerCase();
          const targetEmail = (target.email || '').trim().toLowerCase();
          if (rId === cleanId || (targetEmail && rEmail === targetEmail)) {
            const rowNum = i + 2;
            const emptyRow = Array(19).fill('');
            await gClient.updateValues(`Instructors!A${rowNum}:S${rowNum}`, [emptyRow]);
          }
        }
      }
    } catch (err) {
      console.warn('Google Sheets deleteInstructorAccount warning:', err);
    }
  }

  return { success: true, message: `ลบบัญชีผู้ใช้ ${target.name} เรียบร้อยแล้ว`, deleted: target };
}

/**
 * Merges a duplicate instructor account into a primary account.
 * Keeps the primary account, combines all aliases and previousIds, and removes the duplicate account.
 */
export async function mergeDuplicateInstructors(
  primaryId: string,
  duplicateId: string
): Promise<{ success: boolean; message: string; primary?: InstructorAccount }> {
  const cleanPrimary = String(primaryId).trim().toLowerCase();
  const cleanDuplicate = String(duplicateId).trim().toLowerCase();

  if (cleanPrimary === cleanDuplicate) {
    return { success: false, message: 'รหัสบัญชีหลักและรหัสบัญชีซ้ำต้องไม่ตรงกัน' };
  }

  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const pIdx = list.findIndex((i) => (i.id || '').trim().toLowerCase() === cleanPrimary);
  const dIdx = list.findIndex((i) => (i.id || '').trim().toLowerCase() === cleanDuplicate);

  if (pIdx === -1) {
    return { success: false, message: `ไม่พบบัญชีหลัก (${primaryId}) ในระบบ` };
  }
  if (dIdx === -1) {
    return { success: false, message: `ไม่พบบัญชีซ้ำ (${duplicateId}) ในระบบ` };
  }

  const primary = list[pIdx];
  const duplicate = list[dIdx];

  // Merge aliases
  const combinedAliases = Array.from(
    new Set([
      ...(primary.aliases || []),
      ...(duplicate.aliases || []),
      duplicate.name,
      duplicate.nameEn,
      duplicate.email,
      duplicate.gmail,
    ].filter(Boolean) as string[])
  );
  primary.aliases = combinedAliases;

  // Merge previousIds
  const combinedPreviousIds = Array.from(
    new Set([
      ...(primary.previousIds || []),
      ...(duplicate.previousIds || []),
      duplicate.id,
      primary.id,
    ].filter(Boolean) as string[])
  );
  primary.previousIds = combinedPreviousIds;

  // Merge contact / department if primary is missing
  if (!primary.nameEn && duplicate.nameEn) primary.nameEn = duplicate.nameEn;
  if (!primary.gmail && duplicate.gmail) primary.gmail = duplicate.gmail;
  if (!primary.ecclesiasticalTitle && duplicate.ecclesiasticalTitle)
    primary.ecclesiasticalTitle = duplicate.ecclesiasticalTitle;
  if (!primary.phoneNumber && duplicate.phoneNumber) primary.phoneNumber = duplicate.phoneNumber;
  if (duplicate.isActingOfficer && !primary.isActingOfficer) primary.isActingOfficer = true;
  if (duplicate.isProjectCoordinator && !primary.isProjectCoordinator) {
    primary.isProjectCoordinator = true;
  }
  primary.updatedAt = new Date().toISOString();

  // Remove duplicate from local list
  list.splice(dIdx, 1);
  writeLocalJson('instructors.json', list);

  // Sync primary and clear duplicate in Google Sheets
  await syncInstructorToSheet(primary);

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('Instructors!A2:E');
      if (rows && rows.length > 0) {
        for (let i = 0; i < rows.length; i++) {
          const rId = (rows[i][0] || '').trim().toLowerCase();
          if (rId === cleanDuplicate) {
            const rowNum = i + 2;
            const emptyRow = Array(19).fill('');
            await gClient.updateValues(`Instructors!A${rowNum}:S${rowNum}`, [emptyRow]);
          }
        }
      }
    } catch (err) {
      console.warn('Google Sheets mergeDuplicateInstructors warning:', err);
    }
  }

  return {
    success: true,
    message: `รวมบัญชี ${duplicate.name} (${duplicate.id}) เข้ากับ ${primary.name} (${primary.id}) สำเร็จ`,
    primary,
  };
}
