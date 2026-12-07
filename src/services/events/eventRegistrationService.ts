import { EventRegistration } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getStudents } from '../studentService';
import { getEvents } from './eventCoreService';

// ----------------- EVENT REGISTRATIONS -----------------

export async function getEventRegistrations(
  eventId?: string,
  studentCode?: string
): Promise<EventRegistration[]> {
  const events = await getEvents();
  const eventTitleMap = new Map(events.map((e) => [e.id, e.title]));

  const studentMap = new Map<string, any>();
  try {
    const students = await getStudents();
    students.forEach((s) => {
      if (s.studentCode) studentMap.set(s.studentCode.trim().toLowerCase(), s);
    });
  } catch (e) {
    console.warn('Could not load students for enrichment:', e);
  }

  const raw = readLocalJson<any[]>('event_registrations.json', []);
  const localMap = new Map<string, any>();
  raw.forEach((r) => {
    if (r.id) localMap.set(r.id, r);
  });

  let list: EventRegistration[] = [];
  const getStudentKey = (evId: string, sCode: string) =>
    `${String(evId || '').trim()}:::${String(sCode || '').trim().toLowerCase()}`;

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('EventRegistrations!A2:AJ');
      if (rows && rows.length > 0) {
        const loaded: EventRegistration[] = [];
        const seenInSheets = new Set<string>();

        for (const rawR of rows) {
          const isShifted = !rawR[0] && rawR[17] && String(rawR[17]).startsWith('reg-');
          const r = isShifted ? rawR.slice(17) : rawR;
          const id = r[0] || '';
          const evId = r[1] || localMap.get(id)?.eventId || '';
          if (!id || !evId) continue;

          const sCode = r[2] || localMap.get(id)?.studentCode || '';
          const cleanKey = sCode ? getStudentKey(evId, sCode) : `id:::${id}`;

          // Avoid duplicate rows within Google Sheets itself
          if (seenInSheets.has(cleanKey)) {
            continue;
          }
          seenInSheets.add(cleanKey);

          const local = localMap.get(id) || {};
          const dailyAttendance: Record<string, any> = { ...(local.dailyAttendance || {}) };
          if (r[17]) {
            try {
              const parsed = typeof r[17] === 'string' ? JSON.parse(r[17]) : r[17];
              if (parsed && typeof parsed === 'object') {
                Object.keys(parsed).forEach((dayK) => {
                  dailyAttendance[dayK] = {
                    ...(dailyAttendance[dayK] || {}),
                    ...(parsed[dayK] || {}),
                  };
                });
              }
            } catch {
              // fallback to local
            }
          }
          let vipassanaInterviews: Record<string, any> = { ...(local.vipassanaInterviews || {}) };
          if (r[18]) {
            try {
              const parsed = typeof r[18] === 'string' ? JSON.parse(r[18]) : r[18];
              if (parsed && typeof parsed === 'object') {
                vipassanaInterviews = { ...vipassanaInterviews, ...parsed };
              }
            } catch {
              // fallback to local
            }
          }
          let attendedDays: number[] | undefined = local.attendedDays;
          if (!attendedDays && r[19]) {
            try {
              attendedDays = typeof r[19] === 'string' ? JSON.parse(r[19]) : r[19];
            } catch {}
          }
          let extraMeta: Record<string, any> = {};
          if (r[20]) {
            try {
              extraMeta = typeof r[20] === 'string' ? JSON.parse(r[20]) : r[20];
            } catch {}
          }
          const sInfo = studentMap.get(sCode.trim().toLowerCase()) || {};
          const groupNum = r[11]
            ? Number(r[11])
            : local.groupNumber !== undefined
            ? Number(local.groupNumber)
            : r[9]
            ? parseInt(String(r[9]).replace(/\D/g, ''), 10) || undefined
            : undefined;

          const rawStudentName = r[3] || local.studentName || sInfo.fullName || '';
          let determinedRole = r[5] || local.role || 'STUDENT';
          if (
            determinedRole.toLowerCase().includes('bhikkhuni') ||
            rawStudentName.toLowerCase().includes('bhikkhuni') ||
            rawStudentName.includes('ภิกษุณี') ||
            local.role === 'ภิกษุณี'
          ) {
            determinedRole = 'ภิกษุณี';
          }

          const sheetIsNewer =
            Boolean(extraMeta.updatedAt) &&
            (!local.updatedAt || String(extraMeta.updatedAt) >= String(local.updatedAt));

          loaded.push({
            id,
            eventId: evId,
            eventTitle: eventTitleMap.get(evId) || 'กิจกรรมนิสิต',
            studentCode: sCode,
            studentName: rawStudentName,
            status: (local.status || r[4] || 'REGISTERED') as EventRegistration['status'],
            role: determinedRole,
            major: r[6] || local.major || sInfo.major || 'พระพุทธศาสนา',
            yearLevel: r[7] ? Number(r[7]) : (local.yearLevel || sInfo.yearLevel || 1),
            department: r[8] || local.department || sInfo.department || '',
            groupName: r[9] || local.groupName || (groupNum ? `กลุ่มที่ ${groupNum}` : 'ทั่วไป'),
            createdAt: r[10] || local.createdAt || new Date().toISOString(),
            groupNumber: groupNum,
            groupSpecificCode: r[12] || local.groupSpecificCode || undefined,
            degreeLevel: r[13] || local.degreeLevel || sInfo.degree || 'ปริญญาตรี',
            programType: r[14] || local.programType || sInfo.programType || 'THAI',
            remarks: local.remarks !== undefined && local.remarks !== '' ? local.remarks : (r[15] || ''),
            attendedAt: local.attendedAt || r[16] || '',
            age: local.age ?? extraMeta.age ?? sInfo.age,
            vasa: sheetIsNewer ? (extraMeta.vasa ?? local.vasa ?? sInfo.vasa ?? '') : (local.vasa || extraMeta.vasa || sInfo.vasa || ''),
            dailyAttendance,
            vipassanaInterviews,
            attendedDays,
            passedMeditation: sheetIsNewer ? (extraMeta.passedMeditation ?? local.passedMeditation) : (local.passedMeditation ?? extraMeta.passedMeditation),
            finalMeditationResult: sheetIsNewer ? (extraMeta.finalMeditationResult ?? local.finalMeditationResult) : (local.finalMeditationResult ?? extraMeta.finalMeditationResult),
            certificateIssued: sheetIsNewer ? (extraMeta.certificateIssued ?? local.certificateIssued) : (local.certificateIssued ?? extraMeta.certificateIssued),
            certificateDocNo: sheetIsNewer ? (extraMeta.certificateDocNo ?? local.certificateDocNo) : (local.certificateDocNo ?? extraMeta.certificateDocNo),
            certificateIssuedAt: sheetIsNewer ? (extraMeta.certificateIssuedAt ?? local.certificateIssuedAt) : (local.certificateIssuedAt ?? extraMeta.certificateIssuedAt),
            seatZone: sheetIsNewer ? extraMeta.seatZone : (local.seatZone || extraMeta.seatZone),
            seatNumber: sheetIsNewer ? extraMeta.seatNumber : (local.seatNumber || extraMeta.seatNumber),
            seatCheckinAt: sheetIsNewer ? extraMeta.seatCheckinAt : (local.seatCheckinAt || extraMeta.seatCheckinAt),
            seatCheckinBy: sheetIsNewer ? extraMeta.seatCheckinBy : (local.seatCheckinBy || extraMeta.seatCheckinBy),
            updatedAt: sheetIsNewer ? extraMeta.updatedAt : (local.updatedAt || extraMeta.updatedAt),
          });
        }
        list = loaded;
      }
    } catch (err) {
      console.warn('Google Sheets read error for EventRegistrations, falling back to local file:', err);
    }
  }

  // Merge any local records that are not in Google Sheets so imported data is never lost,
  // while strictly preventing double-counting if IDs differ between Sheets and local JSON.
  const loadedIds = new Set(list.map((l) => l.id));
  const loadedStudentKeys = new Set(
    list
      .filter((l) => Boolean(l.eventId && l.studentCode))
      .map((l) => getStudentKey(l.eventId, l.studentCode))
  );

  if (raw.length > 0) {
    raw.forEach((r) => {
      const sCode = (r.studentCode || '').trim().toLowerCase();
      const sKey = r.eventId && sCode ? getStudentKey(r.eventId, sCode) : '';

      // If already loaded (by ID or by eventId + studentCode):
      if (loadedIds.has(r.id) || (sKey && loadedStudentKeys.has(sKey))) {
        // Enrich existing item with local details ONLY when local is newer than Google Sheets
        // (prevents stale local JSON seatNumbers from resurrecting after Google Sheets updates).
        if (sKey) {
          const existing = list.find((item) => getStudentKey(item.eventId, item.studentCode) === sKey);
          if (existing) {
            const localIsNewer =
              !existing.updatedAt ||
              (Boolean(r.updatedAt) && String(r.updatedAt) > String(existing.updatedAt));
            if (localIsNewer && !existing.seatNumber && r.seatNumber) {
              existing.seatNumber = r.seatNumber;
              existing.seatZone = r.seatZone;
            }
            if (localIsNewer && !existing.seatCheckinAt && r.seatCheckinAt) {
              existing.seatCheckinAt = r.seatCheckinAt;
              existing.seatCheckinBy = r.seatCheckinBy;
            }
            if (r.dailyAttendance && Object.keys(r.dailyAttendance).length > 0) {
              existing.dailyAttendance = { ...r.dailyAttendance, ...(existing.dailyAttendance || {}) };
            }
            if (r.vipassanaInterviews && Object.keys(r.vipassanaInterviews).length > 0) {
              existing.vipassanaInterviews = { ...r.vipassanaInterviews, ...(existing.vipassanaInterviews || {}) };
            }
          }
        }
        return;
      }

      const sInfo = studentMap.get(sCode) || {};
      const degree = r.degreeLevel || sInfo.degree || 'ปริญญาตรี';
      const prog = r.programType || r.program || sInfo.programType || 'THAI';
      list.push({
        id: r.id,
        eventId: r.eventId,
        eventTitle: eventTitleMap.get(r.eventId) || 'กิจกรรมนิสิต',
        studentCode: r.studentCode || '',
        studentName: r.studentName || sInfo.fullName || '',
        status: r.status || 'REGISTERED',
        role: r.role || 'STUDENT',
        degreeLevel: degree,
        programType: prog,
        major: r.major || sInfo.major || 'พระพุทธศาสนา',
        yearLevel: r.yearLevel || sInfo.yearLevel || 1,
        department: r.department || sInfo.department || '',
        groupName: r.groupName || (r.groupNumber ? `กลุ่มที่ ${r.groupNumber}` : 'ทั่วไป'),
        groupNumber: r.groupNumber !== undefined ? Number(r.groupNumber) : undefined,
        groupSpecificCode: r.groupSpecificCode || undefined,
        age: r.age ?? sInfo.age,
        vasa: r.vasa || sInfo.vasa || '',
        dailyAttendance: r.dailyAttendance || {},
        vipassanaInterviews: r.vipassanaInterviews || {},
        attendedDays: Array.isArray(r.attendedDays) ? r.attendedDays : undefined,
        passedMeditation: r.passedMeditation,
        finalMeditationResult: r.finalMeditationResult,
        certificateIssued: r.certificateIssued,
        certificateDocNo: r.certificateDocNo,
        certificateIssuedAt: r.certificateIssuedAt,
        seatZone: r.seatZone,
        seatNumber: r.seatNumber,
        seatCheckinAt: r.seatCheckinAt,
        seatCheckinBy: r.seatCheckinBy,
        remarks: r.remarks || '',
        attendedAt: r.attendedAt || '',
        createdAt: r.createdAt ? String(r.createdAt) : new Date().toISOString(),
        updatedAt: r.updatedAt,
      });
      loadedIds.add(r.id);
      if (sKey) loadedStudentKeys.add(sKey);
    });
  }

  // Safety deduplication: ensure each studentCode is unique per event
  const finalUniqueMap = new Map<string, EventRegistration>();
  for (const item of list) {
    const sCode = (item.studentCode || '').trim().toLowerCase();
    const key = item.eventId && sCode ? getStudentKey(item.eventId, sCode) : item.id;
    if (!finalUniqueMap.has(key)) {
      finalUniqueMap.set(key, item);
    } else {
      const prev = finalUniqueMap.get(key)!;
      if (!prev.seatNumber && item.seatNumber) {
        prev.seatNumber = item.seatNumber;
        prev.seatZone = item.seatZone;
      }
      if (!prev.seatCheckinAt && item.seatCheckinAt) {
        prev.seatCheckinAt = item.seatCheckinAt;
      }
    }
  }
  list = Array.from(finalUniqueMap.values());

  if (eventId && eventId !== 'ALL') list = list.filter((r) => r.eventId === eventId);
  if (studentCode) list = list.filter((r) => r.studentCode.toLowerCase().includes(studentCode.toLowerCase()));

  return list;
}

