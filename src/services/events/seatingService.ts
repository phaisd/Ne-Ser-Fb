import { StudentEvent, EventRegistration, EventSeatingConfig, SeatZone } from '@/types/event';
import { readLocalJson, writeLocalJson } from '../storageHelper';
import { getEvents, updateEvent } from './eventCoreService';
import { getEventRegistrations } from './eventRegistrationService';
import {
  loadAndHydrateRegistrations,
  syncUpdatedRegistrationsToSheets,
} from './vipassanaService';
import {
  generateZoneSeatCodes,
  detectParticipantStatus,
  normalizeSeatCode,
  type ParticipantStatusCategory,
} from './seatingUtils';

export {
  generateZoneSeatCodes,
  detectParticipantStatus,
  type ParticipantStatusCategory,
};

const PUBLIC_SEATING_CACHE_TTL_MS = 30_000;
const publicSeatingCache = new Map<
  string,
  {
    event: StudentEvent;
    registrations: EventRegistration[];
    seatToZoneInfo: Map<string, { zoneId: string; zoneName: string }>;
    expiresAt: number;
  }
>();

function isTestEnv(): boolean {
  return Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
}

export function invalidatePublicSeatingCache(eventId?: string): void {
  if (eventId) {
    publicSeatingCache.delete(String(eventId).trim());
  } else {
    publicSeatingCache.clear();
  }
}

function buildSeatToZoneInfoMap(
  seatingConfig: EventSeatingConfig | null | undefined
): Map<string, { zoneId: string; zoneName: string }> {
  const map = new Map<string, { zoneId: string; zoneName: string }>();
  if (!seatingConfig?.zones) return map;
  for (const zone of seatingConfig.zones) {
    const codes = generateZoneSeatCodes(zone, []);
    for (const code of codes) {
      const upper = code.trim().toUpperCase();
      const info = { zoneId: zone.id, zoneName: zone.name };
      map.set(upper, info);
      const norm = normalizeSeatCode(upper);
      if (norm) map.set(norm.toUpperCase(), info);
    }
  }
  return map;
}

function stripSeatDelimiters(raw?: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]+/g, '');
}

/**
 * Save seating configuration for an event
 */
export async function saveEventSeatingConfig(
  eventId: string,
  config: EventSeatingConfig
): Promise<StudentEvent | null> {
  const targetId = String(eventId || '').trim();
  if (!targetId) throw new Error('กรุณาระบุ eventId');

  const updatedConfig: EventSeatingConfig = {
    ...config,
    enabled: config.enabled !== false,
    updatedAt: new Date().toISOString(),
  };

  const updatedEvent = await updateEvent(targetId, {
    seatingConfig: updatedConfig,
  });

  invalidatePublicSeatingCache(targetId);
  return updatedEvent;
}



/**
 * Auto-assign seats for participants in an event
 */
