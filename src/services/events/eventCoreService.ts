import { StudentEvent, MeditationConfig, EventRegistration } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from '../storageHelper';

// ----------------- EVENTS CORE CRUD -----------------

const EVENTS_CACHE_TTL_MS = 30_000;
let eventsCache: { data: StudentEvent[]; expiresAt: number } | null = null;
let lastGoodSheetEvents: StudentEvent[] | null = null;

function isTestEnv(): boolean {
  return Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
}

export function invalidateEventsCache(): void {
  eventsCache = null;
}

export async function getEvents(options?: { forceRefresh?: boolean }): Promise<StudentEvent[]> {
  const useCache = !isTestEnv() && !options?.forceRefresh;
  if (useCache && eventsCache && eventsCache.expiresAt > Date.now()) {
    return eventsCache.data;
  }

  const raw = readLocalJson<StudentEvent[]>('events.json', []);
  const localMap = new Map<string, StudentEvent>();
  raw.forEach((e) => localMap.set(e.id, e));

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('Events!A2:Z');
      if (rows && rows.length > 0) {
        const seenInSheets = new Set<string>();
        const sheetEvents: StudentEvent[] = [];

        for (const r of rows) {
          const id = r[0] || '';
          if (!id) continue;
          seenInSheets.add(id);

          const local: Partial<StudentEvent> = localMap.get(id) || {};
          let sheetMeditationConfig: MeditationConfig | null = null;
          if (r[15]) {
            try {
              sheetMeditationConfig = typeof r[15] === 'string' ? JSON.parse(r[15]) : r[15];
            } catch {
              // ignore parse error
            }
          }

          // Safely merge meditationConfig so groupAssignments is preserved from whichever source has it
          const localMed = local.meditationConfig || {};
          const remoteMed = sheetMeditationConfig || {};
          const localAssignments = localMed.groupAssignments || {};
          const remoteAssignments = remoteMed.groupAssignments || {};

          const mergedAssignments = {
            ...localAssignments,
            ...remoteAssignments,
          };

          const meditationConfig = {
            ...localMed,
            ...remoteMed,
            groupAssignments:
              Object.keys(mergedAssignments).length > 0
                ? mergedAssignments
                : remoteMed.groupAssignments || localMed.groupAssignments || {},
            specialSessions:
              Array.isArray(remoteMed.specialSessions) && remoteMed.specialSessions.length > 0
                ? remoteMed.specialSessions
                : localMed.specialSessions,
            evaluationCriteria:
              remoteMed.evaluationCriteria ?? localMed.evaluationCriteria,
          };

          let seatingConfig = local.seatingConfig || meditationConfig?.seatingConfig;
          if (r[16]) {
            try {
              const parsed = typeof r[16] === 'string' ? JSON.parse(r[16]) : r[16];
              if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
                seatingConfig = parsed;
              }
            } catch {
              // fallback
            }
          }

          const remoteMeta = remoteMed.eventMeta || {};
          const localMeta = localMed.eventMeta || {};
          const mergedEventMeta = { ...localMeta, ...remoteMeta };

          sheetEvents.push({
            ...local,
            id,
            title: r[1] || local.title || '',
            description: mergedEventMeta.description ?? local.description ?? '',
            eventType: r[2] || local.eventType || 'SPECIAL',
            startDate: r[3] || local.startDate || '',
            endDate: r[4] || local.endDate || '',
            eventTime: r[5] || local.eventTime || '08:30 - 16:30 น.',
            location: r[6] || local.location || '',
            academicYear: r[7] || local.academicYear || '2569',
            semester: r[8] ? parseInt(r[8], 10) : (local.semester || 1),
            maxParticipants: r[9] ? parseInt(r[9], 10) : (local.maxParticipants || 100),
            activityHours:
              mergedEventMeta.activityHours !== undefined
                ? Number(mergedEventMeta.activityHours)
                : local.activityHours || 3,
            status: r[10] || local.status || 'ACTIVE',
            targetDegree: r[11] || local.targetDegree || 'ALL',
            targetProgram: r[12] || local.targetProgram || 'ALL',
            targetYearLevels: mergedEventMeta.targetYearLevels ?? local.targetYearLevels,
            coordinatorName: r[13] || local.coordinatorName || '',
            coordinatorTitle: mergedEventMeta.coordinatorTitle ?? local.coordinatorTitle,
            coordinatorPhone: mergedEventMeta.coordinatorPhone ?? local.coordinatorPhone,
            coordinatorEmail: mergedEventMeta.coordinatorEmail ?? local.coordinatorEmail,
            showCoordinator:
              r[14] !== undefined
                ? String(r[14]).toUpperCase() === 'TRUE'
                : local.showCoordinator !== false,
            durationFormat: mergedEventMeta.durationFormat ?? local.durationFormat,
            totalDays: mergedEventMeta.totalDays ?? local.totalDays,
            attendanceMode: mergedEventMeta.attendanceMode ?? local.attendanceMode,
            meditationDaysRequired:
              mergedEventMeta.meditationDaysRequired ?? local.meditationDaysRequired,
            meditationConfig,
            seatingConfig,
          });
        }

        // Include any local events that are NOT present in Google Sheets yet (e.g. newly created events)
        for (const localEvent of raw) {
          if (localEvent.id && !seenInSheets.has(localEvent.id)) {
            sheetEvents.push(localEvent);
            // Auto-append missing event to Google Sheets to ensure persistence
            try {
              const rowValues = [
                localEvent.id,
                localEvent.title || '',
                localEvent.eventType || 'SPECIAL',
                localEvent.startDate || '',
                localEvent.endDate || '',
                localEvent.eventTime || '08:30 - 16:30 น.',
                localEvent.location || '',
                localEvent.academicYear || '2569',
                localEvent.semester || 1,
                localEvent.maxParticipants || 100,
                localEvent.status || 'ACTIVE',
                localEvent.targetDegree || 'ALL',
                localEvent.targetProgram || 'ALL',
                localEvent.coordinatorName || '',
                localEvent.showCoordinator !== false ? 'TRUE' : 'FALSE',
                JSON.stringify(localEvent.meditationConfig || {}),
                JSON.stringify(localEvent.seatingConfig || {}),
              ];
              await gClient.appendValues('Events!A:Q', [rowValues]);
            } catch (appendErr) {
              console.warn('Failed to auto-append missing event to Google Sheets:', appendErr);
            }
          }
        }

        // Cache merged list locally & in memory
        writeLocalJson('events.json', sheetEvents);
        if (!isTestEnv()) {
          lastGoodSheetEvents = sheetEvents;
          eventsCache = { data: sheetEvents, expiresAt: Date.now() + EVENTS_CACHE_TTL_MS };
        }
        return sheetEvents;
      }
    } catch (err) {
      console.warn('Google Sheets read error for Events, falling back to cached/local data:', err);
      // Prefer last-known-good live Google Sheets snapshot over stale bundled local JSON (e.g. during 429 rate limits)
      if (!isTestEnv() && lastGoodSheetEvents && lastGoodSheetEvents.length > 0) {
        return lastGoodSheetEvents;
      }
    }
  }

  return raw.map((e) => ({
    id: e.id,
    title: e.title || '',
    description: e.description || '',
    eventType: e.eventType || 'SPECIAL',
    startDate: e.startDate ? String(e.startDate).substring(0, 10) : '',
    endDate: e.endDate ? String(e.endDate).substring(0, 10) : '',
    eventTime: e.eventTime || '08:30 - 16:30 น.',
    location: e.location || 'คณะพุทธศาสตร์ มจร',
    academicYear: e.academicYear || '2569',
    semester: e.semester || 1,
    maxParticipants: e.maxParticipants || e.capacity || 100,
    activityHours: e.activityHours || 3,
    status: e.status || (e.isActive !== false ? 'ACTIVE' : 'COMPLETED'),
    isActive: e.isActive !== false,
    targetDegree: e.targetDegree || 'ALL',
    targetProgram: e.targetProgram || 'ALL',
    targetMajors: e.targetMajors || [],
    targetYearLevels: e.targetYearLevels || [1, 2, 3, 4],
    coordinatorName: e.coordinatorName || '',
    coordinatorTitle: e.coordinatorTitle || 'ผู้รับผิดชอบโครงการ คณะพุทธศาสตร์',
    coordinatorPhone: e.coordinatorPhone || '',
    coordinatorEmail: e.coordinatorEmail || '',
    showCoordinator: e.showCoordinator !== false,
    meditationConfig: e.meditationConfig || {},
    seatingConfig: e.seatingConfig,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  }));
}