/**
 * Deduplicate event registrations for a given event,
 * merging seats and attendance data and syncing back to storage & Google Sheets.
 */
export async function deduplicateEventRegistrations(
  eventId: string
): Promise<{ totalRemaining: number; removedCount: number }> {
  const targetId = String(eventId || '').trim();
  if (!targetId) throw new Error('กรุณาระบุ eventId');

  let local = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  const eventRegs = local.filter((r) => String(r.eventId || '').trim() === targetId);
  const otherRegs = local.filter((r) => String(r.eventId || '').trim() !== targetId);

  const seen = new Map<string, EventRegistration>();
  let removedCount = 0;

  for (const r of eventRegs) {
    const code = String(r.studentCode || '').trim().toLowerCase();
    const key = code || String(r.id || '').trim();
    if (!seen.has(key)) {
      seen.set(key, { ...r });
    } else {
      removedCount++;
      const existing = seen.get(key)!;
      if (!existing.seatNumber && r.seatNumber) {
        existing.seatNumber = r.seatNumber;
        existing.seatZone = r.seatZone;
      }
      if (!existing.seatCheckinAt && r.seatCheckinAt) {
        existing.seatCheckinAt = r.seatCheckinAt;
      }
      if (r.dailyAttendance && Object.keys(r.dailyAttendance).length > 0) {
        existing.dailyAttendance = { ...r.dailyAttendance, ...(existing.dailyAttendance || {}) };
      }
    }
  }

  const dedupedEventRegs = Array.from(seen.values());
  local = [...otherRegs, ...dedupedEventRegs];
  writeLocalJson('event_registrations.json', local);

  // Sync deduplicated state with Google Sheets if configured
  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const allRows = await gClient.getValues('EventRegistrations!A1:AJ');
      if (allRows && allRows.length > 0) {
        const header = allRows[0];
        const isTargetEvent = (r: unknown[]) => {
          const cell1 = String(r[1] || '').trim();
          const cell18 = String(r[18] || '').trim();
          return cell1 === targetId || cell18 === targetId || r.some((c) => String(c || '').trim() === targetId);
        };
        const remainingRows = allRows.slice(1).filter((r) => !isTargetEvent(r));

        const newRows = dedupedEventRegs.map((reg) => [
          reg.id,
          reg.eventId,
          reg.studentCode,
          reg.studentName,
          reg.status,
          reg.role,
          reg.major,
          reg.yearLevel,
          reg.department,
          reg.groupName,
          reg.createdAt,
          reg.groupNumber || '',
          reg.groupSpecificCode || '',
          reg.degreeLevel || '',
          reg.programType || '',
          reg.remarks || '',
          reg.attendedAt || '',
          reg.dailyAttendance ? JSON.stringify(reg.dailyAttendance) : '',
        ]);

        const combinedRows = [...remainingRows, ...newRows];
        await gClient.clearValues(`EventRegistrations!A1:AJ${Math.max(allRows.length + 500, 2000)}`);
        await gClient.updateValues('EventRegistrations!A1:R1', [header.slice(0, 18)]);
        if (combinedRows.length > 0) {
          const CHUNK_SIZE = 500;
          for (let i = 0; i < combinedRows.length; i += CHUNK_SIZE) {
            const chunk = combinedRows.slice(i, i + CHUNK_SIZE);
            const startRow = i + 2;
            const endRow = startRow + chunk.length - 1;
            await gClient.updateValues(`EventRegistrations!A${startRow}:R${endRow}`, chunk.map((r) => r.slice(0, 18)));
          }
        }
      }
    } catch (err) {
      console.warn('Google Sheets deduplication sync failed:', err);
    }
  }

  return { totalRemaining: dedupedEventRegs.length, removedCount };
}

