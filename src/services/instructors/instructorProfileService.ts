import { InstructorAccount, UserAccount, Student, UserRole } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getStudents } from '../studentService';
import { getInstructorAccounts, syncInstructorToSheet } from './instructorDirectoryService';
import { stripLeadingTitles } from '@/lib/utils/name-matcher';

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
      const courses = readLocalJson<Array<{ instructor?: string }>>('courses.json', []);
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

      const timetables = readLocalJson<Array<{ instructor?: string }>>('timetables.json', []);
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
      const courses = readLocalJson<Array<{ instructor?: string }>>('courses.json', []);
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