export async function createEvent(data: Partial<StudentEvent>): Promise<StudentEvent> {
  const localList = readLocalJson<StudentEvent[]>('events.json', []);
  const newEvent: StudentEvent = {
    id: data.id || 'evt-' + Date.now(),
    title: data.title || 'โครงการใหม่',
    description: data.description || '',
    eventType: data.eventType || 'SPECIAL',
    startDate: data.startDate || new Date().toISOString().substring(0, 10),
    endDate: data.endDate || new Date().toISOString().substring(0, 10),
    eventTime: data.eventTime || '08:30 - 16:30 น.',
    location: data.location || 'คณะพุทธศาสตร์ มจร',
    academicYear: data.academicYear || '2569',
    semester: data.semester || 1,
    maxParticipants: data.maxParticipants || 100,
    activityHours: data.activityHours || 3,
    status: data.status || 'ACTIVE',
    isActive: true,
    targetDegree: data.targetDegree || 'ALL',
    targetProgram: data.targetProgram || 'ALL',
    targetMajors: data.targetMajors || [],
    targetYearLevels: data.targetYearLevels || [1, 2, 3, 4],
    coordinatorName: data.coordinatorName || '',
    coordinatorTitle: data.coordinatorTitle || 'ผู้รับผิดชอบโครงการ',
    coordinatorPhone: data.coordinatorPhone || '',
    coordinatorEmail: data.coordinatorEmail || '',
    showCoordinator: data.showCoordinator !== false,
    durationFormat: data.durationFormat || 'SINGLE_DAY',
    totalDays: data.totalDays || 1,
    attendanceMode: data.attendanceMode || 'SINGLE_SCAN',
    meditationDaysRequired: data.meditationDaysRequired || 10,
    meditationConfig: data.meditationConfig || {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  localList.unshift(newEvent);
  writeLocalJson('events.json', localList);
  invalidateEventsCache();

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      await gClient.appendValues('Events!A:Q', [[
        newEvent.id,
        newEvent.title,
        newEvent.eventType,
        newEvent.startDate,
        newEvent.endDate,
        newEvent.eventTime,
        newEvent.location,
        newEvent.academicYear,
        newEvent.semester,
        newEvent.maxParticipants,
        newEvent.status,
        newEvent.targetDegree,
        newEvent.targetProgram,
        newEvent.coordinatorName,
        newEvent.showCoordinator ? 'TRUE' : 'FALSE',
        JSON.stringify({
          ...(newEvent.meditationConfig || {}),
          eventMeta: {
            activityHours: newEvent.activityHours,
            description: newEvent.description,
            durationFormat: newEvent.durationFormat,
            totalDays: newEvent.totalDays,
            attendanceMode: newEvent.attendanceMode,
            meditationDaysRequired: newEvent.meditationDaysRequired,
            coordinatorTitle: newEvent.coordinatorTitle,
            coordinatorPhone: newEvent.coordinatorPhone,
            coordinatorEmail: newEvent.coordinatorEmail,
            targetYearLevels: newEvent.targetYearLevels,
          },
        }),
        JSON.stringify(newEvent.seatingConfig || {}),
      ]]);
    } catch (err) {
      console.warn('Google Sheets append failed for Events:', err);
    }
  }

  return newEvent;
}