export async function registerStudentForEvent(
  data: Omit<EventRegistration, 'id' | 'createdAt' | 'status'>
): Promise<EventRegistration> {
  const newReg: EventRegistration = {
    ...data,
    id: 'reg-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    status: 'REGISTERED',
    createdAt: new Date().toISOString(),
  };

  const local = readLocalJson<any[]>('event_registrations.json', []);
  local.unshift(newReg);
  writeLocalJson('event_registrations.json', local);

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      await gClient.appendValues('EventRegistrations!A:R', [[
        newReg.id,
        newReg.eventId,
        newReg.studentCode,
        newReg.studentName,
        newReg.status,
        newReg.role,
        newReg.major,
        newReg.yearLevel,
        newReg.department,
        newReg.groupName,
        newReg.createdAt,
        newReg.groupNumber !== undefined ? String(newReg.groupNumber) : '',
        newReg.groupSpecificCode || '',
        newReg.degreeLevel || '',
        newReg.programType || 'THAI',
        newReg.remarks || '',
        newReg.attendedAt || '',
        JSON.stringify(newReg.dailyAttendance || {}),
      ]]);
    } catch (err) {
      console.warn('Google Sheets append failed for EventRegistration:', err);
    }
  }

  return newReg;
}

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

  const studentMap = new Map<string, any>();
  const studentNameMap = new Map<string, any>();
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
            let parsedAttendance: Record<string, any> = {};
            if (r[17]) {
              try {
                const p = typeof r[17] === 'string' ? JSON.parse(r[17]) : r[17];
                if (p && typeof p === 'object') parsedAttendance = p;
              } catch {}
            }
            let parsedInterviews: Record<string, any> | undefined;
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
            let extraMeta: Record<string, any> = {};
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

    const sInfo =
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
            const rowNumToExtraMeta = new Map<number, Record<string, any>>();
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

