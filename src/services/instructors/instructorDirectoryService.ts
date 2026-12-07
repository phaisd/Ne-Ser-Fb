import { InstructorAccount, UserRole } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getTimetables } from '../courseService';
import { stripLeadingTitles } from '@/lib/utils/name-matcher';

// ----------------- INSTRUCTORS & AUTH -----------------

export const INSTRUCTORS_SHEET_HEADERS = [
  'id',
  'name',
  'nameEn',
  'email',
  'gmail',
  'department',
  'instructorType',
  'role',
  'isActive',
  'isSuspended',
  'aliases',
  'updatedAt',
  'isActingOfficer',
  'ecclesiasticalTitle',
  'contactAddress',
  'phoneNumber',
  'defaultPassword',
  'passwordHash',
  'hasChangedPassword',
];

function isBcryptHashValue(val?: string): boolean {
  return typeof val === 'string' && val.startsWith('$2') && val.length > 25;
}

function serializeInstructorSheetRow(instructor: InstructorAccount): string[] {
  const safeDefaultPassword =
    instructor.defaultPassword && !isBcryptHashValue(instructor.defaultPassword)
      ? instructor.defaultPassword
      : instructor.password && !isBcryptHashValue(instructor.password)
      ? instructor.password
      : 'Fb8323mcu';
  const persistedHash =
    instructor.hasChangedPassword && instructor.password
      ? instructor.password
      : isBcryptHashValue(instructor.password)
      ? instructor.password || ''
      : '';

  return [
    instructor.id || '',
    instructor.name || '',
    instructor.nameEn || '',
    instructor.email || '',
    instructor.gmail || '',
    instructor.department || 'คณะพุทธศาสตร์ มจร',
    instructor.instructorType || 'อาจารย์ประจำ',
    instructor.role || 'INSTRUCTOR',
    instructor.isActive !== false ? 'TRUE' : 'FALSE',
    instructor.isSuspended ? 'TRUE' : 'FALSE',
    Array.isArray(instructor.aliases) ? instructor.aliases.join(';') : (instructor.aliases || ''),
    instructor.updatedAt || new Date().toISOString(),
    instructor.isActingOfficer ? 'TRUE' : 'FALSE',
    instructor.ecclesiasticalTitle && instructor.ecclesiasticalTitle !== '-' ? instructor.ecclesiasticalTitle : '',
    instructor.contactAddress && instructor.contactAddress !== '-' ? instructor.contactAddress : '',
    instructor.phoneNumber || '',
    safeDefaultPassword,
    persistedHash,
    instructor.hasChangedPassword ? 'TRUE' : 'FALSE',
  ];
}

export async function ensureInstructorsSheetHeader(gClient: NonNullable<ReturnType<typeof getSheetsClient>>): Promise<void> {
  try {
    const headerRows = await gClient.getValues('Instructors!A1:S1');
    const existingHeader = headerRows?.[0] || [];
    if (existingHeader.length < INSTRUCTORS_SHEET_HEADERS.length) {
      await gClient.updateValues('Instructors!A1:S1', [INSTRUCTORS_SHEET_HEADERS]);
    }
  } catch {
    // Non-fatal if sheet header check fails
  }
}

export async function syncInstructorToSheet(instructor: InstructorAccount): Promise<void> {
  const gClient = getSheetsClient();
  if (!gClient) return;

  try {
    await gClient.ensureSheetsExist(['Instructors']);
    await ensureInstructorsSheetHeader(gClient);
    const rows = await gClient.getValues('Instructors!A2:H');
    const cleanId = (instructor.id || '').trim().toLowerCase();
    const cleanEmail = (instructor.email || '').trim().toLowerCase();
    const cleanGmail = (instructor.gmail || '').trim().toLowerCase();
    const cleanName = (instructor.name || '').trim().toLowerCase();
    const cleanNameNoTitle = stripLeadingTitles(cleanName);
    const isTargetVp = instructor.role === 'VIPASSANA_MASTER';

    let rowIndex = -1;
    let lastOccupiedRowIdx = -1;
    if (rows && rows.length > 0) {
      rows.forEach((r, idx) => {
        if ((r[0] || '').trim() || (r[1] || '').trim() || (r[3] || '').trim()) {
          lastOccupiedRowIdx = idx;
        }
      });

      rowIndex = rows.findIndex((r) => {
        const rId = (r[0] || '').trim().toLowerCase();
        const rName = (r[1] || '').trim().toLowerCase();
        const rNameNoTitle = stripLeadingTitles(rName);
        const isCol2Email = (r[2] || '').includes('@');
        const rEmail = isCol2Email ? (r[2] || '').trim().toLowerCase() : (r[3] || '').trim().toLowerCase();
        const rGmail = isCol2Email ? (r[3] || '').trim().toLowerCase() : (r[4] || '').trim().toLowerCase();
        const rRole = isCol2Email ? (r[5] || '').trim().toUpperCase() : (r[7] || '').trim().toUpperCase();
        const isRowVp = rRole === 'VIPASSANA_MASTER';

        if (cleanId && rId === cleanId) return true;
        if (cleanEmail && rEmail === cleanEmail) return true;
        // Keep VIPASSANA_MASTER rows isolated from regular faculty INSTRUCTOR rows
        if (isTargetVp !== isRowVp) return false;

        const matchGmail = cleanGmail && rGmail === cleanGmail;
        const matchName = cleanName && (rName === cleanName || (cleanNameNoTitle && rNameNoTitle === cleanNameNoTitle));
        const matchAlias = instructor.aliases?.some((al) => {
          const cleanAl = al.toLowerCase().trim();
          return cleanAl === rEmail || cleanAl === rGmail || cleanAl === rName;
        });

        return Boolean(matchGmail || matchName || matchAlias);
      });
    }

    const rowData = serializeInstructorSheetRow(instructor);

    if (rowIndex !== -1) {
      const sheetRowNum = rowIndex + 2;
      await gClient.updateValues(`Instructors!A${sheetRowNum}:S${sheetRowNum}`, [rowData]);
    } else {
      // Write explicitly to A{nextRow}:S{nextRow} instead of appendValues to prevent column-shift bugs
      const nextSheetRowNum = lastOccupiedRowIdx + 3; // lastOccupiedRowIdx=-1 -> row 2
      await gClient.updateValues(`Instructors!A${nextSheetRowNum}:S${nextSheetRowNum}`, [rowData]);
    }
  } catch (err) {
    console.warn('Google Sheets syncInstructorToSheet warning:', err);
  }
}

