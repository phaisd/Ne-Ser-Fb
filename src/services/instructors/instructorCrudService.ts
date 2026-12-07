import { InstructorAccount } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getInstructorAccounts, syncInstructorToSheet } from './instructorDirectoryService';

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
