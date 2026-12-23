'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Camera,
  CameraOff,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  Volume2,
  VolumeX,
  Search,
  Check,
  RefreshCw,
  FileCheck2,
  History,
  RotateCw,
  BookOpen,
} from 'lucide-react';
import type {
  StudentEvent,
  EventRegistration,
  SatipatthanaChecklist,
  VipassanaInterviewEntry,
} from '@/types/event';
import type { EditableInterviewRow } from './VipassanaInterviewCardView';
import { playBeep, triggerHaptic } from '@/lib/utils/audio-feedback';
import { getAuthUser } from '@/lib/auth-client';
import jsQR from 'jsqr';

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
}

interface VipassanaRapidQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  rows: Record<string, EditableInterviewRow>;
  rowsSession?: number;
  selectedSession: number;
  onChangeSession?: (sessionNumber: number) => void;
  sessionDate: string;
  meditationMaster: string;
  onInterviewSaved: (
    regId: string,
    updatedRow: EditableInterviewRow,
    savedSessionNumber?: number
  ) => void;
  onSelectStudentInMainView?: (regId: string) => void;
}

const COMMON_ADVICE_TAGS = [
  'กำหนดรู้ทุกขเวทนาได้ดี สติเกาะติดอารมณ์',
  'มีสมาธิตั้งมั่น จิตสงบผ่องใส',
  'มีความง่วง (ถีนมิทธะ) ปรับลมหายใจและเดินจงกรมถี่ขึ้น',
  'มีความฟุ้งซ่าน (อุทธัจจะ) ให้ดูพองยุบให้ละเอียด',
  'เวทนาทางกายรุนแรง ให้สังเกตไตรลักษณ์ (ไม่เที่ยง)',
  'สติในอิริยาบถย่อยดีขึ้น มีความสำรวมระวัง',
  'ให้เพิ่มเวลาเดินจงกรมก่อนนั่งสมาธิ',
];

function extractCleanBadgeCode(rawCode: string): string {
  let clean = String(rawCode || '').trim();
  if (!clean) return '';

  // Support JSON payload e.g. {"studentCode":"6801401003"}
  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const parsed = JSON.parse(clean);
      clean = String(
        parsed.groupSpecificCode || parsed.studentCode || parsed.code || parsed.id || clean
      ).trim();
    } catch {}
  }

  // Support URL payload e.g. https://.../events/seating?code=B01T01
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

  // Strip prefix like VIPASSANA: or MCU:
  if (clean.includes(':')) {
    const parts = clean.split(':');
    clean = parts[parts.length - 1].trim();
  }

  return clean;
}

function summarizePracticeAttendance(reg?: EventRegistration | null): {
  daysWithAttendance: number;
  totalPeriodsPresent: number;
} {
  if (!reg) return { daysWithAttendance: 0, totalPeriodsPresent: 0 };
  const daily = reg.dailyAttendance || {};
  let totalPeriodsPresent = 0;
  let daysWithAttendance = 0;

  Object.values(daily).forEach((dayObj) => {
    if (!dayObj || typeof dayObj !== 'object') return;
    let dayCount = 0;
    Object.values(dayObj).forEach((p) => {
      if (p && (p.status === 'PRESENT' || p.status === 'LATE' || p.checkInTime)) {
        dayCount += 1;
      }
    });
    if (dayCount > 0) {
      daysWithAttendance += 1;
      totalPeriodsPresent += dayCount;
    }
  });

  if (Array.isArray(reg.attendedDays) && reg.attendedDays.length > daysWithAttendance) {
    daysWithAttendance = reg.attendedDays.length;
  }

  return { daysWithAttendance, totalPeriodsPresent };
}

