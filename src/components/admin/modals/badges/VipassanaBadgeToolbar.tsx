'use client';

import React from 'react';
import {
  Users,
  Search,
  SlidersHorizontal,
  FlipHorizontal2,
  CheckSquare,
} from 'lucide-react';
import type { EventRegistration } from '@/types/event';
import type {
  BadgeLayoutMode,
  BadgeHolderMode,
  BadgePrintSideMode,
} from './types';
import {
  getBadgeColumnsPerRow,
  getBadgeHolderSpec,
  getBadgeLayoutShortLabel,
} from './types';
import { formatGroupDisplay } from '@/lib/events/groupImport';

interface VipassanaBadgeToolbarProps {
  isSettingsOpen: boolean;
  onToggleSettings: () => void;
  selectedGroup: number | 'ALL';
  setSelectedGroup: (g: number | 'ALL') => void;
  availableGroups: number[];
  registrations?: EventRegistration[];
  registrationsCount: number;
  filteredCount: number;
  pagesCount: number;
  isGeneratingQr: boolean;
  layoutMode: BadgeLayoutMode;
  holderMode: BadgeHolderMode;
  printSideMode: BadgePrintSideMode;
  setPrintSideMode: (m: BadgePrintSideMode) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isSelectMode?: boolean;
  onToggleSelectMode?: () => void;
  selectedCount?: number;
  showSelectedOnly?: boolean;
}

export const VipassanaBadgeToolbar: React.FC<VipassanaBadgeToolbarProps> = ({
  isSettingsOpen,
  onToggleSettings,
  selectedGroup,
  setSelectedGroup,
  availableGroups,
  registrations,
  registrationsCount,
  filteredCount,
  pagesCount,
  isGeneratingQr,
  layoutMode,
  holderMode,
  printSideMode,
  setPrintSideMode,
  searchQuery,
  setSearchQuery,
  isSelectMode = false,
  onToggleSelectMode,
  selectedCount = 0,
  showSelectedOnly = false,
}) => {
  const cols = getBadgeColumnsPerRow(layoutMode);
  const frontOrder = Array.from({ length: cols }, (_, i) => i + 1).join('-');
  const backOrder = Array.from({ length: cols }, (_, i) => cols - i).join('-');
  const layoutShort = getBadgeLayoutShortLabel(layoutMode);
  const holderShort = getBadgeHolderSpec(holderMode).labelTh;

  return (
    <div className="px-3 sm:px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 print:hidden">
      {/* Left: Essential Daily Controls (1 clean row) */}
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
        {/* 1. Group Selector */}
        <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-300 shadow-2xs">
          <Users className="w-3.5 h-3.5 text-purple-600 shrink-0" />
          <select
            value={selectedGroup}
            onChange={(e) => {
              const val = e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10);
              setSelectedGroup(val);
            }}
            aria-label="เลือกกลุ่มนิสิต"
            className="bg-transparent font-bold text-purple-950 focus:outline-none cursor-pointer max-w-[175px] truncate"
          >
            <option value="ALL">ทุกกลุ่ม ({registrationsCount} คน)</option>
            {availableGroups.map((g) => (
              <option key={g} value={g}>
                {formatGroupDisplay(g, registrations)}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Print Side Mode */}
        <div className="inline-flex items-center gap-1 bg-indigo-50/80 px-1.5 py-0.5 rounded-xl border border-indigo-200/90">
          <FlipHorizontal2 className="w-3.5 h-3.5 text-indigo-600 ml-1 shrink-0 hidden sm:block" />
          <div className="inline-flex rounded-lg bg-white p-0.5 border border-indigo-200/80 gap-0.5">
            <button
              type="button"
              onClick={() => setPrintSideMode('FRONT')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                printSideMode === 'FRONT'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title={`พิมพ์ด้านหน้าปกติ เรียงซ้ายไปขวา (${frontOrder})`}
            >
              หน้า ({frontOrder})
            </button>
            <button
              type="button"
              onClick={() => setPrintSideMode('BACK_MIRROR')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                printSideMode === 'BACK_MIRROR'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title={`พิมพ์ด้านหลังประกบ เรียงสลับซ้าย-ขวา (${backOrder})`}
            >
              หลัง ({backOrder})
            </button>
            <button
              type="button"
              onClick={() => setPrintSideMode('DUPLEX_BOTH')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                printSideMode === 'DUPLEX_BOTH'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="เรียงหน้าคี่เป็นด้านหน้า คู่กับหน้าคู่เป็นด้านหลังสลับซ้าย-ขวา พร้อมสั่งพิมพ์ 2 หน้าอัตโนมัติ (Flip on long edge)"
            >
              2 หน้าอัตโนมัติ
            </button>
          </div>
        </div>

        {/* 3. Search (supports multiple codes/names/seats separated by comma) */}
        <div className="relative min-w-[170px] max-w-[250px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="ค้นหารหัส/ชื่อ/ที่นั่ง (คั่น , ได้)"
            title="ค้นหาหลายคนพร้อมกันได้โดยคั่นด้วยเครื่องหมายจุลภาค (,) เช่น B6E05, T102, VC-04 หรือ สมชาย, วิชัย"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-2.5 py-1.5 bg-white rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        {/* 4. Multi-person Cross-Group Reprint Selector Toggle */}
        {onToggleSelectMode && (
          <button
            type="button"
            onClick={onToggleSelectMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border shadow-2xs whitespace-nowrap ${
              showSelectedOnly
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                : isSelectMode || selectedCount > 0
                ? 'bg-amber-100 hover:bg-amber-200/80 text-amber-950 border-amber-400'
                : 'bg-white hover:bg-emerald-50 text-emerald-900 border-emerald-300'
            }`}
            title="เลือกพิมพ์ป้ายชื่อเฉพาะบุคคลข้ามกลุ่ม เพื่อรวมลงกระดาษ A4 แผ่นเดียวกัน (ประหยัดกระดาษสำหรับพิมพ์ซ่อมบัตรเสีย/ชำรุด)"
          >
            <CheckSquare className="w-3.5 h-3.5 shrink-0" />
            <span>
              {selectedCount > 0 ? `เลือกเฉพาะคน (${selectedCount})` : 'เลือกพิมพ์เฉพาะคน'}
            </span>
          </button>
        )}
      </div>

      {/* Right: Count Summary + Settings Drawer Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap hidden md:inline">
          <strong className="text-purple-700 font-bold">{filteredCount}</strong> ใบ
          {isGeneratingQr ? ' • สร้าง QR...' : ` • ${pagesCount} หน้า`}
        </span>

        <button
          type="button"
          onClick={onToggleSettings}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border shadow-2xs whitespace-nowrap ${
            isSettingsOpen
              ? 'bg-purple-700 hover:bg-purple-800 text-white border-purple-700'
              : 'bg-white hover:bg-purple-50 text-purple-900 border-purple-300'
          }`}
          title="เปิด/ปิดแผงปรับแต่งป้าย (ชุดสำเร็จรูป, ขนาดป้าย, วิธีคล้องคอ, สี, ฟอนต์, หัว/ท้ายป้าย)"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>ปรับแต่งป้าย</span>
          <span
            className={`hidden sm:inline-block px-1.5 py-0.2 rounded-md text-[10px] font-extrabold ${
              isSettingsOpen
                ? 'bg-white/20 text-white'
                : 'bg-purple-100 text-purple-800'
            }`}
          >
            {layoutShort} • {holderShort}
          </span>
        </button>
      </div>
    </div>
  );
};
