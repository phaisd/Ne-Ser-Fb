'use client';

import React from 'react';
import {
  X,
  SlidersHorizontal,
  Calendar,
  RotateCcw,
  Columns3,
  LayoutGrid,
  Palette,
  MapPin,
} from 'lucide-react';
import type {
  DocLanguageMode,
  PrintColorMode,
  PrintMode,
  PrintOrientation,
  PrintSideFilter,
  RowsPerPageOption,
  VisibleColumnsState,
} from './types';

interface PrintSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  printMode: PrintMode;
  sideFilter: PrintSideFilter;
  setSideFilter: (val: PrintSideFilter) => void;
  rowsPerPageMode: RowsPerPageOption;
  setRowsPerPageMode: (val: RowsPerPageOption) => void;
  customRosterDate: string;
  setCustomRosterDate: (val: string) => void;
  rosterGroupFilterSeated: boolean;
  setRosterGroupFilterSeated: (val: boolean) => void;
  visibleColumns: VisibleColumnsState;
  setVisibleColumns: React.Dispatch<React.SetStateAction<VisibleColumnsState>>;
  visibleColCount: number;
  toggleColumn: (key: keyof VisibleColumnsState) => void;
  resetAllColumns: () => void;
  showNames: boolean;
  setShowNames: (val: boolean) => void;
  showGroupCode: boolean;
  setShowGroupCode: (val: boolean) => void;
  showStudentCode: boolean;
  setShowStudentCode: (val: boolean) => void;
  showMajor: boolean;
  setShowMajor: (val: boolean) => void;
  showZonePrefix: boolean;
  setShowZonePrefix: (val: boolean) => void;
  hasZoneTitleOverrides?: boolean;
  onResetZoneTitles?: () => void;
  docLanguage: DocLanguageMode;
  setDocLanguage: (val: DocLanguageMode) => void;
  colorMode: PrintColorMode;
  setColorMode: (val: PrintColorMode) => void;
  orientation: PrintOrientation;
  setOrientation: (val: PrintOrientation) => void;
  autoFitStudentRows: boolean;
  setAutoFitStudentRows: (val: boolean) => void;
  studentRowHeightPx: number;
  setStudentRowHeightPx: (val: number) => void;
  advisorSignHeightPx: number;
  setAdvisorSignHeightPx: (val: number) => void;
  onResetRosterHeights: () => void;
  customVenue: string;
  setCustomVenue: (val: string) => void;
  defaultEventVenue: string;
  hasPerItemVenueOverrides: boolean;
  onResetAllVenues: () => void;
}

