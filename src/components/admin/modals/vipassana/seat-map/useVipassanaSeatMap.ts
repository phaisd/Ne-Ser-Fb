'use client';

import { useState, useMemo, useEffect } from 'react';
import QRCode from 'qrcode';
import type { StudentEvent, EventRegistration, EventSeatingConfig, SeatZone } from '@/types/event';
import {
  generateZoneSeatCodes,
  detectParticipantStatus,
  normalizeSeatCode,
  STATUS_THEMES,
  type ParticipantStatusCategory,
} from '@/services/events/seatingUtils';
import { parseXlsxBuffer } from '@/lib/utils/xlsx-import';
import { getErrorMessage } from '@/lib/utils/error';
import {
  parseDelimitedTextToMatrix,
  parseSeatingImportMatrix,
  type ImportPreviewRow,
} from './seatImportParser';
import { useSeatMapLayoutActions } from './useSeatMapLayoutActions';
import {
  useSeatInspectionQueue,
  applyInspectionOverrides,
  type QuickInspectBrush,
} from './useSeatInspectionQueue';
import {
  INSPECTION_PERIODS,
  type InspectionPeriodKey,
  ZONE_COLORS,
  parseSeatCode,
  formatSeatCode,
  getSeatsInRectangle,
  exportSeatingXlsx,
  exportSeatingCsv,
  downloadBlankTemplate,
} from './index';

export interface UseVipassanaSeatMapOptions {
  event: StudentEvent;
  rawRegistrations?: EventRegistration[];
  initialInspectionDay?: number | 'ALL';
  onRefresh: () => void;
  onPatchRegistrations?: (updatedRegs: EventRegistration[]) => void;
  onClose: () => void;
}

