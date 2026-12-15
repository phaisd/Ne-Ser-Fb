'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { EventRegistration } from '@/types/event';
import { getErrorMessage } from '@/lib/utils/error';
import type { InspectionPeriodKey } from './types';

export type QuickInspectBrush = 'INSPECT_DETAIL' | 'MARK_EMPTY' | 'MARK_PRESENT' | 'CLEAR';

export interface SeatInspectionTarget {
  registrationId?: string;
  studentCode?: string;
  seatNumber?: string;
}

export interface PendingSeatInspectionItem {
  key: string;
  dayKey: string;
  periodKey: InspectionPeriodKey;
  registrationId?: string;
  studentCode?: string;
  seatNumber?: string;
  seatOccupied: boolean | null;
  syncAttendance?: boolean;
  version: number;
  queuedAt: number;
}

export interface ConfirmedSeatInspectionOverride {
  dayKey: string;
  periodKey: InspectionPeriodKey;
  registrationId?: string;
  studentCode?: string;
  seatNumber?: string;
  seatOccupied: boolean | null;
  syncAttendance?: boolean;
}

export const AUTO_SAVE_DEBOUNCE_MS = 4000;
export const AUTO_FLUSH_BATCH_THRESHOLD = 15;
const STORAGE_KEY_PREFIX = 'vipassana_seat_inspect_queue_v1_';

export function buildInspectionQueueKey(
  dayKey: string,
  periodKey: InspectionPeriodKey,
  target: SeatInspectionTarget
): string {
  const idPart = (
    target.registrationId ||
    target.studentCode ||
    target.seatNumber ||
    ''
  )
    .trim()
    .toLowerCase();
  return `${dayKey}::${periodKey}::${idPart}`;
}