export async function updateEvent(id: string, updates: Partial<StudentEvent>): Promise<StudentEvent | null> {
  const targetId = String(id || '').trim();
  if (!targetId) return null;

  const localList = readLocalJson<StudentEvent[]>('events.json', []);
  let idx = localList.findIndex((e) => String(e.id || '').trim() === targetId);

  if (idx === -1) {
    const allEvents = await getEvents();
    const found = allEvents.find((e) => String(e.id || '').trim() === targetId);
    if (found) {
      localList.push(found);
      idx = localList.length - 1;
    }
  }

  if (idx === -1) {
    const fallbackEvent: StudentEvent = {
      id: targetId,
      title: updates.title || 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน',
      description: updates.description || '',
      eventType: updates.eventType || 'SPECIAL',
      startDate: updates.startDate || new Date().toISOString().substring(0, 10),
      endDate: updates.endDate || new Date().toISOString().substring(0, 10),
      eventTime: updates.eventTime || '08:30 - 16:30 น.',
      location: updates.location || 'คณะพุทธศาสตร์ มจร',
      academicYear: updates.academicYear || '2569',
      semester: updates.semester || 1,
      maxParticipants: updates.maxParticipants || 100,
      activityHours: updates.activityHours || 3,
      status: updates.status || 'ACTIVE',
      isActive: true,
      targetDegree: updates.targetDegree || 'ALL',
      targetProgram: updates.targetProgram || 'ALL',
      targetMajors: updates.targetMajors || [],
      targetYearLevels: updates.targetYearLevels || [1, 2, 3, 4],
      coordinatorName: updates.coordinatorName || '',
      coordinatorTitle: updates.coordinatorTitle || 'ผู้รับผิดชอบโครงการ',
      coordinatorPhone: updates.coordinatorPhone || '',
      coordinatorEmail: updates.coordinatorEmail || '',
      showCoordinator: updates.showCoordinator !== false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...updates,
    };
    localList.unshift(fallbackEvent);
    idx = 0;
  }

  let updated: StudentEvent = {
    ...localList[idx],
    ...updates,
    id: targetId,
    updatedAt: new Date().toISOString(),
  };

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      // Always read the live Google Sheets row BEFORE writing so a stale bundled
      // data/events.json (e.g. on Vercel) can NEVER overwrite a newer seatingConfig/meditationConfig!
      const rows = await gClient.getValues('Events!A2:Q');
      let sheetRowIndex = -1;
      let liveRow: string[] | null = null;
      if (rows && rows.length > 0) {
        sheetRowIndex = rows.findIndex((r) => String(r[0] || '').trim() === targetId);
        if (sheetRowIndex !== -1) {
          liveRow = rows[sheetRowIndex];
        }
      }

      if (liveRow) {
        let liveMedConfig: MeditationConfig = {};
        if (liveRow[15]) {
          try {
            const parsedMed = typeof liveRow[15] === 'string' ? JSON.parse(liveRow[15]) : liveRow[15];
            if (parsedMed && typeof parsedMed === 'object') liveMedConfig = parsedMed;
          } catch {}
        }
        let liveSeatingConfig = liveMedConfig.seatingConfig;
        if (liveRow[16]) {
          try {
            const parsedSeat = typeof liveRow[16] === 'string' ? JSON.parse(liveRow[16]) : liveRow[16];
            if (parsedSeat && typeof parsedSeat === 'object' && Object.keys(parsedSeat).length > 0) {
              liveSeatingConfig = parsedSeat;
            }
          } catch {}
        }

        const mergedMeditationConfig: MeditationConfig = updates.meditationConfig
          ? {
              ...liveMedConfig,
              ...updates.meditationConfig,
              groupAssignments:
                updates.meditationConfig.groupAssignments ?? liveMedConfig.groupAssignments,
              specialSessions:
                updates.meditationConfig.specialSessions ?? liveMedConfig.specialSessions,
              evaluationCriteria:
                updates.meditationConfig.evaluationCriteria ?? liveMedConfig.evaluationCriteria,
            }
          : liveMedConfig;

        const liveEventMeta = liveMedConfig.eventMeta || {};
        const effectiveSeatingConfig =
          updates.seatingConfig !== undefined
            ? updates.seatingConfig
            : liveSeatingConfig || updated.seatingConfig;

        updated = {
          ...updated,
          title: updates.title ?? liveRow[1] ?? updated.title,
          description: updates.description ?? liveEventMeta.description ?? updated.description,
          eventType: updates.eventType ?? liveRow[2] ?? updated.eventType,
          startDate: updates.startDate ?? liveRow[3] ?? updated.startDate,
          endDate: updates.endDate ?? liveRow[4] ?? updated.endDate,
          eventTime: updates.eventTime ?? liveRow[5] ?? updated.eventTime,
          location: updates.location ?? liveRow[6] ?? updated.location,
          academicYear: updates.academicYear ?? liveRow[7] ?? updated.academicYear,
          semester:
            updates.semester !== undefined
              ? updates.semester
              : liveRow[8]
              ? parseInt(liveRow[8], 10)
              : updated.semester,
          maxParticipants:
            updates.maxParticipants !== undefined
              ? updates.maxParticipants
              : liveRow[9]
              ? parseInt(liveRow[9], 10)
              : updated.maxParticipants,
          activityHours:
            updates.activityHours !== undefined
              ? Number(updates.activityHours)
              : liveEventMeta.activityHours ?? updated.activityHours,
          status: updates.status ?? liveRow[10] ?? updated.status,
          targetDegree: updates.targetDegree ?? liveRow[11] ?? updated.targetDegree,
          targetProgram: updates.targetProgram ?? liveRow[12] ?? updated.targetProgram,
          targetYearLevels:
            updates.targetYearLevels ?? liveEventMeta.targetYearLevels ?? updated.targetYearLevels,
          coordinatorName: updates.coordinatorName ?? liveRow[13] ?? updated.coordinatorName,
          coordinatorTitle:
            updates.coordinatorTitle ?? liveEventMeta.coordinatorTitle ?? updated.coordinatorTitle,
          coordinatorPhone:
            updates.coordinatorPhone ?? liveEventMeta.coordinatorPhone ?? updated.coordinatorPhone,
          coordinatorEmail:
            updates.coordinatorEmail ?? liveEventMeta.coordinatorEmail ?? updated.coordinatorEmail,
          showCoordinator:
            updates.showCoordinator !== undefined
              ? updates.showCoordinator
              : liveRow[14] !== undefined
              ? String(liveRow[14]).toUpperCase() === 'TRUE'
              : updated.showCoordinator,
          durationFormat:
            updates.durationFormat ?? liveEventMeta.durationFormat ?? updated.durationFormat,
          totalDays: updates.totalDays ?? liveEventMeta.totalDays ?? updated.totalDays,
          attendanceMode:
            updates.attendanceMode ?? liveEventMeta.attendanceMode ?? updated.attendanceMode,
          meditationDaysRequired:
            updates.meditationDaysRequired ??
            liveEventMeta.meditationDaysRequired ??
            updated.meditationDaysRequired,
          meditationConfig: mergedMeditationConfig,
          seatingConfig: effectiveSeatingConfig,
        };
      }

      // Ensure seatingConfig & eventMeta (activityHours, totalDays, etc.) are safely persisted inside Col P
      const meditationConfigWithSeating = {
        ...(updated.meditationConfig || {}),
        seatingConfig: updated.seatingConfig || updated.meditationConfig?.seatingConfig,
        eventMeta: {
          ...(updated.meditationConfig?.eventMeta || {}),
          activityHours: updated.activityHours,
          description: updated.description,
          durationFormat: updated.durationFormat,
          totalDays: updated.totalDays,
          attendanceMode: updated.attendanceMode,
          meditationDaysRequired: updated.meditationDaysRequired,
          coordinatorTitle: updated.coordinatorTitle,
          coordinatorPhone: updated.coordinatorPhone,
          coordinatorEmail: updated.coordinatorEmail,
          targetYearLevels: updated.targetYearLevels,
        },
      };

      const rowValues = [
        updated.id,
        updated.title,
        updated.eventType,
        updated.startDate,
        updated.endDate,
        updated.eventTime,
        updated.location,
        updated.academicYear,
        updated.semester,
        updated.maxParticipants,
        updated.status,
        updated.targetDegree,
        updated.targetProgram,
        updated.coordinatorName,
        updated.showCoordinator ? 'TRUE' : 'FALSE',
        JSON.stringify(meditationConfigWithSeating),
        JSON.stringify(updated.seatingConfig || {}),
      ];

      if (sheetRowIndex !== -1) {
        const rowNum = sheetRowIndex + 2;
        await gClient.updateValues(`Events!A${rowNum}:Q${rowNum}`, [rowValues]);
      } else {
        await gClient.appendValues('Events!A:Q', [rowValues]);
      }
    } catch (err) {
      console.warn('Google Sheets update failed for Events:', err);
    }
  }

  localList[idx] = updated;
  writeLocalJson('events.json', localList);
  invalidateEventsCache();
  if (!isTestEnv() && lastGoodSheetEvents) {
    lastGoodSheetEvents = lastGoodSheetEvents.map((e) => (e.id === targetId ? updated : e));
  }

  return updated;
}