export const VipassanaRapidQrScannerModal: React.FC<VipassanaRapidQrScannerModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  rows,
  rowsSession,
  selectedSession,
  onChangeSession,
  sessionDate,
  meditationMaster,
  onInterviewSaved,
  onSelectStudentInMainView,
}) => {
  // Scanner state
  const [isCameraActive, setIsCameraActive] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scanMessage, setScanMessage] = useState<{
    text: string;
    type: 'SUCCESS' | 'WARN' | 'ERROR';
  } | null>(null);

  // Active Scanned Student Row for Instant Evaluation
  const [activeRegId, setActiveRegId] = useState<string | null>(null);
  const [activeDraft, setActiveDraft] = useState<EditableInterviewRow | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [sessionSavedCount, setSessionSavedCount] = useState(0);
  // Track local interview updates saved in this scanner session so history reflects them immediately
  const [localSavedInterviews, setLocalSavedInterviews] = useState<
    Record<string, Record<string, VipassanaInterviewEntry>>
  >({});

  // Mobile-friendly switch: when a student is active on mobile, collapse camera automatically
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setIsMobileViewport(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastScannedCodeRef = useRef<string>('');
  const lastScanTimestampRef = useRef<number>(0);

  const totalSessions = Math.max(
    3,
    Number(event.meditationConfig?.totalInterviewSessions || 3)
  );
  const sessionNumbers = useMemo(
    () => Array.from({ length: totalSessions }, (_, i) => i + 1),
    [totalSessions]
  );

  // Index registrations for fast O(1) lookup by studentCode, groupSpecificCode, or id
  const registrationLookup = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations.forEach((r) => {
      if (r.studentCode) map.set(r.studentCode.trim().toLowerCase(), r);
      if (r.groupSpecificCode) map.set(r.groupSpecificCode.trim().toLowerCase(), r);
      if (r.id) map.set(r.id.trim().toLowerCase(), r);
    });
    return map;
  }, [registrations]);

  const activeRegistration = useMemo(() => {
    if (!activeRegId) return null;
    return registrations.find((r) => r.id === activeRegId) || null;
  }, [activeRegId, registrations]);

  // Merged interviews for the active student (server + saved in this scanner session)
  const activeStudentInterviews = useMemo(() => {
    if (!activeRegistration) return {} as Record<string, VipassanaInterviewEntry>;
    return {
      ...(activeRegistration.vipassanaInterviews || {}),
      ...(localSavedInterviews[activeRegistration.id] || {}),
    };
  }, [activeRegistration, localSavedInterviews]);

  // Previous / other sessions history for the active student
  const otherSessionsHistory = useMemo(() => {
    const list: Array<{ sessionNum: number; entry: VipassanaInterviewEntry }> = [];
    sessionNumbers.forEach((num) => {
      if (num === selectedSession) return;
      const entry = activeStudentInterviews[`s${num}`];
      if (entry) {
        list.push({ sessionNum: num, entry });
      }
    });
    return list;
  }, [sessionNumbers, selectedSession, activeStudentInterviews]);

  // Attendance summary for the active student
  const practiceSummary = useMemo(
    () => summarizePracticeAttendance(activeRegistration),
    [activeRegistration]
  );

  // Camera should run only when open, active, and NOT hidden behind mobile evaluation form
  const shouldRunCamera = isOpen && isCameraActive && !(isMobileViewport && Boolean(activeDraft));

  // When activeRegId or selectedSession changes, initialize draft cleanly for THAT session only
  useEffect(() => {
    if (!activeRegId) {
      setActiveDraft(null);
      return;
    }
    const reg = registrations.find((r) => r.id === activeRegId);
    const localSessionEntry = localSavedInterviews[activeRegId]?.[`s${selectedSession}`];
    const regSessionEntry = reg?.vipassanaInterviews?.[`s${selectedSession}`];
    const parentRow =
      rowsSession === undefined || rowsSession === selectedSession ? rows[activeRegId] : undefined;

    if (localSessionEntry && reg) {
      setActiveDraft({
        regId: reg.id,
        studentCode: reg.studentCode,
        groupSpecificCode: reg.groupSpecificCode,
        studentName: reg.studentName,
        vasa: reg.vasa,
        groupNumber: reg.groupNumber,
        major: reg.major,
        yearLevel: reg.yearLevel,
        programType: reg.programType,
        checklist: { ...(localSessionEntry.checklist || {}) },
        result: localSessionEntry.result || 'PENDING',
        remarks: localSessionEntry.remarks || '',
      });
    } else if (parentRow) {
      setActiveDraft({
        ...parentRow,
        checklist: { ...(parentRow.checklist || {}) },
        major: parentRow.major || reg?.major,
        yearLevel: parentRow.yearLevel ?? reg?.yearLevel,
      });
    } else if (reg) {
      setActiveDraft({
        regId: reg.id,
        studentCode: reg.studentCode,
        groupSpecificCode: reg.groupSpecificCode,
        studentName: reg.studentName,
        vasa: reg.vasa,
        groupNumber: reg.groupNumber,
        major: reg.major,
        yearLevel: reg.yearLevel,
        programType: reg.programType,
        checklist: { ...(regSessionEntry?.checklist || {}) },
        result: regSessionEntry?.result || 'PENDING',
        remarks: regSessionEntry?.remarks || '',
      });
    }
  }, [activeRegId, selectedSession, rows, rowsSession, registrations, localSavedInterviews]);

  // Process a Scanned String
  const processScanCode = useCallback(
    (rawCode: string, isManual = false) => {
      const clean = extractCleanBadgeCode(rawCode);
      if (!clean) return;

      const now = Date.now();
      const cleanLower = clean.toLowerCase();
      if (
        !isManual &&
        cleanLower === lastScannedCodeRef.current &&
        now - lastScanTimestampRef.current < 2500
      ) {
        return;
      }

      lastScannedCodeRef.current = cleanLower;
      lastScanTimestampRef.current = now;

      const target = registrationLookup.get(cleanLower);
      if (target) {
        if (soundEnabled) playBeep('SUCCESS');
        triggerHaptic('SUCCESS');
        setActiveRegId(target.id);
        setScanMessage({
          text: `พบข้อมูล: ${target.studentName} (${target.groupSpecificCode || target.studentCode})`,
          type: 'SUCCESS',
        });
      } else {
        if (soundEnabled) playBeep('WARN');
        triggerHaptic('ERROR');
        setScanMessage({
          text: `ไม่พบข้อมูลนิสิตจากรหัส: ${clean}`,
          type: 'WARN',
        });
      }
      setTimeout(() => setScanMessage(null), 3000);
    },
    [registrationLookup, soundEnabled]
  );

  // Always keep ref pointing to latest handler so camera loop never has stale closures
  const processScanCodeRef = useRef(processScanCode);
  useEffect(() => {
    processScanCodeRef.current = processScanCode;
  }, [processScanCode]);

  // Camera stream lifecycle
  useEffect(() => {
    let stream: MediaStream | null = null;
    let isCancelled = false;

    if (shouldRunCamera) {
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
          setCameraError(
            'ไม่สามารถเข้าถึงกล้องได้: ' +
              (err.message || 'โปรดตรวจสอบสิทธิ์กล้องในเบราว์เซอร์')
          );
          setIsCameraActive(false);
        });
    }

    return () => {
      isCancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [shouldRunCamera, cameraFacing]);

  // Fast, Low-CPU QR Scanning Loop (Hardware BarcodeDetector + Downscaled Throttled jsQR)
  useEffect(() => {
    if (!shouldRunCamera) return;

    let animId = 0;
    let isStopped = false;
    let isDecoding = false;
    let lastDecodeTs = 0;
    let detector: BarcodeDetectorInstance | null = null;

    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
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
      if (
        !isDecoding &&
        timestamp - lastDecodeTs >= 150 &&
        videoRef.current &&
        videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA
      ) {
        isDecoding = true;
        lastDecodeTs = timestamp;
        try {
          if (detector) {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              processScanCodeRef.current(barcodes[0].rawValue, false);
            }
          } else {
            const video = videoRef.current;
            if (video.videoWidth > 0 && video.videoHeight > 0) {
              if (!canvasRef.current) {
                canvasRef.current = document.createElement('canvas');
              }
              const canvas = canvasRef.current;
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
                  processScanCodeRef.current(code.data, false);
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
  }, [shouldRunCamera]);

  // Toggle checklist item
  const toggleCheck = (field: keyof SatipatthanaChecklist) => {
    if (!activeDraft) return;
    setActiveDraft({
      ...activeDraft,
      checklist: {
        ...activeDraft.checklist,
        [field]: !activeDraft.checklist[field],
      },
    });
  };

  // Quick Pass (1-click pass all main kayanupassana postures)
  const handleQuickPass = () => {
    if (!activeDraft) return;
    setActiveDraft({
      ...activeDraft,
      result: 'PASS',
      checklist: {
        ...activeDraft.checklist,
        standing: true,
        walking: true,
        sitting: true,
        lying: true,
      },
    });
  };

  // Return to scanner mode for next student
  const handleResetToScanner = () => {
    setActiveRegId(null);
    setActiveDraft(null);
    lastScannedCodeRef.current = '';
    setIsCameraActive(true);
  };

  // Save Interview & Scan Next (with mobile 401/403 session auto-recovery)
  const handleSaveAndScanNext = async () => {
    if (!activeDraft || !activeRegId) return;

    setIsSavingDraft(true);
    try {
      const payload = {
        action: 'save_vipassana_interview',
        eventId: event.id,
        sessionNumber: selectedSession,
        sessionDate,
        meditationMasterName: meditationMaster,
        entries: [
          {
            registrationId: activeDraft.regId,
            checklist: activeDraft.checklist,
            result: activeDraft.result,
            remarks: activeDraft.remarks,
          },
        ],
      };

      let res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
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
            body: JSON.stringify(payload),
          });
        }
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'บันทึกข้อมูลไม่สำเร็จ');
      }

      // Cache saved entry locally so switching sessions or rescanning reflects immediately
      const savedEntry: VipassanaInterviewEntry = {
        sessionNumber: selectedSession,
        date: sessionDate,
        meditationMasterName: meditationMaster || 'พระวิปัสสนาจารย์',
        checklist: { ...activeDraft.checklist },
        result: activeDraft.result,
        remarks: activeDraft.remarks,
        updatedAt: new Date().toISOString(),
      };
      setLocalSavedInterviews((prev) => ({
        ...prev,
        [activeRegId]: {
          ...(prev[activeRegId] || {}),
          [`s${selectedSession}`]: savedEntry,
        },
      }));

      const savedName = activeDraft.studentName;
      onInterviewSaved(activeRegId, activeDraft, selectedSession);
      if (soundEnabled) playBeep('SUCCESS');
      triggerHaptic('SUCCESS');

      setSessionSavedCount((c) => c + 1);
      setSaveToast(`บันทึกผลสอบครั้งที่ ${selectedSession} ของ ${savedName} เรียบร้อยแล้ว`);
      setTimeout(() => setSaveToast(null), 2600);

      // Reset active student and immediately resume camera for next scan
      setActiveRegId(null);
      setActiveDraft(null);
      lastScannedCodeRef.current = '';
      setIsCameraActive(true);
    } catch (err: unknown) {
      if (soundEnabled) playBeep('ERROR');
      triggerHaptic('ERROR');
      alert(
        'เกิดข้อผิดพลาดในการบันทึก: ' + (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSavingDraft(false);
    }
  };

  if (!isOpen) return null;

  const showCameraColumn = !isMobileViewport || !activeDraft;
  const showFormColumn = !isMobileViewport || Boolean(activeDraft);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 text-white rounded-none sm:rounded-3xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[95vh] flex flex-col shadow-2xl border-0 sm:border sm:border-slate-700 overflow-hidden">
        {/* Compact Mobile-First Header */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3.5 bg-gradient-to-r from-amber-700 via-orange-800 to-amber-950 flex items-center justify-between gap-2 shrink-0 shadow-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-amber-50 tracking-tight truncate">
                  สแกน QR สอบอารมณ์
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black bg-amber-400 text-amber-950 shrink-0">
                  ครั้งที่ {selectedSession}
                </span>
                {sessionSavedCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 shrink-0">
                    บันทึกแล้ว {sessionSavedCount}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-amber-200/90 truncate max-w-[220px] sm:max-w-md">
                {meditationMaster || 'พระวิปัสสนาจารย์'} • {event.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isMobileViewport && activeDraft && (
              <button
                type="button"
                onClick={handleResetToScanner}
                className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs transition flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>สแกนต่อ</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${
                soundEnabled ? 'bg-white/20 text-white' : 'bg-white/5 text-white/50'
              }`}
              title={soundEnabled ? 'ปิดเสียงแจ้งเตือน' : 'เปิดเสียงแจ้งเตือน'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl bg-white/15 hover:bg-rose-600 text-white transition cursor-pointer"
              title="ปิดหน้าต่างสแกน"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Session Switcher Bar (Always accessible so Master can switch round 1/2/3 in 1 tap) */}
        {onChangeSession && (
          <div className="px-3 sm:px-5 py-1.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto">
            <span className="text-[11px] text-slate-400 font-bold shrink-0">รอบสอบอารมณ์:</span>
            <div className="flex items-center gap-1.5">
              {sessionNumbers.map((num) => {
                const isSelected = selectedSession === num;
                const entry = activeStudentInterviews[`s${num}`];
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onChangeSession(num)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 whitespace-nowrap border ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    <span>ครั้งที่ {num}</span>
                    {entry?.result === 'PASS' && (
                      <span className={isSelected ? 'text-emerald-950' : 'text-emerald-400'}>✓</span>
                    )}
                    {entry?.result === 'NOT_PASS' && (
                      <span className={isSelected ? 'text-rose-950' : 'text-rose-400'}>✗</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="p-3 sm:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          {/* Left Column: Camera Viewfinder & Manual Input */}
          {showCameraColumn && (
            <div className="lg:col-span-5 flex flex-col gap-2.5">
              {saveToast && (
                <div className="p-2.5 rounded-xl bg-emerald-600/90 border border-emerald-400/60 text-white font-bold text-xs animate-in fade-in flex items-center gap-2 shadow-md">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{saveToast}</span>
                </div>
              )}

              <div className="relative h-[260px] sm:h-[300px] lg:aspect-square lg:h-auto bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-inner flex items-center justify-center">
                {isCameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {/* Viewfinder Target Box */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-6">
                      <div className="w-48 h-48 sm:w-56 sm:h-56 border-2 border-amber-400/80 rounded-3xl relative shadow-[0_0_30px_rgba(245,158,11,0.25)] flex items-center justify-center">
                        <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent absolute top-1/2 -translate-y-1/2 animate-pulse" />
                      </div>
                    </div>
                    <div className="absolute bottom-2.5 inset-x-3 flex justify-center pointer-events-none">
                      <span className="text-[11px] font-bold text-amber-200 bg-black/75 border border-amber-400/40 px-3 py-1 rounded-full backdrop-blur-xs">
                        🟢 ส่อง QR บนป้ายคล้องคอนิสิตเพื่อสอบอารมณ์
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6 text-slate-400 space-y-2">
                    <CameraOff className="w-10 h-10 mx-auto text-slate-600" />
                    <div className="font-bold text-slate-300">กล้องถูกพักไว้</div>
                    <button
                      type="button"
                      onClick={() => setIsCameraActive(true)}
                      className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold cursor-pointer hover:bg-amber-500 transition"
                    >
                      เปิดกล้องสแกน
                    </button>
                  </div>
                )}

                {/* Status Message Toast */}
                {scanMessage && (
                  <div
                    className={`absolute top-2.5 inset-x-2.5 py-2 px-3 rounded-xl text-center font-bold text-xs shadow-lg backdrop-blur-sm transition-all animate-in fade-in ${
                      scanMessage.type === 'SUCCESS'
                        ? 'bg-emerald-600/95 text-white'
                        : 'bg-rose-600/95 text-white'
                    }`}
                  >
                    {scanMessage.text}
                  </div>
                )}
              </div>

              {/* Camera Controls */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsCameraActive(!isCameraActive)}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold border border-slate-700 transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isCameraActive ? (
                    <CameraOff className="w-3.5 h-3.5" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>{isCameraActive ? 'พักกล้อง' : 'เปิดกล้อง'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCameraFacing(cameraFacing === 'environment' ? 'user' : 'environment')
                  }
                  className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
                  title="สลับกล้องหน้า/หลัง"
                >
                  <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                  <span>สลับกล้อง ({cameraFacing === 'environment' ? 'หลัง' : 'หน้า'})</span>
                </button>
              </div>

              {/* Manual QR / Code Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  processScanCode(manualInput, true);
                  setManualInput('');
                }}
                className="flex items-center gap-1.5 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700"
              >
                <Search className="w-4 h-4 text-slate-400 ml-2 shrink-0" />
                <input
                  type="text"
                  placeholder="พิมพ์รหัสนิสิต หรือเลขกลุ่ม (เช่น B01T01)..."
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  className="bg-transparent text-white placeholder-slate-400 outline-none flex-1 text-xs px-1.5 font-mono"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold transition cursor-pointer shrink-0"
                >
                  ค้นหา
                </button>
              </form>

              {cameraError && (
                <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-[11px] leading-relaxed">
                  {cameraError}
                </div>
              )}
            </div>
          )}

          {/* Right Column: Scanned Student Profile, Previous History & Evaluation Form */}
          {showFormColumn && (
            <div className="lg:col-span-7 flex flex-col bg-slate-800/60 rounded-2xl border border-slate-700 p-3 sm:p-5">
              {activeDraft ? (
                <div className="space-y-3 flex-1 flex flex-col">
                  {/* Enhanced Student Info Card (Student ID, Year Level, Major, Vassa, Group, Seat) */}
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-amber-950/60 via-slate-800 to-slate-900 border border-amber-500/40 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center justify-center text-sm font-black shrink-0 px-1 text-center leading-tight">
                          {activeDraft.groupSpecificCode ||
                            (activeDraft.groupNumber ? `ก.${activeDraft.groupNumber}` : 'นิสิต')}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-black text-amber-50 leading-snug break-words">
                            {activeDraft.studentName}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[11px] text-slate-300">
                            {activeDraft.groupNumber && (
                              <span className="px-1.5 py-0.2 rounded bg-slate-700/90 text-slate-100 font-bold">
                                กลุ่มที่ {activeDraft.groupNumber}
                              </span>
                            )}
                            {activeRegistration?.seatNumber && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-900/70 text-emerald-200 border border-emerald-700/70 font-bold">
                                ที่นั่ง {activeRegistration.seatNumber}
                              </span>
                            )}
                            {activeDraft.vasa && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-900/70 text-amber-200 border border-amber-700/70 font-bold">
                                พรรษา {activeDraft.vasa}
                              </span>
                            )}
                            <span className="text-slate-400">
                              {activeDraft.programType === 'ENGLISH' ? 'International' : 'ภาคภาษาไทย'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleQuickPass}
                        className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-[11px] sm:text-xs transition shadow-sm flex items-center gap-1 cursor-pointer shrink-0"
                        title="ให้ผ่านรอบนี้ทันทีพร้อมติ๊กอิริยาบถหลัก"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>ผ่านทันที</span>
                      </button>
                    </div>

                    {/* Dedicated Mobile-Readable Academic Strip: Student ID, Year Level, Major */}
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-950/60 rounded-xl p-2 border border-slate-700/80 text-[11px]">
                      <div>
                        <span className="text-[10px] text-slate-400 block">รหัสนิสิต:</span>
                        <span className="font-mono font-extrabold text-amber-300 text-xs break-all">
                          {activeDraft.studentCode}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">ชั้นปี:</span>
                        <span className="font-extrabold text-indigo-300 text-xs">
                          {activeDraft.yearLevel ? `ชั้นปีที่ ${activeDraft.yearLevel}` : 'ไม่ระบุชั้นปี'}
                        </span>
                      </div>
                      <div className="col-span-2 pt-1 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 mr-1">สาขาวิชา:</span>
                          <span className="font-bold text-slate-100 break-words">
                            {activeDraft.major || 'คณะพุทธศาสตร์'}
                          </span>
                        </div>
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-teal-950/80 text-teal-300 border border-teal-700/60 shrink-0 flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          ปฏิบัติแล้ว {practiceSummary.daysWithAttendance} วัน ({practiceSummary.totalPeriodsPresent} รอบ)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Previous Interview History Banner (แสดงประวัติสอบอารมณ์รอบก่อนหน้า) */}
                  {otherSessionsHistory.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-indigo-950/50 border border-indigo-700/50 space-y-1.5">
                      <div className="text-[11px] font-extrabold text-indigo-200 flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-indigo-400" />
                        <span>ประวัติสอบอารมณ์รอบอื่นของนิสิตรูปนี้</span>
                      </div>
                      <div className="space-y-1.5">
                        {otherSessionsHistory.map(({ sessionNum, entry }) => (
                          <div
                            key={sessionNum}
                            className="p-2 rounded-lg bg-slate-900/80 border border-slate-700/80 text-[11px] space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5">
                                <span className="font-black text-amber-300">ครั้งที่ {sessionNum}</span>
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                                    entry.result === 'PASS'
                                      ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                                      : entry.result === 'NOT_PASS'
                                      ? 'bg-rose-600/30 text-rose-300 border border-rose-500/40'
                                      : 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                                  }`}
                                >
                                  {entry.result === 'PASS'
                                    ? '✓ ผ่าน'
                                    : entry.result === 'NOT_PASS'
                                    ? '✗ ไม่ผ่าน'
                                    : '⏳ รอประเมิน'}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {entry.date || ''}{' '}
                                {entry.meditationMasterName ? `• ${entry.meditationMasterName}` : ''}
                              </span>
                            </div>
                            {entry.remarks && (
                              <div className="text-slate-200 leading-snug break-words">
                                คำแนะนำเดิม: <span className="text-indigo-200">{entry.remarks}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Satipatthana 4 Interactive Checklists */}
                  <div className="space-y-2.5 flex-1">
                    {/* 1. กายานุปัสสนา */}
                    <div className="p-2.5 sm:p-3 rounded-xl bg-slate-900/70 border border-slate-700/80 space-y-2">
                      <div className="font-bold text-amber-300 text-xs flex items-center justify-between">
                        <span>๑. กายานุปัสสนา (อิริยาบถหลัก & ย่อย)</span>
                        <span className="text-[10px] text-slate-400 font-normal">Kayanupassana</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                        {[
                          { key: 'standing', label: 'ขณะยืน' },
                          { key: 'walking', label: 'ขณะเดิน' },
                          { key: 'sitting', label: 'ขณะนั่ง' },
                          { key: 'lying', label: 'ขณะนอน' },
                        ].map((item) => {
                          const checked = Boolean(
                            activeDraft.checklist[item.key as keyof SatipatthanaChecklist]
                          );
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => toggleCheck(item.key as keyof SatipatthanaChecklist)}
                              className={`p-2 rounded-lg font-semibold flex items-center justify-between transition cursor-pointer border ${
                                checked
                                  ? 'bg-amber-600 text-white border-amber-500 shadow-xs'
                                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                              }`}
                            >
                              <span>{item.label}</span>
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 text-[10.5px] pt-1 border-t border-slate-800">
                        {[
                          { key: 'bathing', label: 'สรงน้ำ' },
                          { key: 'dressing', label: 'นุ่งห่ม' },
                          { key: 'eating', label: 'ฉัน/ทาน' },
                          { key: 'toileting', label: 'ขับถ่าย' },
                          { key: 'others', label: 'อื่นๆ' },
                        ].map((item) => {
                          const checked = Boolean(
                            activeDraft.checklist[item.key as keyof SatipatthanaChecklist]
                          );
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => toggleCheck(item.key as keyof SatipatthanaChecklist)}
                              className={`py-1.5 px-1.5 rounded-md font-medium text-center transition cursor-pointer border ${
                                checked
                                  ? 'bg-amber-700 text-amber-100 border-amber-600'
                                  : 'bg-slate-800/60 text-slate-400 border-slate-750 hover:bg-slate-700'
                              }`}
                            >
                              {item.label} {checked ? '✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2 & 3. เวทนา & จิต */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/80 space-y-1.5">
                        <div className="font-bold text-teal-300 text-[11px]">๒. เวทนานุปัสสนา</div>
                        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                          {[
                            { key: 'sukha', label: 'สุข' },
                            { key: 'dukkha', label: 'ทุกข์' },
                            { key: 'upekkha', label: 'เฉยๆ' },
                          ].map((item) => {
                            const checked = Boolean(
                              activeDraft.checklist[item.key as keyof SatipatthanaChecklist]
                            );
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => toggleCheck(item.key as keyof SatipatthanaChecklist)}
                                className={`p-1.5 rounded-lg font-medium text-center transition cursor-pointer border ${
                                  checked
                                    ? 'bg-teal-600 text-white border-teal-500'
                                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                                }`}
                              >
                                {item.label} {checked ? '✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/80 space-y-1.5">
                        <div className="font-bold text-sky-300 text-[11px]">๓. จิตตานุปัสสนา</div>
                        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                          {[
                            { key: 'raga', label: 'ราคะ' },
                            { key: 'dosa', label: 'โทสะ' },
                            { key: 'moha', label: 'โมหะ' },
                          ].map((item) => {
                            const checked = Boolean(
                              activeDraft.checklist[item.key as keyof SatipatthanaChecklist]
                            );
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => toggleCheck(item.key as keyof SatipatthanaChecklist)}
                                className={`p-1.5 rounded-lg font-medium text-center transition cursor-pointer border ${
                                  checked
                                    ? 'bg-sky-600 text-white border-sky-500'
                                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                                }`}
                              >
                                {item.label} {checked ? '✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 4. ธัมมานุปัสสนา */}
                    <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/80 space-y-1.5">
                      <div className="font-bold text-purple-300 text-[11px]">
                        ๔. ธัมมานุปัสสนา (นิวรณ์ 5 & อายตนะ 6)
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        {[
                          { key: 'nivarana5', label: 'กำหนดรู้นิวรณ์ ๕' },
                          { key: 'ayatana6', label: 'กำหนดรู้อายตนะ ๖' },
                        ].map((item) => {
                          const checked = Boolean(
                            activeDraft.checklist[item.key as keyof SatipatthanaChecklist]
                          );
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => toggleCheck(item.key as keyof SatipatthanaChecklist)}
                              className={`p-2 rounded-lg font-medium text-center transition cursor-pointer border ${
                                checked
                                  ? 'bg-purple-600 text-white border-purple-500'
                                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                              }`}
                            >
                              {item.label} {checked ? '✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Result Selector: PASS, NOT_PASS, PENDING */}
                    <div className="space-y-1.5">
                      <div className="font-bold text-slate-300 text-xs">
                        ผลสอบอารมณ์ครั้งที่ {selectedSession}:
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveDraft({ ...activeDraft, result: 'PASS' })}
                          className={`py-2.5 px-2 rounded-xl font-black flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                            activeDraft.result === 'PASS'
                              ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm ring-2 ring-emerald-400/50'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                          <span>ผ่าน</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveDraft({ ...activeDraft, result: 'NOT_PASS' })}
                          className={`py-2.5 px-2 rounded-xl font-black flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                            activeDraft.result === 'NOT_PASS'
                              ? 'bg-rose-600 text-white border-rose-400 shadow-sm ring-2 ring-rose-400/50'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                          }`}
                        >
                          <XCircle className="w-4 h-4 text-rose-300" />
                          <span>ไม่ผ่าน</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveDraft({ ...activeDraft, result: 'PENDING' })}
                          className={`py-2.5 px-2 rounded-xl font-black flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                            activeDraft.result === 'PENDING'
                              ? 'bg-amber-600 text-white border-amber-400 shadow-sm ring-2 ring-amber-400/50'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                          }`}
                        >
                          <Clock className="w-4 h-4 text-amber-300" />
                          <span>รอประเมิน</span>
                        </button>
                      </div>
                    </div>

                    {/* Remarks & Quick Tag Advice */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span className="font-bold">คำแนะนำสภาวะธรรมของพระอาจารย์:</span>
                        <span className="text-[10px] text-slate-400">แตะแท็กเพื่อเติมด่วน</span>
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        {COMMON_ADVICE_TAGS.map((tag, tIdx) => (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => {
                              const cur = activeDraft.remarks.trim();
                              const next = cur ? `${cur}; ${tag}` : tag;
                              setActiveDraft({ ...activeDraft, remarks: next });
                            }}
                            className="text-[10.5px] bg-slate-800 hover:bg-amber-900/60 text-slate-300 hover:text-amber-200 border border-slate-700 px-2 py-1 rounded-md transition cursor-pointer"
                          >
                            + {tag}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        placeholder="ระบุคำแนะนำสภาวะธรรม เช่น การกำหนดรู้อาการพองยุบ การจัดการกับเวทนา..."
                        value={activeDraft.remarks}
                        onChange={(e) =>
                          setActiveDraft({ ...activeDraft, remarks: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-100 placeholder-slate-500 text-xs outline-none focus:ring-2 focus:ring-amber-500/40"
                      />
                    </div>
                  </div>

                  {/* Sticky Bottom Action Buttons for One-Thumb Mobile Operation */}
                  <div className="sticky bottom-0 pt-2.5 pb-1 bg-slate-800/95 backdrop-blur-sm border-t border-slate-700 flex items-center justify-between gap-2">
                    {onSelectStudentInMainView && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStudentInMainView(activeDraft.regId);
                          onClose();
                        }}
                        className="hidden sm:inline-flex px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs transition cursor-pointer"
                      >
                        เปิดในตารางหลัก
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleResetToScanner}
                      className="px-3 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs transition cursor-pointer shrink-0"
                    >
                      ยกเลิก/สแกนใหม่
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveAndScanNext}
                      disabled={isSavingDraft}
                      className="flex-1 sm:flex-initial px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm transition shadow-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isSavingDraft ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <FileCheck2 className="w-4 h-4" />
                      )}
                      <span>
                        {isSavingDraft
                          ? 'กำลังบันทึก...'
                          : '💾 บันทึก & สแกนรูปถัดไป'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3 text-slate-400 my-auto">
                  <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
                    <Camera className="w-8 h-8 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-200 text-base">
                      พร้อมสแกน QR Code บนป้ายคล้องคอของนิสิต
                    </h4>
                    <p className="text-xs text-slate-400 max-w-sm mt-1 leading-relaxed">
                      นำกล้องส่องที่ป้ายคล้องคอของนิสิต ระบบจะเปิดประวัติสอบอารมณ์รอบก่อนหน้า
                      ข้อมูลรหัสนิสิต ชั้นปี สาขาวิชา และฟอร์มสติปัฏฐาน 4 ให้บันทึกผลทันที
                    </p>
                  </div>
                  {saveToast && (
                    <div className="p-2.5 rounded-xl bg-emerald-600/90 text-white font-bold text-xs animate-in fade-in flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{saveToast}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
