import { EventRegistration, SatipatthanaChecklist, SpecialSessionAttendanceEntry } from '@/types';
import { toBuddhistYear } from '@/lib/utils/formatters';
import { getEventTypeProfile } from '@/lib/events/eventTypeConfig';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';
import { getEvents } from './eventCoreService';
import { getEventRegistrations, invalidateEventRegistrationsCache } from './eventRegistrationService';

// ----------------- VIPASSANA ATTENDANCE & GRADING -----------------

// In-process write serialization mutex so concurrent scans on the same instance
// never clobber each other during read-modify-write of event_registrations.json.
let registrationWriteChain: Promise<unknown> = Promise.resolve();
function withRegistrationWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = registrationWriteChain.then(task, task);
  registrationWriteChain = next.catch(() => {});
  return next;
}

const SHEETS_HYDRATION_TTL_MS = 30_000;
let lastSheetsHydratedAt = 0;

export async function loadAndHydrateRegistrations(): Promise<EventRegistration[]> {
  try {
    const fromService = await getEventRegistrations();
    if (fromService && fromService.length > 0) {
      writeLocalJson('event_registrations.json', fromService);
      lastSheetsHydratedAt = Date.now();
      return fromService;
    }
  } catch (err) {
    console.warn('loadAndHydrateRegistrations sheets fetch error:', err);
  }
  return readLocalJson<EventRegistration[]>('event_registrations.json', []);
}

async function loadRegistrationsForSafeWrite(forceRefresh = false): Promise<EventRegistration[]> {
  const gClient = getSheetsClient();
  // When Google Sheets is connected (especially on Vercel/Serverless with ephemeral /tmp),
  // hydrate on cold start or after TTL so stale local JSON never overwrites earlier periods/data.
  if (
    gClient &&
    !isTestEnv() &&
    (forceRefresh || lastSheetsHydratedAt === 0 || Date.now() - lastSheetsHydratedAt > SHEETS_HYDRATION_TTL_MS)
  ) {
    return loadAndHydrateRegistrations();
  }
  return readLocalJson<EventRegistration[]>('event_registrations.json', []);
}

const ROW_INDEX_CACHE_TTL_MS = 60_000;
let regRowIndexCache: {
  idToRowIndex: Map<string, number>;
  eventCodeToRowIndex: Map<string, number>;
  codeToRowIndex: Map<string, number>;
  expiresAt: number;
} | null = null;

function isTestEnv(): boolean {
  return Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
}

export function invalidateRegistrationRowIndexCache(): void {
  regRowIndexCache = null;
}

async function getRegistrationRowIndexMaps(
  gClient: NonNullable<ReturnType<typeof getSheetsClient>>,
  forceRefresh = false
): Promise<{
  idToRowIndex: Map<string, number>;
  eventCodeToRowIndex: Map<string, number>;
  codeToRowIndex: Map<string, number>;
} | null> {
  if (!forceRefresh && !isTestEnv() && regRowIndexCache && regRowIndexCache.expiresAt > Date.now()) {
    return regRowIndexCache;
  }

  const rows = await gClient.getValues('EventRegistrations!A2:C');
  if (!rows || rows.length === 0) return null;

  const idToRowIndex = new Map<string, number>();
  const eventCodeToRowIndex = new Map<string, number>();
  const codeToRowIndex = new Map<string, number>();
  rows.forEach((r, idx) => {
    const rowNum = idx + 2;
    const id = String(r[0] || '').trim();
    const evId = String(r[1] || '').trim();
    const code = String(r[2] || '').trim().toLowerCase();
    if (id) idToRowIndex.set(id, rowNum);
    if (evId && code) eventCodeToRowIndex.set(`${evId}::${code}`, rowNum);
    if (code && !codeToRowIndex.has(code)) codeToRowIndex.set(code, rowNum);
  });

  if (!isTestEnv()) {
    regRowIndexCache = {
      idToRowIndex,
      eventCodeToRowIndex,
      codeToRowIndex,
      expiresAt: Date.now() + ROW_INDEX_CACHE_TTL_MS,
    };
  }

  return { idToRowIndex, eventCodeToRowIndex, codeToRowIndex };
}

export interface SheetsSyncResult {
  synced: boolean;
  error?: string;
}