export async function assignSeatsAuto(
  eventId: string,
  options: {
    sortBy?: 'GROUP' | 'STUDENT_CODE' | 'NAME' | 'STATUS_GENDER' | 'STATUS_INTER' | 'MAX_CAPACITY' | 'VASSA';
    clearExisting?: boolean;
  } = {}
): Promise<{ assignedCount: number; unassignedCount: number; totalParticipants: number }> {
  const targetId = String(eventId || '').trim();
  if (!targetId) throw new Error('กรุณาระบุ eventId');

  const events = await getEvents();
  const event = events.find((e) => e.id === targetId);
  if (!event) throw new Error('ไม่พบข้อมูลโครงการ/กิจกรรม');

  // Load seating config or create default zone if none exists
  let seatingConfig = event.seatingConfig;
  if (!seatingConfig || !seatingConfig.zones || seatingConfig.zones.length === 0) {
    const defaultZone: SeatZone = {
      id: 'zone-a',
      name: 'โซน A (ห้องปฏิบัติธรรมรวม)',
      color: 'amber',
      rows: 15,
      cols: 20,
      prefix: '',
      description: 'ผังแถว-คอลัมน์มาตรฐาน',
    };
    seatingConfig = {
      enabled: true,
      layoutType: 'GRID',
      venueName: event.location || 'อาคาร มวก. 48 พรรษา คณะพุทธศาสตร์',
      roomName: 'หอประชุมใหญ่',
      zones: [defaultZone],
      disabledSeats: [],
      updatedAt: new Date().toISOString(),
    };
    await saveEventSeatingConfig(targetId, seatingConfig);
  }

  const disabledSeats = seatingConfig.disabledSeats || [];

  // Generate all available seat slots across all zones
  const seatSlots: Array<{ seatNumber: string; zoneId: string; zoneName: string }> = [];
  seatingConfig.zones.forEach((zone) => {
    const codes = generateZoneSeatCodes(zone, disabledSeats);
    codes.forEach((code) => {
      seatSlots.push({
        seatNumber: code,
        zoneId: zone.id,
        zoneName: zone.name,
      });
    });
  });

  // Load and hydrate registrations from Google Sheets / local storage
  const localList: EventRegistration[] = await loadAndHydrateRegistrations();
  const eventRegs = localList.filter((r) => r.eventId === targetId);

  if (eventRegs.length === 0) {
    return { assignedCount: 0, unassignedCount: 0, totalParticipants: 0 };
  }

  // Sort registrations according to option
  const sortBy = options.sortBy || 'STATUS_GENDER';
  const sortedRegs = [...eventRegs].sort((a, b) => {
    // 1. เรียงตามสถานภาพ พระภิกษุ -> สามเณร -> ภิกษุณี -> แม่ชี -> ฆราวาสชาย -> ฆราวาสหญิง (เพื่อความถูกต้องตามพระวินัยและอัดแน่นพื้นที่ได้สูงสุด)
    if (sortBy === 'STATUS_GENDER') {
      const stA = detectParticipantStatus(a.studentName, a.role);
      const stB = detectParticipantStatus(b.studentName, b.role);
      if (stA.priority !== stB.priority) {
        return stA.priority - stB.priority;
      }
      return (a.studentCode || '').localeCompare(b.studentCode || '');
    }

    // 1.1 เรียงตามพรรษา (อาวุโสพรรษาตามพระธรรมวินัย พระภิกษุพรรษามากนั่งหน้าสุด)
    if (sortBy === 'VASSA') {
      const stA = detectParticipantStatus(a.studentName, a.role);
      const stB = detectParticipantStatus(b.studentName, b.role);
      if (stA.priority !== stB.priority) {
        return stA.priority - stB.priority;
      }
      if (stA.category === 'MONK' && stB.category === 'MONK') {
        const vassaA = parseInt(String(a.vasa || '0').replace(/\D/g, ''), 10) || 0;
        const vassaB = parseInt(String(b.vasa || '0').replace(/\D/g, ''), 10) || 0;
        if (vassaA !== vassaB) {
          return vassaB - vassaA; // พรรษามาก่อน (มากไปน้อย)
        }
      }
      return (a.studentCode || '').localeCompare(b.studentCode || '');
    }

    // 2. เรียงตามสถานภาพ + แยกหลักสูตรภาษา (ไทย vs International)
    if (sortBy === 'STATUS_INTER') {
      const isInterA = a.programType === 'ENGLISH' || a.programType === 'INTER';
      const isInterB = b.programType === 'ENGLISH' || b.programType === 'INTER';
      const stA = detectParticipantStatus(a.studentName, a.role);
      const stB = detectParticipantStatus(b.studentName, b.role);

      if (stA.priority !== stB.priority) {
        return stA.priority - stB.priority;
      }
      if (isInterA !== isInterB) {
        return isInterA ? 1 : -1;
      }
      return (a.studentCode || '').localeCompare(b.studentCode || '');
    }

    // 3. เรียงตามกลุ่ม
    if (sortBy === 'GROUP') {
      const gA = a.groupNumber ?? 999;
      const gB = b.groupNumber ?? 999;
      if (gA !== gB) return gA - gB;
      return (a.studentCode || '').localeCompare(b.studentCode || '');
    }

    // 4. เรียงตามรหัสนิสิต (Max Capacity)
    if (sortBy === 'STUDENT_CODE' || sortBy === 'MAX_CAPACITY') {
      return (a.studentCode || '').localeCompare(b.studentCode || '');
    }

    // 5. เรียงตามตัวอักษรชื่อ-สกุล
    if (sortBy === 'NAME') {
      return (a.studentName || '').localeCompare(b.studentName || '', 'th');
    }

    return 0;
  });

  let assignedCount = 0;
  let unassignedCount = 0;

  const designations = seatingConfig.seatDesignations || {};
  const hasDesignations = Object.keys(designations).length > 0;

  if (hasDesignations) {
    // 1. Group available slots by designated status
    const designatedSlotMap: Record<string, typeof seatSlots> = {};
    const undesignatedSlots: typeof seatSlots = [];

    seatSlots.forEach((slot) => {
      const des = designations[slot.seatNumber.toUpperCase()];
      if (des) {
        if (!designatedSlotMap[des]) designatedSlotMap[des] = [];
        designatedSlotMap[des].push(slot);
      } else {
        undesignatedSlots.push(slot);
      }
    });

    // 2. Fill matching status participants into designated slots first
    const remainingRegs: typeof sortedRegs = [];
    const usedSlotNumbers = new Set<string>();

    sortedRegs.forEach((reg) => {
      const cat = detectParticipantStatus(reg.studentName, reg.role).category;
      const targetInLocal = localList.find((r) => r.id === reg.id);
      if (!targetInLocal) return;

      const availSlotsForCat = designatedSlotMap[cat] || [];
      const freeSlot = availSlotsForCat.find((s) => !usedSlotNumbers.has(s.seatNumber));

      if (freeSlot) {
        usedSlotNumbers.add(freeSlot.seatNumber);
        targetInLocal.seatNumber = freeSlot.seatNumber;
        targetInLocal.seatZone = freeSlot.zoneName;
        targetInLocal.updatedAt = new Date().toISOString();
        assignedCount++;
      } else {
        remainingRegs.push(reg);
      }
    });

    // 3. Fill remaining participants into any remaining available slots
    const allRemainingSlots = seatSlots.filter((s) => !usedSlotNumbers.has(s.seatNumber));
    remainingRegs.forEach((reg, idx) => {
      const targetInLocal = localList.find((r) => r.id === reg.id);
      if (!targetInLocal) return;

      if (idx < allRemainingSlots.length) {
        const slot = allRemainingSlots[idx];
        targetInLocal.seatNumber = slot.seatNumber;
        targetInLocal.seatZone = slot.zoneName;
        targetInLocal.updatedAt = new Date().toISOString();
        assignedCount++;
      } else {
        targetInLocal.seatNumber = undefined;
        targetInLocal.seatZone = undefined;
        targetInLocal.updatedAt = new Date().toISOString();
        unassignedCount++;
      }
    });
  } else {
    // Standard sequence filling
    sortedRegs.forEach((reg, index) => {
      const targetInLocal = localList.find((r) => r.id === reg.id);
      if (!targetInLocal) return;

      if (index < seatSlots.length) {
        const slot = seatSlots[index];
        targetInLocal.seatNumber = slot.seatNumber;
        targetInLocal.seatZone = slot.zoneName;
        targetInLocal.updatedAt = new Date().toISOString();
        assignedCount++;
      } else {
        // Out of seat capacity
        targetInLocal.seatNumber = undefined;
        targetInLocal.seatZone = undefined;
        targetInLocal.updatedAt = new Date().toISOString();
        unassignedCount++;
      }
    });
  }

  writeLocalJson('event_registrations.json', localList);
  await syncUpdatedRegistrationsToSheets(eventRegs);
  invalidatePublicSeatingCache(targetId);

  return {
    assignedCount,
    unassignedCount,
    totalParticipants: eventRegs.length,
  };
}