export async function getInstructorAccounts(): Promise<InstructorAccount[]> {
  const localAccounts = readLocalJson<InstructorAccount[]>('instructors.json', []);
  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('Instructors!A2:S');
      if (rows && rows.length > 0) {
        const localById = new Map<string, InstructorAccount>();
        const localByEmail = new Map<string, InstructorAccount>();
        localAccounts.forEach((acc) => {
          if (acc.id) localById.set(acc.id.toLowerCase(), acc);
          if (acc.email) localByEmail.set(acc.email.toLowerCase(), acc);
          if (acc.gmail) localByEmail.set(acc.gmail.toLowerCase(), acc);
          if (acc.aliases) {
            acc.aliases.forEach((al) => {
              if (al && al.includes('@')) localByEmail.set(al.toLowerCase(), acc);
            });
          }
        });

        // Collect archived IDs so previously archived sample/old accounts in local JSON do not resurrect
        const archivedIds = new Set<string>();
        try {
          const localArch = readLocalJson<Array<{ id?: string }>>('instructors_archive.json', []);
          if (Array.isArray(localArch)) {
            localArch.forEach((a) => {
              if (a?.id) archivedIds.add(String(a.id).trim().toLowerCase());
            });
          }
          const sheetArchRows = await gClient.getValues('Instructors_Archive!A2:I');
          if (Array.isArray(sheetArchRows)) {
            sheetArchRows.forEach((ar) => {
              // Distinguish Instructors_Archive rows (col 8 is status text e.g. 'ปกติ'/'ถูกระงับ', not boolean 'TRUE'/'FALSE')
              const col8 = String(ar[8] || '').trim().toUpperCase();
              if (ar[0] && col8 !== 'TRUE' && col8 !== 'FALSE') {
                archivedIds.add(String(ar[0]).trim().toLowerCase());
              }
            });
          }
        } catch {
          // Non-fatal if archive sheet does not exist yet
        }

        const seenIds = new Set<string>();
        const merged = rows.flatMap((r): InstructorAccount[] => {
          const hasAtInCol2 = (r[2] || '').includes('@');
          const id = (r[0] || '').trim();
          const name = (r[1] || '').trim();
          let nameEn = '';
          let email = '';
          let gmail = '';
          let department = 'คณะพุทธศาสตร์ มจร';
          let instructorType = 'อาจารย์ประจำ';
          let role = 'INSTRUCTOR';
          let isActive = true;
          let isSuspended = false;
          let aliases: string[] = [];
          let updatedAt = '';
          let sheetActingOfficer: string | undefined = undefined;

          if (hasAtInCol2) {
            // Legacy 9-col schema: id, name, email, gmail, department, role, isActive, isSuspended, createdAt
            email = (r[2] || '').trim().toLowerCase();
            gmail = (r[3] || '').trim().toLowerCase();
            department = (r[4] || '').trim() || 'คณะพุทธศาสตร์ มจร';
            role = (r[5] || '').trim() || 'INSTRUCTOR';
            isActive = r[6] !== 'FALSE';
            isSuspended = r[7] === 'TRUE';
            updatedAt = r[8] || '';
          } else {
            // Standard 12/17-col schema: id, name, nameEn, email, gmail, department, instructorType, role, isActive, isSuspended, aliases, updatedAt, isActingOfficer, ecclesiasticalTitle, contactAddress, phoneNumber, defaultPassword
            nameEn = (r[2] || '').trim();
            email = (r[3] || '').trim().toLowerCase();
            gmail = (r[4] || '').trim().toLowerCase();
            department = (r[5] || '').trim() || 'คณะพุทธศาสตร์ มจร';
            instructorType = (r[6] || '').trim() || 'อาจารย์ประจำ';
            role = (r[7] || '').trim() || 'INSTRUCTOR';
            isActive = r[8] !== 'FALSE';
            isSuspended = r[9] === 'TRUE';
            aliases = (r[10] || '').split(';').map((s: string) => s.trim()).filter(Boolean);
            updatedAt = r[11] || '';
            sheetActingOfficer = r[12] !== undefined && r[12] !== '' ? String(r[12]).trim().toUpperCase() : undefined;
          }

          const rawEcclesiastical = r[13] !== undefined && r[13] !== '' ? String(r[13]).trim() : undefined;
          const sheetEcclesiastical = rawEcclesiastical && rawEcclesiastical !== '-' ? rawEcclesiastical : undefined;
          const rawContactAddress = r[14] !== undefined && r[14] !== '' ? String(r[14]).trim() : undefined;
          const sheetContactAddress = rawContactAddress && rawContactAddress !== '-' ? rawContactAddress : undefined;
          const sheetPhoneNumber = r[15] !== undefined && r[15] !== '' ? String(r[15]).trim() : undefined;
          const sheetPassword = r[16] !== undefined && r[16] !== '' ? String(r[16]).trim() : undefined;
          const sheetPasswordHash = r[17] !== undefined && r[17] !== '' ? String(r[17]).trim() : undefined;
          const sheetHasChangedPassword =
            r[18] !== undefined && r[18] !== '' ? String(r[18]).trim().toUpperCase() : undefined;

          // Skip completely empty cleared rows
          if (!id && !name && !email && !gmail) {
            return [];
          }

          const isSheetVp = role.toUpperCase() === 'VIPASSANA_MASTER';
          const emailCandidate =
            (email ? localByEmail.get(email.toLowerCase()) : undefined) ||
            (gmail ? localByEmail.get(gmail.toLowerCase()) : undefined);
          // Do not cross-match a regular INSTRUCTOR sheet row to a VIPASSANA_MASTER local account by email/alias
          const compatibleEmailMatch =
            emailCandidate && (emailCandidate.role === 'VIPASSANA_MASTER') === isSheetVp
              ? emailCandidate
              : undefined;

          const localMatch =
            (id ? localById.get(id.toLowerCase()) : undefined) ||
            compatibleEmailMatch;

          // Skip duplicate sheet rows that already merged into an earlier local account (e.g. previousIds)
          const resolvedIdKey = (id || localMatch?.id || '').toLowerCase();
          if (localMatch?.id && seenIds.has(localMatch.id.toLowerCase()) && id.toLowerCase() !== localMatch.id.toLowerCase()) {
            return [];
          }
          if (resolvedIdKey && seenIds.has(resolvedIdKey)) {
            return [];
          }

          if (localMatch?.id) seenIds.add(localMatch.id.toLowerCase());
          if (id) seenIds.add(id.toLowerCase());

          // Google Sheet values are persistent cloud truth on Vercel
          const effectiveEmail = email || localMatch?.email || '';
          const effectiveGmail = gmail || localMatch?.gmail || '';
          const effectiveRole = (role as UserRole) || localMatch?.role || 'INSTRUCTOR';
          const isSuper =
            effectiveEmail === 'phaisal.dis@mcu.ac.th' ||
            effectiveRole === 'SUPER_ADMIN' ||
            Boolean(localMatch?.isSuperAdmin);

          const combinedAliases = Array.from(
            new Set([
              ...(localMatch?.aliases || []),
              ...aliases,
              name,
              nameEn,
              effectiveEmail,
              effectiveGmail,
            ].filter(Boolean))
          );

          const resolvedHasChangedPassword =
            sheetHasChangedPassword === 'TRUE'
              ? true
              : sheetHasChangedPassword === 'FALSE'
              ? false
              : Boolean(localMatch?.hasChangedPassword);
          const resolvedDefaultPassword =
            sheetPassword ||
            localMatch?.defaultPassword ||
            (localMatch?.password && !isBcryptHashValue(localMatch.password) ? localMatch.password : undefined) ||
            'Fb8323mcu';
          const resolvedPassword =
            sheetHasChangedPassword === 'FALSE'
              ? resolvedDefaultPassword
              : sheetPasswordHash ||
                (localMatch?.hasChangedPassword && localMatch?.password ? localMatch.password : undefined) ||
                localMatch?.password ||
                sheetPassword ||
                'Fb8323mcu';

          return [{
            ...(localMatch || {}),
            id: id || localMatch?.id || 'inst-' + Date.now(),
            name: name || localMatch?.name || '',
            nameEn: nameEn || localMatch?.nameEn || '',
            email: effectiveEmail,
            gmail: effectiveGmail,
            department: department || localMatch?.department || 'คณะพุทธศาสตร์ มจร',
            instructorType: instructorType || localMatch?.instructorType || 'อาจารย์ประจำ',
            ecclesiasticalTitle: sheetEcclesiastical || (localMatch?.ecclesiasticalTitle && localMatch.ecclesiasticalTitle !== '-' ? localMatch.ecclesiasticalTitle : undefined),
            contactAddress: sheetContactAddress || (localMatch?.contactAddress && localMatch.contactAddress !== '-' ? localMatch.contactAddress : undefined),
            phoneNumber: sheetPhoneNumber || localMatch?.phoneNumber || undefined,
            defaultPassword: resolvedDefaultPassword,
            password: resolvedPassword,
            hasChangedPassword: resolvedHasChangedPassword,
            role: isSuper ? 'SUPER_ADMIN' : effectiveRole,
            isActive: isActive,
            isSuspended: isSuspended,
            aliases: combinedAliases,
            createdAt: localMatch?.createdAt || updatedAt || '',
            updatedAt: updatedAt || localMatch?.updatedAt || '',
            isSuperAdmin: isSuper,
            isActingOfficer:
              sheetActingOfficer === 'TRUE'
                ? true
                : sheetActingOfficer === 'FALSE'
                ? false
                : Boolean(localMatch?.isActingOfficer),
          } as InstructorAccount];
        });

        // Include any local accounts not yet in Google Sheets (excluding archived ones)
        localAccounts.forEach((acc) => {
          const idKey = (acc.id || '').toLowerCase();
          if (idKey && !seenIds.has(idKey) && !archivedIds.has(idKey)) {
            merged.push(acc);
          }
        });

        // Final deduplication pass scoped by role group so a faculty INSTRUCTOR account
        // and a project-specific VIPASSANA_MASTER account with the same name coexist safely.
        const deduped: InstructorAccount[] = [];
        const seenCleanNames = new Map<string, number>();

        merged.forEach((acc) => {
          const rawName = (acc.name || '').trim();
          const cleanName = stripLeadingTitles(rawName).toLowerCase().replace(/[\s,.*\/()\[\]{}:;]/g, '');
          const roleScope = acc.role === 'VIPASSANA_MASTER' ? 'VIPASSANA_MASTER' : 'GENERAL';
          const dedupKey = cleanName.length > 2 ? `${roleScope}::${cleanName}` : '';
          const existingIdx = dedupKey ? seenCleanNames.get(dedupKey) : undefined;

          if (existingIdx !== undefined) {
            const existing = deduped[existingIdx];
            existing.aliases = Array.from(new Set([...(existing.aliases || []), ...(acc.aliases || [])]));
            existing.previousIds = Array.from(new Set([...(existing.previousIds || []), ...(acc.previousIds || []), acc.id]));
            if (!existing.email && acc.email) existing.email = acc.email;
            if (!existing.gmail && acc.gmail) existing.gmail = acc.gmail;
            if (acc.id && !acc.id.startsWith('inst-17') && existing.id.startsWith('inst-17')) {
              existing.id = acc.id;
            }
          } else {
            if (dedupKey) {
              seenCleanNames.set(dedupKey, deduped.length);
            }
            deduped.push(acc);
          }
        });

        return deduped;
      }
    } catch (err) {
      // Fallback silently to local file
    }
  }

  // Deduplication pass for local accounts (role-scoped so VIPASSANA_MASTER and INSTRUCTOR coexist)
  const dedupedLocal: InstructorAccount[] = [];
  const seenLocalNames = new Map<string, number>();
  localAccounts.forEach((acc) => {
    const rawName = (acc.name || '').trim();
    const cleanName = stripLeadingTitles(rawName).toLowerCase().replace(/[\s,.*\/()\[\]{}:;]/g, '');
    const roleScope = acc.role === 'VIPASSANA_MASTER' ? 'VIPASSANA_MASTER' : 'GENERAL';
    const dedupKey = cleanName.length > 2 ? `${roleScope}::${cleanName}` : '';
    const existingIdx = dedupKey ? seenLocalNames.get(dedupKey) : undefined;
    if (existingIdx !== undefined) {
      const existing = dedupedLocal[existingIdx];
      existing.aliases = Array.from(new Set([...(existing.aliases || []), ...(acc.aliases || [])]));
      existing.previousIds = Array.from(new Set([...(existing.previousIds || []), ...(acc.previousIds || []), acc.id]));
    } else {
      if (dedupKey) {
        seenLocalNames.set(dedupKey, dedupedLocal.length);
      }
      dedupedLocal.push(acc);
    }
  });

  return dedupedLocal;
}