export async function syncUpdatedRegistrationsToSheets(
  updatedRegs: EventRegistration[],
  options?: { columnsOnly?: 'ATTENDANCE_AND_META' }
): Promise<SheetsSyncResult> {
  if (!updatedRegs || updatedRegs.length === 0) return { synced: true };
  const gClient = getSheetsClient();
  if (!gClient) return { synced: true };

  const runSync = async (): Promise<void> => {
    let maps = await getRegistrationRowIndexMaps(gClient, false);
    if (!maps) {
      throw new Error('Could not resolve EventRegistrations row map from Google Sheets');
    }

    const resolveRowNum = (
      reg: EventRegistration,
      m: {
        idToRowIndex: Map<string, number>;
        eventCodeToRowIndex: Map<string, number>;
        codeToRowIndex: Map<string, number>;
      }
    ) => {
      const cleanCode = reg.studentCode ? reg.studentCode.trim().toLowerCase() : '';
      return (
        m.idToRowIndex.get(reg.id) ||
        (reg.eventId && cleanCode
          ? m.eventCodeToRowIndex.get(`${String(reg.eventId).trim()}::${cleanCode}`)
          : undefined) ||
        (cleanCode ? m.codeToRowIndex.get(cleanCode) : undefined)
      );
    };

    // If any target row missed the cached index, refresh row index once from Sheets
    const hasMissing = updatedRegs.some((reg) => !resolveRowNum(reg, maps!));
    if (hasMissing && regRowIndexCache) {
      const refreshed = await getRegistrationRowIndexMaps(gClient, true);
      if (refreshed) maps = refreshed;
    }

    const updateBatches: Array<{ range: string; values: unknown[][] }> = [];

    for (const reg of updatedRegs) {
      const rowNum = resolveRowNum(reg, maps);
      if (!rowNum) continue;

      const extraMeta: Record<string, unknown> = {};
      if (reg.age !== undefined) extraMeta.age = reg.age;
      if (reg.vasa !== undefined && reg.vasa !== '') extraMeta.vasa = reg.vasa;
      if (reg.seatZone) extraMeta.seatZone = reg.seatZone;
      if (reg.seatNumber) extraMeta.seatNumber = reg.seatNumber;
      if (reg.seatCheckinAt) extraMeta.seatCheckinAt = reg.seatCheckinAt;
      if (reg.seatCheckinBy) extraMeta.seatCheckinBy = reg.seatCheckinBy;
      if (reg.passedMeditation !== undefined) extraMeta.passedMeditation = reg.passedMeditation;
      if (reg.finalMeditationResult) extraMeta.finalMeditationResult = reg.finalMeditationResult;
      if (reg.certificateIssued !== undefined) extraMeta.certificateIssued = reg.certificateIssued;
      if (reg.certificateDocNo) extraMeta.certificateDocNo = reg.certificateDocNo;
      if (reg.certificateIssuedAt) extraMeta.certificateIssuedAt = reg.certificateIssuedAt;
      if (reg.specialSessions && Object.keys(reg.specialSessions).length > 0) {
        extraMeta.specialSessions = reg.specialSessions;
      }
      if (reg.updatedAt) extraMeta.updatedAt = reg.updatedAt;

      if (options?.columnsOnly === 'ATTENDANCE_AND_META') {
        // Updates E (status), P:R (remarks, attendedAt, dailyAttendance), T:U (attendedDays, extraMeta)
        // Leaves F:O (profile) and S (vipassanaInterviews) completely untouched!
        updateBatches.push(
          {
            range: `EventRegistrations!E${rowNum}`,
            values: [[reg.status || 'REGISTERED']],
          },
          {
            range: `EventRegistrations!P${rowNum}:R${rowNum}`,
            values: [[reg.remarks || '', reg.attendedAt || '', JSON.stringify(reg.dailyAttendance || {})]],
          },
          {
            range: `EventRegistrations!T${rowNum}:U${rowNum}`,
            values: [[JSON.stringify(reg.attendedDays || []), JSON.stringify(extraMeta)]],
          }
        );
      } else {
        updateBatches.push({
          range: `EventRegistrations!E${rowNum}:U${rowNum}`,
          values: [[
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
            reg.programType || 'THAI',
            reg.remarks || '',
            reg.attendedAt || '',
            JSON.stringify(reg.dailyAttendance || {}),
            JSON.stringify(reg.vipassanaInterviews || {}),
            JSON.stringify(reg.attendedDays || []),
            JSON.stringify(extraMeta),
          ]],
        });
      }
    }

    // Send in chunks using batchUpdateValues to stay fast and avoid Google Sheets 60 writes/min quota
    const CHUNK_SIZE = options?.columnsOnly === 'ATTENDANCE_AND_META' ? 300 : 100;
    for (let i = 0; i < updateBatches.length; i += CHUNK_SIZE) {
      await gClient.batchUpdateValues(updateBatches.slice(i, i + CHUNK_SIZE));
    }
    invalidateEventRegistrationsCache();
  };

  try {
    await runSync();
    return { synced: true };
  } catch (err) {
    // Retry once with short jittered backoff on transient network / 429 quota spikes
    const errMsg = err instanceof Error ? err.message : String(err);
    const isTransient = /429|quota|rate|timeout|ECONNRESET|ETIMEDOUT|503|502/i.test(errMsg);
    if (isTransient && !isTestEnv()) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 650 + Math.floor(Math.random() * 350)));
        await runSync();
        return { synced: true };
      } catch (retryErr) {
        const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
        console.warn('Could not sync updated registrations to Google Sheets after retry:', retryErr);
        return { synced: false, error: retryMsg };
      }
    }
    console.warn('Could not sync updated registrations to Google Sheets:', err);
    return { synced: false, error: errMsg };
  }
}

