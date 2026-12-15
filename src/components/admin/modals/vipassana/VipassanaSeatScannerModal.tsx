'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  VolumeX,
  RotateCw,
  Search,
  Users,
  Clock,
  RefreshCw,
} from 'lucide-react';
import type { StudentEvent, EventRegistration } from '@/types/event';
import { playBeep, triggerHaptic } from '@/lib/utils/audio-feedback';
import { getErrorMessage } from '@/lib/utils/error';
import { getAuthUser } from '@/lib/auth-client';
import jsQR from 'jsqr';

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
}

interface VipassanaSeatScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  onCheckinSuccess: () => void;
}

function normalizeScannedQrCode(rawCode: string): string {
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

export const VipassanaSeatScannerModal: React.FC<VipassanaSeatScannerModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  onCheckinSuccess,
}) => {
  const [isCameraActive, setIsCameraActive] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scanState, setScanState] = useState<'READY' | 'SEARCHING' | 'COOLDOWN'>('READY');

  // Last Scanned Result to display prominently
  const [scannedResult, setScannedResult] = useState<{
    registration: EventRegistration;
    isAlreadyCheckedIn: boolean;
    timestamp: string;
    syncStatus: 'SYNCING' | 'SYNCED' | 'FAILED';
  } | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionScannedCount, setSessionScannedCount] = useState<number>(0);
  const [localCheckedInIds, setLocalCheckedInIds] = useState<Set<string>>(() => new Set());

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isSearchingRef = useRef<boolean>(false);
  const cooldownUntilRef = useRef<number>(0);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScannedCodeRef = useRef<string>('');
  const lastScanTimestampRef = useRef<number>(0);
  const localCheckedInIdsRef = useRef<Set<string>>(new Set());
  const hasNewCheckinRef = useRef<boolean>(false);

  // Fast O(1) lookup by studentCode, groupSpecificCode, or id
  const registrationLookup = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations.forEach((r) => {
      if (r.studentCode) map.set(r.studentCode.trim().toLowerCase(), r);
      if (r.groupSpecificCode) map.set(r.groupSpecificCode.trim().toLowerCase(), r);
      if (r.id) map.set(r.id.trim().toLowerCase(), r);
    });
    return map;
  }, [registrations]);

  // Total seated in this event (includes optimistic local check-ins)
  const totalSeated = useMemo(() => {
    return registrations.filter(
      (r) => Boolean(r.seatNumber && (r.seatCheckinAt || localCheckedInIds.has(r.id)))
    ).length;
  }, [registrations, localCheckedInIds]);

  const clearCooldown = useCallback(() => {
    if (cooldownTimerRef.current) {
      clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    cooldownUntilRef.current = 0;
    lastScannedCodeRef.current = '';
    setScanState('READY');
  }, []);

  const startCooldown = useCallback((durationMs: number) => {
    if (cooldownTimerRef.current) {
      clearTimeout(cooldownTimerRef.current);
    }
    cooldownUntilRef.current = Date.now() + durationMs;
    setScanState('COOLDOWN');
    cooldownTimerRef.current = setTimeout(() => {
      cooldownUntilRef.current = 0;
      setScanState('READY');
      cooldownTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const handleCloseModal = useCallback(() => {
    if (hasNewCheckinRef.current) {
      hasNewCheckinRef.current = false;
      onCheckinSuccess();
    }
    onClose();
  }, [onCheckinSuccess, onClose]);

  const sendSeatCheckinRequest = useCallback(
    async (cleanCode: string) => {
      const payload = {
        action: 'seat_scan_checkin',
        eventId: event.id,
        studentCodeOrId: cleanCode,
      };

      let res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      // Auto-recover session on mobile if 401/403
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

      return res.json();
    },
    [event.id]
  );

  const handleProcessCode = useCallback(
    async (rawCode: string, isManual = false) => {
      const clean = normalizeScannedQrCode(rawCode);
      if (!clean || isSearchingRef.current) return;

      const now = Date.now();
      const cleanLower = clean.toLowerCase();

      if (!isManual) {
        // Respect short pacing cooldown so camera doesn't double-fire mid-transition
        if (now < cooldownUntilRef.current) return;
        // Prevent re-scanning the exact same badge within 3 seconds
        if (cleanLower === lastScannedCodeRef.current && now - lastScanTimestampRef.current < 3000) {
          return;
        }
      }

      lastScannedCodeRef.current = cleanLower;
      lastScanTimestampRef.current = now;
      setErrorMessage(null);
      setManualInput('');

      const localMatch = registrationLookup.get(cleanLower);
      const timeStr = new Date().toLocaleTimeString('th-TH');

      // FAST PATH (Optimistic UI < 0.1s): Found in preloaded registrations!
      if (localMatch) {
        const alreadyChecked = Boolean(
          localMatch.seatCheckinAt || localCheckedInIdsRef.current.has(localMatch.id)
        );

        if (soundEnabled) {
          playBeep(alreadyChecked ? 'WARN' : 'SUCCESS');
        }
        triggerHaptic(alreadyChecked ? 'WARN' : 'SUCCESS');

        localCheckedInIdsRef.current.add(localMatch.id);
        setLocalCheckedInIds(new Set(localCheckedInIdsRef.current));
        hasNewCheckinRef.current = true;

        setScannedResult({
          registration: localMatch,
          isAlreadyCheckedIn: alreadyChecked,
          timestamp: timeStr,
          syncStatus: 'SYNCING',
        });
        setSessionScannedCount((prev) => prev + 1);
        startCooldown(1400);

        // Background server save (does NOT block scanning the next student!)
        void sendSeatCheckinRequest(clean)
          .then((data) => {
            if (data?.success && data.registration) {
              const mergedReg: EventRegistration = {
                ...localMatch,
                ...data.registration,
                yearLevel: data.registration.yearLevel ?? localMatch.yearLevel,
                major: data.registration.major || localMatch.major,
              };
              setScannedResult((prev) =>
                prev && prev.registration.id === localMatch.id
                  ? {
                      ...prev,
                      registration: mergedReg,
                      isAlreadyCheckedIn: Boolean(data.isAlreadyCheckedIn ?? prev.isAlreadyCheckedIn),
                      syncStatus: 'SYNCED',
                    }
                  : prev
              );
            } else {
              setScannedResult((prev) =>
                prev && prev.registration.id === localMatch.id
                  ? { ...prev, syncStatus: 'FAILED' }
                  : prev
              );
            }
          })
          .catch(() => {
            setScannedResult((prev) =>
              prev && prev.registration.id === localMatch.id
                ? { ...prev, syncStatus: 'FAILED' }
                : prev
            );
          });
        return;
      }

      // FALLBACK PATH: Student not in local list yet -> query server directly
      isSearchingRef.current = true;
      setScanState('SEARCHING');

      try {
        const data = await sendSeatCheckinRequest(clean);
        if (!data?.success) {
          if (soundEnabled) playBeep('ERROR');
          triggerHaptic('ERROR');
          setErrorMessage(data?.error || `ไม่พบข้อมูลผู้เข้าร่วม (${clean}) ในโครงการนี้`);
          setScannedResult(null);
          startCooldown(1800);
        } else {
          if (soundEnabled) {
            playBeep(data.isAlreadyCheckedIn ? 'WARN' : 'SUCCESS');
          }
          triggerHaptic(data.isAlreadyCheckedIn ? 'WARN' : 'SUCCESS');
          if (data.registration?.id) {
            localCheckedInIdsRef.current.add(data.registration.id);
            setLocalCheckedInIds(new Set(localCheckedInIdsRef.current));
          }
          hasNewCheckinRef.current = true;
          setScannedResult({
            registration: data.registration,
            isAlreadyCheckedIn: Boolean(data.isAlreadyCheckedIn),
            timestamp: new Date().toLocaleTimeString('th-TH'),
            syncStatus: 'SYNCED',
          });
          setSessionScannedCount((prev) => prev + 1);
          startCooldown(1400);
        }
      } catch (err: unknown) {
        if (soundEnabled) playBeep('ERROR');
        triggerHaptic('ERROR');
        setErrorMessage(getErrorMessage(err) || 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
        startCooldown(1800);
      } finally {
        isSearchingRef.current = false;
      }
    },
    [registrationLookup, soundEnabled, sendSeatCheckinRequest, startCooldown]
  );

  // Always keep ref pointing to latest handler so camera loop NEVER suffers stale closures
  const handleProcessCodeRef = useRef(handleProcessCode);
  useEffect(() => {
    handleProcessCodeRef.current = handleProcessCode;
  }, [handleProcessCode]);

  // Camera Stream Lifecycle
  useEffect(() => {
    if (!isOpen || !isCameraActive) return;
    let stream: MediaStream | null = null;
    let isCancelled = false;

    const startCamera = async () => {
      try {
        setCameraError(null);
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: cameraFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (isCancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setCameraError(getErrorMessage(err) || 'ไม่สามารถเปิดกล้องได้');
        }
      }
    };

    startCamera();

    return () => {
      isCancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, isCameraActive, cameraFacing]);

  // Fast, Low-CPU QR Scanning Loop (Hardware BarcodeDetector + Downscaled Throttled jsQR)
  useEffect(() => {
    if (!isOpen || !isCameraActive) return;

    let animFrame = 0;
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

    const tick = async (timestamp: number) => {
      if (isStopped) return;

      // Decode every ~150ms (~6-7 fps) instead of 60 fps to keep mobile responsive & cool
      if (
        !isDecoding &&
        timestamp - lastDecodeTs >= 150 &&
        !isSearchingRef.current &&
        Date.now() >= cooldownUntilRef.current &&
        videoRef.current &&
        videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA
      ) {
        isDecoding = true;
        lastDecodeTs = timestamp;
        try {
          if (detector) {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              void handleProcessCodeRef.current(barcodes[0].rawValue, false);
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
                  void handleProcessCodeRef.current(code.data, false);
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
        animFrame = requestAnimationFrame(tick);
      }
    };

    animFrame = requestAnimationFrame(tick);

    return () => {
      isStopped = true;
      cancelAnimationFrame(animFrame);
    };
  }, [isOpen, isCameraActive]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-0 sm:p-4 bg-slate-950/90 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[95vh] bg-white rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border sm:border-slate-700 overflow-hidden flex flex-col">
        {/* Compact Mobile-First Header */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 sm:p-2 bg-emerald-500/20 rounded-xl border border-emerald-400/30 shrink-0">
              <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-1.5 truncate">
                <span className="truncate">สแกนตรวจเช็คผู้เข้าที่นั่ง</span>
                <span className="text-[9px] sm:text-[10px] bg-emerald-400 text-slate-900 font-black px-1.5 py-0.5 rounded-full shrink-0">
                  FAST
                </span>
              </h3>
              <p className="text-[11px] text-emerald-200/80 truncate hidden sm:block">
                {event.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsCameraActive((v) => !v)}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                isCameraActive
                  ? 'bg-white/10 hover:bg-white/20 text-emerald-300'
                  : 'bg-rose-600 text-white'
              }`}
              title={isCameraActive ? 'พักกล้อง' : 'เปิดกล้อง'}
            >
              {isCameraActive ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setCameraFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="สลับกล้องหน้า/หลัง"
            >
              <RotateCw className="w-4 h-4 text-emerald-300" />
            </button>
            <button
              type="button"
              onClick={handleCloseModal}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-rose-600 text-white transition cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Compact Counter Bar */}
        <div className="bg-slate-900 text-slate-300 px-3 sm:px-4 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] sm:text-xs shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 truncate">
            <span>
              สแกนรอบนี้: <b className="text-emerald-400">{sessionScannedCount}</b>
            </span>
            <span>•</span>
            <span>
              เข้าที่นั่ง: <b className="text-white">{totalSeated}</b>/{registrations.length}
            </span>
          </div>
          <span className="text-[10px] sm:text-[11px] text-amber-400 font-medium shrink-0">
            QR คล้องคอ / บาร์โค้ด
          </span>
        </div>

        {/* Camera View Area (Compact on mobile so result stays visible without overlap) */}
        <div className="relative bg-black flex items-center justify-center h-[195px] sm:h-[250px] overflow-hidden shrink-0">
          {!isCameraActive ? (
            <div className="text-center p-4 text-slate-400 space-y-2">
              <CameraOff className="w-8 h-8 mx-auto text-slate-500" />
              <button
                type="button"
                onClick={() => setIsCameraActive(true)}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                แตะเพื่อเปิดกล้องสแกน
              </button>
            </div>
          ) : cameraError ? (
            <div className="text-center p-4 text-slate-400 space-y-1.5">
              <CameraOff className="w-8 h-8 mx-auto text-rose-500" />
              <p className="text-xs text-rose-400 font-bold">{cameraError}</p>
              <p className="text-[11px]">สามารถพิมพ์รหัสนิสิตที่ช่องด้านล่างแทนได้</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Overlay Target Box */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div
                  className={`w-40 h-40 sm:w-48 sm:h-48 border-2 rounded-2xl relative shadow-2xl transition-colors ${
                    scanState === 'COOLDOWN'
                      ? 'border-amber-400/90'
                      : 'border-emerald-400/80'
                  }`}
                >
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-emerald-300 -mt-1 -ml-1 rounded-tl" />
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-emerald-300 -mt-1 -mr-1 rounded-tr" />
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-emerald-300 -mb-1 -ml-1 rounded-bl" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-emerald-300 -mb-1 -mr-1 rounded-br" />
                  {scanState === 'READY' && (
                    <div className="absolute inset-x-2 top-1/2 h-0.5 bg-emerald-400/70 shadow-lg animate-pulse" />
                  )}
                </div>
              </div>

              {/* Live Readiness / Cooldown Pill at bottom of camera (never blocks viewfinder!) */}
              <div className="absolute bottom-2 inset-x-2 flex justify-center z-20">
                {scanState === 'SEARCHING' ? (
                  <span className="px-3 py-1 rounded-full bg-indigo-950/90 border border-indigo-400/70 text-indigo-200 text-[11px] font-bold flex items-center gap-1.5 shadow-lg">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    กำลังค้นหาข้อมูล...
                  </span>
                ) : scanState === 'COOLDOWN' ? (
                  <button
                    type="button"
                    onClick={clearCooldown}
                    className="px-3 py-1 rounded-full bg-emerald-600/95 hover:bg-emerald-500 border border-emerald-300 text-white text-[11px] font-black flex items-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>พบข้อมูลแล้ว • แตะเพื่อสแกนคนต่อไปทันที</span>
                  </button>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-slate-950/85 border border-emerald-500/70 text-emerald-300 text-[11px] font-black flex items-center gap-1.5 shadow-lg pointer-events-none">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>🟢 พร้อมสแกนคนต่อไป • Ready for next</span>
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Compact Manual Barcode / Student Code Input */}
        <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center gap-2 shrink-0">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="พิมพ์รหัสนิสิต หรือเลขกลุ่ม (เช่น B01T01)..."
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void handleProcessCode(manualInput, true);
                }
              }}
              className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500 font-mono"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleProcessCode(manualInput, true)}
            disabled={!manualInput.trim() || scanState === 'SEARCHING'}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs transition cursor-pointer disabled:opacity-50 shrink-0"
          >
            ค้นหา
          </button>
        </div>

        {/* Result Feedback Display Area */}
        <div className="p-3 sm:p-4 flex-1 overflow-y-auto space-y-2.5 bg-slate-50">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-800 animate-in fade-in">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="font-extrabold text-xs sm:text-sm">
                  ไม่พบข้อมูล / Record Not Found
                </div>
                <div className="text-xs break-words">{errorMessage}</div>
                <div className="text-[11px] text-rose-700 font-medium">
                  Please try scanning again or contact staff desk.
                </div>
              </div>
            </div>
          )}

          {scannedResult ? (
            <div className="bg-white rounded-2xl p-3 sm:p-4 border-2 border-emerald-500 shadow-md space-y-2.5 sm:space-y-3 animate-in zoom-in-95">
              {/* Top Status */}
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-black flex items-center gap-1 ${
                    scannedResult.isAlreadyCheckedIn
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {scannedResult.isAlreadyCheckedIn
                    ? 'เช็คชื่อซ้ำ • Already Checked In'
                    : 'เช็คชื่อเข้าที่นั่งสำเร็จ! • Seat Checked In!'}
                </span>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                  {scannedResult.syncStatus === 'SYNCING' ? (
                    <span className="text-blue-600 font-sans font-semibold flex items-center gap-1">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      บันทึก...
                    </span>
                  ) : scannedResult.syncStatus === 'FAILED' ? (
                    <span className="text-amber-600 font-sans font-semibold">⚠ บันทึกไม่สำเร็จ • Retry</span>
                  ) : (
                    <span className="text-emerald-600 font-sans font-semibold">✓ บันทึกแล้ว • Saved</span>
                  )}
                  <span className="flex items-center gap-0.5">
                    <Clock className="w-3 h-3" />
                    {scannedResult.timestamp}
                  </span>
                </div>
              </div>

              {/* Huge Bold Seat Banner */}
              <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-2.5 sm:p-4 rounded-xl shadow-inner text-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-200">
                  หมายเลขที่นั่งของคุณ (YOUR SEAT)
                </div>
                <div className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-md">
                  {scannedResult.registration.seatNumber || 'ยังไม่กำหนด / TBA'}
                </div>
                <div className="text-xs sm:text-sm font-bold text-emerald-100 mt-0.5">
                  {scannedResult.registration.seatZone || 'โซนมาตรฐาน / Standard Zone'}
                </div>
              </div>

              {/* Participant Details (Mobile-optimized & Bilingual: Student ID, Year Level, Major clearly visible) */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="col-span-2 p-2 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="text-slate-500 text-[10.5px]">ชื่อ - ฉายา / Name:</div>
                  <div className="font-extrabold text-slate-900 text-sm sm:text-base break-words">
                    {scannedResult.registration.studentName}
                  </div>
                </div>
                <div className="p-2 bg-emerald-50/70 rounded-lg border border-emerald-200/80">
                  <div className="text-emerald-700 text-[10.5px] font-semibold">รหัสนิสิต / ID:</div>
                  <div className="font-extrabold text-slate-900 font-mono text-xs sm:text-sm break-all">
                    {scannedResult.registration.studentCode}
                    {scannedResult.registration.groupSpecificCode && (
                      <span className="text-[11px] text-amber-700 font-bold ml-1">
                        ({scannedResult.registration.groupSpecificCode})
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-2 bg-indigo-50/70 rounded-lg border border-indigo-200/80">
                  <div className="text-indigo-700 text-[10.5px] font-semibold">ชั้นปี / Year:</div>
                  <div className="font-extrabold text-indigo-950 text-xs sm:text-sm">
                    {scannedResult.registration.yearLevel
                      ? `ชั้นปีที่ ${scannedResult.registration.yearLevel} (Y${scannedResult.registration.yearLevel})`
                      : '-'}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-2 bg-amber-50/60 rounded-lg border border-amber-200/80">
                  <div className="text-amber-800 text-[10.5px] font-semibold">สาขาวิชา / Major:</div>
                  <div className="font-bold text-slate-900 text-xs sm:text-sm break-words">
                    {scannedResult.registration.major || 'คณะพุทธศาสตร์ / Faculty of Buddhism'}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-2 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="text-slate-500 text-[10.5px]">กลุ่มปฏิบัติธรรม / Group:</div>
                  <div className="font-bold text-slate-800 text-xs sm:text-sm">
                    {scannedResult.registration.groupName ||
                      `กลุ่มที่ ${scannedResult.registration.groupNumber || '-'} (Group ${scannedResult.registration.groupNumber || '-'})`}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-slate-400 space-y-1.5">
              <Users className="w-10 h-10 mx-auto text-slate-300" />
              <p className="font-bold text-sm text-slate-600">
                พร้อมสแกนป้ายชื่อนิสิต • Ready to Scan Badge
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                ส่องกล้องไปที่ QR Code บนป้ายคล้องคอเพื่อแสดงหมายเลขที่นั่ง • Hold badge QR to camera
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
