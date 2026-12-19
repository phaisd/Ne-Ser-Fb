'use client';

import React, { useState } from 'react';
import {
  X,
  Printer,
  Clock,
  Sparkles,
  Camera,
  Award,
  Users,
  CreditCard,
  ChevronDown,
  Wrench,
  ClipboardCheck,
  Maximize2,
  Minimize2,
  ArrowLeft,
  BarChart3,
} from 'lucide-react';
import { StudentEvent } from '@/types';

export type AttendanceSheetViewMode =
  | 'INTERACTIVE'
  | 'SUMMARY'
  | 'SPECIAL_SESSIONS'
  | 'PRINT_PREVIEW';

interface VipassanaAttendanceSheetHeaderProps {
  event: StudentEvent;
  activeProgram: 'THAI' | 'ENGLISH';
  viewMode: AttendanceSheetViewMode;
  setViewMode: (mode: AttendanceSheetViewMode) => void;
  isEditingPeriods: boolean;
  setIsEditingPeriods: React.Dispatch<React.SetStateAction<boolean>>;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
  onPrintA4: () => void;
  onOpenLiveScanner: () => void;
  onOpenBadgesModal: () => void;
  onOpenInterviewModal: () => void;
  onOpenCombinedEvalModal: () => void;
  onOpenGroupAssignmentModal: () => void;
  onClose: () => void;
}

