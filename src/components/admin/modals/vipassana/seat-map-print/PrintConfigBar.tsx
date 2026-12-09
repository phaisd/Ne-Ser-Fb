'use client';

import React from 'react';
import {
  Layers,
  LayoutGrid,
  FileText,
  Users,
  SlidersHorizontal,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { EventSeatingConfig } from '@/types/event';
import type {
  GroupRosterItem,
  PrintColorMode,
  PrintMode,
  PrintOrientation,
} from './types';

interface PrintConfigBarProps {
  config: EventSeatingConfig;
  printMode: PrintMode;
  onSelectMode: (mode: PrintMode) => void;
  selectedZoneId: string;
  setSelectedZoneId: (val: string) => void;
  selectedGroupId: string;
  setSelectedGroupId: (val: string) => void;
  groupDataList: GroupRosterItem[];
  visibleColCount: number;
  hasHiddenColumns: boolean;
  colorMode: PrintColorMode;
  orientation: PrintOrientation;
  showZonePrefix: boolean;
  setShowZonePrefix: (val: boolean) => void;
  isSettingsOpen: boolean;
  onToggleSettings: () => void;
}

export const PrintConfigBar: React.FC<PrintConfigBarProps> = ({
  config,
  printMode,
  onSelectMode,
  selectedZoneId,
  setSelectedZoneId,
  selectedGroupId,
  setSelectedGroupId,
  groupDataList,
  visibleColCount,
  hasHiddenColumns,
  colorMode,
  orientation,
  showZonePrefix,
  setShowZonePrefix,
  isSettingsOpen,
  onToggleSettings,
}) => {
  const isRosterMode = printMode === 'ROSTER_TABLE' || printMode === 'ROSTER_BY_GROUP';
  const orientationLabel = orientation === 'PORTRAIT' ? 'แนวตั้ง' : 'แนวนอน';
  const summaryChip = isRosterMode
    ? `${orientationLabel} • ${visibleColCount}/8 คอลัมน์`
    : `${orientationLabel} • ${colorMode === 'COLOR' ? 'สี' : 'ขาวดำ'}`;

  return (
    <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 no-print">
      {/* Left: 4 Print Mode Tabs + Contextual Zone/Group Filter */}
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => onSelectMode('ALL_ZONES_OVERVIEW')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              printMode === 'ALL_ZONES_OVERVIEW'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>1. ภาพรวมทุกโซน</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('BY_ZONE')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              printMode === 'BY_ZONE'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>2. แยกตามโซน</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('ROSTER_TABLE')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              printMode === 'ROSTER_TABLE'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>3. รายชื่อตามที่นั่ง</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('ROSTER_BY_GROUP')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              printMode === 'ROSTER_BY_GROUP'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>4. รายชื่อรายวัน (กลุ่ม)</span>
          </button>
        </div>

        {/* Contextual Primary Filter: Zone (Mode 2) */}
        {printMode === 'BY_ZONE' && (
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-300 shadow-2xs">
            <span className="font-bold text-slate-600">โซน:</span>
            <select
              value={selectedZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-hidden cursor-pointer max-w-[190px]"
            >
              <option value="ALL">ทุกโซน (แยกหน้าละโซน)</option>
              {config.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} ({z.rows * z.cols} ที่)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Quick Toggle: Show/Hide Zone Prefix (e.g. "โซน A") in Seat Map Modes */}
        {!isRosterMode && (
          <button
            type="button"
            onClick={() => setShowZonePrefix(!showZonePrefix)}
            aria-pressed={showZonePrefix}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border shadow-2xs whitespace-nowrap ${
              showZonePrefix
                ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
            }`}
            title={
              showZonePrefix
                ? 'คลิกเพื่อซ่อนข้อความชื่อโซน (เช่น "โซน A") บนหัวผังที่นั่ง'
                : 'คลิกเพื่อแสดงข้อความชื่อโซน (เช่น "โซน A") บนหัวผังที่นั่ง'
            }
          >
            {showZonePrefix ? (
              <Eye className="w-3.5 h-3.5 text-blue-600" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-amber-700" />
            )}
            <span>{showZonePrefix ? 'แสดงชื่อโซน' : 'ซ่อนชื่อโซน'}</span>
          </button>
        )}

        {/* Contextual Primary Filter: Group (Mode 4) */}
        {printMode === 'ROSTER_BY_GROUP' && (
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-300 shadow-2xs">
            <span className="font-bold text-slate-600">กลุ่ม:</span>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-hidden cursor-pointer max-w-[200px]"
            >
              <option value="ALL">ทุกกลุ่ม (แยกหน้าละกลุ่ม)</option>
              {groupDataList.map((g) => (
                <option key={g.groupId} value={g.groupId}>
                  {g.groupName} ({g.registrations.length} คน)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Settings Drawer Toggle */}
      <button
        type="button"
        onClick={onToggleSettings}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border shadow-2xs whitespace-nowrap shrink-0 ${
          isSettingsOpen
            ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
            : hasHiddenColumns && isRosterMode
            ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
            : 'bg-white hover:bg-blue-50 text-slate-800 border-slate-300'
        }`}
        title="เปิด/ปิดแผงตั้งค่าหน้ากระดาษ (คอลัมน์, ความสูงช่องลงนาม, วันที่, ภาษา, โหมดสี)"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>ตั้งค่าหน้ากระดาษ</span>
        <span
          className={`hidden sm:inline-block px-1.5 py-0.2 rounded-md text-[10px] font-extrabold ${
            isSettingsOpen ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {summaryChip}
        </span>
      </button>
    </div>
  );
};
