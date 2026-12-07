import { InstructorAccount, UserRole } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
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

export function serializeInstructorSheetRow(instructor: InstructorAccount): string[] {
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