export async function saveVipassanaAttendance(
  eventId: string,
  dayKey: string,
  records: Array<{
    registrationId: string;
    p1?: { status: string; checkInTime?: string; recordedBy?: string };
    p2?: { status: string; checkInTime?: string; recordedBy?: string };
    p3?: { status: string; checkInTime?: string; recordedBy?: string };
    p4?: { status: string; checkInTime?: string; recordedBy?: string };
    remark?: string;
  }>
): Promise<boolean> {
  const local = await loadAndHydrateRegistrations();
  const recordMap = new Map(records.map((r) => [r.registrationId, r]));

  const updatedRegs: EventRegistration[] = [];
  local.forEach((reg) => {
    if (reg.eventId === eventId && recordMap.has(reg.id)) {
      const rec = recordMap.get(reg.id)!;
      if (!reg.dailyAttendance) reg.dailyAttendance = {};
      const existingDay = reg.dailyAttendance[dayKey] || {};
      reg.dailyAttendance[dayKey] = {
        p1: rec.p1 ? { ...existingDay.p1, ...rec.p1 } : (existingDay.p1 || { status: 'UNCHECKED' }),
        p2: rec.p2 ? { ...existingDay.p2, ...rec.p2 } : (existingDay.p2 || { status: 'UNCHECKED' }),
        p3: rec.p3 ? { ...existingDay.p3, ...rec.p3 } : (existingDay.p3 || { status: 'UNCHECKED' }),
        p4: rec.p4 ? { ...existingDay.p4, ...rec.p4 } : (existingDay.p4 || { status: 'UNCHECKED' }),
      };
      if (rec.remark !== undefined) reg.remarks = rec.remark;
      reg.updatedAt = new Date().toISOString();
      updatedRegs.push(reg);
    }
  });

  if (updatedRegs.length > 0) {
    writeLocalJson('event_registrations.json', local);
    await syncUpdatedRegistrationsToSheets(updatedRegs);
  }
  return true;
}

function extractCleanVipassanaCode(rawInput: string): string {
  let cleanInput = String(rawInput || '').trim();
  if (!cleanInput) return '';

  // Try parse if JSON
  if (cleanInput.startsWith('{') && cleanInput.endsWith('}')) {
    try {
      const parsed = JSON.parse(cleanInput);
      cleanInput = String(
        parsed.groupSpecificCode || parsed.studentCode || parsed.code || parsed.id || cleanInput
      ).trim();
    } catch {}
  }

  // Support URL payload e.g. https://.../events/seating?code=B01T01
  if (/^https?:\/\//i.test(cleanInput)) {
    try {
      const url = new URL(cleanInput);
      const qCode =
        url.searchParams.get('code') ||
        url.searchParams.get('query') ||
        url.searchParams.get('studentCode');
      if (qCode) {
        cleanInput = qCode.trim();
      }
    } catch {}
  }

  // Strip prefix like VIPASSANA: or MCU:
  if (cleanInput.includes(':')) {
    const parts = cleanInput.split(':');
    cleanInput = parts[parts.length - 1].trim();
  }

  return cleanInput;
}

function applyVipassanaScanMutation(
  reg: EventRegistration,
  params: {
    dayKey: string;
    periodKey: 'p1' | 'p2' | 'p3' | 'p4';
    status?: 'PRESENT' | 'LATE' | 'SICK' | 'ABSENT';
    checkInTime?: string;
    recordedBy?: string;
  }
): {
  isAlreadyCheckedIn: boolean;
  scanCount: number;
  isOverDuplicateLimit: boolean;
  isExcessiveScan: boolean;
  firstCheckInTime: string;
} {
  const { dayKey, periodKey, recordedBy } = params;
  const now = new Date();
  const nowTime =
    params.checkInTime ||
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;

  if (!reg.dailyAttendance) reg.dailyAttendance = {};
  if (!reg.dailyAttendance[dayKey]) reg.dailyAttendance[dayKey] = {};

  const existingPeriod = reg.dailyAttendance[dayKey][periodKey];
  const isAlreadyCheckedIn = Boolean(
    existingPeriod && (existingPeriod.status === 'PRESENT' || existingPeriod.status === 'LATE')
  );

  // Track scan count within this specific period
  const prevCount = existingPeriod?.scanCount || (isAlreadyCheckedIn ? 1 : 0);
  const currentScanCount = prevCount + 1;
  const isOverDuplicateLimit = currentScanCount > 2;
  const isExcessiveScan = currentScanCount > 3;

  const newStatus = params.status || (isAlreadyCheckedIn && existingPeriod ? existingPeriod.status : 'PRESENT');
  const checkInTime = existingPeriod?.checkInTime || nowTime;

  reg.dailyAttendance[dayKey][periodKey] = {
    status: newStatus,
    checkInTime,
    recordedBy: recordedBy || 'LIVE_SCANNER',
    scanCount: currentScanCount,
    lastScanTime: nowTime,
    duplicateFlag: isExcessiveScan
      ? 'ไม่ตั้งใจปฏิบัติ'
      : isOverDuplicateLimit
      ? 'สแกนซ้ำ'
      : existingPeriod?.duplicateFlag,
  };

  // If scanned > 3 times in the same session, auto-record "ไม่ตั้งใจปฏิบัติ" in remarks
  if (isExcessiveScan) {
    const unmindfulNote = `[ไม่ตั้งใจปฏิบัติ: สแกนซ้ำเกิน 3 ครั้ง (${currentScanCount} ครั้ง ในรอบ ${periodKey})]`;
    if (!reg.remarks) {
      reg.remarks = unmindfulNote;
    } else if (!reg.remarks.includes(`[ไม่ตั้งใจปฏิบัติ:`)) {
      reg.remarks = `${reg.remarks} ${unmindfulNote}`.trim();
    } else {
      reg.remarks = reg.remarks.replace(
        new RegExp(`\\[ไม่ตั้งใจปฏิบัติ:[^\\]]*\\]`),
        unmindfulNote
      );
    }
  } else if (isOverDuplicateLimit) {
    const duplicateNote = `[สแกนซ้ำ: ${dayKey}/${periodKey} รวม ${currentScanCount} ครั้ง (ล่าสุด ${nowTime} น.)]`;
    if (!reg.remarks) {
      reg.remarks = duplicateNote;
    } else if (!reg.remarks.includes(`[สแกนซ้ำ: ${dayKey}/${periodKey}`)) {
      reg.remarks = `${reg.remarks} ${duplicateNote}`.trim();
    } else {
      reg.remarks = reg.remarks.replace(
        new RegExp(`\\[สแกนซ้ำ: ${dayKey}\\/${periodKey}[^\\]]*\\]`),
        duplicateNote
      );
    }
  }

  reg.status = 'ATTENDED';
  reg.attendedAt = reg.attendedAt || now.toISOString();
  reg.updatedAt = now.toISOString();

  // Calculate attended days
  const dayNum = parseInt(dayKey.replace(/\D/g, ''), 10);
  if (!isNaN(dayNum) && dayNum > 0) {
    const dayData = reg.dailyAttendance[dayKey];
    const presentPeriods = ['p1', 'p2', 'p3', 'p4'].filter(
      (p) => dayData[p] && (dayData[p].status === 'PRESENT' || dayData[p].status === 'LATE')
    ).length;

    const attendedSet = new Set<number>(Array.isArray(reg.attendedDays) ? reg.attendedDays : []);
    if (presentPeriods >= 3) {
      attendedSet.add(dayNum);
    }
    reg.attendedDays = Array.from(attendedSet).sort((a, b) => a - b);
  }

  return {
    isAlreadyCheckedIn,
    scanCount: currentScanCount,
    isOverDuplicateLimit,
    isExcessiveScan,
    firstCheckInTime: checkInTime,
  };
}

