import { EventRegistration, Student, VipassanaInterviewEntry } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getStudents } from '../studentService';
import { getEvents } from './eventCoreService';
import type { RegistrationExtraMeta } from './eventRegistrationService';

export interface BatchImportResult {
  totalSubmitted: number;
  importedCount: number;
  updatedCount?: number;
  skippedCount: number;
  replacedCount: number;
  items: EventRegistration[];
}

export async function batchImportEventRegistrations(
  eventId: string,
  items: Array<{
    studentCode: string;
    studentName: string;
    groupNumber?: number;
    groupName?: string;
    groupSpecificCode?: string;
    degreeLevel?: string;
    programType?: string;
    major?: string;
    yearLevel?: number;
    role?: string;
    vasa?: string | number;
    remarks?: string;
  }>,
  mode: 'APPEND' | 'UPDATE_BY_STUDENT_CODE' | 'REPLACE_ALL' | 'REPLACE_EVENT' = 'APPEND'
): Promise<BatchImportResult> {
  const targetEventId = String(eventId || '').trim();
  if (!targetEventId) {
    throw new Error('กรุณาระบุ eventId ที่ถูกต้อง');
  }

  const cleanStr = (v: unknown) =>
    String(v ?? '')
      .replace(/[\u00A0\u200B\uFEFF]+/g, ' ')
      .trim();

  const events = await getEvents();
  const targetEvent = events.find((e) => String(e.id || '').trim() === targetEventId);
  const eventTitle = targetEvent?.title || 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน';

  const studentMap = new Map<string, Student>();
  const studentNameMap = new Map<string, Student>();
  const normalizeStudentName = (name: string) =>
    name
      .replace(/^(พระมหา|พระครู|พระ|สามเณร|แม่ชี|นาย|นางสาว|นาง|ดร\.)\s*/, '')
      .replace(/\s+/g, '')
      .toLowerCase();

  try {
    const students = await getStudents();
    students.forEach((s) => {
      if (s.studentCode) studentMap.set(s.studentCode.trim().toLowerCase(), s);
      const nameKey = normalizeStudentName(s.fullName || `${s.firstName || ''} ${s.lastName || ''}`);
      if (nameKey) studentNameMap.set(nameKey, s);
    });
  } catch (e) {
    console.warn('Could not load students for enrichment in batchImport:', e);
  }

  let local = readLocalJson<EventRegistration[]>('event_registrations.json', []);

  const gClient = getSheetsClient();
  if (gClient && (mode === 'APPEND' || mode === 'UPDATE_BY_STUDENT_CODE')) {
    try {
      const existingSheetRows = await gClient.getValues('EventRegistrations!A2:AJ');
      if (existingSheetRows && existingSheetRows.length > 0) {
        for (const rawR of existingSheetRows) {
          const isShifted = !rawR[0] && rawR[17] && String(rawR[17]).startsWith('reg-');
          const r = isShifted ? rawR.slice(17) : rawR;
          const id = cleanStr(r[0]);
          const evId = cleanStr(r[1]);
          if (evId === targetEventId && id && !local.some((l) => l.id === id)) {
            let parsedAttendance: NonNullable<EventRegistration['dailyAttendance']> = {};
            if (r[17]) {
              try {
                const p = typeof r[17] === 'string' ? JSON.parse(r[17]) : r[17];
                if (p && typeof p === 'object') parsedAttendance = p;
              } catch {}
            }
            let parsedInterviews: Record<string, VipassanaInterviewEntry> | undefined;
            if (r[18]) {
              try {
                const p = typeof r[18] === 'string' ? JSON.parse(r[18]) : r[18];
                if (p && typeof p === 'object') parsedInterviews = p;
              } catch {}
            }
            let parsedAttendedDays: number[] | undefined;
            if (r[19]) {
              try {
                const p = typeof r[19] === 'string' ? JSON.parse(r[19]) : r[19];
                if (Array.isArray(p)) parsedAttendedDays = p;
              } catch {}
            }
            let extraMeta: RegistrationExtraMeta = {};
            if (r[20]) {
              try {
                const p = typeof r[20] === 'string' ? JSON.parse(r[20]) : r[20];
                if (p && typeof p === 'object') extraMeta = p;
              } catch {}
            }
            local.push({
              id,
              eventId: evId,
              studentCode: cleanStr(r[2]),
              studentName: cleanStr(r[3]),
              status: (r[4] || 'REGISTERED') as EventRegistration['status'],
              role: r[5] || 'STUDENT',
              major: cleanStr(r[6]),
              yearLevel: Number(r[7]) || 1,
              department: cleanStr(r[8]),
              groupName: cleanStr(r[9]),
              createdAt: cleanStr(r[10]) || new Date().toISOString(),
              groupNumber: r[11] ? Number(r[11]) : undefined,
              groupSpecificCode: cleanStr(r[12]) || undefined,
              degreeLevel: cleanStr(r[13]),
              programType: r[14] || 'THAI',
              remarks: cleanStr(r[15]),
              attendedAt: cleanStr(r[16]),
              vasa: extraMeta.vasa || '',
              age: extraMeta.age,
              seatZone: extraMeta.seatZone,
              seatNumber: extraMeta.seatNumber,
              seatCheckinAt: extraMeta.seatCheckinAt,
              seatCheckinBy: extraMeta.seatCheckinBy,
              passedMeditation: extraMeta.passedMeditation,
              finalMeditationResult: extraMeta.finalMeditationResult,
              certificateIssued: extraMeta.certificateIssued,
              certificateDocNo: extraMeta.certificateDocNo,
              certificateIssuedAt: extraMeta.certificateIssuedAt,
              specialSessions: extraMeta.specialSessions,
              dailyAttendance: parsedAttendance,
              vipassanaInterviews: parsedInterviews,
              attendedDays: parsedAttendedDays,
            });
          }
        }
      }
    } catch (e) {
      console.warn('Could not read existing sheet rows for deduplication:', e);
    }
  }

  if (mode === 'REPLACE_ALL' || mode === 'REPLACE_EVENT') {
    local = local.filter((r) => String(r.eventId || '').trim() !== targetEventId);
  }

  const existingCodesInEvent = new Set<string>();
  local
    .filter((r) => String(r.eventId || '').trim() === targetEventId)
    .forEach((r) => {
      if (r.studentCode) existingCodesInEvent.add(r.studentCode.trim().toLowerCase());
    });

  const nowIso = new Date().toISOString();
  const createdItems: EventRegistration[] = [];
  const updatedItems: EventRegistration[] = [];
  let updatedCount = 0;
  let skippedCount = 0;
  const replacedCount = (mode === 'REPLACE_ALL' || mode === 'REPLACE_EVENT') ? local.length : 0;

  const seenCodesInBatch = new Set<string>();
  const seenGroupsInBatch = new Set<string>();

  for (let idx = 0; idx < items.length; idx++) {
    const row = items[idx];
    const sCode = cleanStr(row.studentCode);
    const rawGroupCode = cleanStr(row.groupSpecificCode);
    if (!sCode && !rawGroupCode) {
      skippedCount++;
      continue;
    }

    const isStudentId = (v: string) => /^\d{8,12}$/.test(v.replace(/[\s\u00A0]+/g, ''));
    const isGroupCode = (v: string) =>
      /^[A-Za-z0-9_-]{2,10}$/.test(v.trim()) && !isStudentId(v);

    let finalStudentCode = sCode;
    let finalGroupCode = rawGroupCode || undefined;

    // Smart detection & auto-correction if swapped
    if (isGroupCode(finalStudentCode) && finalGroupCode && isStudentId(finalGroupCode)) {
      const tmp = finalStudentCode;
      finalStudentCode = finalGroupCode;
      finalGroupCode = tmp;
    } else if (isGroupCode(finalStudentCode) && !finalGroupCode) {
      finalGroupCode = finalStudentCode;
      // Look up real student ID by student name if present in student directory
      const nameKey = normalizeStudentName(row.studentName || '');
      const matchedStudent = nameKey ? studentNameMap.get(nameKey) : undefined;
      if (matchedStudent?.studentCode) {
        finalStudentCode = matchedStudent.studentCode;
      }
    } else if (!finalStudentCode && finalGroupCode) {
      if (isStudentId(finalGroupCode)) {
        finalStudentCode = finalGroupCode;
        finalGroupCode = undefined;
      } else {
        finalStudentCode = finalGroupCode;
      }
    }

    const codeLower = cleanStr(finalStudentCode).toLowerCase();
    const groupLower = cleanStr(finalGroupCode).toLowerCase();

    // Skip intra-batch duplicates:
    // - In UPDATE_BY_STUDENT_CODE mode: deduplicate by standard student ID first (so the same
    //   student ID is never inserted twice, while distinct student IDs sharing a name are kept).
    // - In APPEND mode: deduplicate by groupSpecificCode when present, else by studentCode.
    let isDuplicate = false;
    if (mode === 'UPDATE_BY_STUDENT_CODE' && codeLower && isStudentId(finalStudentCode)) {
      isDuplicate = seenCodesInBatch.has(codeLower);
    } else if (groupLower) {
      isDuplicate = seenGroupsInBatch.has(groupLower);
    } else if (codeLower) {
      isDuplicate = seenCodesInBatch.has(codeLower);
    }

    if (isDuplicate) {
      skippedCount++;
      continue;
    }
    if (codeLower) seenCodesInBatch.add(codeLower);
    if (groupLower) seenGroupsInBatch.add(groupLower);

    const sInfo: Partial<Student> =
      studentMap.get((finalStudentCode || '').toLowerCase()) ||
      studentNameMap.get(normalizeStudentName(row.studentName || '')) ||
      {};
    const gNum = row.groupNumber !== undefined ? Number(row.groupNumber) : undefined;
    const gName = row.groupName || (gNum ? `กลุ่มที่ ${gNum}` : 'ทั่วไป');

    if (mode === 'APPEND' || mode === 'UPDATE_BY_STUDENT_CODE') {
      const codeCheck = cleanStr(finalStudentCode).toLowerCase();
      const groupCheck = cleanStr(finalGroupCode).toLowerCase();
      const nameKey = normalizeStudentName(row.studentName || '');

      let existing: EventRegistration | undefined;
      if (mode === 'UPDATE_BY_STUDENT_CODE') {
        // 1. Primary match by Student Code (รหัสนิสิต 8-12 หลัก) within this event
        //    Allows updating groupSpecificCode (e.g. T15M01 -> T15D01) without duplicates
        //    and without overwriting another student who shares the same name in a different program.
        if (codeCheck && isStudentId(finalStudentCode)) {
          existing = local.find(
            (r) =>
              String(r.eventId || '').trim() === targetEventId &&
              cleanStr(r.studentCode).toLowerCase() === codeCheck
          );
        }
        // 2. Fallback match by exact groupSpecificCode (if no standard student ID matched)
        if (!existing && groupCheck) {
          existing = local.find(
            (r) =>
              String(r.eventId || '').trim() === targetEventId &&
              cleanStr(r.groupSpecificCode).toLowerCase() === groupCheck
          );
        }
        // 3. Fallback match by non-standard studentCode (if no standard 8-12 digit student ID)
        if (!existing && codeCheck && !isStudentId(finalStudentCode)) {
          existing = local.find(
            (r) =>
              String(r.eventId || '').trim() === targetEventId &&
              cleanStr(r.studentCode).toLowerCase() === codeCheck
          );
        }
      } else {
        // Legacy APPEND mode:
        // If both have groupSpecificCode, match strictly by groupSpecificCode.
        // Otherwise match by studentCode or normalized name.
        existing = local.find((r) => {
          if (String(r.eventId || '').trim() !== targetEventId) return false;
          if (groupCheck && r.groupSpecificCode) {
            return cleanStr(r.groupSpecificCode).toLowerCase() === groupCheck;
          }
          return (
            (codeCheck && cleanStr(r.studentCode).toLowerCase() === codeCheck) ||
            (nameKey && normalizeStudentName(r.studentName) === nameKey)
          );
        });
      }

      if (existing) {
        // Update group and profile details while preserving attendance, interviews, and seating!
        if (gNum !== undefined && gNum > 0) existing.groupNumber = gNum;
        if (gName) existing.groupName = gName;
        if (finalGroupCode) existing.groupSpecificCode = finalGroupCode;
        if (finalStudentCode && isStudentId(finalStudentCode)) existing.studentCode = finalStudentCode;
        if (row.studentName) existing.studentName = cleanStr(row.studentName);
        if (row.degreeLevel) existing.degreeLevel = row.degreeLevel;
        if (row.programType) existing.programType = row.programType;
        if (row.major) existing.major = row.major;
        if (row.yearLevel) existing.yearLevel = Number(row.yearLevel);
        if (row.role) existing.role = row.role;
        if (row.vasa !== undefined && row.vasa !== '') existing.vasa = row.vasa;
        existing.updatedAt = nowIso;
        updatedItems.push(existing);
        updatedCount++;
        if (mode === 'APPEND') {
          skippedCount++;
        }
        continue;
      }
    }

    const newReg: EventRegistration = {
      id: `reg-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      eventId: targetEventId,
      eventTitle,
      studentCode: finalStudentCode || sCode,
      studentName: row.studentName || sInfo.fullName || finalStudentCode || sCode,
      groupNumber: gNum,
      groupName: gName,
      groupSpecificCode: finalGroupCode || undefined,
      status: 'REGISTERED',
      role: row.role || (sInfo.role ? sInfo.role : 'STUDENT'),
      degreeLevel: row.degreeLevel || sInfo.degree || 'ปริญญาตรี',
      programType: row.programType || sInfo.programType || 'THAI',
      major: row.major || sInfo.major || 'พระพุทธศาสนา',
      yearLevel: row.yearLevel !== undefined ? Number(row.yearLevel) : (sInfo.yearLevel || 1),
      vasa: row.vasa !== undefined ? row.vasa : (sInfo.vasa || ''),
      remarks: row.remarks || '',
      dailyAttendance: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    createdItems.push(newReg);
    if (finalStudentCode) {
      existingCodesInEvent.add(finalStudentCode.toLowerCase());
    }
  }

  local.push(...createdItems);
  writeLocalJson('event_registrations.json', local);

  if (gClient) {
    try {
      if (mode === 'REPLACE_ALL' || mode === 'REPLACE_EVENT') {
        const allRows = await gClient.getValues('EventRegistrations!A1:AJ');
        const header = (allRows[0] && allRows[0].length >= 21 ? allRows[0].slice(0, 21) : null) || [
          'id',
          'eventId',
          'studentCode',
          'studentName',
          'status',
          'role',
          'major',
          'yearLevel',
          'department',
          'groupName',
          'createdAt',
          'groupNumber',
          'groupSpecificCode',
          'degreeLevel',
          'programType',
          'remarks',
          'attendedAt',
          'dailyAttendance',
          'vipassanaInterviews',
          'attendedDays',
          'extraMeta',
        ];

        const isTargetEvent = (r: unknown[]) => {
          const cell1 = String(r[1] || '').trim();
          const cell18 = String(r[18] || '').trim();
          if (cell1 === targetEventId || cell18 === targetEventId) return true;
          return r.some((c) => String(c || '').trim() === targetEventId);
        };

        const otherEventRows = allRows.slice(1).filter((r) => !isTargetEvent(r));

        const newSheetRows = createdItems.map((reg) => [
          reg.id,
          reg.eventId,
          reg.studentCode,
          reg.studentName,
          reg.status || 'REGISTERED',
          reg.role || 'STUDENT',
          reg.major || '',
          reg.yearLevel || 1,
          reg.department || '',
          reg.groupName || '',
          reg.createdAt || new Date().toISOString(),
          reg.groupNumber !== undefined ? String(reg.groupNumber) : '',
          reg.groupSpecificCode || '',
          reg.degreeLevel || '',
          reg.programType || '',
          reg.remarks || '',
          reg.attendedAt || '',
          JSON.stringify(reg.dailyAttendance || {}),
          '',
          '',
          JSON.stringify({ vasa: reg.vasa || '' }),
        ]);

        const combined = [...otherEventRows, ...newSheetRows];
        await gClient.clearValues(`EventRegistrations!A1:AJ${Math.max(allRows.length + 500, 2000)}`);
        await gClient.updateValues('EventRegistrations!A1:U1', [header.slice(0, 21)]);
        if (combined.length > 0) {
          const CHUNK_SIZE = 500;
          for (let i = 0; i < combined.length; i += CHUNK_SIZE) {
            const chunk = combined.slice(i, i + CHUNK_SIZE);
            const startRow = i + 2;
            const endRow = startRow + chunk.length - 1;
            await gClient.updateValues(`EventRegistrations!A${startRow}:U${endRow}`, chunk.map((r) => {
              const rowArr = [...r];
              while (rowArr.length < 21) rowArr.push('');
              return rowArr.slice(0, 21);
            }));
          }
        }
      } else {
        if (createdItems.length > 0) {
          const colARows = await gClient.getValues('EventRegistrations!A:A');
          const nextStartRow = Math.max(2, colARows.length + 1);
          const endRow = nextStartRow + createdItems.length - 1;
          const appendRows = createdItems.map((reg) => [
            reg.id,
            reg.eventId,
            reg.studentCode,
            reg.studentName,
            reg.status || 'REGISTERED',
            reg.role || 'STUDENT',
            reg.major || '',
            reg.yearLevel || 1,
            reg.department || '',
            reg.groupName || '',
            reg.createdAt || new Date().toISOString(),
            reg.groupNumber !== undefined ? String(reg.groupNumber) : '',
            reg.groupSpecificCode || '',
            reg.degreeLevel || '',
            reg.programType || '',
            reg.remarks || '',
            reg.attendedAt || '',
            JSON.stringify(reg.dailyAttendance || {}),
            '',
            '',
            JSON.stringify({ vasa: reg.vasa || '' }),
          ]);
          await gClient.updateValues(`EventRegistrations!A${nextStartRow}:U${endRow}`, appendRows);
        }

        if (updatedItems.length > 0) {
          const rows = await gClient.getValues('EventRegistrations!A2:AJ');
          if (rows && rows.length > 0) {
            const idToRowIndex = new Map<string, number>();
            const eventCodeToRowIndex = new Map<string, number>();
            const rowNumToExtraMeta = new Map<number, RegistrationExtraMeta>();
            rows.forEach((rawR, rowIdx) => {
              const isShifted = !rawR[0] && rawR[17] && String(rawR[17]).startsWith('reg-');
              const r = isShifted ? rawR.slice(17) : rawR;
              const rId = cleanStr(r[0]);
              const rEvId = cleanStr(r[1]);
              const rCode = cleanStr(r[2]).toLowerCase();
              const sheetRowNum = rowIdx + 2;
              if (rId) idToRowIndex.set(rId, sheetRowNum);
              if (rEvId && rCode) eventCodeToRowIndex.set(`${rEvId}::${rCode}`, sheetRowNum);
              if (r[20]) {
                try {
                  const parsed = typeof r[20] === 'string' ? JSON.parse(r[20]) : r[20];
                  if (parsed && typeof parsed === 'object') {
                    rowNumToExtraMeta.set(sheetRowNum, parsed);
                  }
                } catch {}
              }
            });

            const updateBatches: Array<{ range: string; values: unknown[][] }> = [];
            for (const reg of updatedItems) {
              const rowNum =
                idToRowIndex.get(reg.id) ||
                (reg.studentCode
                  ? eventCodeToRowIndex.get(`${targetEventId}::${cleanStr(reg.studentCode).toLowerCase()}`)
                  : undefined);
              if (!rowNum) continue;

              updateBatches.push({
                range: `EventRegistrations!B${rowNum}:R${rowNum}`,
                values: [[
                  reg.eventId,
                  reg.studentCode || '',
                  reg.studentName || '',
                  reg.status || 'REGISTERED',
                  reg.role || 'STUDENT',
                  reg.major || '',
                  reg.yearLevel || 1,
                  reg.department || '',
                  reg.groupName || '',
                  reg.createdAt || '',
                  reg.groupNumber !== undefined ? String(reg.groupNumber) : '',
                  reg.groupSpecificCode || '',
                  reg.degreeLevel || '',
                  reg.programType || '',
                  reg.remarks || '',
                  reg.attendedAt || '',
                  JSON.stringify(reg.dailyAttendance || {}),
                ]],
              });
              if (reg.vasa !== undefined && reg.vasa !== '') {
                const mergedMeta = {
                  ...(rowNumToExtraMeta.get(rowNum) || {}),
                  vasa: reg.vasa,
                  updatedAt: reg.updatedAt || nowIso,
                };
                updateBatches.push({
                  range: `EventRegistrations!U${rowNum}:U${rowNum}`,
                  values: [[JSON.stringify(mergedMeta)]],
                });
              }
            }

            if (updateBatches.length > 0) {
              await gClient.batchUpdateValues(updateBatches);
            }
          }
        }
      }
    } catch (err) {
      console.warn('Google Sheets sync failed for EventRegistrations:', err);
    }
  }

  return {
    totalSubmitted: items.length,
    importedCount: createdItems.length,
    updatedCount,
    skippedCount,
    replacedCount,
    items: createdItems,
  };
}