export function applyInspectionOverrides(
  registrations: EventRegistration[],
  confirmedMap: Record<string, ConfirmedSeatInspectionOverride>,
  pendingMap: Record<string, PendingSeatInspectionItem>
): EventRegistration[] {
  const confirmedEntries = Object.values(confirmedMap);
  const pendingEntries = Object.values(pendingMap);
  if (confirmedEntries.length === 0 && pendingEntries.length === 0) {
    return registrations;
  }

  // Group overrides by normalized registrationId / studentCode / seatNumber
  type OverrideEntry = {
    dayKey: string;
    periodKey: InspectionPeriodKey;
    seatOccupied: boolean | null;
    syncAttendance?: boolean;
  };
  const byRegId = new Map<string, OverrideEntry[]>();
  const byCode = new Map<string, OverrideEntry[]>();
  const bySeat = new Map<string, OverrideEntry[]>();

  const pushOverride = (
    item: ConfirmedSeatInspectionOverride | PendingSeatInspectionItem
  ) => {
    const entry: OverrideEntry = {
      dayKey: item.dayKey,
      periodKey: item.periodKey,
      seatOccupied: item.seatOccupied,
      syncAttendance: item.syncAttendance,
    };
    if (item.registrationId) {
      const k = item.registrationId.trim().toLowerCase();
      const arr = byRegId.get(k) || [];
      arr.push(entry);
      byRegId.set(k, arr);
    } else if (item.studentCode) {
      const k = item.studentCode.trim().toLowerCase();
      const arr = byCode.get(k) || [];
      arr.push(entry);
      byCode.set(k, arr);
    } else if (item.seatNumber) {
      const k = item.seatNumber.trim().toUpperCase();
      const arr = bySeat.get(k) || [];
      arr.push(entry);
      bySeat.set(k, arr);
    }
  };

  // Apply confirmed first, then pending on top so pending always wins
  confirmedEntries.forEach(pushOverride);
  pendingEntries.forEach(pushOverride);

  return registrations.map((reg) => {
    const idKey = (reg.id || '').trim().toLowerCase();
    const codeKey = (reg.studentCode || '').trim().toLowerCase();
    const seatKey = (reg.seatNumber || '').trim().toUpperCase();

    const matched: OverrideEntry[] = [
      ...(idKey ? byRegId.get(idKey) || [] : []),
      ...(codeKey ? byCode.get(codeKey) || [] : []),
      ...(seatKey ? bySeat.get(seatKey) || [] : []),
    ];

    if (matched.length === 0) return reg;

    const nextDaily: NonNullable<EventRegistration['dailyAttendance']> = {
      ...(reg.dailyAttendance || {}),
    };

    for (const ov of matched) {
      const existingDay = { ...(nextDaily[ov.dayKey] || {}) };
      const existingPeriod = {
        ...(existingDay[ov.periodKey] || { status: 'UNCHECKED' }),
      };
      const isSeatMapRecorded = String(existingPeriod.recordedBy || '').startsWith('SEAT_MAP');
      const hasGenuineQrScan = Boolean(
        !isSeatMapRecorded &&
          (existingPeriod.checkInTime ||
            existingPeriod.status === 'PRESENT' ||
            existingPeriod.status === 'LATE')
      );

      if (ov.seatOccupied === null) {
        delete existingPeriod.seatOccupied;
        delete existingPeriod.seatCheckedAt;
        delete existingPeriod.seatCheckedBy;
        if (ov.syncAttendance && (isSeatMapRecorded || existingPeriod.status === 'ABSENT')) {
          existingPeriod.status = 'UNCHECKED';
          delete existingPeriod.checkInTime;
          delete existingPeriod.recordedBy;
        }
      } else {
        existingPeriod.seatOccupied = ov.seatOccupied;
        if (ov.syncAttendance) {
          if (ov.seatOccupied === true) {
            existingPeriod.status = existingPeriod.status === 'LATE' ? 'LATE' : 'PRESENT';
            if (!existingPeriod.checkInTime) {
              const now = new Date();
              existingPeriod.checkInTime = `${String(now.getHours()).padStart(2, '0')}:${String(
                now.getMinutes()
              ).padStart(2, '0')}`;
            }
            if (!hasGenuineQrScan) {
              existingPeriod.recordedBy = 'SEAT_MAP';
            }
          } else if (ov.seatOccupied === false && !hasGenuineQrScan) {
            existingPeriod.status = 'ABSENT';
            delete existingPeriod.checkInTime;
            existingPeriod.recordedBy = 'SEAT_MAP';
          }
        }
      }

      existingDay[ov.periodKey] = existingPeriod;
      nextDaily[ov.dayKey] = existingDay;
    }

    return {
      ...reg,
      dailyAttendance: nextDaily,
    };
  });
}

function readStoredQueue(eventId: string): Record<string, PendingSeatInspectionItem> {
  if (typeof window === 'undefined' || !eventId) return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${eventId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, PendingSeatInspectionItem>;
  } catch {
    return {};
  }
}