export async function clearEventRegistrations(
  eventId: string
): Promise<{ deletedCount: number }> {
  const targetId = String(eventId || '').trim();
  if (!targetId) {
    throw new Error('กรุณาระบุ eventId');
  }

  let local = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  const initialCount = local.length;
  local = local.filter((r) => String(r.eventId || '').trim() !== targetId);
  const deletedCount = initialCount - local.length;
  writeLocalJson('event_registrations.json', local);

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const allRows = await gClient.getValues('EventRegistrations!A1:AJ');
      if (allRows && allRows.length > 0) {
        const header = allRows[0];
        const isTargetEvent = (r: unknown[]) => {
          const cell1 = String(r[1] || '').trim();
          const cell18 = String(r[18] || '').trim();
          if (cell1 === targetId || cell18 === targetId) return true;
          return r.some((c) => String(c || '').trim() === targetId);
        };
        const remainingRows = allRows.slice(1).filter((r) => !isTargetEvent(r));

        await gClient.clearValues(`EventRegistrations!A1:AJ${Math.max(allRows.length + 500, 2000)}`);
        await gClient.updateValues('EventRegistrations!A1:R1', [header.slice(0, 18)]);
        if (remainingRows.length > 0) {
          const CHUNK_SIZE = 500;
          for (let i = 0; i < remainingRows.length; i += CHUNK_SIZE) {
            const chunk = remainingRows.slice(i, i + CHUNK_SIZE);
            const startRow = i + 2;
            const endRow = startRow + chunk.length - 1;
            await gClient.updateValues(`EventRegistrations!A${startRow}:R${endRow}`, chunk.map((r) => r.slice(0, 18)));
          }
        }
      }
    } catch (err) {
      console.warn('Google Sheets clear failed for EventRegistrations:', err);
    }
  }

  return { deletedCount };
}

export async function checkInEventStudent(
  registrationId: string,
  status: 'ATTENDED' | 'REGISTERED' | 'CANCELLED' = 'ATTENDED'
): Promise<boolean> {
  const local = readLocalJson<any[]>('event_registrations.json', []);
  const found = local.find((r) => r.id === registrationId);
  if (found) {
    found.status = status;
    found.attendedAt = new Date().toISOString();
    writeLocalJson('event_registrations.json', local);
  }

  return true;
}
