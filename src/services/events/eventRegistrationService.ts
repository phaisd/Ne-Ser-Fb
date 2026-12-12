import { EventRegistration, SpecialSessionAttendanceEntry, Student, VipassanaInterviewEntry } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getStudents } from '../studentService';
import { getEvents } from './eventCoreService';

export interface RegistrationExtraMeta {
  age?: number | string;
  vasa?: string | number;
  seatZone?: string;
  seatNumber?: string;
  seatCheckinAt?: string;
  seatCheckinBy?: string;
  passedMeditation?: boolean;
  finalMeditationResult?: EventRegistration['finalMeditationResult'];
  certificateIssued?: boolean;
  certificateDocNo?: string;
  certificateIssuedAt?: string;
  specialSessions?: Record<string, SpecialSessionAttendanceEntry>;
  updatedAt?: string;
}

// ----------------- EVENT REGISTRATIONS -----------------

const REGS_SHEET_CACHE_TTL_MS = 30_000;
let regsSheetCache: { rows: string[][]; expiresAt: number } | null = null;
let lastGoodRegsSheetRows: string[][] | null = null;

function isTestEnv(): boolean {
  return Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
}

export function invalidateEventRegistrationsCache(): void {
  regsSheetCache = null;
}

export async function getEventRegistrations(
  eventId?: string,
  studentCode?: string
): Promise<EventRegistration[]> {
  const events = await getEvents();
  const eventTitleMap = new Map(events.map((e) => [e.id, e.title]));

  const studentMap = new Map<string, Student>();
  try {
    const students = await getStudents();
    students.forEach((s) => {
      if (s.studentCode) studentMap.set(s.studentCode.trim().toLowerCase(), s);
    });
  } catch (e) {
    console.warn('Could not load students for enrichment:', e);
  }

  const raw = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  const localMap = new Map<string, EventRegistration>();
  raw.forEach((r) => {
    if (r.id) localMap.set(r.id, r);
  });

  let list: EventRegistration[] = [];
  const getStudentKey = (evId: string, sCode: string) =>
    `${String(evId || '').trim()}:::${String(sCode || '').trim().toLowerCase()}`;

  const gClient = getSheetsClient();
  if (gClient) {
    let rows: string[][] | null = null;
    if (!isTestEnv() && regsSheetCache && regsSheetCache.expiresAt > Date.now()) {
      rows = regsSheetCache.rows;
    } else {
      try {
        rows = await gClient.getValues('EventRegistrations!A2:AJ');
        if (!isTestEnv() && rows && rows.length > 0) {
          lastGoodRegsSheetRows = rows;
          regsSheetCache = { rows, expiresAt: Date.now() + REGS_SHEET_CACHE_TTL_MS };
        }
      } catch (err) {
        console.warn('Google Sheets read error for EventRegistrations, falling back to cached/local data:', err);
        if (!isTestEnv() && lastGoodRegsSheetRows && lastGoodRegsSheetRows.length > 0) {
          rows = lastGoodRegsSheetRows;
        }
      }
    }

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

          const local: Partial<EventRegistration> = localMap.get(id) || {};
          const dailyAttendance: NonNullable<EventRegistration['dailyAttendance']> = {
            ...(local.dailyAttendance || {}),
          };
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
          let vipassanaInterviews: Record<string, VipassanaInterviewEntry> = {
            ...(local.vipassanaInterviews || {}),
          };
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
          let extraMeta: RegistrationExtraMeta = {};
          if (r[20]) {
            try {
              extraMeta = typeof r[20] === 'string' ? JSON.parse(r[20]) : r[20];
            } catch {}
          }
          const sInfo: Partial<Student> = studentMap.get(sCode.trim().toLowerCase()) || {};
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
          const preferSheetSeat =
            sheetIsNewer || (Boolean(extraMeta.seatNumber) && !extraMeta.updatedAt);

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
            specialSessions:
              extraMeta.specialSessions || local.specialSessions
                ? {
                    ...(local.specialSessions || {}),
                    ...(extraMeta.specialSessions || {}),
                  }
                : undefined,
            attendedDays,
            passedMeditation: sheetIsNewer ? (extraMeta.passedMeditation ?? local.passedMeditation) : (local.passedMeditation ?? extraMeta.passedMeditation),
            finalMeditationResult: sheetIsNewer ? (extraMeta.finalMeditationResult ?? local.finalMeditationResult) : (local.finalMeditationResult ?? extraMeta.finalMeditationResult),
            certificateIssued: sheetIsNewer ? (extraMeta.certificateIssued ?? local.certificateIssued) : (local.certificateIssued ?? extraMeta.certificateIssued),
            certificateDocNo: sheetIsNewer ? (extraMeta.certificateDocNo ?? local.certificateDocNo) : (local.certificateDocNo ?? extraMeta.certificateDocNo),
            certificateIssuedAt: sheetIsNewer ? (extraMeta.certificateIssuedAt ?? local.certificateIssuedAt) : (local.certificateIssuedAt ?? extraMeta.certificateIssuedAt),
            seatZone: preferSheetSeat ? extraMeta.seatZone : (local.seatZone || extraMeta.seatZone),
            seatNumber: preferSheetSeat ? extraMeta.seatNumber : (local.seatNumber || extraMeta.seatNumber),
            seatCheckinAt: sheetIsNewer ? extraMeta.seatCheckinAt : (local.seatCheckinAt || extraMeta.seatCheckinAt),
            seatCheckinBy: sheetIsNewer ? extraMeta.seatCheckinBy : (local.seatCheckinBy || extraMeta.seatCheckinBy),
            updatedAt: sheetIsNewer ? extraMeta.updatedAt : (local.updatedAt || extraMeta.updatedAt),
          });
      }
      list = loaded;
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
            if (r.specialSessions && Object.keys(r.specialSessions).length > 0) {
              existing.specialSessions = { ...r.specialSessions, ...(existing.specialSessions || {}) };
            }
          }
        }
        return;
      }

      const sInfo: Partial<Student> = studentMap.get(sCode) || {};
      const degree = r.degreeLevel || sInfo.degree || 'ปริญญาตรี';
      const legacyProgram = (r as EventRegistration & { program?: string }).program;
      const prog = r.programType || legacyProgram || sInfo.programType || 'THAI';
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

  invalidateEventRegistrationsCache();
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

  const local = readLocalJson<EventRegistration[]>('event_registrations.json', []);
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

export { batchImportEventRegistrations, type BatchImportResult } from './eventBatchImportService';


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

  invalidateEventRegistrationsCache();
  return { deletedCount };
}

export async function checkInEventStudent(
  registrationId: string,
  status: 'ATTENDED' | 'REGISTERED' | 'CANCELLED' = 'ATTENDED'
): Promise<boolean> {
  const local = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  const found = local.find((r) => r.id === registrationId);
  if (found) {
    found.status = status;
    found.attendedAt = new Date().toISOString();
    writeLocalJson('event_registrations.json', local);
  }

  return true;
}