export function useVipassanaSeatMap({
  event,
  rawRegistrations,
  initialInspectionDay = 'ALL',
  onRefresh,
  onPatchRegistrations,
  onClose,
}: UseVipassanaSeatMapOptions) {
  const {
    pendingMap,
    confirmedMap,
    pendingCount: pendingInspectionCount,
    isSyncing: isSyncingInspection,
    syncError: inspectionSyncError,
    lastSavedSummary: lastSavedInspectionSummary,
    autoSaveCountdownSec,
    enqueueInspection,
    flushQueueNow: flushInspectionQueueNow,
    discardPendingQueue: discardPendingInspectionQueue,
    recordConfirmedBatch,
    getPendingSeatsForPeriod,
  } = useSeatInspectionQueue({
    eventId: event.id,
    onPatchRegistrations,
  });

  // Strictly deduplicate registrations by eventId + studentCode,
  // then overlay optimistic confirmed + pending seat inspections for 0ms UI feedback.
  const baseRegistrations: EventRegistration[] = useMemo(() => {
    const seen = new Set<string>();
    return (rawRegistrations || []).filter((r: EventRegistration) => {
      if (event?.id && r.eventId && r.eventId !== event.id) return false;
      const sCode = (r.studentCode || r.id || '').trim().toLowerCase();
      const key = `${r.eventId || event?.id || ''}_${sCode}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [rawRegistrations, event?.id]);

  const registrations: EventRegistration[] = useMemo(
    () => applyInspectionOverrides(baseRegistrations, confirmedMap, pendingMap),
    [baseRegistrations, confirmedMap, pendingMap]
  );
  // Current Seating Config
  const [config, setConfig] = useState<EventSeatingConfig>(() => {
    if (event.seatingConfig && event.seatingConfig.zones && event.seatingConfig.zones.length > 0) {
      return event.seatingConfig;
    }
    // Default 1 zone: 12 rows x 15 cols = 180 seats
    return {
      enabled: true,
      layoutType: 'GRID',
      venueName: event.location || 'อาคาร มวก. 48 พรรษา คณะพุทธศาสตร์ มจร',
      roomName: 'หอประชุมใหญ่',
      zones: [
        {
          id: 'zone-a',
          name: 'โซน A (พระภิกษุ - สามเณร)',
          color: 'amber',
          rows: 10,
          cols: 15,
          prefix: '',
          description: 'ฝั่งด้านหน้า / ทิศตะวันออก',
        },
      ],
      disabledSeats: [],
      updatedAt: new Date().toISOString(),
    };
  });

  const [activeZoneId, setActiveZoneId] = useState<string>('ALL');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSeat, setSelectedSeat] = useState<string | null>(null);
  const [isConfigDrawerOpen, setIsConfigDrawerOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [autoSortBy, setAutoSortBy] = useState<
    'STATUS_GENDER' | 'STATUS_INTER' | 'VASSA' | 'MAX_CAPACITY' | 'GROUP' | 'STUDENT_CODE' | 'NAME'
  >('STATUS_GENDER');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Manual assign target student
  const [assignTargetStudentCode, setAssignTargetStudentCode] = useState<string>('');

  // Excel / CSV Import & Export Modal State
  const [isImportExportModalOpen, setIsImportExportModalOpen] = useState(false);
  const [importExportTab, setImportExportTab] = useState<'EXPORT' | 'IMPORT'>('EXPORT');

  // Print A4 Seating Chart Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importRawText, setImportRawText] = useState('');
  const [importPreviewRows, setImportPreviewRows] = useState<ImportPreviewRow[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [resetExistingSeats, setResetExistingSeats] = useState<boolean>(false);

  // Batch Seat Selection State (โหมดเลือกหลายที่นั่ง / จัดการกลุ่มทางเดินและเสา)
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [selectedSeats, setSelectedSeats] = useState<Set<string>>(new Set());
  const [lastClickedSeat, setLastClickedSeat] = useState<string | null>(null);
  const [isRangeModalOpen, setIsRangeModalOpen] = useState<boolean>(false);


  // Daily & Period Seat Inspection State (ตรวจเช็คที่นั่งรายวัน/สุ่มรอบ)
  const totalDays = useMemo(() => {
    if (event.totalDays && event.totalDays > 0) return event.totalDays;
    if (event.startDate && event.endDate) {
      const s = new Date(event.startDate).getTime();
      const e = new Date(event.endDate).getTime();
      const diff = Math.round((e - s) / 86400000) + 1;
      if (diff > 0 && diff <= 30) return diff;
    }
    return 10;
  }, [event.totalDays, event.startDate, event.endDate]);

  const [inspectionDay, setInspectionDay] = useState<number | 'ALL'>(initialInspectionDay);
  const [inspectionPeriod, setInspectionPeriod] = useState<InspectionPeriodKey>(() => {
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    if (curMin < 6 * 60) return 'p1';
    if (curMin < 12 * 60) return 'p2';
    if (curMin < 17 * 60) return 'p3';
    return 'p4';
  });
  const [isSavingInspection, setIsSavingInspection] = useState(false);
  const [isAbsentReportOpen, setIsAbsentReportOpen] = useState(false);
  const [quickBrush, setQuickBrush] = useState<QuickInspectBrush>('INSPECT_DETAIL');
  const [syncAttendanceMode, setSyncAttendanceModeState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem('vipassana_seat_sync_attendance_mode');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const setSyncAttendanceMode = (enabled: boolean) => {
    setSyncAttendanceModeState(enabled);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('vipassana_seat_sync_attendance_mode', String(enabled));
      } catch {
        // ignore storage errors
      }
    }
  };

  // Mobile QR Code Modal State
  const [isMobileQrOpen, setIsMobileQrOpen] = useState(false);
  const [mobileSeatInspectQrDataUrl, setMobileSeatInspectQrDataUrl] = useState('');
  const [mobileScannerQrDataUrl, setMobileScannerQrDataUrl] = useState('');
  const [mobileSeatingQrDataUrl, setMobileSeatingQrDataUrl] = useState('');
  const [copiedMobileUrl, setCopiedMobileUrl] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const mobileSeatInspectUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=SEAT_INSPECT`
    : '';
  const mobileSeatScanUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=SEAT_SCAN`
    : '';
  const mobilePublicSeatingUrl = event
    ? `${origin}/events/seating?eventId=${encodeURIComponent(event.id)}`
    : '';

  useEffect(() => {
    if (!isMobileQrOpen || !event) return;
    let active = true;

    Promise.all([
      QRCode.toDataURL(mobileSeatInspectUrl, {
        width: 380,
        margin: 1,
        color: { dark: '#312e81', light: '#ffffff' },
      }),
      QRCode.toDataURL(mobileSeatScanUrl, {
        width: 380,
        margin: 1,
        color: { dark: '#047857', light: '#ffffff' },
      }),
      QRCode.toDataURL(mobilePublicSeatingUrl, {
        width: 380,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      }),
    ])
      .then(([inspectQr, scannerQr, seatingQr]) => {
        if (!active) return;
        setMobileSeatInspectQrDataUrl(inspectQr);
        setMobileScannerQrDataUrl(scannerQr);
        setMobileSeatingQrDataUrl(seatingQr);
      })
      .catch((err) => console.error('Failed to generate mobile seating QR:', err));

    return () => {
      active = false;
    };
  }, [isMobileQrOpen, event, mobileSeatInspectUrl, mobileSeatScanUrl, mobilePublicSeatingUrl]);

  const handleCopyMobileUrl = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMobileUrl(key);
      setTimeout(() => setCopiedMobileUrl(null), 2500);
    } catch {
      alert('ไม่สามารถคัดลอกได้');
    }
  };

  // Sync state if event prop changes
  useEffect(() => {
    if (event.seatingConfig && event.seatingConfig.zones && event.seatingConfig.zones.length > 0) {
      setConfig(event.seatingConfig);
    }
  }, [event]);

  // Index registrations by seatNumber
  const seatOccupantMap = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations.forEach((r) => {
      if (r.seatNumber) {
        const raw = r.seatNumber.trim().toUpperCase();
        map.set(raw, r);
        const norm = normalizeSeatCode(raw);
        if (norm) {
          map.set(norm, r);
        }
      }
    });
    return map;
  }, [registrations]);

  // Calculate stats
  const stats = useMemo(() => {
    let totalGridSlots = 0;
    const validGridSeats = new Set<string>();

    config.zones.forEach((z) => {
      totalGridSlots += z.rows * z.cols;
      for (let r = 0; r < z.rows; r++) {
        for (let c = 0; c < z.cols; c++) {
          validGridSeats.add(formatSeatCode(z, r, c).toUpperCase());
        }
      }
    });

    // Only count disabled seats that actually belong to the current zone grids
    // (ignores stale seat codes left over from earlier zone prefixes/dimensions).
    const activeDisabledSet = new Set(
      (config.disabledSeats || [])
        .map((s) => s.trim().toUpperCase())
        .filter((s) => validGridSeats.has(s))
    );

    const activeSeats = totalGridSlots - activeDisabledSet.size;
    const assignedCount = registrations.filter((r) => Boolean(r.seatNumber)).length;
    const checkedInCount = registrations.filter((r) => Boolean(r.seatNumber && r.seatCheckinAt)).length;
    const unassignedCount = Math.max(0, registrations.length - assignedCount);

    const occupiedActiveSeats = new Set<string>();
    const statusCounts: Record<ParticipantStatusCategory, number> = {
      MONK: 0,
      BHIKKHUNI: 0,
      SAMANERA: 0,
      MAECHI: 0,
      LAY_MALE: 0,
      LAY_FEMALE: 0,
      UNKNOWN: 0,
    };

    registrations.forEach((r) => {
      if (r.seatNumber) {
        const cat = detectParticipantStatus(r.studentName, r.role).category;
        statusCounts[cat] = (statusCounts[cat] || 0) + 1;
        const normSeat = normalizeSeatCode(r.seatNumber).toUpperCase();
        if (validGridSeats.has(normSeat) && !activeDisabledSet.has(normSeat)) {
          occupiedActiveSeats.add(normSeat);
        }
      }
    });

    return {
      totalCapacity: activeSeats,
      totalParticipants: registrations.length,
      assignedCount,
      checkedInCount,
      vacantCount: Math.max(0, activeSeats - occupiedActiveSeats.size),
      disabledCount: activeDisabledSet.size,
      unassignedCount,
      statusCounts,
    };
  }, [config, registrations]);

  // Daily & Period Inspection Stats & Absent from Seat List
  const dailyStats = useMemo(() => {
    if (inspectionDay === 'ALL') return null;
    const dayKey = `day_${inspectionDay}`;

    const absentList: Array<{
      reg: EventRegistration;
      seatNumber: string;
      scanTime?: string;
      type: 'SCANNED_ABSENT' | 'EMPTY_SEAT';
    }> = [];

    let scannedTotal = 0;
    let presentInSeat = 0;
    let absentFromSeat = 0;
    let emptySeatUnscanned = 0;
    let unscannedPresent = 0;
    let notScanned = 0;

    registrations.forEach((r) => {
      if (!r.seatNumber) return;
      const att = r.dailyAttendance?.[dayKey]?.[inspectionPeriod];
      const isScanned = Boolean(att && (att.status === 'PRESENT' || att.status === 'LATE' || att.checkInTime));
      const occ = att?.seatOccupied;

      if (isScanned) {
        scannedTotal++;
        if (occ === false) {
          absentFromSeat++;
          absentList.push({
            reg: r,
            seatNumber: r.seatNumber,
            scanTime: att?.checkInTime,
            type: 'SCANNED_ABSENT',
          });
        } else if (occ === true) {
          presentInSeat++;
        }
      } else {
        if (occ === true) {
          unscannedPresent++;
        } else if (occ === false) {
          emptySeatUnscanned++;
          absentList.push({
            reg: r,
            seatNumber: r.seatNumber,
            scanTime: undefined,
            type: 'EMPTY_SEAT',
          });
        } else {
          notScanned++;
        }
      }
    });

    return {
      dayKey,
      scannedTotal,
      presentInSeat,
      absentFromSeat,
      emptySeatUnscanned,
      totalAbsentCount: absentFromSeat + emptySeatUnscanned,
      unscannedPresent,
      notScanned,
      absentList,
    };
  }, [registrations, inspectionDay, inspectionPeriod]);

  // Handle Save Seat Inspection for a single seat (0ms Optimistic UI + Background Auto-Save Batch Queue)
  const handleSaveSeatInspection = (
    target: { registrationId?: string; studentCode?: string; seatNumber?: string },
    seatOccupied: boolean | null
  ) => {
    if (inspectionDay === 'ALL') return;
    const dayKey = `day_${inspectionDay}`;
    enqueueInspection(target, dayKey, inspectionPeriod, seatOccupied, syncAttendanceMode);
  };

  // Handle Batch Mark All Scanned (or All Assigned Seats in Check-in Mode) as Occupied
  const handleMarkAllScannedOccupied = async () => {
    if (inspectionDay === 'ALL') return;
    const dayKey = `day_${inspectionDay}`;

    const assignedRegs = registrations.filter((r) => Boolean(r.seatNumber));
    const scannedInRegs = assignedRegs.filter((r) => {
      const att = r.dailyAttendance?.[dayKey]?.[inspectionPeriod];
      return Boolean(att && (att.status === 'PRESENT' || att.status === 'LATE' || att.checkInTime));
    });

    // In Mode B (syncAttendanceMode ON), if nobody scanned QR yet (or admin uses seat map directly for attendance),
    // mark ALL assigned seats as PRESENT + Occupied so admin only taps empty cushions!
    const useAllAssigned = syncAttendanceMode;
    const targetRegs = useAllAssigned ? assignedRegs : scannedInRegs;

    if (targetRegs.length === 0) {
      alert(
        useAllAssigned
          ? 'ยังไม่มีนิสิตที่ถูกจัดลงผังที่นั่งในโครงการนี้'
          : `ยังไม่พบข้อมูลผู้สแกนเข้าในรอบนี้ (วันที่ ${inspectionDay} • ${
              INSPECTION_PERIODS.find((p) => p.id === inspectionPeriod)?.nameTh
            })\n\n💡 หากไม่ได้สแกน QR ในรอบนี้ ให้เปิดสวิตช์ "เช็คชื่อแทน QR" ที่แถบด้านล่าง`
      );
      return;
    }

    const confirmText = useAllAssigned
      ? `ยืนยันเช็คชื่อผู้มีที่นั่งทั้งหมด ${targetRegs.length} ท่านว่า "มาปฏิบัติและอยู่ที่นั่งครบ" (PRESENT)?\n\nหลังจากกดแล้ว ระบบจะเปิดโหมด "แตะ=ไม่อยู่" ให้ทันที เพื่อให้ท่านเดินแตะเฉพาะเบาะที่ว่างได้เลย`
      : `ยืนยันตั้งค่าผู้สแกนเข้าทั้งหมด ${targetRegs.length} ท่านว่า "อยู่ที่นั่งครบ"?\n\nหลังจากกดแล้ว ท่านสามารถดูผังและแตะเฉพาะเก้าอี้/เบาะที่ว่างได้ทันที`;

    if (!confirm(confirmText)) {
      return;
    }

    // Apply optimistic update immediately so map turns green right away
    recordConfirmedBatch(
      targetRegs.map((r) => ({
        dayKey,
        periodKey: inspectionPeriod,
        registrationId: r.id,
        studentCode: r.studentCode,
        seatNumber: r.seatNumber,
        seatOccupied: true,
        syncAttendance: useAllAssigned,
      }))
    );

    setIsSavingInspection(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record_daily_seat_inspection',
          eventId: event.id,
          dayKey,
          periodKey: inspectionPeriod,
          syncAttendance: useAllAssigned,
          records: targetRegs.map((r) => ({
            registrationId: r.id,
            studentCode: r.studentCode,
            seatNumber: r.seatNumber,
            seatOccupied: true,
            syncAttendance: useAllAssigned,
          })),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'บันทึกไม่สำเร็จ');

      const updatedRegs = data?.data?.updatedRegistrations;
      if (Array.isArray(updatedRegs) && updatedRegs.length > 0 && onPatchRegistrations) {
        onPatchRegistrations(updatedRegs);
      } else {
        onRefresh();
      }

      // Switch to quick "Mark Empty" brush automatically for fastest walk-through inspection
      setQuickBrush('MARK_EMPTY');
      setMessage({
        text: useAllAssigned
          ? `✓ เช็คชื่อมาครบทั้งหมด ${targetRegs.length} ท่านเรียบร้อย เปิดโหมด "แตะ=ไม่อยู่" ให้แล้ว แตะเบาะว่างบนผังได้เลย`
          : `✓ ตั้งค่าผู้สแกนแล้ว ${targetRegs.length} ท่านว่า "อยู่ที่นั่ง" เรียบร้อย เปิดโหมด "แตะ=ไม่อยู่" ให้แล้ว แตะเบาะว่างบนผังได้เลย`,
        type: 'success',
      });
    } catch (err: unknown) {
      setMessage({ text: getErrorMessage(err) || 'เกิดข้อผิดพลาด', type: 'error' });
    } finally {
      setIsSavingInspection(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  // Handle Save Seating Config
  const handleSaveConfig = async (newConfig: EventSeatingConfig) => {
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_seating_config',
          eventId: event.id,
          config: newConfig,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      setConfig(newConfig);
      setMessage({ text: 'บันทึกการตั้งค่าผังที่นั่งเรียบร้อยแล้ว', type: 'success' });
      onRefresh();
    } catch (err: unknown) {
      setMessage({ text: getErrorMessage(err) || 'เกิดข้อผิดพลาดในการบันทึก', type: 'error' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  // Handle Auto Assign Seats
  const handleAutoAssign = async () => {
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign_seats_auto',
          eventId: event.id,
          options: { sortBy: autoSortBy },
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'จัดที่นั่งไม่สำเร็จ');
      setMessage({ text: data.message || 'จัดที่นั่งอัตโนมัติสำเร็จ', type: 'success' });
      setIsAssignModalOpen(false);
      onRefresh();
    } catch (err: unknown) {
      setMessage({ text: getErrorMessage(err) || 'เกิดข้อผิดพลาด', type: 'error' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 3500);
    }
  };

  // Handle Clear All Seats
  const handleClearAllSeats = async () => {
    if (!confirm('ยืนยันล้างข้อมูลการจัดที่นั่งทั้งหมดของโครงการนี้?')) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'clear_event_seats',
          eventId: event.id,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'ล้างที่นั่งไม่สำเร็จ');
      setMessage({ text: data.message || 'ล้างที่นั่งทั้งหมดเรียบร้อยแล้ว', type: 'success' });
      onRefresh();
    } catch (err: unknown) {
      setMessage({ text: getErrorMessage(err) || 'เกิดข้อผิดพลาด', type: 'error' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  // Handle Reset / Deduplicate Registrations
  const [isDeduplicating, setIsDeduplicating] = useState(false);
  const handleDeduplicateRegistrations = async () => {
    if (!confirm('ยืนยันรีเซ็ตและล้างข้อมูลผู้เข้าร่วมที่ซ้ำซ้อนในโครงการนี้? (ระบบจะรวมและเก็บข้อมูลที่นั่งและการตรวจเช็คเดิมไว้)')) return;
    setIsDeduplicating(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deduplicate_registrations',
          eventId: event.id,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'รีเซ็ตข้อมูลซ้ำซ้อนไม่สำเร็จ');
      setMessage({
        text: data.message || `รีเซ็ตข้อมูลสำเร็จ คงเหลือผู้เข้าร่วม ${data.data?.totalRemaining || 309} คน`,
        type: 'success',
      });
      onRefresh();
    } catch (err: unknown) {
      setMessage({ text: getErrorMessage(err) || 'เกิดข้อผิดพลาดในการรีเซ็ตข้อมูล', type: 'error' });
    } finally {
      setIsDeduplicating(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  // ==================== EXCEL & CSV EXPORT / IMPORT ====================

  const fetchLatestRegistrationsForExport = async (): Promise<EventRegistration[]> => {
    try {
      const res = await fetch(
        `/api/events?action=registrations&eventId=${encodeURIComponent(event.id)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data) && data.data.length > 0) {
        return data.data as EventRegistration[];
      }
    } catch {
      // Fallback to in-memory registrations if offline
    }
    return registrations;
  };

  // Export Seating to Excel (.xlsx)
  const handleExportSeatingXlsx = async () => {
    const latestRegs = await fetchLatestRegistrationsForExport();
    exportSeatingXlsx(event, config, latestRegs);
  };

  // Export Seating to CSV (.csv)
  const handleExportSeatingCsv = async () => {
    const latestRegs = await fetchLatestRegistrationsForExport();
    exportSeatingCsv(event, latestRegs, config);
  };

  // Download Blank Excel Template
  const handleDownloadBlankTemplate = () => {
    downloadBlankTemplate(config);
  };

  // Parse Matrix to Preview Rows
  const processImportMatrix = (matrix: string[][]) => {
    setImportPreviewRows(parseSeatingImportMatrix(matrix, registrations));
  };

  // Handle File Upload (.xlsx or .csv)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFileName(file.name);
    try {
      if (file.name.endsWith('.xlsx')) {
        const buffer = await file.arrayBuffer();
        const matrix = await parseXlsxBuffer(buffer);
        processImportMatrix(matrix);
      } else {
        const text = await file.text();
        setImportRawText(text);
        processImportMatrix(parseDelimitedTextToMatrix(text));
      }
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาดในการอ่านไฟล์: ' + getErrorMessage(err));
    }
  };

  // Handle Paste Text
  const handlePasteText = (text: string) => {
    setImportRawText(text);
    if (!text.trim()) {
      setImportPreviewRows([]);
      return;
    }
    processImportMatrix(parseDelimitedTextToMatrix(text));
  };

  // Apply Imported Seating to System
  const handleApplyImportedSeating = async () => {
    const validRows = importPreviewRows.filter((r) => r.status !== 'NOT_FOUND');
    if (validRows.length === 0) {
      alert('ไม่พบรายการที่ถูกต้องสำหรับนำเข้า');
      return;
    }

    setIsImporting(true);
    try {
      // 1. Calculate required rows and columns from imported seat codes
      let maxRowIdx = 0;
      let maxColIdx = 0;
      let hasPrefixedZone = false;

      validRows.forEach((r) => {
        if (!r.seatNumber) return;
        const norm = normalizeSeatCode(r.seatNumber);
        // Single letter row: e.g. "A-01", "S-14"
        const singleMatch = norm.match(/^([A-Z])[-_](\d+)$/i);
        if (singleMatch) {
          const rowChar = singleMatch[1].toUpperCase();
          const rNum = rowChar.charCodeAt(0) - 64; // A=1, B=2, ..., S=19
          const cNum = parseInt(singleMatch[2], 10);
          if (rNum > maxRowIdx) maxRowIdx = rNum;
          if (cNum > maxColIdx) maxColIdx = cNum;
        } else {
          // Prefixed zone like "B-A-01" or numbered row like "1-01"
          const multiMatch = norm.match(/^([A-Z0-9]+)[-_]([A-Z]|\d+)[-_](\d+)$/i);
          if (multiMatch) {
            hasPrefixedZone = true;
            const rPart = multiMatch[2].toUpperCase();
            const rNum = /^[A-Z]$/.test(rPart) ? rPart.charCodeAt(0) - 64 : parseInt(rPart, 10);
            const cNum = parseInt(multiMatch[3], 10);
            if (rNum > maxRowIdx) maxRowIdx = rNum;
            if (cNum > maxColIdx) maxColIdx = cNum;
          }
        }
      });

      // 2. If imported seats require more rows/cols than current config, auto-expand and save seatingConfig
      if (maxRowIdx > 0 && config.zones.length > 0) {
        const firstZone = config.zones[0];
        const needMoreRows = maxRowIdx > firstZone.rows;
        const needMoreCols = maxColIdx > firstZone.cols;
        const needPrefixFix = !hasPrefixedZone && firstZone.prefix === 'A';

        if (needMoreRows || needMoreCols || needPrefixFix) {
          const updatedZones = config.zones.map((z, idx) => {
            if (idx === 0) {
              return {
                ...z,
                rows: Math.max(z.rows, maxRowIdx),
                cols: Math.max(z.cols, maxColIdx),
                prefix: needPrefixFix ? '' : (z.prefix || ''),
              };
            }
            return z;
          });

          const updatedConfig: EventSeatingConfig = {
            ...config,
            zones: updatedZones,
            updatedAt: new Date().toISOString(),
          };

          await fetch('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_seating_config',
              eventId: event.id,
              config: updatedConfig,
            }),
          });
          setConfig(updatedConfig);
        }
      }

      // 3. Save student seating assignments
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch_import_seating',
          eventId: event.id,
          resetExistingSeats,
          rows: validRows.map((r) => ({
            studentCode: r.studentCode,
            seatNumber: r.seatNumber ? normalizeSeatCode(r.seatNumber) : undefined,
            seatZone: r.seatZone,
            vasa: r.vasa,
            role: r.role,
            seatCheckedIn: r.seatCheckedIn,
          })),
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'นำเข้าไม่สำเร็จ');

      const assignedInFile = validRows.filter((r) => Boolean(r.seatNumber)).length;
      const unassignedInFile = validRows.length - assignedInFile;

      setMessage({
        text:
          data.message ||
          `บันทึกผังที่นั่งจากไฟล์สำเร็จ ${validRows.length} คน (มีที่นั่ง ${assignedInFile} คน${
            unassignedInFile > 0 ? `, ยังไม่มีที่นั่งในไฟล์ ${unassignedInFile} คน สามารถกด "จัดที่นั่งอัตโนมัติ" เพิ่มเติมได้` : ''
          })!`,
        type: 'success',
      });
      setIsImportExportModalOpen(false);
      setImportPreviewRows([]);
      setImportFileName('');
      setImportRawText('');
      onRefresh();
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาด: ' + getErrorMessage(err));
    } finally {
      setIsImporting(false);
    }
  };

  const {
    handleToggleDisableSeat,
    handleDesignateSeatStatus,
    handleDesignateRowStatus,
    handleDesignateColStatus,
    handleToggleColAisle,
    handleSeatClick: layoutHandleSeatClick,
    handleBatchDisableSeats,
    handleBatchEnableSeats,
    handleBatchDesignateStatus,
    handleAssignSeatManually,
    handleAddZone,
    handleRemoveZone,
    handleUpdateZone,
  } = useSeatMapLayoutActions({
    config,
    setConfig,
    handleSaveConfig,
    seatOccupantMap,
    isBatchMode,
    setIsBatchMode,
    lastClickedSeat,
    setLastClickedSeat,
    setSelectedSeat,
    setSelectedSeats,
    setAssignTargetStudentCode,
    setIsSaving,
    setMessage,
    onRefresh,
  });

  const disabledSet = useMemo(
    () => new Set((config.disabledSeats || []).map((s) => s.trim().toUpperCase())),
    [config.disabledSeats]
  );

  // Quick-Tap Inspection click handler:
  // When in daily inspection mode with a quick brush active (not INSPECT_DETAIL and not layout batch mode),
  // a single tap on an occupied seat updates status in 0ms and queues background auto-save without opening modal.
  const handleSeatClick = (seatCode: string, e: React.MouseEvent, zone: SeatZone) => {
    const upperCode = seatCode.toUpperCase();
    if (
      inspectionDay !== 'ALL' &&
      !isBatchMode &&
      !e.shiftKey &&
      quickBrush !== 'INSPECT_DETAIL'
    ) {
      if (disabledSet.has(upperCode)) return;
      const occupant = seatOccupantMap.get(upperCode);
      if (!occupant) return;

      const dayKey = `day_${inspectionDay}`;
      const currentVal = occupant.dailyAttendance?.[dayKey]?.[inspectionPeriod]?.seatOccupied;
      let nextVal: boolean | null = null;
      if (quickBrush === 'MARK_EMPTY') {
        nextVal = currentVal === false ? null : false;
      } else if (quickBrush === 'MARK_PRESENT') {
        nextVal = currentVal === true ? null : true;
      } else if (quickBrush === 'CLEAR') {
        nextVal = null;
      }

      enqueueInspection(
        {
          registrationId: occupant.id,
          studentCode: occupant.studentCode,
          seatNumber: upperCode,
        },
        dayKey,
        inspectionPeriod,
        nextVal,
        syncAttendanceMode
      );
      return;
    }

    layoutHandleSeatClick(seatCode, e, zone);
  };

  const handleChangeQuickBrush = (brush: QuickInspectBrush) => {
    setQuickBrush(brush);
    if (brush !== 'INSPECT_DETAIL') {
      if (isBatchMode) setIsBatchMode(false);
      setSelectedSeat(null);
    }
  };

  const handleCloseWithFlush = () => {
    if (pendingInspectionCount > 0) {
      void flushInspectionQueueNow({ keepalive: true });
    }
    onClose();
  };

  const pendingSeatSet = useMemo(() => {
    if (inspectionDay === 'ALL') return new Set<string>();
    return getPendingSeatsForPeriod(`day_${inspectionDay}`, inspectionPeriod);
  }, [getPendingSeatsForPeriod, inspectionDay, inspectionPeriod]);

  const filteredZones = useMemo(
    () => (activeZoneId === 'ALL' ? config.zones : config.zones.filter((z) => z.id === activeZoneId)),
    [activeZoneId, config.zones]
  );

  const selectedOccupant = selectedSeat ? seatOccupantMap.get(selectedSeat.toUpperCase()) : null;

  return {
    registrations,
    config,
    setConfig,
    activeZoneId,
    setActiveZoneId,
    zoomLevel,
    setZoomLevel,
    searchQuery,
    setSearchQuery,
    selectedSeat,
    setSelectedSeat,
    isConfigDrawerOpen,
    setIsConfigDrawerOpen,
    isAssignModalOpen,
    setIsAssignModalOpen,
    autoSortBy,
    setAutoSortBy,
    isSaving,
    message,
    setMessage,
    assignTargetStudentCode,
    setAssignTargetStudentCode,
    isImportExportModalOpen,
    setIsImportExportModalOpen,
    importExportTab,
    setImportExportTab,
    isPrintModalOpen,
    setIsPrintModalOpen,
    importFileName,
    importRawText,
    importPreviewRows,
    setImportPreviewRows,
    isImporting,
    resetExistingSeats,
    setResetExistingSeats,
    isMobileQrOpen,
    setIsMobileQrOpen,
    isBatchMode,
    setIsBatchMode,
    selectedSeats,
    setSelectedSeats,
    isRangeModalOpen,
    setIsRangeModalOpen,
    totalDays,
    inspectionDay,
    setInspectionDay,
    inspectionPeriod,
    setInspectionPeriod,
    isSavingInspection,
    isAbsentReportOpen,
    setIsAbsentReportOpen,
    quickBrush,
    setQuickBrush: handleChangeQuickBrush,
    syncAttendanceMode,
    setSyncAttendanceMode,
    pendingInspectionCount,
    pendingSeatSet,
    isSyncingInspection,
    inspectionSyncError,
    lastSavedInspectionSummary,
    autoSaveCountdownSec,
    flushInspectionQueueNow,
    discardPendingInspectionQueue,
    handleCloseWithFlush,
    isDeduplicating,
    disabledSet,
    filteredZones,
    selectedOccupant,
    seatOccupantMap,
    stats,
    dailyStats,
    handleSaveConfig,
    handleToggleDisableSeat,
    handleDesignateSeatStatus,
    handleDesignateRowStatus,
    handleDesignateColStatus,
    handleToggleColAisle,
    handleSeatClick,
    handleBatchDisableSeats,
    handleBatchEnableSeats,
    handleBatchDesignateStatus,
    mobileSeatInspectQrDataUrl,
    mobileSeatInspectUrl,
    mobileScannerQrDataUrl,
    mobileSeatingQrDataUrl,
    mobileSeatScanUrl,
    mobilePublicSeatingUrl,
    copiedMobileUrl,
    handleCopyMobileUrl,
    handleExportSeatingXlsx,
    handleExportSeatingCsv,
    handleDownloadBlankTemplate,
    handleFileUpload,
    handlePasteText,
    handleApplyImportedSeating,
    handleSaveSeatInspection,
    handleMarkAllScannedOccupied,
    handleDeduplicateRegistrations,
    handleClearAllSeats,
    handleAutoAssign,
    handleAssignSeatManually,
    handleAddZone,
    handleRemoveZone,
    handleUpdateZone,
  };
}