function writeStoredQueue(
  eventId: string,
  map: Record<string, PendingSeatInspectionItem>
): void {
  if (typeof window === 'undefined' || !eventId) return;
  try {
    const key = `${STORAGE_KEY_PREFIX}${eventId}`;
    if (Object.keys(map).length === 0) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface UseSeatInspectionQueueOptions {
  eventId: string;
  onPatchRegistrations?: (updatedRegs: EventRegistration[]) => void;
}

export function useSeatInspectionQueue({
  eventId,
  onPatchRegistrations,
}: UseSeatInspectionQueueOptions) {
  const [pendingMap, setPendingMap] = useState<Record<string, PendingSeatInspectionItem>>(() =>
    readStoredQueue(eventId)
  );
  const [confirmedMap, setConfirmedMap] = useState<
    Record<string, ConfirmedSeatInspectionOverride>
  >({});
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSavedSummary, setLastSavedSummary] = useState<{
    count: number;
    savedAt: number;
  } | null>(null);
  const [autoSaveCountdownSec, setAutoSaveCountdownSec] = useState<number | null>(null);

  const pendingMapRef = useRef<Record<string, PendingSeatInspectionItem>>(pendingMap);
  const isSyncingRef = useRef(false);
  const needsAnotherFlushRef = useRef(false);
  const versionCounterRef = useRef(1);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const savedBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPatchRef = useRef(onPatchRegistrations);
  const flushFnRef = useRef<((options?: { keepalive?: boolean }) => Promise<boolean>) | null>(
    null
  );

  // Keep refs synchronized outside render (React 19 react-hooks/refs compliant)
  useEffect(() => {
    pendingMapRef.current = pendingMap;
  }, [pendingMap]);

  useEffect(() => {
    onPatchRef.current = onPatchRegistrations;
  }, [onPatchRegistrations]);

  // Persist pending queue to localStorage whenever it changes
  useEffect(() => {
    writeStoredQueue(eventId, pendingMap);
  }, [eventId, pendingMap]);

  const clearAutoSaveTimers = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setAutoSaveCountdownSec(null);
  }, []);

  const flushQueueNow = useCallback(
    async (options?: { keepalive?: boolean }): Promise<boolean> => {
      const currentPending = pendingMapRef.current;
      const batch = Object.values(currentPending);
      if (batch.length === 0) {
        clearAutoSaveTimers();
        return true;
      }

      if (isSyncingRef.current) {
        needsAnotherFlushRef.current = true;
        return false;
      }

      clearAutoSaveTimers();
      isSyncingRef.current = true;
      setIsSyncing(true);
      setSyncError(null);

      const flushedVersions = new Map<string, number>();
      batch.forEach((item) => flushedVersions.set(item.key, item.version));

      try {
        const res = await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: Boolean(options?.keepalive),
          body: JSON.stringify({
            action: 'record_daily_seat_inspection',
            eventId,
            dayKey: batch[0].dayKey,
            periodKey: batch[0].periodKey,
            records: batch.map((item) => ({
              registrationId: item.registrationId,
              studentCode: item.studentCode,
              seatNumber: item.seatNumber,
              dayKey: item.dayKey,
              periodKey: item.periodKey,
              syncAttendance: Boolean(item.syncAttendance),
              seatOccupied: item.seatOccupied,
            })),
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'บันทึกไม่สำเร็จ');
        }

        // Remove only items whose version matches what we just flushed
        // (preserves any newer taps made while this batch was in flight)
        setPendingMap((prev) => {
          const next: Record<string, PendingSeatInspectionItem> = {};
          for (const [k, item] of Object.entries(prev)) {
            const sentVersion = flushedVersions.get(k);
            if (sentVersion === undefined || item.version > sentVersion) {
              next[k] = item;
            }
          }
          pendingMapRef.current = next;
          return next;
        });

        // Keep confirmed optimistic state locally so UI never flickers
        setConfirmedMap((prev) => {
          const next = { ...prev };
          for (const item of batch) {
            next[item.key] = {
              dayKey: item.dayKey,
              periodKey: item.periodKey,
              registrationId: item.registrationId,
              studentCode: item.studentCode,
              seatNumber: item.seatNumber,
              seatOccupied: item.seatOccupied,
              syncAttendance: item.syncAttendance,
            };
          }
          return next;
        });

        // Patch parent registrations list in-place (zero extra GET requests!)
        const updatedRegs = data?.data?.updatedRegistrations;
        if (Array.isArray(updatedRegs) && updatedRegs.length > 0 && onPatchRef.current) {
          onPatchRef.current(updatedRegs);
        }

        setLastSavedSummary({ count: batch.length, savedAt: Date.now() });
        if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
        savedBadgeTimerRef.current = setTimeout(() => {
          setLastSavedSummary(null);
        }, 3500);

        return true;
      } catch (err: unknown) {
        setSyncError(getErrorMessage(err) || 'เชื่อมต่อไม่ได้ — เก็บคิวไว้ในเครื่องแล้ว');
        return false;
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);

        const remainingCount = Object.keys(pendingMapRef.current).length;
        if (needsAnotherFlushRef.current && remainingCount > 0) {
          needsAnotherFlushRef.current = false;
          // Flush newly arrived items right away
          setTimeout(() => {
            if (flushFnRef.current) {
              void flushFnRef.current();
            }
          }, 150);
        }
      }
    },
    [clearAutoSaveTimers, eventId]
  );

  useEffect(() => {
    flushFnRef.current = flushQueueNow;
  }, [flushQueueNow]);

  const scheduleAutoSave = useCallback(() => {
    clearAutoSaveTimers();
    const targetTime = Date.now() + AUTO_SAVE_DEBOUNCE_MS;
    setAutoSaveCountdownSec(Math.ceil(AUTO_SAVE_DEBOUNCE_MS / 1000));

    countdownIntervalRef.current = setInterval(() => {
      const remainingMs = targetTime - Date.now();
      if (remainingMs <= 0) {
        setAutoSaveCountdownSec(null);
      } else {
        setAutoSaveCountdownSec(Math.ceil(remainingMs / 1000));
      }
    }, 500);

    autoSaveTimerRef.current = setTimeout(() => {
      void flushQueueNow();
    }, AUTO_SAVE_DEBOUNCE_MS);
  }, [clearAutoSaveTimers, flushQueueNow]);

  const enqueueInspection = useCallback(
    (
      target: SeatInspectionTarget,
      dayKey: string,
      periodKey: InspectionPeriodKey,
      seatOccupied: boolean | null,
      syncAttendance = false
    ) => {
      const key = buildInspectionQueueKey(dayKey, periodKey, target);
      versionCounterRef.current += 1;
      const item: PendingSeatInspectionItem = {
        key,
        dayKey,
        periodKey,
        registrationId: target.registrationId,
        studentCode: target.studentCode,
        seatNumber: target.seatNumber,
        seatOccupied,
        syncAttendance,
        version: versionCounterRef.current,
        queuedAt: Date.now(),
      };

      const nextPending = {
        ...pendingMapRef.current,
        [key]: item,
      };
      pendingMapRef.current = nextPending;
      setPendingMap(nextPending);
      setSyncError(null);

      if (Object.keys(nextPending).length >= AUTO_FLUSH_BATCH_THRESHOLD) {
        void flushQueueNow();
      } else {
        scheduleAutoSave();
      }
    },
    [flushQueueNow, scheduleAutoSave]
  );

  const recordConfirmedBatch = useCallback(
    (items: ConfirmedSeatInspectionOverride[]) => {
      if (items.length === 0) return;
      setConfirmedMap((prev) => {
        const next = { ...prev };
        for (const item of items) {
          const key = buildInspectionQueueKey(item.dayKey, item.periodKey, item);
          next[key] = item;
        }
        return next;
      });
    },
    []
  );

  const discardPendingQueue = useCallback(() => {
    clearAutoSaveTimers();
    pendingMapRef.current = {};
    setPendingMap({});
    setSyncError(null);
  }, [clearAutoSaveTimers]);

  // Auto-retry when mobile browser comes back online
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      if (Object.keys(pendingMapRef.current).length > 0 && !isSyncingRef.current) {
        void flushQueueNow();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [flushQueueNow]);

  // If restored queue had unsent items on mount, schedule an auto-save shortly
  useEffect(() => {
    if (Object.keys(pendingMapRef.current).length > 0) {
      scheduleAutoSave();
    }
    return () => {
      clearAutoSaveTimers();
      if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const pendingCount = useMemo(() => Object.keys(pendingMap).length, [pendingMap]);

  const getPendingSeatsForPeriod = useCallback(
    (dayKey: string, periodKey: InspectionPeriodKey): Set<string> => {
      const set = new Set<string>();
      for (const item of Object.values(pendingMap)) {
        if (item.dayKey === dayKey && item.periodKey === periodKey && item.seatNumber) {
          set.add(item.seatNumber.trim().toUpperCase());
        }
      }
      return set;
    },
    [pendingMap]
  );

  return {
    pendingMap,
    confirmedMap,
    pendingCount,
    isSyncing,
    syncError,
    lastSavedSummary,
    autoSaveCountdownSec,
    enqueueInspection,
    flushQueueNow,
    discardPendingQueue,
    recordConfirmedBatch,
    getPendingSeatsForPeriod,
  };
}