export async function scanTimetableInstructors() {
  const [timetables, existingInstructors] = await Promise.all([
    getTimetables(),
    getInstructorAccounts(),
  ]);

  const IGNORE_TERMS = new Set(['staff', 'advisor', 'tba', 'ผู้สอน', 'อาจารย์', 'บรรยาย', 'อาจารย์พิเศษ', 'none', '-']);

  const nameToCourses = new Map<string, Array<{ courseCode: string; courseName: string; timetableTitle?: string }>>();

  timetables.forEach((t) => {
    if (t.instructor) {
      t.instructor.split('/').forEach((part) => {
        const clean = part.replace(/\*/g, '').trim();
        if (clean && clean.length > 2 && !IGNORE_TERMS.has(clean.toLowerCase())) {
          if (!nameToCourses.has(clean)) {
            nameToCourses.set(clean, []);
          }
          const list = nameToCourses.get(clean)!;
          if (!list.some((c) => c.courseCode === t.courseCode)) {
            list.push({
              courseCode: t.courseCode,
              courseName: t.courseName,
              timetableTitle: t.timetableTitle,
            });
          }
        }
      });
    }
  });

  const existingEmails = new Set(existingInstructors.map((i) => i.email.toLowerCase()));

  interface ExistingInstructorMatch {
    rawName: string;
    accountId: string;
    accountName: string;
    accountNameEn?: string;
    accountEmail: string;
    courseCount: number;
  }

  interface InstructorCandidate {
    rawName: string;
    name: string;
    nameEn: string;
    email: string;
    password?: string;
    defaultPassword?: string;
    department?: string;
    instructorType?: string;
    role?: string;
    coursesCount: number;
    courses: unknown[];
    aliases?: string[];
    selected?: boolean;
    similarTo?: { id: string; name: string; nameEn?: string; email?: string } | null;
  }

  const alreadyExisting: ExistingInstructorMatch[] = [];
  const candidates: InstructorCandidate[] = [];

  for (const [rawName, courses] of nameToCourses.entries()) {
    const rawLower = rawName.toLowerCase();

    const matchedAccount = existingInstructors.find((u) => {
      if (u.name.toLowerCase() === rawLower) return true;
      if (u.nameEn && u.nameEn.toLowerCase() === rawLower) return true;
      if (u.aliases && u.aliases.some((a) => rawLower.includes(a.toLowerCase()) || a.toLowerCase().includes(rawLower))) return true;

      const tokens = u.name.replace(/(ดร|ผศ|รศ|ศ|พระมหา|พระครู|พระ|อ.ดร|อ|\.|\,)/g, '').trim().split(/\s+/).filter((x) => x.length > 2);
      if (tokens.some((tok) => rawLower.includes(tok.toLowerCase()))) return true;

      if (u.nameEn) {
        const enTokens = u.nameEn.replace(/(asst|assoc|prof|phramaha|dr|phd|ven|phra|\.|\,)/gi, '').trim().split(/\s+/).filter((x) => x.length > 3);
        if (enTokens.some((tok) => rawLower.includes(tok.toLowerCase()))) return true;
      }

      return false;
    });

    if (matchedAccount) {
      alreadyExisting.push({
        rawName,
        accountId: matchedAccount.id,
        accountName: matchedAccount.name,
        accountNameEn: matchedAccount.nameEn,
        accountEmail: matchedAccount.email,
        courseCount: courses.length,
      });
    } else {
      const isEnglishName = /^[a-zA-Z\s\.,\-]+$/.test(rawName);
      let nameTh = isEnglishName ? rawName : rawName;
      let nameEn = isEnglishName ? rawName : '';

      let emailPrefix = '';
      if (isEnglishName) {
        const words = rawName.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter((w) => !['asst', 'assoc', 'prof', 'dr', 'phd', 'ven', 'phra', 'phramaha'].includes(w));
        emailPrefix = words.length >= 2 ? `${words[0]}.${words[1][0]}` : words[0] || 'instructor';
      } else {
        const words = rawName.replace(/^(พระมหา|พระครูปลัด|พระครู|พระใบฎีกา|พระสมุห์|พระ|ผศ\.|รศ\.|ศ\.|ดร\.|อ\.ดร\.|อ\.|นาย|นาง|นางสาว|\*)/g, '').trim().split(/\s+/);
        emailPrefix = words.length > 0 ? `teacher.${words[0].substring(0, 5)}` : 'teacher';
      }

      let email = `${emailPrefix}@mcu.ac.th`;
      let counter = 1;
      while (existingEmails.has(email.toLowerCase())) {
        counter++;
        email = `${emailPrefix}${counter}@mcu.ac.th`;
      }
      existingEmails.add(email.toLowerCase());

      let similarTo: { id: string; name: string; nameEn?: string; email?: string } | null = null;
      for (const ex of existingInstructors) {
        const exName = ex.name.toLowerCase();
        const exEn = (ex.nameEn || '').toLowerCase();
        const rawTokens = rawName.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
        if (rawTokens.some((tok) => exName.includes(tok) || exEn.includes(tok))) {
          similarTo = {
            id: ex.id,
            name: ex.name,
            nameEn: ex.nameEn,
          };
          break;
        }
      }

      candidates.push({
        rawName,
        name: nameTh,
        nameEn,
        email,
        password: 'mcu123456',
        defaultPassword: 'mcu123456',
        department: courses[0]?.timetableTitle?.includes('อังกฤษ') || courses[0]?.timetableTitle?.includes('Inter')
          ? 'หลักสูตรภาษาอังกฤษ คณะพุทธศาสตร์'
          : 'คณะพุทธศาสตร์ มจร',
        role: 'INSTRUCTOR',
        coursesCount: courses.length,
        courses,
        aliases: [rawName.replace(/(ดร|ผศ|รศ|ศ|พระมหา|พระครู|พระ|\.|\,)/g, '').trim()].filter(Boolean),
        similarTo,
        selected: true,
      });
    }
  }

  return {
    totalTimetableInstructors: nameToCourses.size,
    existingCount: alreadyExisting.length,
    newCount: candidates.length,
    alreadyExisting,
    candidates,
  };
}

