'use client';

import { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import type { StudentEvent, EventRegistration, MeditationPeriodConfig } from '@/types/event';
import { playBeep, triggerHaptic } from '@/lib/utils/audio-feedback';
import { getAuthUser } from '@/lib/auth-client';
import jsQR from 'jsqr';
import {
  type PeriodKey,
  type ScannerSessionMode,
  type SpecialScanActionMode,
  type ScannerRecentItem,
  type BarcodeDetectorInstance,
  type ScannerFeedback,
  PERIOD_CONFIG,
  autoDetectPeriod,
} from './types';
import { resolveEventSpecialSessions } from '../specialSessionsHelpers';
import { computeEventTotalDays } from '../attendanceEvalHelpers';
import { computeCurrentEventDayNumber } from '../seat-map/types';

function extractCleanScanCode(rawCode: string): string {
  let clean = String(rawCode || '').trim();
  if (!clean) return '';

  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const parsed = JSON.parse(clean);
      clean = String(
        parsed.groupSpecificCode || parsed.studentCode || parsed.code || parsed.id || clean
      ).trim();
    } catch {}
  }

  if (/^https?:\/\//i.test(clean)) {
    try {
      const url = new URL(clean);
      const qCode =
        url.searchParams.get('code') ||
        url.searchParams.get('query') ||
        url.searchParams.get('studentCode');
      if (qCode) {
        clean = qCode.trim();
      }
    } catch {}
  }

  if (clean.includes(':')) {
    const parts = clean.split(':');
    clean = parts[parts.length - 1].trim();
  }

  return clean;
}

export interface UseVipassanaLiveScannerOptions {
  isOpen: boolean;
  event: StudentEvent;
  registrations: EventRegistration[];
  initialSpecialSessionId?: string | null;
  onCheckInRecorded?: () => void;
  pauseCameraDecode?: boolean;
}

