import React from 'react';
import {
  Camera,
  CameraOff,
  SwitchCamera,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { ScannerFeedback } from './types';

export interface ScannerCameraViewProps {
  isCameraActive: boolean;
  setIsCameraActive: React.Dispatch<React.SetStateAction<boolean>>;
  cameraFacing: 'environment' | 'user';
  setCameraFacing: React.Dispatch<React.SetStateAction<'environment' | 'user'>>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  kioskState: 'IDLE' | 'READY' | 'SAVING' | 'SUCCESS_COOLDOWN' | 'ERROR_COOLDOWN';
  lastFeedback: ScannerFeedback | null;
  setLastFeedback: React.Dispatch<React.SetStateAction<ScannerFeedback | null>>;
  cameraError: string | null;
}

export const ScannerCameraView: React.FC<ScannerCameraViewProps> = ({
  isCameraActive,
  setIsCameraActive,
  cameraFacing,
  setCameraFacing,
  videoRef,
  kioskState,
  lastFeedback,
  setLastFeedback,
  cameraError,
}) => {
  return (
    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-900 text-white shadow-sm">
      <div className="px-3 sm:px-4 py-1.5 sm:py-2 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-bold min-w-0">
          <Camera className="w-4 h-4 text-purple-400 shrink-0" />
          <span className="truncate">
            กล้องสแกน<span className="hidden sm:inline"> QR ป้ายคล้องคอ</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {isCameraActive && (
            <button
              type="button"
              onClick={() =>
                setCameraFacing((f) => (f === 'environment' ? 'user' : 'environment'))
              }
              className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] font-semibold cursor-pointer transition whitespace-nowrap flex items-center gap-1"
              title="สลับกล้องหน้า/หลัง"
            >
              <SwitchCamera className="w-3.5 h-3.5 text-slate-200" />
              <span className="sm:hidden">{cameraFacing === 'environment' ? 'หลัง' : 'หน้า'}</span>
              <span className="hidden sm:inline">
                สลับ ({cameraFacing === 'environment' ? 'หลัง' : 'หน้า'})
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsCameraActive((v) => !v)}
            className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition flex items-center gap-1 whitespace-nowrap ${
              isCameraActive
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isCameraActive ? (
              <>
                <CameraOff className="w-3.5 h-3.5" />
                <span className="sm:hidden">ปิด</span>
                <span className="hidden sm:inline">ปิดกล้อง</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" />
                <span>เปิดกล้อง</span>
                <span className="hidden sm:inline">สแกน</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Camera Preview Area */}
      <div
        className={`relative flex items-center justify-center bg-black/70 overflow-hidden ${
          isCameraActive ? 'h-[260px] sm:h-[295px]' : 'min-h-[190px] sm:min-h-[240px]'
        }`}
      >
        {/* HUD: SAVING IN PROGRESS */}
        {kioskState === 'SAVING' && (
          <div className="absolute top-2 left-2 right-2 z-30 px-3 py-2 rounded-xl shadow-xl border bg-indigo-950/90 text-white border-indigo-400 backdrop-blur-md flex items-center gap-2.5 animate-pulse">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4 animate-spin" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-indigo-200 truncate">
                กำลังประมวลผล QR • Processing QR
              </div>
              <div className="text-xs sm:text-sm font-black text-white truncate">
                ⏳ กำลังบันทึกข้อมูล... • Saving...
              </div>
            </div>
          </div>
        )}

        {/* COMPACT CAMERA HUD: Never blocks viewfinder or clips on small phones; full details appear cleanly below */}
        {lastFeedback && (kioskState === 'SUCCESS_COOLDOWN' || kioskState === 'ERROR_COOLDOWN') && (
          <div
            className={`absolute top-2 left-2 right-2 z-30 px-2.5 py-2 rounded-xl shadow-xl border backdrop-blur-md transition-all duration-200 animate-in fade-in slide-in-from-top-2 flex items-center gap-2 ${
              lastFeedback.isExcessive || lastFeedback.type === 'ERROR'
                ? 'bg-rose-600/95 text-white border-rose-300 shadow-rose-950/50'
                : lastFeedback.isOverDuplicateLimit
                ? 'bg-orange-600/95 text-white border-orange-300 shadow-orange-950/50'
                : lastFeedback.type === 'SUCCESS'
                ? 'bg-emerald-600/95 text-white border-emerald-300 shadow-emerald-950/50'
                : 'bg-amber-500/95 text-white border-amber-200 shadow-amber-950/50'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-black shadow-sm ${
                lastFeedback.isExcessive || lastFeedback.type === 'ERROR'
                  ? 'bg-white text-rose-700'
                  : lastFeedback.isOverDuplicateLimit
                  ? 'bg-white text-orange-700'
                  : lastFeedback.type === 'SUCCESS'
                  ? 'bg-white text-emerald-700'
                  : 'bg-white text-amber-600'
              }`}
            >
              {lastFeedback.isExcessive || lastFeedback.type === 'ERROR' ? (
                <X className="w-5 h-5" />
              ) : lastFeedback.type === 'SUCCESS' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black leading-tight truncate">
                  {lastFeedback.student
                    ? lastFeedback.isEnglish
                      ? lastFeedback.badgeTitleEn || lastFeedback.badgeTitle
                      : lastFeedback.badgeTitle
                    : `${lastFeedback.badgeTitle || '❌ ไม่พบข้อมูล'} • ${lastFeedback.badgeTitleEn || 'Not Found'}`}
                </span>
                {lastFeedback.time && (
                  <span className="font-mono text-[10px] text-white/90 shrink-0">
                    {lastFeedback.time} {lastFeedback.isEnglish ? '' : 'น.'}
                  </span>
                )}
              </div>

              {lastFeedback.student ? (
                <div className="flex items-center gap-1.5 text-xs text-white font-bold truncate mt-0.5">
                  {lastFeedback.student.groupSpecificCode && (
                    <span className="bg-black/25 px-1.5 py-0.2 rounded font-mono text-[10.5px] font-black shrink-0">
                      {lastFeedback.student.groupSpecificCode}
                    </span>
                  )}
                  <span className="truncate">{lastFeedback.student.studentName}</span>
                </div>
              ) : lastFeedback.scannedCode ? (
                <div className="text-[10.5px] text-white/95 font-mono truncate mt-0.5">
                  Code: <strong>{lastFeedback.scannedCode}</strong>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setLastFeedback(null)}
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/20 transition cursor-pointer shrink-0"
              title="ปิดการแจ้งเตือน"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isCameraActive ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* Reticle Overlay (Shifted slightly upward so bottom badge never overlaps the scan box) */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center pb-7">
              <div className="w-40 h-40 sm:w-44 sm:h-44 border border-emerald-400/50 rounded-2xl relative shadow-2xl">
                <div className="absolute -top-0.5 -left-0.5 w-5 h-5 border-t-[3px] border-l-[3px] border-emerald-400 rounded-tl-2xl" />
                <div className="absolute -top-0.5 -right-0.5 w-5 h-5 border-t-[3px] border-r-[3px] border-emerald-400 rounded-tr-2xl" />
                <div className="absolute -bottom-0.5 -left-0.5 w-5 h-5 border-b-[3px] border-l-[3px] border-emerald-400 rounded-bl-2xl" />
                <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 border-b-[3px] border-r-[3px] border-emerald-400 rounded-br-2xl" />
                <div className="w-[88%] left-[6%] h-0.5 bg-gradient-to-r from-transparent via-emerald-400/90 to-transparent absolute top-1/2 -translate-y-1/2 animate-pulse" />
              </div>
            </div>

            {/* READY STATUS BADGE INSIDE RETICLE FOOTER (Single clean pulsing dot, zero overlap) */}
            {kioskState === 'READY' && (
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-emerald-500/60 text-emerald-300 text-xs font-extrabold flex items-center gap-2 shadow-xl whitespace-nowrap animate-in fade-in">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
                <span>
                  พร้อมสแกนคนต่อไป
                  <span className="opacity-80 font-bold">
                    {' '}• <span className="sm:hidden">Next</span>
                    <span className="hidden sm:inline">Next, please</span>
                  </span>
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="p-5 sm:p-8 text-center space-y-2.5 text-slate-300">
            <button
              type="button"
              onClick={() => setIsCameraActive(true)}
              className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>แตะเพื่อเปิดกล้องสแกน QR • Tap to Open Camera</span>
            </button>
            <p className="text-[11px] text-slate-400">
              หรือใช้ปืนสแกนบาร์โค้ด USB / พิมพ์รหัสนิสิตด้านล่าง • Or enter ID below
            </p>
            {cameraError && (
              <p className="text-xs text-rose-400 font-semibold">{cameraError}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
