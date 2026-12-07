'use client';

import React from 'react';
import {
  X,
  Layers,
  LayoutGrid,
  FileText,
  Calendar,
  Users,
  ChevronDown,
  RotateCcw,
  Columns3,
} from 'lucide-react';
import type { EventSeatingConfig } from '@/types/event';
import type {
  DocLanguageMode,
  GroupRosterItem,
  PrintColorMode,
  PrintMode,
  PrintOrientation,
  PrintSideFilter,
  RowsPerPageOption,
  VisibleColumnsState,
} from './types';

interface PrintConfigBarProps {
  config: EventSeatingConfig;
  printMode: PrintMode;
  onSelectMode: (mode: PrintMode) => void;
  selectedZoneId: string;
  setSelectedZoneId: (val: string) => void;
  sideFilter: PrintSideFilter;
  setSideFilter: (val: PrintSideFilter) => void;
  rowsPerPageMode: RowsPerPageOption;
  setRowsPerPageMode: (val: RowsPerPageOption) => void;
  selectedGroupId: string;
  setSelectedGroupId: (val: string) => void;
  groupDataList: GroupRosterItem[];
  customRosterDate: string;
  setCustomRosterDate: (val: string) => void;
  rosterGroupFilterSeated: boolean;
  setRosterGroupFilterSeated: (val: boolean) => void;
  visibleColumns: VisibleColumnsState;
  setVisibleColumns: React.Dispatch<React.SetStateAction<VisibleColumnsState>>;
  visibleColCount: number;
  hasHiddenColumns: boolean;
  toggleColumn: (key: keyof VisibleColumnsState) => void;
  resetAllColumns: () => void;
  showColumnDropdown: boolean;
  setShowColumnDropdown: (val: boolean) => void;
  showNames: boolean;
  setShowNames: (val: boolean) => void;
  showGroupCode: boolean;
  setShowGroupCode: (val: boolean) => void;
  showStudentCode: boolean;
  setShowStudentCode: (val: boolean) => void;
  showMajor: boolean;
  setShowMajor: (val: boolean) => void;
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
}