export const PrintSettingsDrawer: React.FC<PrintSettingsDrawerProps> = ({
  isOpen,
  onClose,
  printMode,
  sideFilter,
  setSideFilter,
  rowsPerPageMode,
  setRowsPerPageMode,
  customRosterDate,
  setCustomRosterDate,
  rosterGroupFilterSeated,
  setRosterGroupFilterSeated,
  visibleColumns,
  setVisibleColumns,
  visibleColCount,
  toggleColumn,
  resetAllColumns,
  showNames,
  setShowNames,
  showGroupCode,
  setShowGroupCode,
  showStudentCode,
  setShowStudentCode,
  showMajor,
  setShowMajor,
  showZonePrefix,
  setShowZonePrefix,
  hasZoneTitleOverrides = false,
  onResetZoneTitles,
  docLanguage,
  setDocLanguage,
  colorMode,
  setColorMode,
  orientation,
  setOrientation,
  autoFitStudentRows,
  setAutoFitStudentRows,
  studentRowHeightPx,
  setStudentRowHeightPx,
  advisorSignHeightPx,
  setAdvisorSignHeightPx,
  onResetRosterHeights,
  customVenue,
  setCustomVenue,
  defaultEventVenue,
  hasPerItemVenueOverrides,
  onResetAllVenues,
}) => {
  if (!isOpen) return null;

  const isSeatMapMode = printMode === 'ALL_ZONES_OVERVIEW' || printMode === 'BY_ZONE';
  const isRosterMode = printMode === 'ROSTER_TABLE' || printMode === 'ROSTER_BY_GROUP';

  return (
    <aside className="w-full lg:w-[340px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col max-h-[55vh] lg:max-h-none overflow-hidden no-print print:hidden shadow-inner">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-blue-600" />
          <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
            ตั้งค่าหน้ากระดาษและตาราง
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
          title="ปิดแผงตั้งค่าเพื่อดูตัวอย่างเต็มจอ"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {/* 1. Paper Orientation, Color & Language */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-blue-600" />
            <span>1. หน้ากระดาษ สถานที่ และโหมดสี</span>
          </div>

          {/* Editable Venue / Location (Global default + per-zone/group inline note) */}
          <div className="space-y-1 bg-blue-50/50 p-2.5 rounded-xl border border-blue-200/80">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-blue-950 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>สถานที่จัดกิจกรรม (พิมพ์แก้ไขได้)</span>
              </label>
              {(customVenue !== defaultEventVenue || hasPerItemVenueOverrides) && (
                <button
                  type="button"
                  onClick={onResetAllVenues}
                  className="text-[10.5px] font-bold text-blue-700 hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
                  title="คืนค่าสถานที่กลับตามที่ระบุในโครงการ"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>รีเซ็ต</span>
                </button>
              )}
            </div>
            <input
              type="text"
              value={customVenue}
              onChange={(e) => setCustomVenue(e.target.value)}
              placeholder={defaultEventVenue}
              className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-blue-200 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-hidden"
            />
            <p className="text-[10px] text-slate-500 leading-snug">
              💡 สามารถคลิกแก้ไขตรงคำว่า <strong>สถานที่:</strong> บนหน้ากระดาษเพื่อแยกชื่อห้อง/อาคารเฉพาะแต่ละโซนหรือแต่ละกลุ่มได้ทันที
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">การวางกระดาษ A4</label>
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 border border-slate-200 gap-0.5">
                <button
                  type="button"
                  onClick={() => setOrientation('PORTRAIT')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    orientation === 'PORTRAIT'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แนวตั้ง
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('LANDSCAPE')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    orientation === 'LANDSCAPE'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แนวนอน
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">โหมดสีการพิมพ์</label>
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 border border-slate-200 gap-0.5">
                <button
                  type="button"
                  onClick={() => setColorMode('COLOR')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    colorMode === 'COLOR'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  สี
                </button>
                <button
                  type="button"
                  onClick={() => setColorMode('INK_SAVER')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    colorMode === 'INK_SAVER'
                      ? 'bg-slate-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ขาวดำ
                </button>
              </div>
            </div>
          </div>

          {isRosterMode && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">ภาษาของหัวเอกสาร</label>
              <div className="grid grid-cols-3 rounded-lg bg-slate-100 p-0.5 border border-slate-200 gap-0.5">
                {(
                  [
                    { id: 'AUTO', label: 'อัตโนมัติ' },
                    { id: 'TH', label: 'ไทย' },
                    { id: 'EN', label: 'English' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDocLanguage(item.id)}
                    className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      docLanguage === item.id
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 2. Seat Map Options (Modes 1 & 2) */}
        {isSeatMapMode && (
          <>
            <hr className="border-slate-200" />
            <section className="space-y-2.5">
              <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-orange-600" />
                <span>2. การแบ่งฝั่งและข้อมูลบนที่นั่ง</span>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">เลือกฝั่งที่พิมพ์</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSideFilter('FULL')}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                      sideFilter === 'FULL'
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    🏛️ ผังรวม (เต็ม)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSideFilter('SEC1')}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                      sideFilter === 'SEC1'
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    👈 เฉพาะฝั่ง I
                  </button>
                  <button
                    type="button"
                    onClick={() => setSideFilter('SEC2')}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                      sideFilter === 'SEC2'
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    👉 เฉพาะฝั่ง II
                  </button>
                  {printMode === 'BY_ZONE' && (
                    <button
                      type="button"
                      onClick={() => setSideFilter('SPLIT_PAGES')}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                        sideFilter === 'SPLIT_PAGES'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                      }`}
                    >
                      📑 แยก I+II คนละหน้า
                    </button>
                  )}
                </div>
              </div>

              {printMode === 'BY_ZONE' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">จำนวนแถวต่อหน้า A4</label>
                  <select
                    value={rowsPerPageMode}
                    onChange={(e) => setRowsPerPageMode(e.target.value as RowsPerPageOption)}
                    className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 font-bold text-blue-900 focus:outline-hidden cursor-pointer"
                  >
                    <option value="AUTO">
                      อัตโนมัติ ({orientation === 'LANDSCAPE' ? '8' : '12'} แถว/หน้า)
                    </option>
                    <option value="6">6 แถว/หน้า</option>
                    <option value="8">8 แถว/หน้า</option>
                    <option value="10">10 แถว/หน้า</option>
                    <option value="12">12 แถว/หน้า</option>
                    <option value="15">15 แถว/หน้า</option>
                    <option value="ALL">ทั้งหมดในโซน (ขึ้นหัวแถวอัตโนมัติ)</option>
                  </select>
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <label className="text-[11px] font-semibold text-slate-600">ข้อมูลที่แสดงบนหัวผังและช่องที่นั่ง</label>
                <div className="space-y-1 bg-slate-50 p-2 rounded-xl border border-slate-200/80">
                  <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white cursor-pointer">
                    <span className="font-medium text-slate-700">แสดงชื่อโซน (เช่น โซน A) บนหัวผัง</span>
                    <input
                      type="checkbox"
                      checked={showZonePrefix}
                      onChange={(e) => setShowZonePrefix(e.target.checked)}
                      className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                    />
                  </label>
                  <div className="px-1.5 pb-1 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                    <span>💡 คลิกแก้ชื่อหัวผังแต่ละโซนบนกระดาษได้โดยตรง</span>
                    {hasZoneTitleOverrides && onResetZoneTitles && (
                      <button
                        type="button"
                        onClick={onResetZoneTitles}
                        className="text-[10px] font-bold text-blue-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                        title="คืนค่าชื่อหัวผังทุกโซนกลับเป็นค่าอัตโนมัติ"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>รีเซ็ตหัวผัง</span>
                      </button>
                    )}
                  </div>
                  <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white cursor-pointer">
                    <span className="font-medium text-slate-700">แสดงชื่อผู้เข้าที่นั่ง</span>
                    <input
                      type="checkbox"
                      checked={showNames}
                      onChange={(e) => setShowNames(e.target.checked)}
                      className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white cursor-pointer">
                    <span className="font-medium text-slate-700">แสดงรหัสกลุ่ม (เช่น B01T01)</span>
                    <input
                      type="checkbox"
                      checked={showGroupCode}
                      onChange={(e) => setShowGroupCode(e.target.checked)}
                      className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white cursor-pointer">
                    <span className="font-medium text-slate-700">แสดงรหัสนิสิต</span>
                    <input
                      type="checkbox"
                      checked={showStudentCode}
                      onChange={(e) => setShowStudentCode(e.target.checked)}
                      className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                    />
                  </label>
                  {printMode === 'BY_ZONE' && (
                    <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white cursor-pointer">
                      <span className="font-medium text-slate-700">แสดงสาขาวิชา</span>
                      <input
                        type="checkbox"
                        checked={showMajor}
                        onChange={(e) => setShowMajor(e.target.checked)}
                        className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                    </label>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

        {/* 3. Roster Options: Date, Filter, Row & Sign-Off Heights, Columns (Modes 3 & 4) */}
        {isRosterMode && (
          <>
            {printMode === 'ROSTER_BY_GROUP' && (
              <>
                <hr className="border-slate-200" />
                <section className="space-y-2.5">
                  <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    <span>2. วันที่และรายชื่อในเอกสาร</span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-600">วันที่ในหัวเอกสาร</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const today = new Date();
                            const thDay = today.getDate();
                            const thMonth = today.toLocaleDateString('th-TH', { month: 'long' });
                            const thYear = today.toLocaleDateString('th-TH', { year: 'numeric' });
                            setCustomRosterDate(`วันที่ ${thDay} เดือน ${thMonth} พ.ศ. ${thYear}`);
                          }}
                          className="text-[10.5px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          ใส่วันนี้
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomRosterDate('วันที่.......เดือน .................... พ.ศ. ........')
                          }
                          className="text-[10.5px] text-slate-400 hover:text-slate-700 cursor-pointer flex items-center gap-0.5"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>จุดไข่ปลา</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={customRosterDate}
                      onChange={(e) => setCustomRosterDate(e.target.value)}
                      placeholder="วันที่.......เดือน .................... พ.ศ. ........"
                      className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">การกรองนิสิต</label>
                    <select
                      value={rosterGroupFilterSeated ? 'SEATED_ONLY' : 'ALL'}
                      onChange={(e) => setRosterGroupFilterSeated(e.target.value === 'SEATED_ONLY')}
                      className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 font-semibold text-slate-800 focus:outline-hidden cursor-pointer"
                    >
                      <option value="ALL">แสดงทุกคนในกลุ่ม</option>
                      <option value="SEATED_ONLY">เฉพาะผู้มีเลขที่นั่งแล้ว</option>
                    </select>
                  </div>
                </section>
              </>
            )}

            <hr className="border-slate-200" />
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-indigo-900 uppercase tracking-wide">
                  {printMode === 'ROSTER_BY_GROUP' ? '3. ความสูงแถวและช่องลงนาม' : '2. ความสูงแถวลงชื่อนิสิต'}
                </span>
                <button
                  type="button"
                  onClick={onResetRosterHeights}
                  className="text-[10.5px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-0.5 cursor-pointer"
                  title="คืนค่าความสูงเริ่มต้น"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>รีเซ็ต</span>
                </button>
              </div>

              {/* Student Row Height */}
              <div className="bg-indigo-50/60 p-2.5 rounded-xl border border-indigo-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-950">ความสูงแถวลงชื่อนิสิต</span>
                  {printMode === 'ROSTER_BY_GROUP' && (
                    <button
                      type="button"
                      onClick={() => setAutoFitStudentRows(!autoFitStudentRows)}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold transition cursor-pointer border ${
                        autoFitStudentRows
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      พอดีหน้าอัตโนมัติ
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (printMode === 'ROSTER_BY_GROUP') setAutoFitStudentRows(false);
                      setStudentRowHeightPx(Math.max(22, studentRowHeightPx - 2));
                    }}
                    className="w-8 h-7 rounded-lg bg-white hover:bg-slate-100 border border-indigo-200 text-slate-800 font-black cursor-pointer"
                  >
                    −
                  </button>
                  <span className="font-mono font-bold text-indigo-950">
                    {printMode === 'ROSTER_BY_GROUP' && autoFitStudentRows
                      ? 'AUTO (พอดี A4)'
                      : `${studentRowHeightPx} px`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (printMode === 'ROSTER_BY_GROUP') setAutoFitStudentRows(false);
                      setStudentRowHeightPx(Math.min(56, studentRowHeightPx + 2));
                    }}
                    className="w-8 h-7 rounded-lg bg-white hover:bg-slate-100 border border-indigo-200 text-slate-800 font-black cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Advisor Sign-Off Box Height (ROSTER_BY_GROUP) */}
              {printMode === 'ROSTER_BY_GROUP' && (
                <div className="bg-rose-50/70 p-2.5 rounded-xl border border-rose-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-rose-950">ความสูงช่องลงนามอาจารย์</span>
                    <span className="font-mono font-bold text-rose-900">{advisorSignHeightPx} px</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setAdvisorSignHeightPx(Math.max(44, advisorSignHeightPx - 4))}
                      className="w-8 h-7 rounded-lg bg-white hover:bg-rose-100 border border-rose-200 text-rose-900 font-black cursor-pointer"
                    >
                      −
                    </button>
                    <div className="flex items-center gap-1 flex-1 justify-center">
                      {[
                        { label: 'พอดี', px: 72 },
                        { label: 'กว้าง', px: 96 },
                        { label: 'กว้างมาก', px: 120 },
                      ].map((preset) => (
                        <button
                          key={preset.px}
                          type="button"
                          onClick={() => setAdvisorSignHeightPx(preset.px)}
                          className={`px-2 py-1 rounded-md text-[10.5px] font-bold transition cursor-pointer border ${
                            advisorSignHeightPx === preset.px
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-700 border-rose-200 hover:bg-rose-50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setAdvisorSignHeightPx(Math.min(140, advisorSignHeightPx + 4))}
                      className="w-8 h-7 rounded-lg bg-white hover:bg-rose-100 border border-rose-200 text-rose-900 font-black cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Columns Section */}
            <hr className="border-slate-200" />
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                  <Columns3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>คอลัมน์ในตาราง ({visibleColCount}/8)</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={resetAllColumns}
                    className="text-[10.5px] font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    ทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleColumns({
                        seatNumber: true,
                        groupSpecificCode: true,
                        studentCode: false,
                        major: false,
                        status: true,
                        signature: true,
                      })
                    }
                    className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                  >
                    กะทัดรัด
                  </button>
                </div>
              </div>

              <div className="space-y-1 bg-slate-50 p-2 rounded-xl border border-slate-200/80">
                {(
                  [
                    { key: 'seatNumber', label: '1. เลขที่นั่ง' },
                    { key: 'groupSpecificCode', label: '2. รหัสกลุ่ม (B01T01)' },
                    { key: 'studentCode', label: '3. รหัสนิสิต' },
                    { key: 'major', label: '4. สาขาวิชา / ชั้นปี' },
                    { key: 'status', label: '5. สถานะ (พระภิกษุ/ฆราวาส)' },
                    { key: 'signature', label: '6. ลายมือชื่อ / เช็คอิน' },
                  ] as const
                ).map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white cursor-pointer select-none"
                  >
                    <span className="font-medium text-slate-700">{col.label}</span>
                    <input
                      type="checkbox"
                      checked={visibleColumns[col.key]}
                      onChange={() => toggleColumn(col.key)}
                      className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
