import React from 'react';
import {
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Undo2,
  Eye,
  Armchair,
  CheckSquare,
  Eraser,
  ClipboardCheck,
} from 'lucide-react';
import type { QuickInspectBrush } from './useSeatInspectionQueue';

export interface SeatInspectionQuickBarProps {
  visible: boolean;
  quickBrush: QuickInspectBrush;
  onChangeBrush: (brush: QuickInspectBrush) => void;
  syncAttendanceMode: boolean;
  onToggleSyncAttendanceMode: (enabled: boolean) => void;
  pendingCount: number;
  isSyncing: boolean;
  syncError: string | null;
  lastSavedSummary: { count: number; savedAt: number } | null;
  autoSaveCountdownSec: number | null;
  onFlushNow: () => void;
  onDiscardPending: () => void;
}

export const SeatInspectionQuickBar: React.FC<SeatInspectionQuickBarProps> = ({
  visible,
  quickBrush,
  onChangeBrush,
  syncAttendanceMode,
  onToggleSyncAttendanceMode,
  pendingCount,
  isSyncing,
  syncError,
  lastSavedSummary,
  autoSaveCountdownSec,
  onFlushNow,
  onDiscardPending,
}) => {
  if (!visible) return null;

  const showSyncStrip =
    pendingCount > 0 || isSyncing || Boolean(syncError) || Boolean(lastSavedSummary);

  return (
    <div className="fixed bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1rem)] max-w-2xl pointer-events-none flex flex-col items-center gap-1.5">
      {/* Row 1: Auto-Save Status & Save Immediately Strip */}
      {showSyncStrip && (
        <div
          className={`pointer-events-auto w-full sm:w-auto px-3 py-2 rounded-2xl shadow-xl border backdrop-blur-md flex flex-wrap items-center justify-between sm:justify-center gap-2 text-xs transition-all animate-in slide-in-from-bottom duration-150 ${
            syncError
              ? 'bg-rose-950/95 text-rose-100 border-rose-500/70'
              : isSyncing
              ? 'bg-indigo-950/95 text-indigo-100 border-indigo-400/60'
              : pendingCount > 0
              ? 'bg-slate-900/95 text-white border-amber-400/60'
              : 'bg-emerald-900/95 text-emerald-50 border-emerald-400/60'
          }`}
        >
          {syncError ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-bold truncate">
                  ส่งไม่สำเร็จ ({pendingCount} ที่นั่งเก็บไว้ในเครื่องแล้ว)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onFlushNow}
                  className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>ลองส่งใหม่ ({pendingCount})</span>
                </button>
                <button
                  type="button"
                  onClick={onDiscardPending}
                  className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-rose-200 font-bold flex items-center gap-1 cursor-pointer transition"
                  title="ยกเลิกคิวที่ยังไม่ได้บันทึก"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : isSyncing ? (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-indigo-300 animate-spin shrink-0" />
              <span className="font-bold">
                กำลังบันทึกข้อมูลในพื้นหลัง...
                {pendingCount > 0 ? ` (${pendingCount} ที่นั่ง • แตะต่อได้เลย)` : ''}
              </span>
            </div>
          ) : pendingCount > 0 ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <div className="flex flex-wrap items-center gap-x-1.5 leading-tight">
                  <span className="font-black text-amber-300">
                    รอบันทึก {pendingCount} ที่นั่ง
                  </span>
                  {autoSaveCountdownSec !== null && (
                    <span className="text-[11px] text-slate-300">
                      (บันทึกอัตโนมัติใน {autoSaveCountdownSec} วิ)
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onFlushNow}
                  className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>บันทึกทันที ({pendingCount})</span>
                </button>
                <button
                  type="button"
                  onClick={onDiscardPending}
                  className="px-2 py-1 rounded-xl bg-white/10 hover:bg-rose-600/80 text-slate-300 hover:text-white font-bold flex items-center gap-1 cursor-pointer transition"
                  title="ยกเลิกรายการที่ยังไม่ได้บันทึกทั้งหมด"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ยกเลิก</span>
                </button>
              </div>
            </>
          ) : lastSavedSummary ? (
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="font-bold">
                บันทึกการตรวจที่นั่งเรียบร้อย ({lastSavedSummary.count} ที่นั่ง)
              </span>
            </div>
          ) : null}
        </div>
      )}

      {/* Row 2: Quick-Tap Brush Mode Selector */}
      <div className="pointer-events-auto bg-slate-900/95 text-white px-2 py-1.5 rounded-2xl shadow-2xl border border-slate-700/80 backdrop-blur-md flex items-center gap-1 sm:gap-1.5 max-w-full overflow-x-auto no-scrollbar">
        <span className="hidden sm:inline text-[10.5px] font-bold text-slate-400 pl-1.5 pr-0.5 whitespace-nowrap">
          โหมดแตะบนผัง:
        </span>

        <button
          type="button"
          onClick={() => onChangeBrush('MARK_EMPTY')}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center gap-1 whitespace-nowrap transition cursor-pointer ${
            quickBrush === 'MARK_EMPTY'
              ? 'bg-rose-600 text-white ring-2 ring-rose-300 shadow-sm'
              : 'bg-white/10 hover:bg-white/20 text-rose-200'
          }`}
          title="แตะช่องที่นั่งบนผังเพื่อทำเครื่องหมายว่าที่นั่งว่าง (ไม่อยู่) ทันที"
        >
          <Armchair className="w-3.5 h-3.5 shrink-0" />
          <span>แตะ=ไม่อยู่</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeBrush('MARK_PRESENT')}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center gap-1 whitespace-nowrap transition cursor-pointer ${
            quickBrush === 'MARK_PRESENT'
              ? 'bg-emerald-600 text-white ring-2 ring-emerald-300 shadow-sm'
              : 'bg-white/10 hover:bg-white/20 text-emerald-200'
          }`}
          title="แตะช่องที่นั่งบนผังเพื่อทำเครื่องหมายว่านั่งอยู่ปกติทันที"
        >
          <CheckSquare className="w-3.5 h-3.5 shrink-0" />
          <span>แตะ=อยู่ปกติ</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeBrush('CLEAR')}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap transition cursor-pointer ${
            quickBrush === 'CLEAR'
              ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200 shadow-sm'
              : 'bg-white/10 hover:bg-white/20 text-slate-300'
          }`}
          title="แตะช่องที่นั่งบนผังเพื่อล้างสถานะการตรวจรอบนี้"
        >
          <Eraser className="w-3.5 h-3.5 shrink-0" />
          <span>ล้างค่า</span>
        </button>

        <div className="h-5 w-px bg-slate-700 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => onChangeBrush('INSPECT_DETAIL')}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap transition cursor-pointer ${
            quickBrush === 'INSPECT_DETAIL'
              ? 'bg-indigo-500 text-white ring-2 ring-indigo-300 shadow-sm'
              : 'bg-white/10 hover:bg-white/20 text-slate-300'
          }`}
          title="แตะช่องที่นั่งเพื่อเปิดดูข้อมูลนิสิตแบบละเอียด"
        >
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>ดูข้อมูล</span>
        </button>

        <div className="h-5 w-px bg-slate-700 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => onToggleSyncAttendanceMode(!syncAttendanceMode)}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center gap-1 whitespace-nowrap transition cursor-pointer border ${
            syncAttendanceMode
              ? 'bg-teal-500/25 text-teal-200 border-teal-400/70 hover:bg-teal-500/35'
              : 'bg-white/5 text-slate-400 border-slate-700 hover:bg-white/10'
          }`}
          title={
            syncAttendanceMode
              ? 'เปิดอยู่: แตะ "อยู่ปกติ" = เช็คชื่อมาปฏิบัติ (PRESENT) แทน QR • แตะ "ไม่อยู่" = ขาด (ABSENT)'
              : 'ปิดอยู่: บันทึกเฉพาะผลตรวจที่นั่ง (ไม่แก้สถานะเช็คชื่อ QR)'
          }
        >
          <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
          <span>เช็คชื่อแทน QR: {syncAttendanceMode ? 'เปิด' : 'ปิด'}</span>
        </button>
      </div>
    </div>
  );
};