export const PrintConfigBar: React.FC<PrintConfigBarProps> = ({
  config,
  printMode,
  onSelectMode,
  selectedZoneId,
  setSelectedZoneId,
  sideFilter,
  setSideFilter,
  rowsPerPageMode,
  setRowsPerPageMode,
  selectedGroupId,
  setSelectedGroupId,
  groupDataList,
  customRosterDate,
  setCustomRosterDate,
  rosterGroupFilterSeated,
  setRosterGroupFilterSeated,
  visibleColumns,
  setVisibleColumns,
  visibleColCount,
  hasHiddenColumns,
  toggleColumn,
  resetAllColumns,
  showColumnDropdown,
  setShowColumnDropdown,
  showNames,
  setShowNames,
  showGroupCode,
  setShowGroupCode,
  showStudentCode,
  setShowStudentCode,
  showMajor,
  setShowMajor,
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
}) => {
  return (
    <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 no-print">
      {/* Format Selection Tabs */}
      <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
        <button
          type="button"
          onClick={() => onSelectMode('ALL_ZONES_OVERVIEW')}
          className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
            printMode === 'ALL_ZONES_OVERVIEW'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>1. ภาพรวมทุกโซน (1 หน้า A4)</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('BY_ZONE')}
          className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
            printMode === 'BY_ZONE'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>2. ตารางแยกตามโซน (โซนละหน้า A4)</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('ROSTER_TABLE')}
          className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
            printMode === 'ROSTER_TABLE'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>3. บัญชีรายชื่อเรียงตามที่นั่ง</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('ROSTER_BY_GROUP')}
          className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
            printMode === 'ROSTER_BY_GROUP'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>4. บัญชีรายชื่อนิสิตเข้าร่วมแบบรายวัน</span>
        </button>
      </div>

      {/* Sub-options for ALL_ZONES_OVERVIEW & BY_ZONE */}
      {(printMode === 'ALL_ZONES_OVERVIEW' || printMode === 'BY_ZONE') && (
        <div className="flex flex-wrap items-center gap-2">
          {printMode === 'BY_ZONE' && (
            <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
              <span className="font-bold text-slate-600">โซนที่พิมพ์:</span>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="bg-transparent font-medium text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">พิมพ์ทุกโซน (แยกหน้าละ 1 โซนอัตโนมัติ)</option>
                {config.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    เฉพาะ {z.name} ({z.rows * z.cols} ที่)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Left/Right Side Selector */}
          <div
            className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs"
            title="เลือกพิมพ์ผังรวมเต็ม หรือแยกพิมพ์เฉพาะฝั่งซ้าย (ฝั่ง I) / ฝั่งขวา (ฝั่ง II)"
          >
            <button
              type="button"
              onClick={() => setSideFilter('FULL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                sideFilter === 'FULL'
                  ? 'bg-orange-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200/80'
              }`}
            >
              🏛️ ผังรวม (เต็ม)
            </button>
            <button
              type="button"
              onClick={() => setSideFilter('SEC1')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                sideFilter === 'SEC1'
                  ? 'bg-orange-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200/80'
              }`}
            >
              👈 เฉพาะฝั่ง I
            </button>
            <button
              type="button"
              onClick={() => setSideFilter('SEC2')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                sideFilter === 'SEC2'
                  ? 'bg-orange-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200/80'
              }`}
            >
              👉 เฉพาะฝั่ง II
            </button>
            {printMode === 'BY_ZONE' && (
              <button
                type="button"
                onClick={() => setSideFilter('SPLIT_PAGES')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  sideFilter === 'SPLIT_PAGES'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-blue-700 bg-blue-50/70 hover:bg-blue-100 border border-blue-200/80'
                }`}
                title="พิมพ์แยกฝั่ง I และฝั่ง II ออกคนละหน้า A4 โดยอัตโนมัติ"
              >
                📑 แยกฝั่ง I+II (คนละหน้า)
              </button>
            )}
          </div>

          {printMode === 'BY_ZONE' && (
            <div
              className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs"
              title="หากจำนวนแถวเกิน 1 หน้า A4 ระบบจะแบ่งหน้าและขึ้นหัวแถว+ชื่อฝั่งให้ใหม่ในหน้าถัดไปอัตโนมัติ"
            >
              <span className="font-bold text-slate-600">แบ่งแถว/หน้า:</span>
              <select
                value={rowsPerPageMode}
                onChange={(e) => setRowsPerPageMode(e.target.value as RowsPerPageOption)}
                className="bg-transparent font-bold text-blue-800 focus:outline-hidden cursor-pointer"
              >
                <option value="AUTO">
                  อัตโนมัติ ({orientation === 'LANDSCAPE' ? '8' : '12'} แถว/หน้า)
                </option>
                <option value="6">6 แถว/หน้า</option>
                <option value="8">8 แถว/หน้า</option>
                <option value="10">10 แถว/หน้า</option>
                <option value="12">12 แถว/หน้า</option>
                <option value="15">15 แถว/หน้า</option>
                <option value="ALL">ทั้งหมด (ขึ้นหัวแถวอัตโนมัติเมื่อล้นหน้า)</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* Sub-options for ROSTER_BY_GROUP mode */}
      {printMode === 'ROSTER_BY_GROUP' && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
            <span className="font-bold text-slate-600">กลุ่มที่พิมพ์:</span>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="bg-transparent font-medium text-slate-800 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">พิมพ์ทุกกลุ่ม (แยกหน้าละกลุ่มอัตโนมัติ)</option>
              {groupDataList.map((g) => (
                <option key={g.groupId} value={g.groupId}>
                  เฉพาะ {g.groupName} ({g.registrations.length} คน)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span className="font-bold text-slate-600">วันที่ในเอกสาร:</span>
            <input
              type="text"
              value={customRosterDate}
              onChange={(e) => setCustomRosterDate(e.target.value)}
              placeholder="วันที่.......เดือน .................... พ.ศ. ........"
              className="bg-transparent text-xs text-slate-800 border-b border-slate-300 focus:border-blue-500 focus:outline-hidden px-1 py-0.5 w-56"
              title="ระบุวันที่ เดือน ปี ที่ต้องการพิมพ์ในเอกสาร"
            />
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                const thDay = today.getDate();
                const thMonth = today.toLocaleDateString('th-TH', { month: 'long' });
                const thYear = today.toLocaleDateString('th-TH', { year: 'numeric' });
                setCustomRosterDate(`วันที่ ${thDay} เดือน ${thMonth} พ.ศ. ${thYear}`);
              }}
              className="text-[11px] text-blue-600 hover:text-blue-800 font-medium px-1 cursor-pointer"
              title="ใส่วันที่ปัจจุบัน"
            >
              ใส่วันนี้
            </button>
            <button
              type="button"
              onClick={() =>
                setCustomRosterDate('วันที่.......เดือน .................... พ.ศ. ........')
              }
              className="text-[11px] text-slate-400 hover:text-slate-600 font-medium px-1 cursor-pointer flex items-center gap-0.5"
              title="รีเซ็ตเป็นจุดไข่ปลา"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>รีเซ็ต</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
            <span className="font-bold text-slate-600">แสดง:</span>
            <select
              value={rosterGroupFilterSeated ? 'SEATED_ONLY' : 'ALL'}
              onChange={(e) => setRosterGroupFilterSeated(e.target.value === 'SEATED_ONLY')}
              className="bg-transparent font-medium text-slate-800 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">ทุกคนในกลุ่ม</option>
              <option value="SEATED_ONLY">เฉพาะผู้มีที่นั่งแล้ว</option>
            </select>
          </div>

          {/* Admin Controls: Student Row Height & Advisor Sign-Off Box Height */}
          <div className="flex flex-wrap items-center gap-2 bg-white px-2.5 py-1 rounded-xl border border-indigo-200 shadow-2xs">
            <span className="font-bold text-indigo-900">สูงแถวนิสิต:</span>
            <button
              type="button"
              onClick={() => setAutoFitStudentRows(!autoFitStudentRows)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer border ${
                autoFitStudentRows
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title="ปรับความสูงแถวนิสิตให้อัตโนมัติพอดีกับพื้นที่ว่างของแต่ละหน้า A4"
            >
              พอดีหน้าอัตโนมัติ
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setAutoFitStudentRows(false);
                  setStudentRowHeightPx(Math.max(22, studentRowHeightPx - 2));
                }}
                className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-black flex items-center justify-center cursor-pointer"
                title="ลดความสูงแถวลงชื่อนิสิต (-2px)"
              >
                −
              </button>
              <span className="font-mono font-bold text-slate-800 min-w-[44px] text-center">
                {autoFitStudentRows ? 'AUTO' : `${studentRowHeightPx}px`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAutoFitStudentRows(false);
                  setStudentRowHeightPx(Math.min(56, studentRowHeightPx + 2));
                }}
                className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-black flex items-center justify-center cursor-pointer"
                title="เพิ่มความสูงแถวลงชื่อนิสิต (+2px)"
              >
                +
              </button>
            </div>

            <span className="text-slate-300">|</span>

            <span className="font-bold text-rose-900">สูงช่องลงนามอาจารย์:</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setAdvisorSignHeightPx(Math.max(44, advisorSignHeightPx - 4))}
                className="w-6 h-6 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-800 font-black flex items-center justify-center cursor-pointer border border-rose-200"
                title="ลดความสูงช่องลงนามอาจารย์/เจ้าหน้าที่ (-4px)"
              >
                −
              </button>
              <span className="font-mono font-bold text-rose-900 min-w-[42px] text-center">
                {advisorSignHeightPx}px
              </span>
              <button
                type="button"
                onClick={() => setAdvisorSignHeightPx(Math.min(140, advisorSignHeightPx + 4))}
                className="w-6 h-6 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-800 font-black flex items-center justify-center cursor-pointer border border-rose-200"
                title="เพิ่มความสูงช่องลงนามอาจารย์/เจ้าหน้าที่ (+4px)"
              >
                +
              </button>
            </div>
            <div className="hidden sm:flex items-center gap-1">
              {[
                { label: 'พอดี', px: 72 },
                { label: 'กว้าง', px: 96 },
                { label: 'กว้างมาก', px: 120 },
              ].map((preset) => (
                <button
                  key={preset.px}
                  type="button"
                  onClick={() => setAdvisorSignHeightPx(preset.px)}
                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold transition cursor-pointer border ${
                    advisorSignHeightPx === preset.px
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onResetRosterHeights}
              className="text-[10.5px] text-slate-400 hover:text-slate-700 font-medium flex items-center gap-0.5 cursor-pointer"
              title="คืนค่าความสูงเริ่มต้น (แถวนิสิตพอดีหน้าอัตโนมัติ, ช่องลงนาม 72px)"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      )}

      {/* Student row height control for ROSTER_TABLE mode */}
      {printMode === 'ROSTER_TABLE' && (
        <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-indigo-200 shadow-2xs">
          <span className="font-bold text-indigo-900">สูงแถวนิสิต:</span>
          <button
            type="button"
            onClick={() => setStudentRowHeightPx(Math.max(22, studentRowHeightPx - 2))}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-black flex items-center justify-center cursor-pointer"
            title="ลดความสูงแถว (-2px)"
          >
            −
          </button>
          <span className="font-mono font-bold text-slate-800 min-w-[40px] text-center">
            {studentRowHeightPx}px
          </span>
          <button
            type="button"
            onClick={() => setStudentRowHeightPx(Math.min(56, studentRowHeightPx + 2))}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-black flex items-center justify-center cursor-pointer"
            title="เพิ่มความสูงแถว (+2px)"
          >
            +
          </button>
        </div>
      )}

      {/* Display & Styling Options */}
      <div className="flex flex-wrap items-center gap-3">
        {(printMode === 'ROSTER_TABLE' || printMode === 'ROSTER_BY_GROUP') && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowColumnDropdown(!showColumnDropdown)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs ${
                hasHiddenColumns
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title="เลือกเปิด/ปิดคอลัมน์ที่ไม่ต้องการ เพื่อให้ตารางพอดีกับหน้ากระดาษแนวตั้ง"
            >
              <Columns3 className="w-3.5 h-3.5 text-blue-600" />
              <span>เปิด/ปิดคอลัมน์ ({visibleColCount}/8)</span>
              {hasHiddenColumns && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showColumnDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setShowColumnDropdown(false)}
                />

                <div
                  className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 z-50 text-xs flex flex-col gap-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 font-bold text-slate-800">
                    <span className="flex items-center gap-1.5 text-slate-900 font-bold">
                      <Columns3 className="w-4 h-4 text-blue-600" />
                      <span>เลือกคอลัมน์ที่ต้องการแสดง</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowColumnDropdown(false)}
                      className="w-6 h-6 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer font-bold transition"
                      title="ปิด"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-snug">
                    ติ๊กเลือกคอลัมน์ที่ต้องการแสดงในตาราง หากตารางล้นหน้าแนวตั้ง สามารถซ่อนบางคอลัมน์ได้
                  </p>

                  <div className="space-y-1 bg-slate-50/70 p-1.5 rounded-lg border border-slate-100">
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                      <span className="font-medium text-slate-700">1. เลขที่นั่ง</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns.seatNumber}
                        onChange={() => toggleColumn('seatNumber')}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                      <span className="font-medium text-slate-700">2. รหัสกลุ่ม (เช่น B01T01)</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns.groupSpecificCode}
                        onChange={() => toggleColumn('groupSpecificCode')}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                      <span className="font-medium text-slate-700">3. รหัสนิสิต</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns.studentCode}
                        onChange={() => toggleColumn('studentCode')}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                      <span className="font-medium text-slate-700">4. สาขาวิชา / ชั้นปี</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns.major}
                        onChange={() => toggleColumn('major')}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                      <span className="font-medium text-slate-700">5. สถานะ (พระภิกษุ/ฆราวาส)</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns.status}
                        onChange={() => toggleColumn('status')}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                      <span className="font-medium text-slate-700">6. ลายมือชื่อ / เช็คอิน</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns.signature}
                        onChange={() => toggleColumn('signature')}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="border-t border-slate-100 pt-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={resetAllColumns}
                      className="px-2.5 py-1 rounded-md text-blue-700 hover:bg-blue-50 font-bold cursor-pointer transition"
                    >
                      แสดงทั้งหมด
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVisibleColumns({
                          seatNumber: true,
                          groupSpecificCode: true,
                          studentCode: false,
                          major: false,
                          status: true,
                          signature: true,
                        });
                      }}
                      className="px-2.5 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold cursor-pointer transition shadow-2xs"
                      title="ซ่อนรหัสนิสิตและสาขาวิชาเพื่อให้ตารางกระชับพอดีแนวตั้ง"
                    >
                      กะทัดรัดแนวตั้ง
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Show Names */}
        {printMode !== 'ROSTER_TABLE' && printMode !== 'ROSTER_BY_GROUP' && (
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
            <input
              type="checkbox"
              checked={showNames}
              onChange={(e) => setShowNames(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>แสดงชื่อผู้เข้าที่นั่ง</span>
          </label>
        )}

        {/* Show Group Code */}
        {printMode !== 'ROSTER_TABLE' && printMode !== 'ROSTER_BY_GROUP' && (
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
            <input
              type="checkbox"
              checked={showGroupCode}
              onChange={(e) => setShowGroupCode(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>แสดงรหัสกลุ่ม</span>
          </label>
        )}

        {/* Show Student Code */}
        {printMode !== 'ROSTER_TABLE' && printMode !== 'ROSTER_BY_GROUP' && (
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
            <input
              type="checkbox"
              checked={showStudentCode}
              onChange={(e) => setShowStudentCode(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>แสดงรหัสนิสิต</span>
          </label>
        )}

        {/* Show Major */}
        {printMode === 'BY_ZONE' && (
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
            <input
              type="checkbox"
              checked={showMajor}
              onChange={(e) => setShowMajor(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>แสดงสาขาวิชา</span>
          </label>
        )}

        {/* Document Language Selector */}
        {(printMode === 'ROSTER_TABLE' || printMode === 'ROSTER_BY_GROUP') && (
          <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-bold text-slate-500 pl-1.5 pr-0.5">ภาษา:</span>
            <button
              type="button"
              onClick={() => setDocLanguage('AUTO')}
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                docLanguage === 'AUTO'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="ตรวจจับภาษาอัตโนมัติตามหลักสูตร (กลุ่มไทยแสดงภาษาไทย, กลุ่ม English แสดงภาษาอังกฤษ)"
            >
              อัตโนมัติ
            </button>
            <button
              type="button"
              onClick={() => setDocLanguage('TH')}
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                docLanguage === 'TH'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="แสดงเป็นภาษาไทยทุกกลุ่ม"
            >
              ไทย
            </button>
            <button
              type="button"
              onClick={() => setDocLanguage('EN')}
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                docLanguage === 'EN'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="แสดงเป็นภาษาอังกฤษทุกกลุ่ม"
            >
              English
            </button>
          </div>
        )}

        {/* Color vs Ink Saver */}
        <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setColorMode('COLOR')}
            className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
              colorMode === 'COLOR'
                ? 'bg-amber-100 text-amber-900'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            สีสมบูรณ์
          </button>
          <button
            type="button"
            onClick={() => setColorMode('INK_SAVER')}
            className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
              colorMode === 'INK_SAVER'
                ? 'bg-slate-800 text-white'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            ขาวดำประหยัดหมึก
          </button>
        </div>

        {/* Orientation Toggle */}
        <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setOrientation('LANDSCAPE')}
            className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
              orientation === 'LANDSCAPE'
                ? 'bg-blue-100 text-blue-900'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            แนวนอน
          </button>
          <button
            type="button"
            onClick={() => setOrientation('PORTRAIT')}
            className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
              orientation === 'PORTRAIT'
                ? 'bg-blue-100 text-blue-900'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            แนวตั้ง
          </button>
        </div>
      </div>
    </div>
  );
};