export async function deleteEvent(id: string): Promise<boolean> {
  const targetId = String(id || '').trim();
  if (!targetId) return false;

  const localList = readLocalJson<StudentEvent[]>('events.json', []);
  const nextList = localList.filter((e) => String(e.id || '').trim() !== targetId);
  localList.splice(0, localList.length, ...nextList);
  writeLocalJson('events.json', nextList);
  invalidateEventsCache();

  try {
    const rawRegs = readLocalJson<EventRegistration[]>('event_registrations.json', []);
    const nextRegs = rawRegs.filter((r) => String(r.eventId || '').trim() !== targetId);
    if (nextRegs.length !== rawRegs.length) {
      writeLocalJson('event_registrations.json', nextRegs);
    }
  } catch (err) {
    console.warn('Failed to clean up registrations for deleted event:', err);
  }

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('Events!A2:A');
      if (rows && rows.length > 0) {
        const rowsToDelete: number[] = [];
        rows.forEach((r, idx) => {
          if (String(r[0] || '').trim() === targetId) {
            rowsToDelete.push(idx + 1);
          }
        });

        if (rowsToDelete.length > 0) {
          await gClient.deleteRows('Events', rowsToDelete);
        }
      }
    } catch (err) {
      console.warn('Google Sheets delete event row error:', err);
    }

    try {
      const regRows = await gClient.getValues('EventRegistrations!A2:B');
      if (regRows && regRows.length > 0) {
        const regIndicesToDelete: number[] = [];
        regRows.forEach((r, idx) => {
          if (String(r[1] || '').trim() === targetId) {
            regIndicesToDelete.push(idx + 1);
          }
        });
        if (regIndicesToDelete.length > 0) {
          await gClient.deleteRows('EventRegistrations', regIndicesToDelete);
        }
      }
    } catch (err) {
      console.warn('Google Sheets delete event registrations error:', err);
    }
  }

  return true;
}