export async function batchProvisionInstructors(
  candidatesToCreate: Array<Partial<InstructorAccount>>,
  linksToExisting: Array<{ existingUserId: string; aliasToAdd: string; nameEnToAdd?: string }>
): Promise<{ createdCount: number; linkedCount: number }> {
  const list = readLocalJson<InstructorAccount[]>('instructors.json', []);
  let createdCount = 0;
  let linkedCount = 0;

  for (const c of candidatesToCreate) {
    if (!c.name || !c.email) continue;
    const newId = 'inst-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const newAcc: InstructorAccount = {
      id: newId,
      name: c.name.trim(),
      nameEn: c.nameEn ? c.nameEn.trim() : undefined,
      email: c.email.trim().toLowerCase(),
      gmail: c.gmail ? c.gmail.trim() : `${c.email.split('@')[0]}@gmail.com`,
      password: c.password || 'mcu123456',
      defaultPassword: 'mcu123456',
      department: c.department || 'คณะพุทธศาสตร์ มจร',
      role: 'INSTRUCTOR',
      coursesCount: c.coursesCount || 0,
      isActive: true,
      aliases: Array.isArray(c.aliases) ? c.aliases : [c.name],
      createdAt: new Date().toISOString(),
    };
    list.unshift(newAcc);
    createdCount++;
  }

  for (const l of linksToExisting) {
    const found = list.find((u) => u.id === l.existingUserId);
    if (found) {
      if (!found.aliases) found.aliases = [];
      if (l.aliasToAdd && !found.aliases.includes(l.aliasToAdd)) {
        found.aliases.push(l.aliasToAdd);
      }
      if (l.nameEnToAdd && !found.nameEn) {
        found.nameEn = l.nameEnToAdd;
      }
      linkedCount++;
    }
  }

  writeLocalJson('instructors.json', list);

  // Sync newly created instructors to Google Sheets
  for (const c of candidatesToCreate) {
    if (!c.name || !c.email) continue;
    const cleanEmail = c.email.trim().toLowerCase();
    const acc = list.find((u) => u.email?.toLowerCase() === cleanEmail);
    if (acc) {
      await syncInstructorToSheet(acc);
    }
  }

  return { createdCount, linkedCount };
}