/**
 * Update / swap a specific participant's seat
 */
export async function updateParticipantSeat(
  registrationId: string,
  seatNumber: string | null,
  seatZone?: string
): Promise<EventRegistration | null> {
  const localList: EventRegistration[] = await loadAndHydrateRegistrations();
  const target = localList.find((r) => r.id === registrationId);
  if (!target) return null;

  const eventId = target.eventId;
  const changedRegs: EventRegistration[] = [];

  // If a seatNumber is provided, check if someone else is already occupying it in the same event
  if (seatNumber) {
    const cleanSeat = seatNumber.trim().toUpperCase();
    const conflict = localList.find(
      (r) => r.eventId === eventId && r.id !== registrationId && r.seatNumber?.trim().toUpperCase() === cleanSeat
    );
    if (conflict) {
      // Swap seat with previous occupant
      conflict.seatNumber = target.seatNumber || undefined;
      conflict.seatZone = target.seatZone || undefined;
      conflict.updatedAt = new Date().toISOString();
      changedRegs.push(conflict);
    }
    target.seatNumber = cleanSeat;
    target.seatZone = seatZone || target.seatZone || '';
  } else {
    // Unassign seat
    target.seatNumber = undefined;
    target.seatZone = undefined;
    target.seatCheckinAt = undefined;
    target.seatCheckinBy = undefined;
  }

  target.updatedAt = new Date().toISOString();
  changedRegs.push(target);
  writeLocalJson('event_registrations.json', localList);
  await syncUpdatedRegistrationsToSheets(changedRegs);
  invalidatePublicSeatingCache(eventId);

  return target as EventRegistration;
}

/**
 * Clear all seats for an event
 */