function applySpecialSessionScanMutation(
  reg: EventRegistration,
  params: {
    sessionId: string;
    mode?: 'CHECKIN' | 'BADGE' | 'BOTH';
    checkInTime?: string;
    recordedBy?: string;
  }
): {
  isAlreadyCheckedIn: boolean;
  firstCheckInTime: string;
} {
  const { sessionId, mode = 'CHECKIN', recordedBy } = params;
  const now = new Date();
  const nowIso = now.toISOString();
  const nowTime =
    params.checkInTime ||
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;

  if (!reg.specialSessions) reg.specialSessions = {};
  const prev: SpecialSessionAttendanceEntry = reg.specialSessions[sessionId] || {};

  const alreadyChecked =
    mode === 'BADGE'
      ? Boolean(prev.badgeReceived)
      : mode === 'BOTH'
      ? Boolean(prev.checkedIn && prev.badgeReceived)
      : Boolean(prev.checkedIn);

  const firstTime =
    mode === 'BADGE'
      ? prev.badgeReceivedAt || nowTime
      : prev.checkedInAt || prev.badgeReceivedAt || nowTime;

  const nextEntry: SpecialSessionAttendanceEntry = { ...prev };
  if (mode === 'CHECKIN' || mode === 'BOTH') {
    nextEntry.checkedIn = true;
    nextEntry.checkedInAt = prev.checkedInAt || nowTime;
    nextEntry.checkedInBy = prev.checkedInBy || recordedBy || 'LIVE_SCANNER';
    nextEntry.status = prev.status || 'PRESENT';
  }
  if (mode === 'BADGE' || mode === 'BOTH') {
    nextEntry.badgeReceived = true;
    nextEntry.badgeReceivedAt = prev.badgeReceivedAt || nowTime;
    nextEntry.badgeReceivedBy = prev.badgeReceivedBy || recordedBy || 'LIVE_SCANNER';
  }

  reg.specialSessions[sessionId] = nextEntry;
  reg.updatedAt = nowIso;

  return {
    isAlreadyCheckedIn: alreadyChecked,
    firstCheckInTime: firstTime,
  };
}