// ----------------- BATCH IMPORT & BULK UPDATE INSTRUCTORS -----------------

export interface BatchImportInstructorItem {
  name: string;
  nameEn?: string;
  email?: string;
  gmail?: string;
  phoneNumber?: string;
  department?: string;
  instructorType?: string; // 'อาจารย์ประจำ' | 'อาจารย์พิเศษ' | 'ผู้ช่วยสอน (TA)'
  ecclesiasticalTitle?: string; // ตำแหน่งทางคณะสงฆ์ เช่น เจ้าอาวาสวัด..., เจ้าคณะตำบล..., พระมหา...
  contactAddress?: string; // ที่อยู่ติดต่อ / สังกัดวัด
  role?: UserRole;
  isActingOfficer?: boolean;
  password?: string;
}

export interface ProcessedBatchImportItem {
  name: string;
  nameEn?: string;
  email: string;
  phoneNumber?: string;
  password?: string;
  instructorType?: string;
  ecclesiasticalTitle?: string;
  department?: string;
  contactAddress?: string;
  role?: UserRole;
  isActingOfficer?: boolean;
  action: 'CREATED' | 'UPDATED';
}

export async function batchImportInstructors(
  items: BatchImportInstructorItem[]
): Promise<{
  createdCount: number;
  updatedCount: number;
  errors: string[];
  processed: ProcessedBatchImportItem[];
}> {
  const gClient = getSheetsClient();
  // Hydrate from live Google Sheets truth when configured (critical on Vercel serverless)
  const list = gClient
    ? await getInstructorAccounts()
    : readLocalJson<InstructorAccount[]>('instructors.json', []);
  let createdCount = 0;
  let updatedCount = 0;
  const errors: string[] = [];
  const processed: ProcessedBatchImportItem[] = [];
  const touchedAccounts: InstructorAccount[] = [];

  for (const item of items) {
    if (!item.name || !item.name.trim()) {
      errors.push('พบข้อมูลที่ไม่มีชื่ออาจารย์');
      continue;
    }

    const cleanName = item.name.trim();
    const cleanEmail = item.email ? item.email.trim().toLowerCase() : '';
    const strippedName = stripLeadingTitles(cleanName);
    const isIncomingVipassana = item.role === 'VIPASSANA_MASTER';
    const cleanEcclesiastical =
      item.ecclesiasticalTitle && item.ecclesiasticalTitle.trim() !== '-'
        ? item.ecclesiasticalTitle.trim()
        : '';
    const cleanContactAddress =
      item.contactAddress && item.contactAddress.trim() !== '-'
        ? item.contactAddress.trim()
        : '';

    // 1. Try to find existing account.
    //    When importing VIPASSANA_MASTER accounts, only match existing VIPASSANA_MASTER
    //    accounts so regular faculty INSTRUCTOR accounts are never overwritten or lost.
    const found = list.find((u) => {
      if (isIncomingVipassana && u.role !== 'VIPASSANA_MASTER') {
        return false;
      }
      if (!isIncomingVipassana && u.role === 'VIPASSANA_MASTER') {
        return false;
      }
      if (cleanEmail && ((u.email || '').toLowerCase() === cleanEmail || (u.gmail || '').toLowerCase() === cleanEmail)) {
        return true;
      }
      if (u.name.trim() === cleanName) return true;
      if (u.aliases && u.aliases.some((al) => al.trim() === cleanName || al.trim() === strippedName)) return true;
      if (stripLeadingTitles(u.name || '') === strippedName && strippedName.length >= 3) return true;
      return false;
    });

    if (found) {
      // UPDATE existing instructor
      if (item.department && item.department.trim()) {
        found.department = item.department.trim();
      }
      if (item.instructorType && item.instructorType.trim()) {
        found.instructorType = item.instructorType.trim();
      }
      if (cleanEcclesiastical) {
        found.ecclesiasticalTitle = cleanEcclesiastical;
      }
      if (cleanContactAddress) {
        found.contactAddress = cleanContactAddress;
      }
      if (item.nameEn && item.nameEn.trim()) {
        found.nameEn = item.nameEn.trim();
      }
      if (cleanEmail && !found.email) {
        found.email = cleanEmail;
      }
      if (item.gmail && item.gmail.trim()) {
        found.gmail = item.gmail.trim().toLowerCase();
      }
      if (item.role) {
        found.role = item.role;
      }
      if (item.isActingOfficer !== undefined) {
        found.isActingOfficer = Boolean(item.isActingOfficer);
      }
      if (item.phoneNumber && item.phoneNumber.trim()) {
        found.phoneNumber = item.phoneNumber.trim();
      }
      if (item.password && item.password.trim()) {
        found.password = item.password.trim();
        found.defaultPassword = item.password.trim();
      }
      if (!found.aliases) found.aliases = [found.name];
      if (!found.aliases.includes(cleanName)) {
        found.aliases.push(cleanName);
      }
      found.updatedAt = new Date().toISOString();
      updatedCount++;
      touchedAccounts.push(found);
      processed.push({
        name: cleanName,
        nameEn: found.nameEn,
        email: found.email,
        phoneNumber: found.phoneNumber,
        password: found.password || found.defaultPassword || 'Fb8323mcu',
        instructorType: found.instructorType,
        ecclesiasticalTitle: found.ecclesiasticalTitle,
        department: found.department,
        contactAddress: found.contactAddress,
        role: found.role,
        isActingOfficer: found.isActingOfficer,
        action: 'UPDATED',
      });
    } else {
      // CREATE new instructor / officer / meditation master
      const newId = 'inst-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
      let assignedEmail = cleanEmail;
      if (!assignedEmail) {
        if (item.role === 'VIPASSANA_MASTER') {
          // Sequential ID for Vipassana Masters: vipassana01@mcu.ac.th, vipassana02, etc.
          let vpSeq = 1;
          while (list.some((u) => (u.email || '').toLowerCase() === `vipassana${String(vpSeq).padStart(2, '0')}@mcu.ac.th`.toLowerCase())) {
            vpSeq++;
          }
          assignedEmail = `vipassana${String(vpSeq).padStart(2, '0')}@mcu.ac.th`;
        } else if (item.role === 'OFFICER' || item.role === 'STAFF' || item.isActingOfficer) {
          // Sequential ID for Program Officers / Assistants: officer01@mcu.ac.th, officer02, etc.
          let offSeq = 1;
          while (list.some((u) => (u.email || '').toLowerCase() === `officer${String(offSeq).padStart(2, '0')}@mcu.ac.th`.toLowerCase())) {
            offSeq++;
          }
          assignedEmail = `officer${String(offSeq).padStart(2, '0')}@mcu.ac.th`;
        } else {
          const randomNum = Math.floor(100 + Math.random() * 900);
          assignedEmail = `teacher${randomNum}@mcu.ac.th`;
        }
      }

      // Check if assignedEmail is already used by another account; pick next sequential number cleanly
      if (list.some((u) => (u.email || '').toLowerCase() === assignedEmail.toLowerCase())) {
        if (item.role === 'VIPASSANA_MASTER') {
          let vpSeq = 1;
          while (list.some((u) => (u.email || '').toLowerCase() === `vipassana${String(vpSeq).padStart(2, '0')}@mcu.ac.th`.toLowerCase())) {
            vpSeq++;
          }
          assignedEmail = `vipassana${String(vpSeq).padStart(2, '0')}@mcu.ac.th`;
        } else {
          while (list.some((u) => (u.email || '').toLowerCase() === assignedEmail.toLowerCase())) {
            const salt = Math.floor(1000 + Math.random() * 9000);
            assignedEmail =
              item.role === 'OFFICER' || item.role === 'STAFF' || item.isActingOfficer
                ? `officer${salt}@mcu.ac.th`
                : `teacher${salt}@mcu.ac.th`;
          }
        }
      }

      const fallbackPwd = (item.role === 'OFFICER' || item.role === 'STAFF' || item.isActingOfficer) ? 'Fb8323mcu' : 'mcu123456';
      const defaultPwd = item.password && item.password.trim() ? item.password.trim() : fallbackPwd;
      const defaultDept = item.role === 'VIPASSANA_MASTER'
        ? 'ฝ่ายวิปัสสนาธุระ / พระวิปัสสนาจารย์'
        : (item.role === 'OFFICER' || item.role === 'STAFF' || item.isActingOfficer)
        ? 'สำนักงานคณบดี คณะพุทธศาสตร์'
        : 'คณะพุทธศาสตร์ มจร';
      const defaultType = item.role === 'VIPASSANA_MASTER'
        ? (item.instructorType || 'พระวิปัสสนาจารย์')
        : (item.role === 'OFFICER' || item.isActingOfficer)
        ? (item.instructorType || 'เจ้าหน้าที่หลักสูตร')
        : 'อาจารย์ประจำ';

      const newAcc: InstructorAccount = {
        id: newId,
        name: cleanName,
        nameEn: item.nameEn ? item.nameEn.trim() : undefined,
        email: assignedEmail,
        gmail: item.gmail ? item.gmail.trim().toLowerCase() : `${assignedEmail.split('@')[0]}@gmail.com`,
        phoneNumber: item.phoneNumber ? item.phoneNumber.trim() : undefined,
        password: defaultPwd,
        defaultPassword: defaultPwd,
        department: item.department ? item.department.trim() : defaultDept,
        instructorType: item.instructorType ? item.instructorType.trim() : defaultType,
        ecclesiasticalTitle: cleanEcclesiastical || undefined,
        contactAddress: cleanContactAddress || undefined,
        role: item.role || (item.isActingOfficer ? 'INSTRUCTOR' : 'INSTRUCTOR'),
        isActingOfficer: Boolean(item.isActingOfficer),
        coursesCount: 0,
        isActive: true,
        aliases: [cleanName],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      list.unshift(newAcc);
      createdCount++;
      touchedAccounts.push(newAcc);
      processed.push({
        name: cleanName,
        nameEn: newAcc.nameEn,
        email: assignedEmail,
        password: defaultPwd,
        instructorType: newAcc.instructorType,
        ecclesiasticalTitle: newAcc.ecclesiasticalTitle,
        department: newAcc.department,
        contactAddress: newAcc.contactAddress,
        role: newAcc.role,
        action: 'CREATED',
      });
    }
  }

  writeLocalJson('instructors.json', list);

  // Sync to Google Sheets for new or updated using explicit row placement (never column-shifted)
  if (gClient && touchedAccounts.length > 0) {
    try {
      await gClient.ensureSheetsExist(['Instructors']);
      await ensureInstructorsSheetHeader(gClient);
      const rows = await gClient.getValues('Instructors!A2:H');
      const rowMap = new Map<string, number>();
      let lastOccupiedRowIdx = -1;
      if (rows && rows.length > 0) {
        rows.forEach((r, idx) => {
          const rId = (r[0] || '').trim().toLowerCase();
          const rName = (r[1] || '').trim();
          const isCol2Email = (r[2] || '').includes('@');
          const rEmail = isCol2Email ? (r[2] || '').trim().toLowerCase() : (r[3] || '').trim().toLowerCase();
          const rGmail = isCol2Email ? (r[3] || '').trim().toLowerCase() : (r[4] || '').trim().toLowerCase();
          if (rId || rName || rEmail) {
            lastOccupiedRowIdx = idx;
          }
          if (rId) rowMap.set(`id:${rId}`, idx + 2);
          if (rEmail) rowMap.set(`email:${rEmail}`, idx + 2);
          if (rGmail) rowMap.set(`gmail:${rGmail}`, idx + 2);
        });
      }

      const updateBatches: Array<{ range: string; values: unknown[][] }> = [];
      const rowsToAppend: string[][] = [];

      for (const acc of touchedAccounts) {
        const rowData = serializeInstructorSheetRow(acc);
        const existingRowNum =
          (acc.id ? rowMap.get(`id:${acc.id.toLowerCase()}`) : undefined) ||
          (acc.email ? rowMap.get(`email:${acc.email.toLowerCase()}`) : undefined);

        if (existingRowNum) {
          updateBatches.push({
            range: `Instructors!A${existingRowNum}:S${existingRowNum}`,
            values: [rowData],
          });
        } else {
          rowsToAppend.push(rowData);
        }
      }

      if (updateBatches.length > 0) {
        await gClient.batchUpdateValues(updateBatches);
      }

      if (rowsToAppend.length > 0) {
        const startRow = lastOccupiedRowIdx + 3; // lastOccupiedRowIdx=-1 -> row 2
        const endRow = startRow + rowsToAppend.length - 1;
        await gClient.updateValues(`Instructors!A${startRow}:S${endRow}`, rowsToAppend);
      }
    } catch (err) {
      console.warn('Google Sheets batch sync warning in batchImportInstructors:', err);
    }
  }

  return { createdCount, updatedCount, errors, processed };
}