export function useVipassanaLiveScanner({
  isOpen,
  event,
  registrations,
  initialSpecialSessionId,
  onCheckInRecorded,
  pauseCameraDecode = false,
}: UseVipassanaLiveScannerOptions) {
  const pauseCameraDecodeRef = useRef<boolean>(pauseCameraDecode);
  useEffect(() => {
    pauseCameraDecodeRef.current = pauseCameraDecode;
  }, [pauseCameraDecode]);
  const specialSessions = useMemo(() => resolveEventSpecialSessions(event), [event]);
  const [scannerMode, setScannerMode] = useState<ScannerSessionMode>(() =>
    initialSpecialSessionId ? 'SPECIAL_SESSION' : 'MEDITATION_4P'
  );
  const [selectedSpecialSessionId, setSelectedSpecialSessionId] = useState<string>(() =>
    initialSpecialSessionId || specialSessions[0]?.id || 'opening_day1'
  );
  const activeSpecialSession = useMemo(
    () => specialSessions.find((s) => s.id === selectedSpecialSessionId) || specialSessions[0],
    [specialSessions, selectedSpecialSessionId]
  );
  const [specialScanAction, setSpecialScanAction] = useState<SpecialScanActionMode>(() =>
    activeSpecialSession?.trackBadgePickup ? 'BOTH' : 'CHECKIN'
  );

  useEffect(() => {
    if (isOpen) {
      if (initialSpecialSessionId) {
        setScannerMode('SPECIAL_SESSION');
        setSelectedSpecialSessionId(initialSpecialSessionId);
        const found = specialSessions.find((s) => s.id === initialSpecialSessionId);
        setSpecialScanAction(found?.trackBadgePickup ? 'BOTH' : 'CHECKIN');
      } else {
        setScannerMode('MEDITATION_4P');
      }
    }
  }, [isOpen, initialSpecialSessionId, specialSessions]);

  const computeDefaultDayNumber = useCallback(() => {
    const totalDays = computeEventTotalDays(event.startDate, event.endDate, 12);
    return computeCurrentEventDayNumber(event.startDate, totalDays);
  }, [event.startDate, event.endDate]);

  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(() =>
    computeCurrentEventDayNumber(
      event.startDate,
      computeEventTotalDays(event.startDate, event.endDate, 12)
    )
  );
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>(autoDetectPeriod);
  const [statusMode, setStatusMode] = useState<'PRESENT' | 'LATE' | 'SICK'>('PRESENT');
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setSelectedDayNumber(computeDefaultDayNumber());
      setSelectedPeriod(autoDetectPeriod());
    }
  }, [isOpen, event.id, computeDefaultDayNumber]);

  // Policy & Late threshold configuration
  const [evalMode, setEvalMode] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [lateGraceMinutes, setLateGraceMinutes] = useState<number>(15);
  const [showConfigDrawer, setShowConfigDrawer] = useState<boolean>(false);
  // Keep 4-period / special session selector visible by default on both mobile & desktop
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState<boolean>(false);
  const [showAdvancedControls, setShowAdvancedControls] = useState<boolean>(false);
  // Lock Screen / Kiosk Mode (Enabled by default to prevent accidental exit when placing phone down)
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(true);
  const [periodPolicies, setPeriodPolicies] = useState<Record<PeriodKey, { startTime: string; endTime: string }>>(() => {
    const defaultPol: Record<PeriodKey, { startTime: string; endTime: string }> = {
      p1: { startTime: '04:30', endTime: '06:00' },
      p2: { startTime: '08:00', endTime: '11:00' },
      p3: { startTime: '13:00', endTime: '15:30' },
      p4: { startTime: '18:00', endTime: '21:30' },
    };
    if (event.meditationConfig?.periods && Array.isArray(event.meditationConfig.periods)) {
      event.meditationConfig.periods.forEach((p: MeditationPeriodConfig) => {
        if (p.id && p.time && p.time.includes('-')) {
          const parts = p.time.split('-');
          const s = parts[0].trim().replace('.', ':');
          const e = parts[1].trim().replace('.', ':');
          if (defaultPol[p.id as PeriodKey]) {
            defaultPol[p.id as PeriodKey] = { startTime: s, endTime: e };
          }
        }
      });
    }
    return defaultPol;
  });

  // Optimistic local state overlays so UI, stats, and checklist update in <0.1s without waiting for Google Sheets
  const [localAttendanceOverrides, setLocalAttendanceOverrides] = useState<
    Record<string, NonNullable<EventRegistration['dailyAttendance']>>
  >({});
  const [localSpecialOverrides, setLocalSpecialOverrides] = useState<
    Record<string, NonNullable<EventRegistration['specialSessions']>>
  >({});
  const hasRecordedCheckinRef = useRef<boolean>(false);

  // Deduplicate registrations to prevent inflated counts and merge optimistic overrides
  const uniqueRegistrations = useMemo(() => {
    const seen = new Set<string>();
    const list: EventRegistration[] = [];
    (registrations || []).forEach((r) => {
      const key = (r.studentCode || r.id).trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        const attOver = localAttendanceOverrides[r.id];
        const specOver = localSpecialOverrides[r.id];
        if (!attOver && !specOver) {
          list.push(r);
        } else {
          const mergedDaily: NonNullable<EventRegistration['dailyAttendance']> = {
            ...(r.dailyAttendance || {}),
          };
          if (attOver) {
            Object.keys(attOver).forEach((dKey) => {
              mergedDaily[dKey] = {
                ...(mergedDaily[dKey] || {}),
                ...(attOver[dKey] || {}),
              };
            });
          }
          list.push({
            ...r,
            dailyAttendance: mergedDaily,
            specialSessions: specOver
              ? { ...(r.specialSessions || {}), ...specOver }
              : r.specialSessions,
          });
        }
      }
    });
    return list;
  }, [registrations, localAttendanceOverrides, localSpecialOverrides]);

  // Fast O(1) lookup by studentCode, groupSpecificCode, or id
  const registrationLookup = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    uniqueRegistrations.forEach((r) => {
      if (r.studentCode) map.set(r.studentCode.trim().toLowerCase(), r);
      if (r.groupSpecificCode) map.set(r.groupSpecificCode.trim().toLowerCase(), r);
      if (r.id) map.set(r.id.trim().toLowerCase(), r);
    });
    return map;
  }, [uniqueRegistrations]);

  const flushRecordedCheckins = useCallback(() => {
    if (hasRecordedCheckinRef.current) {
      hasRecordedCheckinRef.current = false;
      if (onCheckInRecorded) onCheckInRecorded();
    }
  }, [onCheckInRecorded]);

  // Helper to detect International / English practitioner
  const isEnglishPractitioner = useCallback((r?: EventRegistration | null): boolean => {
    if (!r) return false;
    if (String(r.programType || '').toUpperCase() === 'ENGLISH') return true;
    if (r.groupSpecificCode && /^B\d*E/i.test(r.groupSpecificCode)) return true;
    const major = String(r.major || '').toLowerCase();
    if (
      major.includes('buddhist studies') ||
      major.includes('english') ||
      major.includes('international') ||
      major.includes('inter')
    ) {
      return true;
    }
    const name = String(r.studentName || '').trim();
    if (!/[\u0E00-\u0E7F]/.test(name) && /[a-zA-Z]/.test(name)) return true;
    return false;
  }, []);

  // Scanner states
  const [inputCode, setInputCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [kioskState, setKioskState] = useState<'READY' | 'SAVING' | 'SUCCESS_COOLDOWN' | 'ERROR_COOLDOWN'>('READY');
  const kioskStateRef = useRef<'READY' | 'SAVING' | 'SUCCESS_COOLDOWN' | 'ERROR_COOLDOWN'>('READY');
  const isSubmittingRef = useRef(false);
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    kioskStateRef.current = kioskState;
  }, [kioskState]);

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  const [recentScans, setRecentScans] = useState<
    Array<{
      id: string;
      studentCode: string;
      studentName: string;
      yearLevel?: number;
      major?: string;
      groupNumber?: number;
      vasa?: string | number;
      period: PeriodKey;
      time: string;
      status: 'PRESENT' | 'LATE' | 'SICK';
      isDuplicate?: boolean;
      scanCount?: number;
      isOverDuplicateLimit?: boolean;
    }>
  >([]);

  const [lastFeedback, setLastFeedback] = useState<ScannerFeedback | null>(null);

  // Camera states (auto-activate rear camera on mobile/tablet so scanning starts right away)
  const [isCameraActive, setIsCameraActive] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scanThrottleRef = useRef<number>(0);
  const lastScannedCodeRef = useRef<string>('');
  const lastScannedCodeTsRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsCameraActive(true);
    }
  }, [isOpen]);

  // Group Advisor (พระพี่เลี้ยง) States
  const [selectedGroup, setSelectedGroup] = useState<number | 'ALL'>('ALL');
  const [rightPanelTab, setRightPanelTab] = useState<'SCANS' | 'CHECKLIST'>('SCANS');
  const [checklistSearch, setChecklistSearch] = useState('');

  // Available groups
  const availableGroups = useMemo(() => {
    const groupNums = new Set<number>();
    uniqueRegistrations.forEach((r) => {
      if (r.groupNumber) groupNums.add(r.groupNumber);
      else if (r.groupName) {
        const m = r.groupName.match(/\d+/);
        if (m) groupNums.add(parseInt(m[0], 10));
      }
    });
    if (groupNums.size === 0) {
      [1, 2, 3, 12].forEach((g) => groupNums.add(g));
    }
    return Array.from(groupNums).sort((a, b) => a - b);
  }, [uniqueRegistrations]);

  const dayKey = `day_${selectedDayNumber}`;

  // Filtered registrations for Group Checklist view
  const groupRegistrations = useMemo(() => {
    return uniqueRegistrations.filter((r) => {
      if (selectedGroup !== 'ALL') {
        const gNum = r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : 0);
        if (gNum !== selectedGroup) return false;
      }
      if (checklistSearch.trim()) {
        const q = checklistSearch.toLowerCase();
        const matchCode =
          r.studentCode.toLowerCase().includes(q) ||
          (r.groupSpecificCode && r.groupSpecificCode.toLowerCase().includes(q));
        const matchName = r.studentName.toLowerCase().includes(q);
        if (!matchCode && !matchName) return false;
      }
      return true;
    });
  }, [uniqueRegistrations, selectedGroup, checklistSearch]);

  // Offline Cache Queue State (Supports both 4-Period including SICK & Special Sessions)
  const OFFLINE_QUEUE_KEY = `vipassana_scanner_offline_queue_${event.id}`;
  interface OfflineQueueItem {
    kind?: 'MEDITATION_4P' | 'SPECIAL_SESSION';
    studentCodeOrId: string;
    dayKey?: string;
    periodKey?: PeriodKey;
    status?: 'PRESENT' | 'LATE' | 'SICK';
    sessionId?: string;
    specialMode?: SpecialScanActionMode;
    checkInTime: string;
    scannedAt: string;
    studentName?: string;
  }
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);

  const enqueueOfflineItem = useCallback(
    (item: OfflineQueueItem) => {
      setOfflineQueue((prev) => {
        const nextQueue = [...prev, item];
        try {
          localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(nextQueue));
        } catch {}
        return nextQueue;
      });
    },
    [OFFLINE_QUEUE_KEY]
  );

  // Scanner Officer Name (อาจารย์ผู้ดูแล / เจ้าหน้าที่ ที่สแกนตรวจเช็ค)
  const [scannerOfficerName, setScannerOfficerName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('vipassana_scanner_officer_name');
        if (saved) return saved;
        const currentUser = getAuthUser();
        if (currentUser?.name) {
          return String(currentUser.name).replace(/\s*\(.*?\)\s*$/, '').trim();
        }
      } catch {}
    }
    return '';
  });

  // Auto-select group if current user is assigned to a group in event.meditationConfig
  useEffect(() => {
    if (!isOpen || availableGroups.length === 0) return;
    const currentUser = typeof window !== 'undefined' ? getAuthUser() : null;
    const cleanUserName = String(currentUser?.name || scannerOfficerName || '')
      .replace(/\s*\(.*?\)\s*$/, '')
      .trim();
    if (!cleanUserName) return;

    const assignments = event.meditationConfig?.groupAssignments || {};
    for (const g of availableGroups) {
      const gConf = assignments[String(g)];
      const advisors = gConf?.advisors || [];
      const masters = gConf?.vipassanaMasters || [];
      if (
        advisors.some((a) => a.includes(cleanUserName) || cleanUserName.includes(a)) ||
        masters.some((m) => m.includes(cleanUserName) || cleanUserName.includes(m))
      ) {
        setSelectedGroup(g);
        break;
      }
    }
  }, [isOpen, availableGroups, event.meditationConfig?.groupAssignments]);

  // Load offline queue on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setOfflineQueue(parsed);
        }
      }
    } catch {}
  }, [OFFLINE_QUEUE_KEY]);

  // Sync offline queue helper
  const syncOfflineQueue = useCallback(async () => {
    try {
      const saved = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const itemsToSync = saved ? JSON.parse(saved) : offlineQueue;
      if (!Array.isArray(itemsToSync) || itemsToSync.length === 0 || isSyncingOffline) return;

      setIsSyncingOffline(true);
      let res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'vipassana_batch_offline_sync',
          eventId: event.id,
          items: itemsToSync,
          recordedBy: scannerOfficerName.trim() || undefined,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        const localUser = getAuthUser();
        if (localUser && (localUser.email || localUser.id)) {
          await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sync-session',
              email: localUser.email,
              gmail: localUser.gmail,
              id: localUser.id,
              rememberMe: true,
            }),
          });
          res = await fetch('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'vipassana_batch_offline_sync',
              eventId: event.id,
              items: itemsToSync,
              recordedBy: scannerOfficerName.trim() || undefined,
            }),
          });
        }
      }

      const data = await res.json();
      if (res.ok && data.success) {
        const syncedKeys = new Set(
          itemsToSync.map((it: OfflineQueueItem) => `${it.studentCodeOrId}::${it.scannedAt}`)
        );
        setOfflineQueue((prev) => {
          const remaining = prev.filter(
            (it) => !syncedKeys.has(`${it.studentCodeOrId}::${it.scannedAt}`)
          );
          try {
            if (remaining.length === 0) {
              localStorage.removeItem(OFFLINE_QUEUE_KEY);
            } else {
              localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
            }
          } catch {}
          return remaining;
        });
        if (onCheckInRecorded) onCheckInRecorded();
      }
    } catch (e) {
      console.warn('Offline sync attempt paused (will retry):', e);
    } finally {
      setIsSyncingOffline(false);
    }
  }, [offlineQueue, isSyncingOffline, event.id, onCheckInRecorded, OFFLINE_QUEUE_KEY]);

  // Auto-sync interval & online event listener
  useEffect(() => {
    if (!isOpen) return;

    const handleOnline = () => {
      syncOfflineQueue();
    };

    window.addEventListener('online', handleOnline);
    const interval = setInterval(() => {
      if (navigator.onLine && offlineQueue.length > 0) {
        syncOfflineQueue();
      }
    }, 12000);

    return () => {
      window.removeEventListener('online', handleOnline);
      clearInterval(interval);
    };
  }, [isOpen, offlineQueue.length, syncOfflineQueue]);

  // Keep input focused for physical USB barcode/QR scanner (Desktop only — avoid popping up mobile keyboard)
  useEffect(() => {
    if (isOpen && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      inputRef.current?.focus();
    }
  }, [isOpen, isSubmitting, lastFeedback]);

  // Helper to post to /api/events with AbortController timeout & automatic mobile 401/403 session recovery
  const postEventActionWithRecovery = useCallback(
    async (payload: Record<string, unknown>, timeoutMs = 8000) => {
      const fetchWithTimeout = async (url: string, body: Record<string, unknown>) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          return await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      };

      let res = await fetchWithTimeout('/api/events', payload);

      if (res.status === 401 || res.status === 403) {
        const localUser = getAuthUser();
        if (localUser && (localUser.email || localUser.id)) {
          await fetchWithTimeout('/api/auth', {
            action: 'sync-session',
            email: localUser.email,
            gmail: localUser.gmail,
            id: localUser.id,
            rememberMe: true,
          });
          res = await fetchWithTimeout('/api/events', payload);
        }
      }

      const data = await res.json();
      if (!res.ok && data && typeof data === 'object') {
        return { ...data, success: false, httpStatus: res.status };
      }
      return data;
    },
    []
  );

  // Handle Scan Submission (Instant Optimistic UI < 0.1s + Background Sync + Offline Fallback)
  const processScanCode = useCallback(
    async (codeToProcess: string, isManual = false) => {
      const cleanCode = extractCleanScanCode(codeToProcess);
      if (
        !cleanCode ||
        isSubmittingRef.current ||
        kioskStateRef.current === 'SAVING' ||
        (!isManual && kioskStateRef.current === 'SUCCESS_COOLDOWN')
      ) {
        return;
      }

      // Throttle rapid repeated triggers & protect against holding the same badge in front of the lens
      const nowTs = Date.now();
      const cleanLower = cleanCode.toLowerCase();
      if (!isManual) {
        if (nowTs - scanThrottleRef.current < 1500) return;
        if (
          cleanLower === lastScannedCodeRef.current &&
          nowTs - lastScannedCodeTsRef.current < 4000
        ) {
          return;
        }
      }
      scanThrottleRef.current = nowTs;
      lastScannedCodeRef.current = cleanLower;
      lastScannedCodeTsRef.current = nowTs;

      setInputCode('');

      const now = new Date();
      const checkInTime = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      let targetStatus: 'PRESENT' | 'LATE' | 'SICK' = 'PRESENT';
      let lateNoteTh = '';
      let lateNoteEn = '';

      const localMatch = registrationLookup.get(cleanLower);

      // =========================================================================
      // FAST OPTIMISTIC PATH (< 0.1s): Student already in preloaded registrations
      // =========================================================================
      if (localMatch) {
        hasRecordedCheckinRef.current = true;
        const regGroup =
          localMatch.groupNumber ||
          (localMatch.groupName ? parseInt(localMatch.groupName.replace(/\D/g, ''), 10) : undefined);
        const isEng = isEnglishPractitioner(localMatch);

        // 1) Special Session Optimistic Check-in
        if (scannerMode === 'SPECIAL_SESSION' && activeSpecialSession) {
          const effectiveMode: SpecialScanActionMode = activeSpecialSession.trackBadgePickup
            ? specialScanAction
            : 'CHECKIN';

          const prevEntry = localMatch.specialSessions?.[activeSpecialSession.id] || {};
          const isDuplicate =
            effectiveMode === 'BADGE'
              ? Boolean(prevEntry.badgeReceived)
              : effectiveMode === 'BOTH'
              ? Boolean(prevEntry.checkedIn && prevEntry.badgeReceived)
              : Boolean(prevEntry.checkedIn);
          const firstTime =
            effectiveMode === 'BADGE'
              ? prevEntry.badgeReceivedAt || checkInTime
              : prevEntry.checkedInAt || prevEntry.badgeReceivedAt || checkInTime;

          // Apply optimistic local overlay immediately
          const nextEntry = { ...prevEntry };
          if (effectiveMode === 'CHECKIN' || effectiveMode === 'BOTH') {
            nextEntry.checkedIn = true;
            nextEntry.checkedInAt = prevEntry.checkedInAt || checkInTime;
            nextEntry.status = prevEntry.status || 'PRESENT';
          }
          if (effectiveMode === 'BADGE' || effectiveMode === 'BOTH') {
            nextEntry.badgeReceived = true;
            nextEntry.badgeReceivedAt = prevEntry.badgeReceivedAt || checkInTime;
          }
          setLocalSpecialOverrides((prev) => ({
            ...prev,
            [localMatch.id]: {
              ...(prev[localMatch.id] || {}),
              [activeSpecialSession.id]: nextEntry,
            },
          }));

          if (soundEnabled) playBeep(isDuplicate ? 'WARN' : 'SUCCESS');
          triggerHaptic(isDuplicate ? 'WARN' : 'SUCCESS');

          const actionLabelTh =
            effectiveMode === 'BOTH'
              ? 'รับบัตร + เข้าร่วม'
              : effectiveMode === 'BADGE'
              ? 'รับบัตรคล้องคอ'
              : 'เข้าร่วมกิจกรรม';
          const actionLabelEn =
            effectiveMode === 'BOTH'
              ? 'Badge + Check-in'
              : effectiveMode === 'BADGE'
              ? 'Badge Pickup'
              : 'Session Check-in';

          setLastFeedback({
            type: isDuplicate ? 'WARN' : 'SUCCESS',
            message: isEng
              ? isDuplicate
                ? `ℹ️ Already recorded: ${localMatch.studentName} (${firstTime})`
                : `✓ ${actionLabelEn} Recorded: ${localMatch.studentName}`
              : isDuplicate
              ? `ℹ️ บันทึกแล้ว: ${localMatch.studentName} (${firstTime} น.)`
              : `✓ ${actionLabelTh}สำเร็จ: ${localMatch.studentName}`,
            messageEn: isDuplicate
              ? `ℹ️ Already recorded: ${localMatch.studentName} (${firstTime})`
              : `✓ ${actionLabelEn} Recorded: ${localMatch.studentName}`,
            student: localMatch,
            time: checkInTime,
            isDuplicate,
            firstCheckInTime: firstTime,
            status: 'PRESENT',
            badgeTitle: isDuplicate
              ? 'ℹ️ บันทึกในรอบนี้ไปแล้ว • เชิญท่านต่อไป'
              : `✓ ${actionLabelTh}เรียบร้อย • เชิญท่านต่อไป`,
            badgeTitleEn: isDuplicate
              ? 'ℹ️ Already Recorded • Next, please'
              : `✓ ${actionLabelEn} Done • Next, please`,
            subNote: isDuplicate
              ? `${activeSpecialSession.title} (${firstTime} น.)`
              : `${activeSpecialSession.title}`,
            subNoteEn: isDuplicate
              ? `${activeSpecialSession.title} (${firstTime})`
              : activeSpecialSession.title,
            isEnglish: isEng,
          });

          setRecentScans((prev) => [
            {
              id: `${localMatch.id}-${nowTs}`,
              studentCode: localMatch.studentCode,
              studentName: localMatch.studentName,
              yearLevel: localMatch.yearLevel,
              major: localMatch.major,
              groupNumber: regGroup,
              vasa: localMatch.vasa,
              period: selectedPeriod,
              time: checkInTime,
              status: 'PRESENT',
              isDuplicate,
            },
            ...prev.slice(0, 19),
          ]);

          setKioskState('SUCCESS_COOLDOWN');
          kioskStateRef.current = 'SUCCESS_COOLDOWN';
          if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
          cooldownTimerRef.current = setTimeout(() => {
            setKioskState('READY');
            kioskStateRef.current = 'READY';
          }, 1500);

          // Persist to server & Google Sheets in background; auto-queue to offline cache on network/quota failure
          void postEventActionWithRecovery({
            action: 'special_session_scan_checkin',
            eventId: event.id,
            sessionId: activeSpecialSession.id,
            studentCodeOrId: cleanCode,
            mode: effectiveMode,
            checkInTime,
            recordedBy: scannerOfficerName.trim() || undefined,
          })
            .then((data) => {
              if (!data?.success) {
                throw new Error(data?.error || 'Special session sync returned unsuccessful');
              }
            })
            .catch(() => {
              enqueueOfflineItem({
                kind: 'SPECIAL_SESSION',
                studentCodeOrId: cleanCode,
                sessionId: activeSpecialSession.id,
                specialMode: effectiveMode,
                checkInTime,
                scannedAt: new Date().toISOString(),
                studentName: localMatch.studentName,
              });
            });
          return;
        }

        // 2) Standard 4-Period Meditation Optimistic Check-in
        if (evalMode === 'AUTO') {
          const curPolicy = periodPolicies[selectedPeriod];
          const [startH, startM] = (curPolicy?.startTime || '04:00').split(':').map(Number);
          const startTotal = (startH || 0) * 60 + (startM || 0);
          const currentTotal = now.getHours() * 60 + now.getMinutes();
          const diffMinutes = currentTotal - startTotal;

          if (diffMinutes > lateGraceMinutes) {
            targetStatus = 'LATE';
            lateNoteTh = ` (สาย +${diffMinutes} นาที / เกณฑ์ ${lateGraceMinutes} นาที)`;
            lateNoteEn = ` (+${diffMinutes} min late / ${lateGraceMinutes}m grace)`;
          } else {
            targetStatus = 'PRESENT';
          }
        } else {
          targetStatus = statusMode;
        }

        const existingPeriod = localMatch.dailyAttendance?.[dayKey]?.[selectedPeriod];
        const isDuplicate = Boolean(
          existingPeriod && (existingPeriod.status === 'PRESENT' || existingPeriod.status === 'LATE')
        );
        const prevCount = existingPeriod?.scanCount || (isDuplicate ? 1 : 0);
        const scanCount = prevCount + 1;
        const isOverDuplicateLimit = scanCount > 2;
        const isExcessive = scanCount > 3;
        const firstCheckInTime = existingPeriod?.checkInTime || checkInTime;
        const effectiveStatus = isDuplicate
          ? ((existingPeriod?.status as 'PRESENT' | 'LATE' | 'SICK') || targetStatus)
          : targetStatus;
        const isWrongGroup = selectedGroup !== 'ALL' && regGroup !== selectedGroup;

        // Apply optimistic local overlay immediately so stats & checklist refresh in <0.1s
        setLocalAttendanceOverrides((prev) => ({
          ...prev,
          [localMatch.id]: {
            ...(prev[localMatch.id] || {}),
            [dayKey]: {
              ...(prev[localMatch.id]?.[dayKey] || {}),
              [selectedPeriod]: {
                ...(existingPeriod || {}),
                status: effectiveStatus,
                checkInTime: firstCheckInTime,
                recordedBy: scannerOfficerName.trim() || 'LIVE_SCANNER',
                scanCount,
                lastScanTime: checkInTime,
              },
            },
          },
        }));

        if (soundEnabled) {
          playBeep(isExcessive ? 'ERROR' : isOverDuplicateLimit ? 'WARN' : isDuplicate ? 'WARN' : 'SUCCESS');
        }
        triggerHaptic(
          isExcessive
            ? 'ERROR'
            : isOverDuplicateLimit
            ? 'WARN'
            : isDuplicate
            ? 'WARN'
            : targetStatus === 'LATE'
            ? 'WARN'
            : 'SUCCESS'
        );

        let badgeTitle = '';
        let badgeTitleEn = '';
        let subNote = '';
        let subNoteEn = '';
        let msg = '';
        let msgEn = '';

        if (isExcessive) {
          badgeTitle = '🚨 ไม่ตั้งใจปฏิบัติ (สแกนเกิน 3 ครั้ง)';
          badgeTitleEn = '🚨 Unmindful Flag (>3 Scans)';
          subNote = `สแกนซ้ำผิดปกติ ${scanCount} ครั้งในรอบนี้`;
          subNoteEn = `Flagged: Unmindful Practice (${scanCount} scans in session)`;
          msgEn = `🚨 Flagged: Unmindful Practice (${localMatch.studentName} scanned #${scanCount})`;
          msg = isEng
            ? msgEn
            : `🚨 บันทึก: ไม่ตั้งใจปฏิบัติ! (${localMatch.studentName} สแกนซ้ำเกิน 3 ครั้ง • ครั้งที่ ${scanCount})`;
        } else if (isOverDuplicateLimit) {
          badgeTitle = `⚠️ สแกนซ้ำครั้งที่ ${scanCount} • เชิญท่านต่อไป`;
          badgeTitleEn = `⚠️ Repeated Scan #${scanCount} • Next, please`;
          subNote = `สแกนซ้ำเกิน 2 ครั้ง • เชิญท่านต่อไป`;
          subNoteEn = `Repeated scan • Next participant, please`;
          msgEn = `⚠️ Repeated Scan #${scanCount}: ${localMatch.studentName} • Next, please`;
          msg = isEng
            ? msgEn
            : `⚠️ บันทึกว่าสแกนซ้ำ (ครั้งที่ ${scanCount}): ${localMatch.studentName} • เชิญท่านต่อไป`;
        } else if (isDuplicate) {
          badgeTitle = 'ℹ️ เช็คชื่อแล้ว • เชิญท่านต่อไป';
          badgeTitleEn = 'ℹ️ Already Checked • Next, please';
          subNote = `เช็คชื่อไปแล้วเมื่อ ${firstCheckInTime} น. • เชิญท่านต่อไป`;
          subNoteEn = `Already checked at ${firstCheckInTime} • Next, please`;
          msgEn = `ℹ️ Already checked: ${localMatch.studentName} (${firstCheckInTime}) • Next, please`;
          msg = isEng
            ? msgEn
            : `ℹ️ เช็คชื่อแล้ว: ${localMatch.studentName} (${firstCheckInTime} น.) • เชิญท่านต่อไป`;
        } else if (targetStatus === 'LATE') {
          badgeTitle = '⚠️ เรียบร้อย (มาสาย) • เชิญท่านต่อไป';
          badgeTitleEn = '⚠️ Recorded (Late) • Next, please';
          subNote = `บันทึกเวลาปฏิบัติธรรมเรียบร้อย • เชิญท่านต่อไป`;
          subNoteEn = `Attendance recorded (Late) • Next participant, please`;
          msgEn = `⚠️ Recorded (Late): ${localMatch.studentName}${lateNoteEn} • Next, please`;
          msg = isEng
            ? msgEn
            : `⚠️ เรียบร้อย (มาสาย): ${localMatch.studentName}${lateNoteTh} • เชิญท่านต่อไป`;
        } else if (targetStatus === 'SICK') {
          badgeTitle = '🩺 บันทึกสถานะ ลา/ป่วย • เชิญท่านต่อไป';
          badgeTitleEn = '🩺 Recorded (Sick/Leave) • Next, please';
          subNote = `บันทึกสถานะลา/ป่วยเรียบร้อย`;
          subNoteEn = `Sick / Leave status recorded`;
          msgEn = `🩺 Recorded (Sick/Leave): ${localMatch.studentName} • Next, please`;
          msg = isEng
            ? msgEn
            : `🩺 บันทึก ลา/ป่วย: ${localMatch.studentName} • เชิญท่านต่อไป`;
        } else {
          badgeTitle = '✓ เรียบร้อย • เชิญท่านต่อไป';
          badgeTitleEn = '✓ Done • Next, please';
          subNote = `บันทึกเวลาเข้าปฏิบัติธรรมเรียบร้อย • เชิญท่านต่อไป`;
          subNoteEn = `Attendance recorded successfully • Next participant, please`;
          msgEn = `✓ Done! ${localMatch.studentName} • Next, please`;
          msg = isEng
            ? msgEn
            : `✓ เรียบร้อย • เชิญท่านต่อไป: ${localMatch.studentName}`;
        }

        if (isWrongGroup) {
          msgEn += ` ⚠️ (Note: Belongs to Group ${regGroup || '-'})`;
          msg += isEng
            ? ` ⚠️ (Note: Belongs to Group ${regGroup || '-'})`
            : ` ⚠️ (สังเกต: นิสิตสังกัดกลุ่มที่ ${regGroup || '-'})`;
        }

        setLastFeedback({
          type: isExcessive
            ? 'ERROR'
            : isOverDuplicateLimit
            ? 'WARN'
            : isDuplicate
            ? 'WARN'
            : targetStatus === 'LATE'
            ? 'WARN'
            : 'SUCCESS',
          message: msg,
          messageEn: msgEn,
          student: localMatch,
          time: checkInTime,
          isDuplicate,
          scanCount,
          isOverDuplicateLimit,
          isExcessive,
          firstCheckInTime,
          status: targetStatus,
          badgeTitle,
          badgeTitleEn,
          subNote,
          subNoteEn,
          isEnglish: isEng,
        });

        setRecentScans((prev) => [
          {
            id: `${localMatch.id}-${nowTs}`,
            studentCode: localMatch.studentCode,
            studentName: localMatch.studentName,
            yearLevel: localMatch.yearLevel,
            major: localMatch.major,
            groupNumber: regGroup,
            vasa: localMatch.vasa,
            period: selectedPeriod,
            time: checkInTime,
            status: targetStatus,
            isDuplicate,
            scanCount,
            isOverDuplicateLimit,
          },
          ...prev.slice(0, 19),
        ]);

        // Snappy 1.5s pacing cooldown then ready for next person!
        setKioskState('SUCCESS_COOLDOWN');
        kioskStateRef.current = 'SUCCESS_COOLDOWN';
        if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = setTimeout(() => {
          setKioskState('READY');
          kioskStateRef.current = 'READY';
        }, 1500);

        // Persist to server & Google Sheets in background; auto-queue to offline cache if network/quota fails
        void postEventActionWithRecovery({
          action: 'vipassana_scan_checkin',
          eventId: event.id,
          studentCodeOrId: cleanCode,
          dayKey,
          periodKey: selectedPeriod,
          status: targetStatus,
          checkInTime,
          recordedBy: scannerOfficerName.trim() || undefined,
        })
          .then((data) => {
            if (!data?.success) {
              throw new Error(data?.error || 'Sync returned unsuccessful');
            }
          })
          .catch(() => {
            enqueueOfflineItem({
              kind: 'MEDITATION_4P',
              studentCodeOrId: cleanCode,
              dayKey,
              periodKey: selectedPeriod,
              status: targetStatus,
              checkInTime,
              scannedAt: new Date().toISOString(),
              studentName: localMatch.studentName,
            });
          });
        return;
      }

      // =========================================================================
      // FALLBACK SERVER PATH: Code not in local registration list yet
      // =========================================================================
      setIsSubmitting(true);
      isSubmittingRef.current = true;
      setKioskState('SAVING');
      kioskStateRef.current = 'SAVING';

      try {
        // Special Session QR Scan Path (พิธีเปิด / รับบัตรวันแรก / บรรยายพิเศษ)
        if (scannerMode === 'SPECIAL_SESSION' && activeSpecialSession) {
          const effectiveMode: SpecialScanActionMode = activeSpecialSession.trackBadgePickup
            ? specialScanAction
            : 'CHECKIN';

          const data = await postEventActionWithRecovery({
            action: 'special_session_scan_checkin',
            eventId: event.id,
            sessionId: activeSpecialSession.id,
            studentCodeOrId: cleanCode,
            mode: effectiveMode,
            checkInTime,
            recordedBy: scannerOfficerName.trim() || undefined,
          });

          if (data.success && data.registration) {
            const rawReg: EventRegistration = data.registration;
            const matchingLocal = uniqueRegistrations.find(
              (r) => r.id === rawReg.id || r.studentCode === rawReg.studentCode
            );
            const reg: EventRegistration = {
              ...(matchingLocal || {}),
              ...rawReg,
              yearLevel: rawReg.yearLevel ?? matchingLocal?.yearLevel,
              major: rawReg.major || matchingLocal?.major,
            };
            const isDuplicate = Boolean(data.isAlreadyCheckedIn);
            const regGroup =
              reg.groupNumber || (reg.groupName ? parseInt(reg.groupName.replace(/\D/g, ''), 10) : undefined);
            const isEng = isEnglishPractitioner(reg);

            // Sync local registration object so stats refresh immediately
            if (matchingLocal && reg.specialSessions) {
              matchingLocal.specialSessions = {
                ...(matchingLocal.specialSessions || {}),
                ...reg.specialSessions,
              };
            }

            if (soundEnabled) playBeep(isDuplicate ? 'WARN' : 'SUCCESS');
            triggerHaptic(isDuplicate ? 'WARN' : 'SUCCESS');

            const actionLabelTh =
              effectiveMode === 'BOTH'
                ? 'รับบัตร + เข้าร่วม'
                : effectiveMode === 'BADGE'
                ? 'รับบัตรคล้องคอ'
                : 'เข้าร่วมกิจกรรม';
            const actionLabelEn =
              effectiveMode === 'BOTH'
                ? 'Badge + Check-in'
                : effectiveMode === 'BADGE'
                ? 'Badge Pickup'
                : 'Session Check-in';

            const badgeTitle = isDuplicate
              ? 'ℹ️ บันทึกในรอบนี้ไปแล้ว • เชิญท่านต่อไป'
              : `✓ ${actionLabelTh}เรียบร้อย • เชิญท่านต่อไป`;
            const badgeTitleEn = isDuplicate
              ? 'ℹ️ Already Recorded • Next, please'
              : `✓ ${actionLabelEn} Done • Next, please`;
            const subNote = isDuplicate
              ? `${activeSpecialSession.title} (${data.firstCheckInTime || checkInTime} น.)`
              : `${activeSpecialSession.title}`;
            const subNoteEn = isDuplicate
              ? `${activeSpecialSession.title} (${data.firstCheckInTime || checkInTime})`
              : activeSpecialSession.title;

            setLastFeedback({
              type: isDuplicate ? 'WARN' : 'SUCCESS',
              message: isEng
                ? isDuplicate
                  ? `ℹ️ Already recorded: ${reg.studentName} (${data.firstCheckInTime || checkInTime})`
                  : `✓ ${actionLabelEn} Recorded: ${reg.studentName}`
                : isDuplicate
                ? `ℹ️ บันทึกแล้ว: ${reg.studentName} (${data.firstCheckInTime || checkInTime} น.)`
                : `✓ ${actionLabelTh}สำเร็จ: ${reg.studentName}`,
              messageEn: isDuplicate
                ? `ℹ️ Already recorded: ${reg.studentName} (${data.firstCheckInTime || checkInTime})`
                : `✓ ${actionLabelEn} Recorded: ${reg.studentName}`,
              student: reg,
              time: checkInTime,
              isDuplicate,
              firstCheckInTime: data.firstCheckInTime,
              status: 'PRESENT',
              badgeTitle,
              badgeTitleEn,
              subNote,
              subNoteEn,
              isEnglish: isEng,
            });

            setRecentScans((prev) => [
              {
                id: `${reg.id}-${nowTs}`,
                studentCode: reg.studentCode,
                studentName: reg.studentName,
                yearLevel: reg.yearLevel,
                major: reg.major,
                groupNumber: regGroup,
                vasa: reg.vasa,
                period: selectedPeriod,
                time: checkInTime,
                status: 'PRESENT',
                isDuplicate,
              },
              ...prev.slice(0, 19),
            ]);

            if (onCheckInRecorded) onCheckInRecorded();

            setKioskState('SUCCESS_COOLDOWN');
            kioskStateRef.current = 'SUCCESS_COOLDOWN';
            if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
            cooldownTimerRef.current = setTimeout(() => {
              setKioskState('READY');
              kioskStateRef.current = 'READY';
            }, 1500);
          } else {
            if (soundEnabled) playBeep('ERROR');
            triggerHaptic('ERROR');
            setLastFeedback({
              type: 'ERROR',
              message: `❌ ไม่พบรหัสนิสิต (${cleanCode}) • กรุณาติดต่อเจ้าหน้าที่`,
              messageEn: `❌ Student ID (${cleanCode}) not found • Please contact staff`,
              badgeTitle: '❌ ไม่พบรหัสนิสิต • ติดต่อเจ้าหน้าที่',
              badgeTitleEn: '❌ Not Found • Contact Staff',
              subNote: `รหัส ${cleanCode} ไม่มีในทะเบียนโครงการ`,
              subNoteEn: `Code ${cleanCode} is not registered in this event`,
              scannedCode: cleanCode,
            });
            setKioskState('ERROR_COOLDOWN');
            kioskStateRef.current = 'ERROR_COOLDOWN';
            if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
            cooldownTimerRef.current = setTimeout(() => {
              setKioskState('READY');
              kioskStateRef.current = 'READY';
            }, 2200);
          }
          return;
        }

        if (evalMode === 'AUTO') {
          const curPolicy = periodPolicies[selectedPeriod];
          const [startH, startM] = (curPolicy?.startTime || '04:00').split(':').map(Number);
          const startTotal = (startH || 0) * 60 + (startM || 0);
          const currentTotal = now.getHours() * 60 + now.getMinutes();
          const diffMinutes = currentTotal - startTotal;

          if (diffMinutes > lateGraceMinutes) {
            targetStatus = 'LATE';
            lateNoteTh = ` (สาย +${diffMinutes} นาที / เกณฑ์ ${lateGraceMinutes} นาที)`;
            lateNoteEn = ` (+${diffMinutes} min late / ${lateGraceMinutes}m grace)`;
          } else {
            targetStatus = 'PRESENT';
          }
        } else {
          targetStatus = statusMode;
        }

        const data = await postEventActionWithRecovery({
          action: 'vipassana_scan_checkin',
          eventId: event.id,
          studentCodeOrId: cleanCode,
          dayKey,
          periodKey: selectedPeriod,
          status: targetStatus,
          checkInTime,
          recordedBy: scannerOfficerName.trim() || undefined,
        });

        if (data.success && data.registration) {
          const rawReg: EventRegistration = data.registration;
          const matchingLocal = uniqueRegistrations.find(
            (r) => r.id === rawReg.id || r.studentCode === rawReg.studentCode
          );
          const reg: EventRegistration = {
            ...(matchingLocal || {}),
            ...rawReg,
            yearLevel: rawReg.yearLevel ?? matchingLocal?.yearLevel,
            major: rawReg.major || matchingLocal?.major,
          };
          const isDuplicate = Boolean(data.isAlreadyCheckedIn);
          const scanCount = data.scanCount || (isDuplicate ? 2 : 1);
          const isExcessive = Boolean(data.isExcessiveScan) || scanCount > 3;
          const isOverDuplicateLimit = Boolean(data.isOverDuplicateLimit) || scanCount > 2;
          const regGroup = reg.groupNumber || (reg.groupName ? parseInt(reg.groupName.replace(/\D/g, ''), 10) : undefined);
          const isWrongGroup = selectedGroup !== 'ALL' && regGroup !== selectedGroup;

          if (soundEnabled) {
            playBeep(isExcessive ? 'ERROR' : isOverDuplicateLimit ? 'WARN' : isDuplicate ? 'WARN' : 'SUCCESS');
          }
          triggerHaptic(isExcessive ? 'ERROR' : isOverDuplicateLimit ? 'WARN' : isDuplicate ? 'WARN' : targetStatus === 'LATE' ? 'WARN' : 'SUCCESS');

          const isEng = isEnglishPractitioner(reg);
          let badgeTitle = '';
          let badgeTitleEn = '';
          let subNote = '';
          let subNoteEn = '';
          let msg = '';
          let msgEn = '';

          if (isExcessive) {
            badgeTitle = '🚨 ไม่ตั้งใจปฏิบัติ (สแกนเกิน 3 ครั้ง)';
            badgeTitleEn = '🚨 Unmindful Flag (>3 Scans)';
            subNote = `สแกนซ้ำผิดปกติ ${scanCount} ครั้งในรอบนี้`;
            subNoteEn = `Flagged: Unmindful Practice (${scanCount} scans in session)`;
            msgEn = `🚨 Flagged: Unmindful Practice (${reg.studentName} scanned #${scanCount})`;
            msg = isEng
              ? msgEn
              : `🚨 บันทึก: ไม่ตั้งใจปฏิบัติ! (${reg.studentName} สแกนซ้ำเกิน 3 ครั้ง • ครั้งที่ ${scanCount})`;
          } else if (isOverDuplicateLimit) {
            badgeTitle = `⚠️ สแกนซ้ำครั้งที่ ${scanCount} • เชิญท่านต่อไป`;
            badgeTitleEn = `⚠️ Repeated Scan #${scanCount} • Next, please`;
            subNote = `สแกนซ้ำเกิน 2 ครั้ง • เชิญท่านต่อไป`;
            subNoteEn = `Repeated scan • Next participant, please`;
            msgEn = `⚠️ Repeated Scan #${scanCount}: ${reg.studentName} • Next, please`;
            msg = isEng
              ? msgEn
              : `⚠️ บันทึกว่าสแกนซ้ำ (ครั้งที่ ${scanCount}): ${reg.studentName} • เชิญท่านต่อไป`;
          } else if (isDuplicate) {
            badgeTitle = 'ℹ️ เช็คชื่อแล้ว • เชิญท่านต่อไป';
            badgeTitleEn = 'ℹ️ Already Checked • Next, please';
            subNote = `เช็คชื่อไปแล้วเมื่อ ${data.firstCheckInTime || checkInTime} น. • เชิญท่านต่อไป`;
            subNoteEn = `Already checked at ${data.firstCheckInTime || checkInTime} • Next, please`;
            msgEn = `ℹ️ Already checked: ${reg.studentName} (${data.firstCheckInTime || checkInTime}) • Next, please`;
            msg = isEng
              ? msgEn
              : `ℹ️ เช็คชื่อแล้ว: ${reg.studentName} (${data.firstCheckInTime || checkInTime} น.) • เชิญท่านต่อไป`;
          } else if (targetStatus === 'LATE') {
            badgeTitle = '⚠️ เรียบร้อย (มาสาย) • เชิญท่านต่อไป';
            badgeTitleEn = '⚠️ Recorded (Late) • Next, please';
            subNote = `บันทึกเวลาปฏิบัติธรรมเรียบร้อย • เชิญท่านต่อไป`;
            subNoteEn = `Attendance recorded (Late) • Next participant, please`;
            msgEn = `⚠️ Recorded (Late): ${reg.studentName}${lateNoteEn} • Next, please`;
            msg = isEng
              ? msgEn
              : `⚠️ เรียบร้อย (มาสาย): ${reg.studentName}${lateNoteTh} • เชิญท่านต่อไป`;
          } else {
            badgeTitle = '✓ เรียบร้อย • เชิญท่านต่อไป';
            badgeTitleEn = '✓ Done • Next, please';
            subNote = `บันทึกเวลาเข้าปฏิบัติธรรมเรียบร้อย • เชิญท่านต่อไป`;
            subNoteEn = `Attendance recorded successfully • Next participant, please`;
            msgEn = `✓ Done! ${reg.studentName} • Next, please`;
            msg = isEng
              ? msgEn
              : `✓ เรียบร้อย • เชิญท่านต่อไป: ${reg.studentName}`;
          }

          if (isWrongGroup) {
            msgEn += ` ⚠️ (Note: Belongs to Group ${regGroup || '-'})`;
            msg += isEng
              ? ` ⚠️ (Note: Belongs to Group ${regGroup || '-'})`
              : ` ⚠️ (สังเกต: นิสิตสังกัดกลุ่มที่ ${regGroup || '-'})`;
          }

          setLastFeedback({
            type: isExcessive
              ? 'ERROR'
              : isOverDuplicateLimit
              ? 'WARN'
              : isDuplicate
              ? 'WARN'
              : targetStatus === 'LATE'
              ? 'WARN'
              : 'SUCCESS',
            message: msg,
            messageEn: msgEn,
            student: reg,
            time: checkInTime,
            isDuplicate,
            scanCount,
            isOverDuplicateLimit,
            isExcessive,
            firstCheckInTime: data.firstCheckInTime,
            status: targetStatus,
            badgeTitle,
            badgeTitleEn,
            subNote,
            subNoteEn,
            isEnglish: isEng,
          });

          // Add to recent scans list
          setRecentScans((prev) => [
            {
              id: `${reg.id}-${nowTs}`,
              studentCode: reg.studentCode,
              studentName: reg.studentName,
              yearLevel: reg.yearLevel,
              major: reg.major,
              groupNumber: regGroup,
              vasa: reg.vasa,
              period: selectedPeriod,
              time: checkInTime,
              status: targetStatus,
              isDuplicate,
              scanCount,
              isOverDuplicateLimit,
            },
            ...prev.slice(0, 19),
          ]);

          if (onCheckInRecorded) {
            onCheckInRecorded();
          }

          // Pacing cooldown: Show recorded notification for 1.5s then switch back to READY
          setKioskState('SUCCESS_COOLDOWN');
          kioskStateRef.current = 'SUCCESS_COOLDOWN';
          if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
          cooldownTimerRef.current = setTimeout(() => {
            setKioskState('READY');
            kioskStateRef.current = 'READY';
          }, 1500);
        } else {
          if (soundEnabled) playBeep('ERROR');
          triggerHaptic('ERROR');
          const notFoundTitle = '❌ ไม่พบรหัสนิสิต • ติดต่อเจ้าหน้าที่';
          const notFoundTitleEn = '❌ Not Found • Contact Staff';
          const notFoundSub = `รหัส ${cleanCode} ไม่มีในทะเบียนโครงการ • ติดต่อโต๊ะลงทะเบียน`;
          const notFoundSubEn = `Code ${cleanCode} not registered • Please contact staff desk`;

          setLastFeedback({
            type: 'ERROR',
            message: `❌ ไม่พบรหัสนิสิต (${cleanCode}) • กรุณาติดต่อเจ้าหน้าที่`,
            messageEn: `❌ Student ID (${cleanCode}) not found • Please contact staff`,
            badgeTitle: notFoundTitle,
            badgeTitleEn: notFoundTitleEn,
            subNote: notFoundSub,
            subNoteEn: notFoundSubEn,
            scannedCode: cleanCode,
          });

          setKioskState('ERROR_COOLDOWN');
          kioskStateRef.current = 'ERROR_COOLDOWN';
          if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
          cooldownTimerRef.current = setTimeout(() => {
            setKioskState('READY');
            kioskStateRef.current = 'READY';
          }, 2200);
        }
      } catch {
        // Fallback to offline queue if practitioner is found in local uniqueRegistrations prop
        const localReg = uniqueRegistrations.find(
          (r) =>
            r.studentCode?.toLowerCase() === cleanLower ||
            (r.groupSpecificCode && r.groupSpecificCode.toLowerCase() === cleanLower) ||
            r.id === cleanCode
        );

        if (localReg) {
          const isEng = isEnglishPractitioner(localReg);
          enqueueOfflineItem({
            kind: 'MEDITATION_4P',
            studentCodeOrId: cleanCode,
            dayKey,
            periodKey: selectedPeriod,
            status: targetStatus,
            checkInTime,
            scannedAt: new Date().toISOString(),
            studentName: localReg.studentName,
          });

          if (soundEnabled) playBeep('SUCCESS');
          triggerHaptic(targetStatus === 'LATE' ? 'WARN' : 'SUCCESS');

          setLastFeedback({
            type: targetStatus === 'LATE' ? 'WARN' : 'SUCCESS',
            message: isEng
              ? `✓ Done (Offline Saved): ${localReg.studentName} • Next, please`
              : `✓ บันทึกเรียบร้อย (โหมดออฟไลน์): ${localReg.studentName} • เชิญท่านต่อไป`,
            messageEn: `✓ Done (Offline Saved): ${localReg.studentName} • Next, please`,
            student: localReg,
            time: checkInTime,
            status: targetStatus,
            badgeTitle: '✓ บันทึกเรียบร้อย (ออฟไลน์) • เชิญท่านต่อไป',
            badgeTitleEn: '✓ Done (Offline) • Next, please',
            subNote: 'บันทึกในเครื่องแล้ว รอเชื่อมต่อเน็ต • เชิญท่านต่อไป',
            subNoteEn: 'Saved locally, pending sync • Next, please',
            isEnglish: isEng,
          });

          setRecentScans((prev) => [
            {
              id: `${localReg.id}-${nowTs}`,
              studentCode: localReg.studentCode,
              studentName: localReg.studentName + ' (📦 ออฟไลน์)',
              yearLevel: localReg.yearLevel,
              major: localReg.major,
              groupNumber: localReg.groupNumber || (localReg.groupName ? parseInt(localReg.groupName.replace(/\D/g, ''), 10) : undefined),
              vasa: localReg.vasa,
              period: selectedPeriod,
              time: checkInTime,
              status: targetStatus,
              isDuplicate: false,
            },
            ...prev.slice(0, 19),
          ]);

          setKioskState('SUCCESS_COOLDOWN');
          kioskStateRef.current = 'SUCCESS_COOLDOWN';
          if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
          cooldownTimerRef.current = setTimeout(() => {
            setKioskState('READY');
            kioskStateRef.current = 'READY';
          }, 1500);
        } else {
          if (soundEnabled) playBeep('ERROR');
          triggerHaptic('ERROR');
          const notFoundTitle = '⚠️ กรุณาสแกนใหม่ หรือ ติดต่อเจ้าหน้าที่';
          const notFoundTitleEn = '⚠️ Please scan again or contact staff';
          const notFoundSub = `อ่าน QR Code ไม่สำเร็จ หรือ ไม่พบรหัส (${cleanCode}) • กรุณาถือใกล้/นิ่งขึ้น หรือติดต่อเจ้าหน้าที่`;
          const notFoundSubEn = `QR unreadable or code (${cleanCode}) not found • Hold closer or contact staff`;

          setLastFeedback({
            type: 'ERROR',
            message: `⚠️ กรุณาสแกนใหม่ (ถือใกล้/นิ่งขึ้น) หรือ ติดต่อเจ้าหน้าที่`,
            messageEn: `⚠️ Scan failed or code (${cleanCode}) not found • Please try again or contact staff`,
            badgeTitle: notFoundTitle,
            badgeTitleEn: notFoundTitleEn,
            subNote: notFoundSub,
            subNoteEn: notFoundSubEn,
            scannedCode: cleanCode,
          });

          setKioskState('ERROR_COOLDOWN');
          kioskStateRef.current = 'ERROR_COOLDOWN';
          if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
          cooldownTimerRef.current = setTimeout(() => {
            setKioskState('READY');
            kioskStateRef.current = 'READY';
          }, 2200);
        }
      } finally {
        setIsSubmitting(false);
        isSubmittingRef.current = false;
        // Desktop-only focus for USB barcode guns — NEVER pop up mobile on-screen keyboard!
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
          setTimeout(() => {
            inputRef.current?.focus();
          }, 100);
        }
      }
    },
    [
      event.id,
      dayKey,
      selectedPeriod,
      statusMode,
      soundEnabled,
      onCheckInRecorded,
      uniqueRegistrations,
      registrationLookup,
      postEventActionWithRecovery,
      enqueueOfflineItem,
      evalMode,
      periodPolicies,
      lateGraceMinutes,
      scannerOfficerName,
      selectedGroup,
      scannerMode,
      activeSpecialSession,
      specialScanAction,
      isEnglishPractitioner,
    ]
  );

  // Keep ref pointing to latest processScanCode so camera decode loop never restarts per scan
  const processScanCodeRef = useRef(processScanCode);
  useEffect(() => {
    processScanCodeRef.current = processScanCode;
  }, [processScanCode]);

  // Form Submit handler
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputCode.trim()) {
      void processScanCode(inputCode.trim(), true);
    }
  };

  // Quick status override for Group Advisor Checklist (Optimistic + Background Sync + Offline Fallback)
  const handleOverrideStudentStatus = async (
    studentCode: string,
    newStatus: 'PRESENT' | 'LATE' | 'SICK'
  ) => {
    try {
      const now = new Date();
      const checkInTime = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

      const localTarget = registrationLookup.get(studentCode.trim().toLowerCase());
      if (localTarget) {
        const existingPeriod = localTarget.dailyAttendance?.[dayKey]?.[selectedPeriod];
        setLocalAttendanceOverrides((prev) => ({
          ...prev,
          [localTarget.id]: {
            ...(prev[localTarget.id] || {}),
            [dayKey]: {
              ...(prev[localTarget.id]?.[dayKey] || {}),
              [selectedPeriod]: {
                ...(existingPeriod || {}),
                status: newStatus,
                checkInTime: existingPeriod?.checkInTime || checkInTime,
                recordedBy: scannerOfficerName.trim() || 'LIVE_SCANNER',
              },
            },
          },
        }));
      }
      hasRecordedCheckinRef.current = true;
      if (soundEnabled) playBeep('SUCCESS');

      void postEventActionWithRecovery({
        action: 'vipassana_scan_checkin',
        eventId: event.id,
        studentCodeOrId: studentCode,
        dayKey,
        periodKey: selectedPeriod,
        status: newStatus,
        checkInTime,
        recordedBy: scannerOfficerName.trim() || undefined,
      })
        .then((data) => {
          if (!data?.success) {
            throw new Error(data?.error || 'Override sync returned unsuccessful');
          }
        })
        .catch(() => {
          enqueueOfflineItem({
            kind: 'MEDITATION_4P',
            studentCodeOrId: studentCode,
            dayKey,
            periodKey: selectedPeriod,
            status: newStatus,
            checkInTime,
            scannedAt: new Date().toISOString(),
            studentName: localTarget?.studentName,
          });
        });
    } catch (e) {
      console.error('Failed to override status:', e);
    }
  };

  // Camera stream lifecycle
  useEffect(() => {
    let stream: MediaStream | null = null;
    let isCancelled = false;

    if (isOpen && isCameraActive) {
      setCameraError(null);
      navigator.mediaDevices
        ?.getUserMedia({
          video: {
            facingMode: cameraFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        })
        .then((s) => {
          if (isCancelled) {
            s.getTracks().forEach((t) => t.stop());
            return;
          }
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play().catch(() => {});
          }
        })
        .catch((err) => {
          console.error('Camera access error:', err);
          setCameraError('ไม่สามารถเข้าถึงกล้องได้: ' + (err.message || 'โปรดตรวจสอบการอนุญาตใช้งานกล้อง'));
          setIsCameraActive(false);
        });
    }

    return () => {
      isCancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, isCameraActive, cameraFacing]);

  // Camera Barcode / QR Scanning Loop (Hardware BarcodeDetector with universal jsQR fallback)
  useEffect(() => {
    if (!isCameraActive || !isOpen) return;

    let animId = 0;
    let isStopped = false;
    let isDecoding = false;
    let lastDecodeTs = 0;
    let detector: BarcodeDetectorInstance | null = null;

    if ('BarcodeDetector' in window) {
      try {
        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector: new (opts: { formats: string[] }) => BarcodeDetectorInstance;
          }
        ).BarcodeDetector;
        detector = new DetectorCtor({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13'],
        });
      } catch {}
    }

    const checkFrame = async (timestamp: number) => {
      if (isStopped) return;
      const isPausedOnMobileTab =
        pauseCameraDecodeRef.current &&
        typeof window !== 'undefined' &&
        window.innerWidth < 1024;
      if (
        !isPausedOnMobileTab &&
        !isDecoding &&
        timestamp - lastDecodeTs >= 150 &&
        videoRef.current &&
        videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA &&
        kioskStateRef.current === 'READY' &&
        !isSubmittingRef.current
      ) {
        isDecoding = true;
        lastDecodeTs = timestamp;
        try {
          // 1. Try native BarcodeDetector if available
          if (detector) {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              void processScanCodeRef.current(barcodes[0].rawValue, false);
            }
          } else {
            // 2. Fallback to jsQR via hidden canvas (iOS Safari, older tablets, etc.)
            if (!canvasRef.current) {
              canvasRef.current = document.createElement('canvas');
            }
            const canvas = canvasRef.current;
            const video = videoRef.current;
            if (video.videoWidth > 0 && video.videoHeight > 0) {
              const targetWidth = Math.min(video.videoWidth, 640);
              const targetHeight = Math.round((targetWidth / video.videoWidth) * video.videoHeight);
              if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
                canvas.width = targetWidth;
                canvas.height = targetHeight;
              }
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
                const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'dontInvert',
                });
                if (code && code.data) {
                  void processScanCodeRef.current(code.data, false);
                }
              }
            }
          }
        } catch {
          // Ignore transient frame decode errors
        } finally {
          isDecoding = false;
        }
      }
      if (!isStopped) {
        animId = requestAnimationFrame(checkFrame);
      }
    };

    animId = requestAnimationFrame(checkFrame);

    return () => {
      isStopped = true;
      cancelAnimationFrame(animId);
    };
  }, [isCameraActive, isOpen]);

  // Statistics for current period (scoped to selectedGroup if filtered)
  const stats = useMemo(() => {
    const targetPool =
      selectedGroup === 'ALL'
        ? uniqueRegistrations
        : uniqueRegistrations.filter((r) => {
            const gNum = r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : 0);
            return gNum === selectedGroup;
          });

    let checkedCount = 0;
    if (scannerMode === 'SPECIAL_SESSION' && activeSpecialSession) {
      targetPool.forEach((r) => {
        const entry = r.specialSessions?.[activeSpecialSession.id];
        if (!entry) return;
        const done =
          specialScanAction === 'BADGE'
            ? Boolean(entry.badgeReceived)
            : specialScanAction === 'BOTH' && activeSpecialSession.trackBadgePickup
            ? Boolean(entry.checkedIn && entry.badgeReceived)
            : Boolean(entry.checkedIn);
        if (done) checkedCount++;
      });
    } else {
      targetPool.forEach((r) => {
        const p = r.dailyAttendance?.[dayKey]?.[selectedPeriod];
        if (p && (p.status === 'PRESENT' || p.status === 'LATE')) {
          checkedCount++;
        }
      });
    }
    return {
      total: targetPool.length,
      checkedCount,
      percent: targetPool.length > 0 ? Math.round((checkedCount / targetPool.length) * 100) : 0,
    };
  }, [uniqueRegistrations, dayKey, selectedPeriod, selectedGroup, scannerMode, activeSpecialSession, specialScanAction]);



  return {
    scannerMode,
    setScannerMode,
    specialSessions,
    selectedSpecialSessionId,
    setSelectedSpecialSessionId,
    activeSpecialSession,
    specialScanAction,
    setSpecialScanAction,
    selectedDayNumber,
    setSelectedDayNumber,
    selectedPeriod,
    setSelectedPeriod,
    statusMode,
    setStatusMode,
    soundEnabled,
    setSoundEnabled,
    evalMode,
    setEvalMode,
    lateGraceMinutes,
    setLateGraceMinutes,
    showConfigDrawer,
    setShowConfigDrawer,
    isToolbarCollapsed,
    setIsToolbarCollapsed,
    showAdvancedControls,
    setShowAdvancedControls,
    isScreenLocked,
    setIsScreenLocked,
    periodPolicies,
    setPeriodPolicies,
    uniqueRegistrations,
    inputCode,
    setInputCode,
    isSubmitting,
    kioskState,
    recentScans,
    setRecentScans,
    lastFeedback,
    setLastFeedback,
    isCameraActive,
    setIsCameraActive,
    cameraFacing,
    setCameraFacing,
    cameraError,
    videoRef,
    canvasRef,
    inputRef,
    selectedGroup,
    setSelectedGroup,
    rightPanelTab,
    setRightPanelTab,
    checklistSearch,
    setChecklistSearch,
    availableGroups,
    scannerOfficerName,
    setScannerOfficerName,
    offlineQueue,
    syncOfflineQueue,
    isSyncingOffline,
    dayKey,
    groupRegistrations,
    stats,
    handleFormSubmit,
    processScanCode,
    handleOverrideStudentStatus,
    flushRecordedCheckins,
  };
}
