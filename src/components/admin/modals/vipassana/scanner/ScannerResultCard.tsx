import React from 'react';
import {
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
  Clock,
} from 'lucide-react';
import type { ScannerFeedback } from './types';

export interface ScannerResultCardProps {
  kioskState: 'IDLE' | 'READY' | 'SAVING' | 'SUCCESS_COOLDOWN' | 'ERROR_COOLDOWN';
  lastFeedback: ScannerFeedback | null;
  isCameraActive?: boolean;
}

export const ScannerResultCard: React.FC<ScannerResultCardProps> = ({
  kioskState,
  lastFeedback,
  isCameraActive = false,
}) => {
  const isErrorResult = Boolean(lastFeedback?.isExcessive || lastFeedback?.type === 'ERROR');
  const isWarnResult = Boolean(
    !isErrorResult &&
      (lastFeedback?.isOverDuplicateLimit ||
        lastFeedback?.isDuplicate ||
        lastFeedback?.type === 'WARN' ||
        lastFeedback?.status === 'LATE')
  );

  return (
    <>
      {/* COMPACT KIOSK LIVE STATUS STRIP (Single-line status indicator — zero duplication with result card below) */}
      {kioskState === 'SAVING' ? (
        <div className="bg-blue-50 border-2 border-blue-400/90 rounded-2xl px-3 py-2.5 flex items-center gap-2.5 shadow-xs animate-pulse">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <RefreshCw className="w-4 h-4 animate-spin" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-blue-700">กำลังประมวลผล • Processing</div>
            <div className="text-xs sm:text-sm font-black text-blue-950">
              ⏳ กำลังบันทึกข้อมูล... • Saving...
            </div>
          </div>
        </div>
      ) : kioskState === 'SUCCESS_COOLDOWN' && lastFeedback ? (
        <div
          className={`border-2 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shadow-sm transition-all animate-in fade-in ${
            isErrorResult
              ? 'bg-gradient-to-r from-rose-600 to-red-700 text-white border-rose-300'
              : lastFeedback.isOverDuplicateLimit
              ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white border-orange-300'
              : isWarnResult
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white border-amber-200'
              : 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white border-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center shrink-0 font-black text-sm">
              {isErrorResult ? '🚨' : isWarnResult ? '⚠️' : '✓'}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black truncate">
                {lastFeedback.isEnglish
                  ? lastFeedback.badgeTitleEn || lastFeedback.badgeTitle
                  : lastFeedback.badgeTitle}
              </div>
              <div className="text-[10.5px] opacity-90 truncate">
                {lastFeedback.isEnglish
                  ? lastFeedback.subNoteEn || lastFeedback.subNote
                  : lastFeedback.subNote}
              </div>
            </div>
          </div>
          <span className="text-[10.5px] font-black bg-black/25 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
            {lastFeedback.isEnglish ? '👉 Next, please' : '👉 เชิญท่านต่อไป'}
          </span>
        </div>
      ) : kioskState === 'ERROR_COOLDOWN' ? (
        <div className="bg-rose-600 text-white border-2 border-rose-300 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
              <X className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black truncate">
                {lastFeedback?.badgeTitle || '❌ ไม่พบรหัสนิสิต • ติดต่อเจ้าหน้าที่'}
              </div>
              <div className="text-[10.5px] text-rose-100 font-bold truncate">
                {lastFeedback?.badgeTitleEn || '❌ Not Found • Please Contact Staff'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* KIOSK READY STATE (Hidden on mobile when camera is active so it doesn't duplicate the camera's own Ready badge) */
        <div
          className={`bg-emerald-50 border-2 border-emerald-400/80 rounded-2xl px-3 py-2.5 items-center justify-between gap-2 shadow-xs transition-all ${
            isCameraActive ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="relative flex h-3.5 w-3.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-600"></span>
            </span>
            <div className="min-w-0">
              <div className="text-emerald-950 font-black text-xs sm:text-sm flex items-center gap-1.5 flex-wrap">
                <span>พร้อมสแกนคนต่อไป</span>
                <span className="text-emerald-700 font-bold text-[11px] sm:text-xs">
                  • Ready for next
                </span>
                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-200 text-emerald-900">
                  AUTO
                </span>
              </div>
              <p className="text-[11px] text-emerald-700 font-medium leading-snug">
                ส่อง QR บนป้ายคล้องคอ (ระยะ 15-20 ซม.) • Hold badge QR to camera
              </p>
            </div>
          </div>
          <div className="text-right shrink-0 hidden sm:block">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-white border border-emerald-300 text-emerald-800 shadow-2xs">
              เว้นระยะ 1.5 วิ/คน
            </span>
          </div>
        </div>
      )}

      {/* UNIFIED LIVE FEEDBACK CARD (Readable Thai & English for both Success and Error) */}
      {lastFeedback && (
        <div
          className={`p-3.5 sm:p-4 rounded-2xl border-2 transition-all animate-in fade-in slide-in-from-top-2 duration-200 shadow-md ${
            isErrorResult
              ? 'bg-gradient-to-r from-rose-50 via-red-50 to-white border-rose-400 text-rose-950'
              : lastFeedback.isOverDuplicateLimit
              ? 'bg-gradient-to-r from-orange-50 via-amber-50 to-white border-orange-400 text-orange-950'
              : isWarnResult
              ? 'bg-gradient-to-r from-amber-50 via-orange-50 to-white border-amber-400 text-amber-950'
              : 'bg-gradient-to-r from-emerald-50 via-teal-50 to-white border-emerald-400 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                isErrorResult
                  ? 'bg-rose-600 text-white'
                  : lastFeedback.isOverDuplicateLimit
                  ? 'bg-orange-600 text-white'
                  : isWarnResult
                  ? 'bg-amber-500 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {isErrorResult ? (
                <X className="w-6 h-6 sm:w-7 sm:h-7" />
              ) : isWarnResult ? (
                <AlertTriangle className="w-6 h-6 sm:w-7 sm:h-7" />
              ) : (
                <CheckCircle2 className="w-6 h-6 sm:w-7 sm:h-7" />
              )}
            </div>

            <div className="flex-1 space-y-1.5 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-black shadow-2xs ${
                    isErrorResult
                      ? 'bg-rose-700 text-white'
                      : lastFeedback.isOverDuplicateLimit
                      ? 'bg-orange-700 text-white'
                      : isWarnResult
                      ? 'bg-amber-600 text-white'
                      : 'bg-emerald-700 text-white'
                  }`}
                >
                  {lastFeedback.student
                    ? lastFeedback.isEnglish
                      ? lastFeedback.badgeTitleEn || lastFeedback.badgeTitle
                      : lastFeedback.badgeTitle
                    : lastFeedback.badgeTitle || '❌ ไม่พบข้อมูล'}
                </span>
                {!lastFeedback.student && lastFeedback.badgeTitleEn && (
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-black bg-rose-100 text-rose-900 border border-rose-300">
                    {lastFeedback.badgeTitleEn}
                  </span>
                )}
                {lastFeedback.isEnglish && (
                  <span className="bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-black px-2 py-0.5 rounded-full shadow-2xs">
                    INTER / EN
                  </span>
                )}
                {lastFeedback.time && (
                  <span className="font-mono font-bold text-xs text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {lastFeedback.time} {lastFeedback.isEnglish ? '' : 'น.'}
                    </span>
                  </span>
                )}
              </div>

              <div className="font-black text-sm sm:text-base text-slate-900 leading-snug break-words">
                {lastFeedback.message}
              </div>

              {/* Always show English companion line on errors (and bilingual sub-note when helpful) */}
              {!lastFeedback.student && (lastFeedback.messageEn || lastFeedback.subNoteEn) && (
                <div className="text-xs font-bold text-rose-800 leading-snug break-words">
                  {lastFeedback.messageEn || lastFeedback.subNoteEn}
                </div>
              )}

              {lastFeedback.student && (
                <div className="space-y-1.5 pt-1 text-xs text-slate-700">
                  {/* Highlighted Mobile Student Info Strip: Student ID, Year Level, Major */}
                  <div className="grid grid-cols-2 gap-1.5 bg-white/80 rounded-xl p-2 border border-slate-200/80">
                    <div>
                      <span className="text-[10px] text-slate-500 block">
                        {lastFeedback.isEnglish ? 'Student ID' : 'รหัสนิสิต'}
                      </span>
                      <span className="font-mono font-extrabold text-purple-950 text-xs sm:text-sm break-all">
                        {lastFeedback.student.studentCode}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">
                        {lastFeedback.isEnglish ? 'Year Level' : 'ชั้นปี'}
                      </span>
                      <span className="font-extrabold text-indigo-900 text-xs sm:text-sm">
                        {lastFeedback.student.yearLevel
                          ? lastFeedback.isEnglish
                            ? `Year ${lastFeedback.student.yearLevel}`
                            : `ชั้นปีที่ ${lastFeedback.student.yearLevel}`
                          : '-'}
                      </span>
                    </div>
                    <div className="col-span-2 pt-1 border-t border-slate-100">
                      <span className="text-[10px] text-slate-500 block">
                        {lastFeedback.isEnglish ? 'Major' : 'สาขาวิชา'}
                      </span>
                      <span className="font-bold text-slate-900 text-xs sm:text-sm break-words">
                        {lastFeedback.student.major ||
                          (lastFeedback.isEnglish ? 'Faculty of Buddhism' : 'คณะพุทธศาสตร์')}
                      </span>
                    </div>
                  </div>

                  {/* Secondary badges */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {lastFeedback.student.groupSpecificCode && (
                      <span className="px-2 py-0.5 rounded-md bg-purple-800 text-white font-black font-mono shadow-xs">
                        {lastFeedback.student.groupSpecificCode}
                      </span>
                    )}
                    {lastFeedback.student.groupNumber && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 font-bold border border-purple-200">
                        {lastFeedback.isEnglish
                          ? `Group ${lastFeedback.student.groupNumber}`
                          : `กลุ่มที่ ${lastFeedback.student.groupNumber}`}
                      </span>
                    )}
                    {lastFeedback.student.seatNumber && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold border border-emerald-200">
                        {lastFeedback.isEnglish
                          ? `Seat ${lastFeedback.student.seatNumber}`
                          : `ที่นั่ง ${lastFeedback.student.seatNumber}`}
                      </span>
                    )}
                    {lastFeedback.student.vasa && (
                      <span className="font-semibold">
                        {lastFeedback.isEnglish ? 'Vassa:' : 'พรรษา:'}{' '}
                        <strong>{lastFeedback.student.vasa}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {lastFeedback.scannedCode && !lastFeedback.student && (
                <div className="text-xs text-rose-700 font-mono pt-1 space-y-0.5 bg-white/75 rounded-xl p-2 border border-rose-200">
                  <div>
                    รหัสที่ตรวจจับได้ / Scanned Code: <strong>{lastFeedback.scannedCode}</strong>
                  </div>
                  <div className="font-sans text-[11px] text-rose-800">
                    {lastFeedback.subNote || 'กรุณาตรวจสอบว่านิสิตได้ลงทะเบียนในโครงการนี้หรือไม่'}
                  </div>
                  {lastFeedback.subNoteEn && (
                    <div className="font-sans text-[11px] text-rose-700">
                      {lastFeedback.subNoteEn}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