export async function recordVipassanaScanCheckin(params: {
  eventId: string;
  studentCodeOrId: string;
  dayKey: string;
  periodKey: 'p1' | 'p2' | 'p3' | 'p4';
  status?: 'PRESENT' | 'LATE' | 'SICK' | 'ABSENT';
  checkInTime?: string;
  recordedBy?: string;
}): Promise<{
  success: boolean;
  error?: string;
  registration?: EventRegistration;
  isAlreadyCheckedIn?: boolean;
  scanCount?: number;
  isOverDuplicateLimit?: boolean;
  isExcessiveScan?: boolean;
  firstCheckInTime?: string;
  sheetsSynced?: boolean;
  syncWarning?: string;
}> {
  const { eventId, studentCodeOrId, dayKey, periodKey, recordedBy } = params;
  const cleanInput = extractCleanVipassanaCode(studentCodeOrId);

  if (!cleanInput) {
    return { success: false, error: 'รหัสประจำตัวหรือรหัสลงทะเบียนไม่ถูกต้อง' };
  }

  return withRegistrationWriteLock(async () => {
    const cleanLower = cleanInput.toLowerCase();
    const findParticipant = (list: EventRegistration[]) =>
      list.find(
        (r) =>
          r.eventId === eventId &&
          (r.id === cleanInput ||
            (r.groupSpecificCode && r.groupSpecificCode.trim().toLowerCase() === cleanLower) ||
            (r.studentCode && r.studentCode.trim().toLowerCase() === cleanLower))
      );

    // Safe path: hydrates once per TTL/cold start when Sheets is active, then uses fast local JSON
    let local = await loadRegistrationsForSafeWrite(false);
    let reg = findParticipant(local);
    if (!reg) {
      local = await loadAndHydrateRegistrations();
      reg = findParticipant(local);
    }

    if (!reg) {
      return { success: false, error: `ไม่พบข้อมูลนิสิต (${cleanInput}) ในโครงการนี้` };
    }

    const mutation = applyVipassanaScanMutation(reg, {
      dayKey,
      periodKey,
      status: params.status,
      checkInTime: params.checkInTime,
      recordedBy,
    });

    writeLocalJson('event_registrations.json', local);
    const syncResult = await syncUpdatedRegistrationsToSheets([reg], {
      columnsOnly: 'ATTENDANCE_AND_META',
    });

    return {
      success: true,
      registration: reg,
      isAlreadyCheckedIn: mutation.isAlreadyCheckedIn,
      scanCount: mutation.scanCount,
      isOverDuplicateLimit: mutation.isOverDuplicateLimit,
      isExcessiveScan: mutation.isExcessiveScan,
      firstCheckInTime: mutation.firstCheckInTime,
      sheetsSynced: syncResult.synced,
      syncWarning: syncResult.error,
    };
  });
}

export interface SaveVipassanaInterviewPayload {
  eventId: string;
  sessionNumber: number; // 1, 2, 3
  sessionDate?: string;
  meditationMasterName?: string;
  entries: Array<{
    registrationId: string;
    checklist: SatipatthanaChecklist;
    result: 'PASS' | 'NOT_PASS' | 'PENDING';
    remarks?: string;
  }>;
}

export async function saveVipassanaInterview(
  payload: SaveVipassanaInterviewPayload
): Promise<{ success: boolean; updatedCount: number; error?: string }> {
  const { eventId, sessionNumber, sessionDate, meditationMasterName, entries } = payload;
  if (!eventId || !sessionNumber || !Array.isArray(entries)) {
    return { success: false, updatedCount: 0, error: 'ข้อมูลไม่ถูกต้อง' };
  }

  const local = await loadAndHydrateRegistrations();
  const sessionKey = `s${sessionNumber}`;
  const nowIso = new Date().toISOString();
  const updatedRegs: EventRegistration[] = [];

  const entriesMap = new Map<string, (typeof entries)[0]>();
  entries.forEach((e) => {
    entriesMap.set(e.registrationId, e);
  });

  local.forEach((reg) => {
    if (reg.eventId !== eventId) return;
    const entry = entriesMap.get(reg.id);
    if (!entry) return;

    const prevInterview = reg.vipassanaInterviews?.[sessionKey];
    const hasChecklistKeys = Boolean(
      entry.checklist &&
        Object.values(entry.checklist).some((v) => v === true || v === false)
    );
    const isModified =
      Boolean(prevInterview) ||
      entry.result !== 'PENDING' ||
      Boolean(entry.remarks && entry.remarks.trim()) ||
      hasChecklistKeys;

    // Never write blank/untouched PENDING stubs into another session (e.g., s2/s3)
    if (!isModified) return;

    if (!reg.vipassanaInterviews) reg.vipassanaInterviews = {};
    reg.vipassanaInterviews[sessionKey] = {
      sessionNumber,
      date: sessionDate,
      meditationMasterName,
      checklist: entry.checklist,
      result: entry.result,
      remarks: entry.remarks,
      updatedAt: nowIso,
    };

    const sessionResults = [
      reg.vipassanaInterviews?.s1?.result,
      reg.vipassanaInterviews?.s2?.result,
      reg.vipassanaInterviews?.s3?.result,
    ];
    if (sessionResults.includes('PASS')) {
      reg.passedMeditation = true;
    } else if (sessionResults.includes('NOT_PASS')) {
      reg.passedMeditation = false;
    } else {
      reg.passedMeditation = undefined;
    }

    reg.updatedAt = nowIso;
    updatedRegs.push(reg);
  });

  writeLocalJson('event_registrations.json', local);
  await syncUpdatedRegistrationsToSheets(updatedRegs);
  return { success: true, updatedCount: updatedRegs.length };
}

export interface OfflineScanItem {
  kind?: 'MEDITATION_4P' | 'SPECIAL_SESSION';
  studentCodeOrId: string;
  dayKey?: string;
  periodKey?: 'p1' | 'p2' | 'p3' | 'p4';
  status?: 'PRESENT' | 'LATE' | 'SICK';
  sessionId?: string;
  specialMode?: 'CHECKIN' | 'BADGE' | 'BOTH';
  checkInTime: string;
  scannedAt?: string;
}