export const VipassanaAttendanceSheetHeader: React.FC<VipassanaAttendanceSheetHeaderProps> = ({
  event,
  activeProgram,
  viewMode,
  setViewMode,
  isEditingPeriods,
  setIsEditingPeriods,
  isFullScreen = true,
  onToggleFullScreen,
  onPrintA4,
  onOpenLiveScanner,
  onOpenBadgesModal,
  onOpenInterviewModal,
  onOpenCombinedEvalModal,
  onOpenGroupAssignmentModal,
  onClose,
}) => {
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);

  return (
    <div className="border-b border-slate-200 bg-gradient-to-r from-amber-50/90 via-white to-purple-50/90 shrink-0 print:hidden">
      {/* Responsive Header: Clean 2-line layout on mobile, single row on desktop */}
      <div className="px-3 py-2 sm:px-5 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        {/* Top Row: Title + Quick Action Buttons (Always fits mobile width without clipping) */}
        <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <h3 className="font-extrabold text-slate-900 text-xs sm:text-base leading-tight truncate">
                <span className="sm:hidden">🧘 เช็คเวลา 4 รอบ</span>
                <span className="hidden sm:inline">🧘 บันทึกเวลาปฏิบัติธรรม 4 รอบ & พิมพ์เอกสารทางการ</span>
              </h3>
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200/80 whitespace-nowrap shrink-0">
                {activeProgram === 'ENGLISH' ? '🌐 EN' : '🇹🇭 ไทย'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate max-w-xl hidden sm:block mt-0.5">
              {event.title} • {event.location || 'อาคารวิปัสสนาธุระ มจร'}
            </p>
          </div>

          {/* Mobile-only right controls so Scanner/Tools/Close stay on Row 1 */}
          <div className="flex lg:hidden items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenLiveScanner}
              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition flex items-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
              title="เปิดจุดสแกนเช็คชื่ออัตโนมัติ (กล้องมือถือ/ปืนสแกนบาร์โค้ด)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>สแกน</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsToolsMenuOpen((v) => !v)}
                className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center cursor-pointer shadow-2xs ${
                  isToolsMenuOpen || isEditingPeriods
                    ? 'bg-purple-700 text-white border-purple-700'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                }`}
                title="เครื่องมือเพิ่มเติม"
              >
                <Wrench className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer shrink-0"
              title="ปิดหน้าต่าง"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* View Switcher + Desktop Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 w-full lg:w-auto">
          {/* View Switcher: 2x2 grid on tiny mobile, 4-col on sm+, inline flex on lg+ */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex items-center p-0.5 bg-slate-100/90 rounded-xl text-[11px] sm:text-xs font-bold border border-slate-200/80 shadow-2xs w-full lg:w-auto gap-0.5 lg:gap-0">
            <button
              type="button"
              onClick={() => setViewMode('INTERACTIVE')}
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                viewMode === 'INTERACTIVE'
                  ? 'bg-white text-purple-900 shadow-xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span className="sm:hidden">4 รอบ</span>
              <span className="hidden sm:inline">บันทึกเวลา 4 รอบ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('SUMMARY')}
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                viewMode === 'SUMMARY'
                  ? 'bg-white text-emerald-900 shadow-xs ring-2 ring-emerald-500/30 font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="สรุปผลรวมการเข้าปฏิบัติแต่ละกลุ่มและภาพรวมทุกกลุ่ม พร้อมช่องหมายเหตุแก้ไขได้"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>สรุปผลรวม</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('SPECIAL_SESSIONS')}
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                viewMode === 'SPECIAL_SESSIONS'
                  ? 'bg-white text-amber-900 shadow-xs ring-2 ring-amber-500/30 font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="ตรวจเช็ครับบัตรวันแรก พิธีเปิดโครงการฯ และกิจกรรมบรรยายพิเศษจากผู้บริหาร"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>พิธีเปิด/บรรยาย</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'PRINT_PREVIEW') {
                  onPrintA4();
                } else {
                  setViewMode('PRINT_PREVIEW');
                }
              }}
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                viewMode === 'PRINT_PREVIEW'
                  ? 'bg-white text-purple-900 shadow-xs ring-2 ring-purple-600/30 font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={viewMode === 'PRINT_PREVIEW' ? 'คลิกเพื่อสั่งพิมพ์ A4 ทันที' : 'เปิดดูแบบฟอร์มกระดาษ A4 สำหรับพิมพ์'}
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{viewMode === 'PRINT_PREVIEW' ? 'พิมพ์ A4' : 'ใบ A4'}</span>
              <span className="hidden sm:inline">{viewMode === 'PRINT_PREVIEW' ? '🖨️ พิมพ์ A4' : 'แบบฟอร์ม A4'}</span>
            </button>
          </div>

          {/* Desktop-only Quick Scanner Shortcut */}
          <button
            type="button"
            onClick={onOpenLiveScanner}
            className="hidden lg:flex px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
            title="เปิดจุดสแกนเช็คชื่ออัตโนมัติ (กล้องมือถือ/ปืนสแกนบาร์โค้ด)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>จุดสแกนสด</span>
          </button>

          {/* Consolidated Quick Tools Dropdown (Desktop trigger; shared menu rendered cleanly) */}
          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => setIsToolsMenuOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap ${
                isToolsMenuOpen || isEditingPeriods
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
              }`}
              title="เครื่องมือที่เกี่ยวข้อง (แก้ไขเวลา 4 รอบ, ป้ายคล้องคอ, สอบอารมณ์, วุฒิบัตร, มอบหมายกลุ่ม)"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>เครื่องมือ</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            </button>
          </div>

          {/* Desktop Full-Page / Card Mode Toggle */}
          {onToggleFullScreen && (
            <button
              type="button"
              onClick={onToggleFullScreen}
              className="hidden lg:flex px-2 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition cursor-pointer shrink-0 items-center gap-1 text-xs font-bold shadow-2xs"
              title={isFullScreen ? 'ย่อเป็นหน้าต่างการ์ด' : 'ขยายเต็มหน้าจอ (Page)'}
            >
              {isFullScreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {/* Desktop Back / Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-950 font-bold text-xs transition cursor-pointer shrink-0 shadow-2xs"
            title="กลับหน้าจัดการกิจกรรม"
          >
            {isFullScreen ? (
              <>
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>กลับ</span>
              </>
            ) : (
              <X className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Shared Consolidated Tools Dropdown Menu (works cleanly on both mobile and desktop) */}
      {isToolsMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setIsToolsMenuOpen(false)}
          />
          <div className="fixed right-3 top-12 sm:right-5 sm:top-14 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150 text-xs">
            <button
              type="button"
              onClick={() => {
                setIsToolsMenuOpen(false);
                setViewMode('INTERACTIVE');
                setIsEditingPeriods((v) => !v);
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-purple-50 flex items-center gap-2.5 font-bold text-purple-950 cursor-pointer"
            >
              <Clock className="w-4 h-4 text-purple-600 shrink-0" />
              <div>
                <div>{isEditingPeriods ? 'ปิดแผงแก้ไขเวลา 4 รอบ' : 'แก้ไขช่วงเวลา 4 รอบ'}</div>
                <div className="text-[10.5px] font-normal text-slate-500">เช้ามืด, เช้า, บ่าย, ค่ำ</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsToolsMenuOpen(false);
                onOpenBadgesModal();
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-purple-50 flex items-center gap-2.5 font-bold text-slate-800 cursor-pointer"
            >
              <CreditCard className="w-4 h-4 text-purple-600 shrink-0" />
              <div>
                <div>พิมพ์ป้ายชื่อคล้องคอ</div>
                <div className="text-[10.5px] font-normal text-slate-500">QR Code + 2 หน้าอัตโนมัติ</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsToolsMenuOpen(false);
                onOpenInterviewModal();
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-amber-50 flex items-center gap-2.5 font-bold text-slate-800 cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <div>สอบอารมณ์ (สติปัฏฐาน 4)</div>
                <div className="text-[10.5px] font-normal text-slate-500">บันทึกผลสอบพระวิปัสสนาจารย์</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsToolsMenuOpen(false);
                onOpenCombinedEvalModal();
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-teal-50 flex items-center gap-2.5 font-bold text-slate-800 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
              <div>
                <div>ประเมินผล & วุฒิบัตร</div>
                <div className="text-[10.5px] font-normal text-slate-500">สรุป 2 มิติ และออกวุฒิบัตร</div>
              </div>
            </button>

            <hr className="my-1 border-slate-100" />

            <button
              type="button"
              onClick={() => {
                setIsToolsMenuOpen(false);
                onOpenGroupAssignmentModal();
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-indigo-50 flex items-center gap-2.5 font-bold text-indigo-950 cursor-pointer"
            >
              <Users className="w-4 h-4 text-indigo-600 shrink-0" />
              <div>
                <div>มอบหมายผู้ดูแลกลุ่ม</div>
                <div className="text-[10.5px] font-normal text-slate-500">อาจารย์ประจำกลุ่ม & พระวิปัสสนาจารย์</div>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