export async function clearEventSeats(eventId: string): Promise<number> {
  const targetId = String(eventId || '').trim();
  const localList: EventRegistration[] = await loadAndHydrateRegistrations();
  let count = 0;

  const eventRegs = localList.filter((r) => r.eventId === targetId);
  eventRegs.forEach((r) => {
    r.seatNumber = undefined;
    r.seatZone = undefined;
    r.seatCheckinAt = undefined;
    r.seatCheckinBy = undefined;
    r.updatedAt = new Date().toISOString();
    count++;
  });

  writeLocalJson('event_registrations.json', localList);
  await syncUpdatedRegistrationsToSheets(eventRegs);
  invalidatePublicSeatingCache(targetId);

  return count;
}

/**
 * Rapid QR Check-in for Seat Attendance
 */
function extractCleanScanCode(rawInput: string): string {
  let cleanInput = String(rawInput || '').trim();
  if (!cleanInput) return '';

  // Support JSON payload e.g. {"studentCode":"6801401003"}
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
      const u = new URL(cleanInput);
      const qCode = u.searchParams.get('code') || u.searchParams.get('query') || u.searchParams.get('studentCode');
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

export async function recordSeatCheckin(params: {
  eventId: string;
  studentCodeOrId: string;
  recordedBy?: string;
}): Promise<{
  success: boolean;
  registration?: EventRegistration;
  isAlreadyCheckedIn?: boolean;
  error?: string;
}> {
  const { eventId, studentCodeOrId, recordedBy } = params;
  const cleanCode = extractCleanScanCode(studentCodeOrId);
  const cleanQuery = cleanCode.toLowerCase();
  if (!eventId || !cleanQuery) {
    return { success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ eventId และรหัสนิสิต/QR)' };
  }

  const findParticipant = (list: EventRegistration[]) =>
    list.find((r) => {
      if (r.eventId !== eventId) return false;
      const matchId = String(r.id || '').toLowerCase() === cleanQuery;
      const matchCode = String(r.studentCode || '').trim().toLowerCase() === cleanQuery;
      const matchGroupCode = String(r.groupSpecificCode || '').trim().toLowerCase() === cleanQuery;
      return matchId || matchCode || matchGroupCode;
    });

  // Fast path: check local JSON first to avoid waiting 3-6s on Google Sheets hydration per scan
  let localList: EventRegistration[] = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  let found = findParticipant(localList);

  if (!found) {
    localList = await loadAndHydrateRegistrations();
    found = findParticipant(localList);
  }

  if (!found) {
    return { success: false, error: `ไม่พบข้อมูลผู้เข้าร่วมสำหรับรหัส [${cleanCode}] ในโครงการนี้` };
  }

  const isAlreadyCheckedIn = Boolean(found.seatCheckinAt);
  const nowIso = new Date().toISOString();

  found.seatCheckinAt = nowIso;
  found.seatCheckinBy = recordedBy || 'STAFF';
  found.updatedAt = nowIso;

  // Also mark main event attendance status if registered
  if (found.status === 'REGISTERED') {
    found.status = 'ATTENDED';
    found.attendedAt = nowIso;
  }

  writeLocalJson('event_registrations.json', localList);
  // Await Sheets sync so Vercel Serverless never terminates before persistence completes
  // (Mobile scanner UI already renders instantaneously via Optimistic UI)
  await syncUpdatedRegistrationsToSheets([found]);
  invalidatePublicSeatingCache(eventId);

  return {
    success: true,
    isAlreadyCheckedIn,
    registration: found as EventRegistration,
  };
}

/**
 * Public Seating Data Lookup (No authentication required)
 */
export async function getPublicSeatingData(
  eventId: string,
  searchQuery?: string
): Promise<{
  event: Partial<StudentEvent> | null;
  seatingConfig: EventSeatingConfig | null;
  occupiedSeats: Array<{
    seatNumber: string;
    isCheckedIn: boolean;
    groupNumber?: number;
    displayName: string;
    statusCategory?: ParticipantStatusCategory;
  }>;
  matchedParticipant?: {
    id: string;
    studentCode: string;
    studentName: string;
    groupNumber?: number;
    groupSpecificCode?: string;
    seatNumber?: string;
    seatZone?: string;
    seatZoneId?: string;
    seatCheckinAt?: string;
    major?: string;
    degreeLevel?: string;
  } | null;
  matchedEmptySeat?: {
    seatNumber: string;
    zoneId: string;
    zoneName: string;
    isDisabled: boolean;
  } | null;
}> {
  const targetId = String(eventId || '').trim();
  const cached = !isTestEnv() ? publicSeatingCache.get(targetId) : undefined;
  let event: StudentEvent | undefined;
  let registrations: EventRegistration[] = [];
  let seatToZoneInfo: Map<string, { zoneId: string; zoneName: string }>;

  if (cached && cached.expiresAt > Date.now()) {
    event = cached.event;
    registrations = cached.registrations;
    seatToZoneInfo = cached.seatToZoneInfo;
  } else {
    const events = await getEvents();
    event = events.find((e) => e.id === targetId);

    if (!event) {
      return {
        event: null,
        seatingConfig: null,
        occupiedSeats: [],
        matchedParticipant: null,
        matchedEmptySeat: null,
      };
    }

    // Read registrations for this event
    registrations = await getEventRegistrations(targetId);
    seatToZoneInfo = buildSeatToZoneInfoMap(event.seatingConfig);

    if (!isTestEnv()) {
      publicSeatingCache.set(targetId, {
        event,
        registrations,
        seatToZoneInfo,
        expiresAt: Date.now() + PUBLIC_SEATING_CACHE_TTL_MS,
      });
    }
  }

  const seatingConfig = event.seatingConfig || null;

  // Build occupied seats list for the visual map
  const occupiedSeats = registrations
    .filter((r) => Boolean(r.seatNumber))
    .map((r) => {
      // Safe display name: e.g. "พระวีระชัย..." or "นายสมชาย..."
      return {
        seatNumber: r.seatNumber!,
        isCheckedIn: Boolean(r.seatCheckinAt),
        groupNumber: r.groupNumber,
        displayName: r.studentName,
        statusCategory: detectParticipantStatus(r.studentName, r.role).category,
      };
    });

  let matchedParticipant = null;
  let matchedEmptySeat = null;
  if (searchQuery && searchQuery.trim()) {
    const cleanQ = searchQuery.trim().toLowerCase();
    const normQuerySeat = normalizeSeatCode(searchQuery).toUpperCase();
    const strippedQuerySeat = stripSeatDelimiters(searchQuery);

    // 1. Prefer exact seat / studentCode / groupSpecificCode match before fuzzy name match
    const found =
      registrations.find((r) => {
        const sCode = (r.studentCode || '').trim().toLowerCase();
        const gCode = (r.groupSpecificCode || '').trim().toLowerCase();
        const rSeatNorm = r.seatNumber ? normalizeSeatCode(r.seatNumber).toUpperCase() : '';
        const rSeatStripped = r.seatNumber ? stripSeatDelimiters(r.seatNumber) : '';
        return (
          sCode === cleanQ ||
          gCode === cleanQ ||
          (rSeatNorm && rSeatNorm === normQuerySeat) ||
          (rSeatStripped && strippedQuerySeat.length >= 2 && rSeatStripped === strippedQuerySeat)
        );
      }) ||
      registrations.find((r) => {
        const matchCode = (r.studentCode || '').toLowerCase().includes(cleanQ);
        const matchGroupCode = (r.groupSpecificCode || '').toLowerCase().includes(cleanQ);
        const matchName = (r.studentName || '').toLowerCase().includes(cleanQ);
        return matchCode || matchGroupCode || matchName;
      });

    if (found) {
      const upperSeat = (found.seatNumber || '').trim().toUpperCase();
      const normSeat = upperSeat ? normalizeSeatCode(upperSeat).toUpperCase() : '';
      const zoneInfo =
        (upperSeat && seatToZoneInfo.get(upperSeat)) ||
        (normSeat && seatToZoneInfo.get(normSeat)) ||
        undefined;

      matchedParticipant = {
        id: found.id,
        studentCode: found.studentCode,
        studentName: found.studentName,
        groupNumber: found.groupNumber,
        groupSpecificCode: found.groupSpecificCode,
        seatNumber: found.seatNumber,
        seatZone: zoneInfo?.zoneName || found.seatZone,
        seatZoneId: zoneInfo?.zoneId,
        seatCheckinAt: found.seatCheckinAt,
        major: found.major,
        degreeLevel: found.degreeLevel,
      };
    } else if (seatToZoneInfo.size > 0) {
      // 2. If query matches a valid seat code on the floor plan that currently has no occupant
      let matchedSeatKey: string | undefined;
      if (seatToZoneInfo.has(normQuerySeat)) {
        matchedSeatKey = normQuerySeat;
      } else if (strippedQuerySeat.length >= 2) {
        for (const key of seatToZoneInfo.keys()) {
          if (stripSeatDelimiters(key) === strippedQuerySeat) {
            matchedSeatKey = key;
            break;
          }
        }
      }

      if (matchedSeatKey) {
        const info = seatToZoneInfo.get(matchedSeatKey)!;
        const disabledSet = new Set(
          (seatingConfig?.disabledSeats || []).map((s) => normalizeSeatCode(s).toUpperCase())
        );
        matchedEmptySeat = {
          seatNumber: matchedSeatKey,
          zoneId: info.zoneId,
          zoneName: info.zoneName,
          isDisabled: disabledSet.has(matchedSeatKey),
        };
      }
    }
  }

  return {
    event: {
      id: event.id,
      title: event.title,
      startDate: event.startDate,
      endDate: event.endDate,
      eventTime: event.eventTime,
      location: event.location,
    },
    seatingConfig,
    occupiedSeats,
    matchedParticipant,
    matchedEmptySeat,
  };
}

/**
 * Batch import custom seating assignments from parsed Excel / CSV rows
 */
export async function batchImportSeatingFromRows(
  eventId: string,
  rows: Array<{
    studentCode: string;
    seatNumber?: string;
    seatZone?: string;
    vasa?: string;
    role?: string;
    seatCheckedIn?: boolean;
    seatCheckinBy?: string;
  }>,
  options?: {
    resetExistingSeats?: boolean;
  }
): Promise<{
  totalProcessed: number;
  matchedCount: number;
  unmatchedCount: number;
  unmatchedCodes: string[];
}> {
  const targetId = String(eventId || '').trim();
  if (!targetId) throw new Error('กรุณาระบุ eventId');

  const localList: EventRegistration[] = await loadAndHydrateRegistrations();
  const eventRegs = localList.filter((r) => r.eventId === targetId);
  const changedRegs = new Set<EventRegistration>();
  const nowIso = new Date().toISOString();

  // If resetExistingSeats is enabled, clear all existing seats in this event first
  if (options?.resetExistingSeats) {
    eventRegs.forEach((r) => {
      r.seatNumber = undefined;
      r.seatZone = undefined;
      r.seatCheckinAt = undefined;
      r.seatCheckinBy = undefined;
      r.updatedAt = nowIso;
      changedRegs.add(r);
    });
  }

  const cleanCodeKey = (v: unknown) =>
    String(v ?? '')
      .replace(/[\u00A0\u200B\uFEFF]+/g, ' ')
      .trim()
      .toLowerCase();

  const regMap = new Map<string, EventRegistration>();
  eventRegs.forEach((r) => {
    if (r.studentCode) regMap.set(cleanCodeKey(r.studentCode), r);
    if (r.groupSpecificCode) regMap.set(cleanCodeKey(r.groupSpecificCode), r);
    if (r.id) regMap.set(cleanCodeKey(r.id), r);
  });

  let matchedCount = 0;
  let unmatchedCount = 0;
  const unmatchedCodes: string[] = [];
  const reassignedIds = new Set<string>();
  const newlyAssignedSeats = new Map<string, string>(); // normalizedSeat -> target.id

  rows.forEach((row) => {
    const cleanCode = cleanCodeKey(row.studentCode);
    if (!cleanCode) return;

    const target = regMap.get(cleanCode);
    if (target) {
      if (row.seatNumber !== undefined) {
        const nextSeat = row.seatNumber ? normalizeSeatCode(row.seatNumber) : undefined;
        target.seatNumber = nextSeat;
        reassignedIds.add(target.id);
        if (nextSeat) {
          newlyAssignedSeats.set(nextSeat.toUpperCase(), target.id);
        }
      }
      if (row.seatZone !== undefined) {
        target.seatZone = row.seatZone ? row.seatZone.trim() : target.seatZone;
      }
      if (row.vasa !== undefined && row.vasa !== null) {
        const v = String(row.vasa).replace(/\s*พรรษา$/g, '').trim();
        target.vasa = v && v !== '-' ? v : undefined;
      }
      if (row.role) {
        target.role = row.role.trim();
      }
      if (row.seatCheckedIn !== undefined) {
        if (row.seatCheckedIn) {
          target.seatCheckinAt = target.seatCheckinAt || nowIso;
          target.seatCheckinBy = row.seatCheckinBy || target.seatCheckinBy || 'Import File';
          if (target.status !== 'ATTENDED') target.status = 'ATTENDED';
        } else {
          target.seatCheckinAt = undefined;
          target.seatCheckinBy = undefined;
        }
      }
      target.updatedAt = nowIso;
      changedRegs.add(target);
      matchedCount++;
    } else {
      unmatchedCount++;
      unmatchedCodes.push(row.studentCode);
    }
  });

  // Prevent seat collisions in partial update mode:
  // If an imported row takes a seat previously occupied by someone NOT in this import batch,
  // unassign that displaced participant's seat cleanly so no two people share the same seat.
  if (!options?.resetExistingSeats && newlyAssignedSeats.size > 0) {
    eventRegs.forEach((r) => {
      if (reassignedIds.has(r.id) || !r.seatNumber) return;
      const existingSeatKey = normalizeSeatCode(r.seatNumber).toUpperCase();
      const newOwnerId = newlyAssignedSeats.get(existingSeatKey);
      if (newOwnerId && newOwnerId !== r.id) {
        r.seatNumber = undefined;
        r.seatZone = undefined;
        r.updatedAt = nowIso;
        changedRegs.add(r);
      }
    });
  }

  writeLocalJson('event_registrations.json', localList);
  const regsToSync = options?.resetExistingSeats ? eventRegs : Array.from(changedRegs);
  await syncUpdatedRegistrationsToSheets(regsToSync);
  invalidatePublicSeatingCache(targetId);

  return {
    totalProcessed: rows.length,
    matchedCount,
    unmatchedCount,
    unmatchedCodes: unmatchedCodes.slice(0, 50),
  };
}

/**
 * Record Daily & Period Seat Inspection (สุ่มตรวจที่นั่งประจำวัน/รอบ)
 * บันทึกว่านิสิตอยู่ที่นั่ง หรือ ที่นั่งว่าง (สแกนเข้าแต่แอบออกไปข้างนอก)
 */
export async function recordDailySeatInspection(params: {
  eventId: string;
  dayKey: string; // e.g. 'day_1'
  periodKey: 'p1' | 'p2' | 'p3' | 'p4';
  syncAttendance?: boolean; // true = โหมดเช็คชื่อแทน QR (นั่งอยู่ -> PRESENT, ที่นั่งว่าง -> ABSENT)
  records: Array<{
    registrationId?: string;
    studentCode?: string;
    seatNumber?: string;
    dayKey?: string;
    periodKey?: 'p1' | 'p2' | 'p3' | 'p4';
    syncAttendance?: boolean;
    seatOccupied: boolean | null; // true = อยู่ที่นั่ง, false = ที่นั่งว่าง (สแกนแต่ไม่อยู่), null = ล้างค่า
  }>;
  recordedBy?: string;
}): Promise<{
  success: boolean;
  updatedCount: number;
  emptySeatCount: number;
  updatedRegistrations?: EventRegistration[];
  error?: string;
}> {
  const { eventId, dayKey, periodKey, syncAttendance = false, records, recordedBy } = params;
  if (!eventId || !dayKey || !periodKey || !Array.isArray(records)) {
    throw new Error('ข้อมูลไม่ครบถ้วน (ต้องการ eventId, dayKey, periodKey, records)');
  }

  const buildLookupMaps = (list: EventRegistration[]) => {
    const evRegs = list.filter((r) => r.eventId === eventId);
    const idMap = new Map<string, EventRegistration>();
    const codeMap = new Map<string, EventRegistration>();
    const seatMap = new Map<string, EventRegistration>();

    evRegs.forEach((r) => {
      if (r.id) idMap.set(String(r.id).trim().toLowerCase(), r);
      if (r.studentCode) codeMap.set(String(r.studentCode).trim().toLowerCase(), r);
      if (r.groupSpecificCode) codeMap.set(String(r.groupSpecificCode).trim().toLowerCase(), r);
      if (r.seatNumber) seatMap.set(String(r.seatNumber).trim().toUpperCase(), r);
    });
    return { evRegs, idMap, codeMap, seatMap };
  };

  const findTarget = (
    item: (typeof records)[number],
    maps: ReturnType<typeof buildLookupMaps>
  ): EventRegistration | null => {
    let target = item.registrationId
      ? maps.idMap.get(item.registrationId.trim().toLowerCase()) || null
      : null;
    if (!target && item.studentCode) {
      target = maps.codeMap.get(item.studentCode.trim().toLowerCase()) || null;
    }
    if (!target && item.seatNumber) {
      target = maps.seatMap.get(item.seatNumber.trim().toUpperCase()) || null;
    }
    return target;
  };

  // Fast path: read local JSON first to avoid 2-4s full Google Sheets hydration on every batch
  let localList: EventRegistration[] = readLocalJson<EventRegistration[]>('event_registrations.json', []);
  let lookup = buildLookupMaps(localList);

  const missingInLocal =
    lookup.evRegs.length === 0 ||
    (records.length > 0 && records.some((item) => !findTarget(item, lookup)));

  if (missingInLocal) {
    localList = await loadAndHydrateRegistrations();
    lookup = buildLookupMaps(localList);
  }

  if (lookup.evRegs.length === 0) {
    return { success: true, updatedCount: 0, emptySeatCount: 0, updatedRegistrations: [] };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const inspectorName = recordedBy || 'STAFF_INSPECTION';
  const updatedById = new Map<string, EventRegistration>();
  let emptySeatCount = 0;

  for (const item of records) {
    const target = findTarget(item, lookup);
    if (!target) continue;

    const itemDayKey = item.dayKey || dayKey;
    const itemPeriodKey = item.periodKey || periodKey;
    const shouldSyncAttendance = Boolean(item.syncAttendance ?? syncAttendance);

    if (!target.dailyAttendance) target.dailyAttendance = {};
    if (!target.dailyAttendance[itemDayKey]) target.dailyAttendance[itemDayKey] = {};
    const existingPeriod = { ...(target.dailyAttendance[itemDayKey][itemPeriodKey] || { status: 'UNCHECKED' }) };
    const isSeatMapRecorded = String(existingPeriod.recordedBy || '').startsWith('SEAT_MAP');
    const hasGenuineQrScan = Boolean(
      !isSeatMapRecorded &&
        (existingPeriod.checkInTime ||
          existingPeriod.status === 'PRESENT' ||
          existingPeriod.status === 'LATE')
    );

    if (item.seatOccupied === null) {
      delete existingPeriod.seatOccupied;
      delete existingPeriod.seatCheckedAt;
      delete existingPeriod.seatCheckedBy;

      if (shouldSyncAttendance && (isSeatMapRecorded || existingPeriod.status === 'ABSENT')) {
        existingPeriod.status = 'UNCHECKED';
        delete existingPeriod.checkInTime;
        delete existingPeriod.recordedBy;
      }
    } else {
      existingPeriod.seatOccupied = item.seatOccupied;
      existingPeriod.seatCheckedAt = nowIso;
      existingPeriod.seatCheckedBy = inspectorName;
      if (item.seatOccupied === false) {
        emptySeatCount++;
      }

      if (shouldSyncAttendance) {
        if (item.seatOccupied === true) {
          existingPeriod.status = existingPeriod.status === 'LATE' ? 'LATE' : 'PRESENT';
          if (!existingPeriod.checkInTime) {
            existingPeriod.checkInTime = nowTime;
          }
          if (!hasGenuineQrScan) {
            existingPeriod.recordedBy = `SEAT_MAP:${inspectorName}`;
          }
          target.status = 'ATTENDED';
          target.attendedAt = target.attendedAt || nowIso;
        } else if (item.seatOccupied === false && !hasGenuineQrScan) {
          // If student never scanned QR at the door, mark ABSENT for this period cleanly
          existingPeriod.status = 'ABSENT';
          delete existingPeriod.checkInTime;
          existingPeriod.recordedBy = `SEAT_MAP:${inspectorName}`;
        }
      }
    }

    target.dailyAttendance[itemDayKey][itemPeriodKey] = existingPeriod;

    // Recalculate attendedDays when syncing attendance from seat map
    if (shouldSyncAttendance) {
      const dayNum = parseInt(itemDayKey.replace(/\D/g, ''), 10);
      if (!isNaN(dayNum) && dayNum > 0) {
        const dayData = target.dailyAttendance[itemDayKey];
        const presentPeriods = ['p1', 'p2', 'p3', 'p4'].filter(
          (p) => dayData[p] && (dayData[p].status === 'PRESENT' || dayData[p].status === 'LATE')
        ).length;
        const attendedSet = new Set<number>(
          Array.isArray(target.attendedDays) ? target.attendedDays : []
        );
        if (presentPeriods >= 3) {
          attendedSet.add(dayNum);
        } else {
          attendedSet.delete(dayNum);
        }
        target.attendedDays = Array.from(attendedSet).sort((a, b) => a - b);
      }
    }

    target.updatedAt = nowIso;
    updatedById.set(target.id, target);
  }

  const updatedList = Array.from(updatedById.values());

  if (updatedList.length > 0) {
    writeLocalJson('event_registrations.json', localList);
    try {
      await syncUpdatedRegistrationsToSheets(updatedList, {
        columnsOnly: 'ATTENDANCE_AND_META',
      });
    } catch (e) {
      console.warn('Could not sync seat inspection to sheets:', e);
    }
    invalidatePublicSeatingCache(eventId);
  }

  return {
    success: true,
    updatedCount: updatedList.length,
    emptySeatCount,
    updatedRegistrations: updatedList,
  };
}