export async function batchVipassanaOfflineSync(
  eventId: string,
  items: OfflineScanItem[],
  recordedBy?: string
): Promise<{
  success: boolean;
  syncedCount: number;
  errors: string[];
  sheetsSynced?: boolean;
  syncWarning?: string;
}> {
  if (!eventId || !Array.isArray(items) || items.length === 0) {
    return { success: true, syncedCount: 0, errors: [], sheetsSynced: true };
  }

  return withRegistrationWriteLock(async () => {
    // Hydrate once and apply all offline items in memory, then sync to Google Sheets in ONE batch call
    let local = await loadRegistrationsForSafeWrite(true);
    let hasRehydrated = false;

    const findParticipant = (list: EventRegistration[], cleanInput: string) => {
      const cleanLower = cleanInput.toLowerCase();
      return list.find(
        (r) =>
          r.eventId === eventId &&
          (r.id === cleanInput ||
            (r.groupSpecificCode && r.groupSpecificCode.trim().toLowerCase() === cleanLower) ||
            (r.studentCode && r.studentCode.trim().toLowerCase() === cleanLower))
      );
    };

    const updatedMap = new Map<string, EventRegistration>();
    let syncedCount = 0;
    const errors: string[] = [];

    for (const item of items) {
      const cleanInput = extractCleanVipassanaCode(item.studentCodeOrId);
      if (!cleanInput) {
        errors.push(`รหัสไม่ถูกต้อง: ${item.studentCodeOrId}`);
        continue;
      }

      let reg = findParticipant(local, cleanInput);
      if (!reg && !hasRehydrated) {
        hasRehydrated = true;
        local = await loadAndHydrateRegistrations();
        reg = findParticipant(local, cleanInput);
      }

      if (!reg) {
        errors.push(`รหัส ${cleanInput}: ไม่พบข้อมูลนิสิตในโครงการนี้`);
        continue;
      }

      if (item.kind === 'SPECIAL_SESSION' && item.sessionId) {
        applySpecialSessionScanMutation(reg, {
          sessionId: item.sessionId,
          mode: item.specialMode || 'CHECKIN',
          checkInTime: item.checkInTime,
          recordedBy: recordedBy || 'OFFLINE_SYNC',
        });
      } else {
        applyVipassanaScanMutation(reg, {
          dayKey: item.dayKey || 'day_1',
          periodKey: item.periodKey || 'p1',
          status: item.status || 'PRESENT',
          checkInTime: item.checkInTime,
          recordedBy: recordedBy || 'OFFLINE_SYNC',
        });
      }

      updatedMap.set(reg.id, reg);
      syncedCount += 1;
    }

    const updatedRegs = Array.from(updatedMap.values());
    if (updatedRegs.length > 0) {
      writeLocalJson('event_registrations.json', local);
      const syncResult = await syncUpdatedRegistrationsToSheets(updatedRegs, {
        columnsOnly: 'ATTENDANCE_AND_META',
      });
      if (!syncResult.synced) {
        return {
          success: false,
          syncedCount: 0,
          errors: [syncResult.error || 'Google Sheets sync failed'],
          sheetsSynced: false,
          syncWarning: syncResult.error,
        };
      }
    }

    return { success: true, syncedCount, errors, sheetsSynced: true };
  });
}

export interface BatchIssueCertificatesPayload {
  eventId: string;
  registrationIds: string[];
  docNoPrefix?: string;
  issueDateTh?: string;
  issueDateEn?: string;
  signerNameTh?: string;
  signerTitleTh?: string;
  signerNameEn?: string;
  signerTitleEn?: string;
}

export async function batchApproveAndIssueVipassanaCertificates(
  payload: BatchIssueCertificatesPayload
): Promise<{ success: boolean; issuedCount: number; certIds: string[]; error?: string }> {
  const { eventId, registrationIds, docNoPrefix = '8002', issueDateTh, issueDateEn, signerNameTh, signerTitleTh } = payload;
  if (!eventId || !Array.isArray(registrationIds) || registrationIds.length === 0) {
    return { success: false, issuedCount: 0, certIds: [], error: 'กรุณาเลือกนิสิตที่ต้องการออกวุฒิบัตร' };
  }

  const events = await getEvents();
  const targetEvent = events.find((e) => e.id === eventId);
  const typeProfile = getEventTypeProfile(targetEvent);
  const eventTitle = targetEvent?.title || 'โครงการกิจกรรมคณะพุทธศาสตร์';
  const academicYear = targetEvent?.academicYear || '2569';

  const localRegs = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  const localCerts = readLocalJson<Record<string, unknown>[]>('certificate_requests.json', []);

  const regMap = new Map<string, EventRegistration>();
  localRegs.forEach((r) => regMap.set(r.id, r));

  const now = new Date();
  const nowIso = now.toISOString();
  const nowYear = toBuddhistYear(now);
  const targetRegs = registrationIds.map((id) => regMap.get(id)).filter(Boolean) as EventRegistration[];

  const certIds: string[] = [];
  let currentDocSeq = localCerts.length + 1;

  for (const reg of targetRegs) {
    const padSeq = String(currentDocSeq).padStart(3, '0');
    const docNo = `มจร ${docNoPrefix}/${typeProfile.certDocCode}-${academicYear}-${padSeq}`;
    const certId = `cert-event-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

    reg.status = 'ATTENDED';
    reg.passedMeditation = true;
    reg.certificateIssued = true;
    reg.certificateDocNo = docNo;
    reg.certificateIssuedAt = nowIso;
    reg.updatedAt = nowIso;

    const newCertRecord = {
      id: certId,
      createdAt: nowIso,
      studentCode: reg.studentCode,
      fullName: reg.studentName,
      monasticName: reg.studentName,
      certType: typeProfile.certTypeCode,
      degreeLevel: reg.degreeLevel || 'ปริญญาตรี',
      major: reg.major || 'พระพุทธศาสนา',
      vassa: reg.vasa || '',
      requestPurpose: typeProfile.isMeditation
        ? `ผ่านการปฏิบัติวิปัสสนากัมมัฏฐาน ${eventTitle}`
        : `ผ่านการเข้าร่วม${typeProfile.labelTh}: ${eventTitle}`,
      status: 'APPROVED',
      docNo,
      docNoPrefix,
      issueDateTh: issueDateTh || `${now.getDate()} ธันวาคม ${nowYear}`,
      issueDateEn: issueDateEn || `December ${now.getDate()}, ${now.getFullYear()}`,
      signerNameTh: signerNameTh || 'พระราชอุดมวัชรเมธี, ผศ.ดร.',
      signerTitleTh: signerTitleTh || 'คณบดีคณะพุทธศาสตร์',
      targetAudience: reg.programType === 'ENGLISH' ? 'INTERNATIONAL' : 'THAI',
      applicantType: 'STUDENT',
      note: JSON.stringify({
        eventId,
        eventTitle,
        eventType: targetEvent?.eventType || typeProfile.code,
        groupNumber: reg.groupNumber,
        groupSpecificCode: reg.groupSpecificCode,
        autoIssuedFromVipassana: typeProfile.isMeditation,
        autoIssuedFromEvent: true,
      }),
    };

    localCerts.push(newCertRecord);
    certIds.push(certId);
    currentDocSeq += 1;
  }

  writeLocalJson('event_registrations.json', localRegs);
  writeLocalJson('certificate_requests.json', localCerts);
  await syncUpdatedRegistrationsToSheets(targetRegs);

  return { success: true, issuedCount: certIds.length, certIds };
}

export async function updateVipassanaEvaluationStatus(params: {
  eventId: string;
  registrationId?: string;
  registrationIds?: string[];
  decision: 'PASS' | 'NOT_PASS' | 'RESET';
}): Promise<{ success: boolean; updatedCount: number }> {
  const { eventId, registrationId, registrationIds, decision } = params;
  const localRegs = await loadAndHydrateRegistrations();
  const targetIds = new Set<string>(
    registrationIds && registrationIds.length > 0
      ? registrationIds
      : registrationId
      ? [registrationId]
      : []
  );

  if (targetIds.size === 0) {
    return { success: false, updatedCount: 0 };
  }

  const nowIso = new Date().toISOString();
  const updatedRegs: EventRegistration[] = [];

  localRegs.forEach((r) => {
    if (r.eventId !== eventId) return;
    if (!targetIds.has(r.id)) return;

    if (decision === 'PASS') {
      r.passedMeditation = true;
      r.finalMeditationResult = 'PASS';
    } else if (decision === 'NOT_PASS') {
      r.passedMeditation = false;
      r.finalMeditationResult = 'NOT_PASS';
    } else if (decision === 'RESET') {
      delete r.finalMeditationResult;
      delete r.passedMeditation;
    }
    r.updatedAt = nowIso;
    updatedRegs.push(r);
  });

  writeLocalJson('event_registrations.json', localRegs);
  await syncUpdatedRegistrationsToSheets(updatedRegs);
  return { success: true, updatedCount: updatedRegs.length };
}

export interface SaveSpecialSessionAttendancePayload {
  eventId: string;
  sessionId: string;
  recordedBy?: string;
  records: Array<{
    registrationId: string;
    checkedIn?: boolean;
    checkedInAt?: string;
    badgeReceived?: boolean;
    badgeReceivedAt?: string;
    status?: SpecialSessionAttendanceEntry['status'];
    remark?: string;
  }>;
}

export async function saveSpecialSessionAttendance(
  payload: SaveSpecialSessionAttendancePayload
): Promise<{ success: boolean; updatedCount: number }> {
  const { eventId, sessionId, recordedBy, records } = payload;
  if (!eventId || !sessionId || !Array.isArray(records) || records.length === 0) {
    return { success: false, updatedCount: 0 };
  }

  const local = await loadAndHydrateRegistrations();
  const recordMap = new Map(records.map((r) => [r.registrationId, r]));
  const now = new Date();
  const nowIso = now.toISOString();
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const updatedRegs: EventRegistration[] = [];

  local.forEach((reg) => {
    if (reg.eventId !== eventId) return;
    const rec = recordMap.get(reg.id);
    if (!rec) return;

    if (!reg.specialSessions) reg.specialSessions = {};
    const prev: SpecialSessionAttendanceEntry = reg.specialSessions[sessionId] || {};

    const nextEntry: SpecialSessionAttendanceEntry = { ...prev };

    if (rec.checkedIn !== undefined) {
      nextEntry.checkedIn = rec.checkedIn;
      if (rec.checkedIn) {
        nextEntry.checkedInAt = rec.checkedInAt || prev.checkedInAt || nowTime;
        nextEntry.checkedInBy = recordedBy || prev.checkedInBy || 'STAFF';
        nextEntry.status = rec.status || prev.status || 'PRESENT';
      } else {
        delete nextEntry.checkedInAt;
        delete nextEntry.checkedInBy;
        if (rec.status) {
          nextEntry.status = rec.status;
        } else {
          delete nextEntry.status;
        }
      }
    } else if (rec.status !== undefined) {
      nextEntry.status = rec.status;
    }

    if (rec.badgeReceived !== undefined) {
      nextEntry.badgeReceived = rec.badgeReceived;
      if (rec.badgeReceived) {
        nextEntry.badgeReceivedAt = rec.badgeReceivedAt || prev.badgeReceivedAt || nowTime;
        nextEntry.badgeReceivedBy = recordedBy || prev.badgeReceivedBy || 'STAFF';
      } else {
        delete nextEntry.badgeReceivedAt;
        delete nextEntry.badgeReceivedBy;
      }
    }

    if (rec.remark !== undefined) {
      nextEntry.remark = rec.remark;
    }

    reg.specialSessions[sessionId] = nextEntry;
    reg.updatedAt = nowIso;
    updatedRegs.push(reg);
  });

  if (updatedRegs.length > 0) {
    writeLocalJson('event_registrations.json', local);
    await syncUpdatedRegistrationsToSheets(updatedRegs);
  }

  return { success: true, updatedCount: updatedRegs.length };
}

export async function recordSpecialSessionScanCheckin(params: {
  eventId: string;
  sessionId: string;
  studentCodeOrId: string;
  mode?: 'CHECKIN' | 'BADGE' | 'BOTH';
  checkInTime?: string;
  recordedBy?: string;
}): Promise<{
  success: boolean;
  error?: string;
  registration?: EventRegistration;
  isAlreadyCheckedIn?: boolean;
  firstCheckInTime?: string;
  sheetsSynced?: boolean;
  syncWarning?: string;
}> {
  const { eventId, sessionId, studentCodeOrId, mode = 'CHECKIN', recordedBy } = params;
  const cleanInput = extractCleanVipassanaCode(studentCodeOrId);

  if (!cleanInput) {
    return { success: false, error: 'รหัสประจำตัวหรือรหัสลงทะเบียนไม่ถูกต้อง' };
  }

  return withRegistrationWriteLock(async () => {
    const cleanLower = cleanInput.toLowerCase();
    const findParticipant = (list: EventRegistration[]) =>
      list.find(
        (r) =>
          r.eventId === eventId &&
          (r.id === cleanInput ||
            (r.groupSpecificCode && r.groupSpecificCode.trim().toLowerCase() === cleanLower) ||
            (r.studentCode && r.studentCode.trim().toLowerCase() === cleanLower))
      );

    let local = await loadRegistrationsForSafeWrite(false);
    let reg = findParticipant(local);
    if (!reg) {
      local = await loadAndHydrateRegistrations();
      reg = findParticipant(local);
    }

    if (!reg) {
      return { success: false, error: `ไม่พบข้อมูลนิสิต (${cleanInput}) ในโครงการนี้` };
    }

    const mutation = applySpecialSessionScanMutation(reg, {
      sessionId,
      mode,
      checkInTime: params.checkInTime,
      recordedBy,
    });

    writeLocalJson('event_registrations.json', local);
    const syncResult = await syncUpdatedRegistrationsToSheets([reg], {
      columnsOnly: 'ATTENDANCE_AND_META',
    });

    return {
      success: true,
      registration: reg,
      isAlreadyCheckedIn: mutation.isAlreadyCheckedIn,
      firstCheckInTime: mutation.firstCheckInTime,
      sheetsSynced: syncResult.synced,
      syncWarning: syncResult.error,
    };
  });
}

export interface SaveVipassanaRemarkRecord {
  registrationId: string;
  remarks: string;
}

/**
 * Batch-save editable remarks for participants in a Vipassana event
 * without mutating dailyAttendance, interviews, seating, or specialSessions.
 */
export async function saveVipassanaRemarks(
  eventId: string,
  records: SaveVipassanaRemarkRecord[]
): Promise<{ success: boolean; updatedCount: number; sheetsSynced?: boolean; error?: string }> {
  if (!eventId || !Array.isArray(records)) {
    return { success: false, updatedCount: 0, error: 'ข้อมูลไม่ครบถ้วน' };
  }

  return withRegistrationWriteLock(async () => {
    const local = await loadAndHydrateRegistrations();
    const nowIso = new Date().toISOString();
    const recordMap = new Map<string, string>();
    records.forEach((rec) => {
      if (rec && rec.registrationId) {
        recordMap.set(rec.registrationId, String(rec.remarks ?? '').trim());
      }
    });

    const updatedRegs: EventRegistration[] = [];
    local.forEach((reg) => {
      if (reg.eventId !== eventId) return;
      if (!recordMap.has(reg.id)) return;
      const nextRemarks = recordMap.get(reg.id) ?? '';
      if ((reg.remarks || '') !== nextRemarks) {
        reg.remarks = nextRemarks;
        reg.updatedAt = nowIso;
        updatedRegs.push(reg);
      }
    });

    if (updatedRegs.length === 0) {
      return { success: true, updatedCount: 0, sheetsSynced: true };
    }

    writeLocalJson('event_registrations.json', local);
    const syncResult = await syncUpdatedRegistrationsToSheets(updatedRegs, {
      columnsOnly: 'ATTENDANCE_AND_META',
    });

    return {
      success: true,
      updatedCount: updatedRegs.length,
      sheetsSynced: syncResult.synced,
    };
  });
}
