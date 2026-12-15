import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCheck,
  AlertOctagon,
  Users,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Palette,
  HelpCircle,
} from 'lucide-react';
import {
  INSPECTION_PERIODS,
  formatEventDayShortDate,
  isEventDayToday,
  type InspectionPeriodKey,
} from './types';

export interface SeatingStatsData {
  totalParticipants: number;
  totalCapacity: number;
  assignedCount: number;
  checkedInCount: number;
  vacantCount: number;
  disabledCount: number;
  unassignedCount: number;
  statusCounts: {
    MONK: number;
    BHIKKHUNI: number;
    SAMANERA: number;
    MAECHI: number;
    LAY_MALE: number;
    LAY_FEMALE: number;
    UNKNOWN?: number;
  };
}

export interface SeatingDailyStatsData {
  scannedTotal: number;
  presentInSeat: number;
  absentFromSeat: number;
  emptySeatUnscanned?: number;
  totalAbsentCount?: number;
  notScanned: number;
  unscannedPresent: number;
}

export interface SeatMapStatsBarProps {
  inspectionDay: number | 'ALL' | string;
  setInspectionDay: (day: number | 'ALL') => void;
  totalDays: number;
  eventStartDate?: string;
  inspectionPeriod: string;
  setInspectionPeriod: (period: InspectionPeriodKey) => void;
  onMarkAllScannedOccupied: () => void;
  syncAttendanceMode?: boolean;
  isSavingInspection: boolean;
  dailyStats: SeatingDailyStatsData | null;
  onOpenAbsentReport: () => void;
  stats: SeatingStatsData;
  onDeduplicateRegistrations: () => void;
  isDeduplicating: boolean;
  onOpenUsageGuide?: () => void;
  isMobileCompactChrome?: boolean;
  onToggleMobileCompactChrome?: () => void;
}

export const SeatMapStatsBar: React.FC<SeatMapStatsBarProps> = ({
  inspectionDay,
  setInspectionDay,
  totalDays,
  eventStartDate,
  inspectionPeriod,
  setInspectionPeriod,
  onMarkAllScannedOccupied,
  syncAttendanceMode = false,
  isSavingInspection,
  dailyStats,
  onOpenAbsentReport,
  stats,
  onDeduplicateRegistrations,
  isDeduplicating,
  onOpenUsageGuide,
  isMobileCompactChrome = false,
  onToggleMobileCompactChrome,
}) => {
  // Collapse stats & legend by default on mobile so the seat map gets maximum vertical space
  const [isStatsExpanded, setIsStatsExpanded] = useState<boolean>(() => {
    if (typeof window !== 'undefined') return window.innerWidth >= 768;
    return true;
  });
  const [isLegendExpanded, setIsLegendExpanded] = useState<boolean>(() => {
    if (typeof window !== 'undefined') return window.innerWidth >= 768;
    return true;
  });

  return (
    <>
      {/* Daily & Period Inspection Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-1.5 sm:gap-2 border-b border-indigo-950 shrink-0">
        {/* MOBILE ONLY: Ultra-compact single-row Day + Period dropdowns + Menu toggle */}
        <div className="flex md:hidden flex-col gap-1.5 w-full">
          <div className="flex items-center gap-1.5 w-full">
            {/* Day dropdown */}
            <div className="relative flex-1 min-w-0">
              <select
                value={inspectionDay}
                onChange={(e) => {
                  const val = e.target.value;
                  setInspectionDay(val === 'ALL' ? 'ALL' : Number(val));
                }}
                style={{ colorScheme: 'dark' }}
                className="w-full bg-slate-800 text-amber-300 font-bold text-xs px-2.5 py-1.5 rounded-lg border border-indigo-400 focus:outline-none focus:ring-2 focus:ring-amber-400 appearance-none cursor-pointer pr-7 shadow-xs truncate"
              >
                <option
                  value="ALL"
                  className="bg-slate-900 text-amber-300 font-bold"
                  style={{ backgroundColor: '#0f172a', color: '#fcd34d' }}
                >
                  📋 ผังรวม
                </option>
                {Array.from({ length: totalDays }, (_, idx) => {
                  const dNum = idx + 1;
                  const shortDate = formatEventDayShortDate(eventStartDate, dNum);
                  const isToday = isEventDayToday(eventStartDate, dNum);
                  return (
                    <option
                      key={dNum}
                      value={dNum}
                      className="bg-slate-900 text-white font-semibold"
                      style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
                    >
                      📅 วันที่ {dNum}{shortDate ? ` (${shortDate})` : ''}{isToday ? ' • วันนี้' : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-amber-300 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Period dropdown (side-by-side on the SAME row when a day is selected!) */}
            {inspectionDay !== 'ALL' && (
              <div className="relative flex-1 min-w-0">
                <select
                  value={inspectionPeriod}
                  onChange={(e) => setInspectionPeriod(e.target.value as InspectionPeriodKey)}
                  style={{ colorScheme: 'dark' }}
                  className="w-full bg-emerald-700 text-white font-bold text-xs px-2.5 py-1.5 rounded-lg border border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-300 appearance-none cursor-pointer pr-7 shadow-xs truncate"
                >
                  {INSPECTION_PERIODS.map((period) => (
                    <option
                      key={period.id}
                      value={period.id}
                      className="bg-slate-900 text-white font-semibold"
                      style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
                    >
                      {period.icon} {period.nameTh}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-emerald-100 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            {/* Mobile Toggle Show/Hide Upper Menus (Zone/Search/Tools/Stats) */}
            {onToggleMobileCompactChrome && (
              <button
                type="button"
                onClick={onToggleMobileCompactChrome}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-0.5 cursor-pointer shrink-0 border transition ${
                  isMobileCompactChrome
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                    : 'bg-white/10 text-slate-200 border-white/20'
                }`}
                title={isMobileCompactChrome ? 'แสดงแถบโซน ค้นหา และสถิติ' : 'ซ่อนแถบเมนูด้านบนเพื่อดูผังที่นั่งเต็มจอ'}
              >
                {isMobileCompactChrome ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>เมนู</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>เต็มจอ</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Mobile Slim Live Summary + Quick Action Strip (1 compact row only!) */}
          {inspectionDay !== 'ALL' ? (
            <div className="flex items-center justify-between gap-1.5 text-[10.5px]">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-blue-500/25 text-blue-200 border border-blue-400/30 font-bold">
                  สแกน {dailyStats?.scannedTotal || 0}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 font-bold">
                  อยู่ {dailyStats?.presentInSeat || 0}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    (dailyStats?.totalAbsentCount ?? dailyStats?.absentFromSeat ?? 0) > 0 &&
                    onOpenAbsentReport()
                  }
                  className={`px-1.5 py-0.5 rounded font-black ${
                    (dailyStats?.totalAbsentCount ?? dailyStats?.absentFromSeat ?? 0) > 0
                      ? 'bg-rose-600 text-white animate-pulse cursor-pointer'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  🚨 ขาด/ว่าง {dailyStats?.totalAbsentCount ?? dailyStats?.absentFromSeat ?? 0}
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onMarkAllScannedOccupied}
                  disabled={isSavingInspection}
                  className="px-2 py-0.5 text-[10.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>{syncAttendanceMode ? 'มาครบทุกคน' : 'อยู่ครบ'}</span>
                </button>
                {onOpenUsageGuide && (
                  <button
                    type="button"
                    onClick={onOpenUsageGuide}
                    className="p-1 rounded-md bg-white/10 text-amber-300 cursor-pointer"
                    title="วิธีตรวจที่นั่ง"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1.5 text-[10.5px] text-indigo-200/95">
              <span className="truncate">
                💡 เดินตรวจที่นั่ง? <strong className="text-amber-300">เลือกวันที่ 1–{totalDays}</strong> ด้านบน
              </span>
              {onOpenUsageGuide && (
                <button
                  type="button"
                  onClick={onOpenUsageGuide}
                  className="px-1.5 py-0.5 rounded bg-white/10 text-amber-200 font-bold flex items-center gap-0.5 shrink-0 cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>วิธีตรวจ</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* DESKTOP ONLY: Day selection Horizontal Buttons Strip */}
        <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
          <span className="text-[11px] font-bold text-amber-300 shrink-0 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span>ตรวจรายวัน:</span>
          </span>

          <button
            type="button"
            onClick={() => setInspectionDay('ALL')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
              inspectionDay === 'ALL'
                ? 'bg-amber-400 text-slate-950 shadow-xs ring-2 ring-amber-300'
                : 'bg-white/10 hover:bg-white/20 text-slate-300'
            }`}
          >
            ผังรวม (ตลอดโครงการ)
          </button>

          {Array.from({ length: totalDays }, (_, idx) => {
            const dNum = idx + 1;
            const isSelected = inspectionDay === dNum;
            const shortDate = formatEventDayShortDate(eventStartDate, dNum);
            const isToday = isEventDayToday(eventStartDate, dNum);
            return (
              <button
                key={dNum}
                type="button"
                onClick={() => setInspectionDay(dNum)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                  isSelected
                    ? 'bg-indigo-500 text-white shadow-xs ring-2 ring-indigo-300'
                    : isToday
                    ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 ring-1 ring-amber-400/50'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300'
                }`}
                title={`วันที่ ${dNum}${shortDate ? ` (${shortDate})` : ''}${isToday ? ' — วันนี้' : ''}`}
              >
                <span>วัน {dNum}</span>
                {shortDate && (
                  <span
                    className={`text-[10.5px] font-semibold ${
                      isSelected ? 'text-indigo-100' : isToday ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    ({shortDate})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* DESKTOP ONLY: Period selection & quick batch inspection buttons */}
        {inspectionDay === 'ALL' ? (
          <div className="hidden md:flex items-center justify-end gap-2 shrink-0">
            <span className="text-[11px] text-indigo-200/95 truncate">
              💡 ต้องการเดินตรวจว่านิสิตนั่งประจำที่หรือไม่? <strong className="text-amber-300">เลือกวัน (วัน 1–{totalDays})</strong>
            </span>
            {onOpenUsageGuide && (
              <button
                type="button"
                onClick={onOpenUsageGuide}
                className="px-2 py-1 text-[11px] font-bold bg-white/10 hover:bg-white/20 text-amber-200 hover:text-white rounded-lg border border-white/15 transition flex items-center gap-1 cursor-pointer shrink-0"
                title="ดูขั้นตอนการใช้งานระบบตรวจที่นั่ง"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                <span>วิธีตรวจ</span>
              </button>
            )}
          </div>
        ) : (
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap shrink-0">
            <span className="text-[11px] font-bold text-indigo-300 shrink-0 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-indigo-300" />
              <span>รอบ:</span>
            </span>

            {INSPECTION_PERIODS.map((period) => {
              const isSelected = inspectionPeriod === period.id;
              return (
                <button
                  key={period.id}
                  type="button"
                  onClick={() => setInspectionPeriod(period.id as InspectionPeriodKey)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-emerald-500 text-slate-950 shadow-xs ring-2 ring-emerald-300'
                      : 'bg-white/10 hover:bg-white/20 text-slate-300'
                  }`}
                  title={`${period.nameTh} (${period.time})`}
                >
                  <span>{period.icon}</span>
                  <span>{period.nameTh}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onMarkAllScannedOccupied}
              disabled={isSavingInspection}
              className="ml-1 px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition shadow-xs flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
              title={
                syncAttendanceMode
                  ? 'เช็คชื่อผู้มีที่นั่งทั้งหมดว่ามาปฏิบัติและอยู่ที่นั่งครบ แล้วค่อยแตะเฉพาะเบาะที่ว่าง'
                  : 'ตั้งค่าให้นิสิตทุกคนที่สแกนแล้ว อยู่ที่นั่งครบทั้งหมด แล้วท่านค่อยแตะเฉพาะคนที่ไม่อยู่'
              }
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{syncAttendanceMode ? 'เช็คมาครบทุกที่นั่ง' : 'ถือว่าสแกนแล้วอยู่ครบ'}</span>
            </button>

            {dailyStats && (dailyStats.totalAbsentCount ?? dailyStats.absentFromSeat) > 0 && (
              <button
                type="button"
                onClick={onOpenAbsentReport}
                className="px-2.5 py-1 text-xs font-black bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition shadow-xs flex items-center gap-1 cursor-pointer shrink-0 animate-bounce"
                title="คลิกดูรายชื่อนิสิตที่ตรวจพบว่าที่นั่งว่าง/ขาด"
              >
                <AlertOctagon className="w-3.5 h-3.5" />
                <span>
                  🚨 ขาด/ไม่อยู่ {dailyStats.totalAbsentCount ?? dailyStats.absentFromSeat} คน
                </span>
              </button>
            )}

            {onOpenUsageGuide && (
              <button
                type="button"
                onClick={onOpenUsageGuide}
                className="px-2 py-1 text-[11px] font-bold bg-white/10 hover:bg-white/20 text-amber-200 hover:text-white rounded-lg border border-white/15 transition flex items-center gap-1 cursor-pointer shrink-0"
                title="ดูขั้นตอนการเดินตรวจที่นั่งและความหมายของสี"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                <span>วิธีตรวจ</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Stats & Legend Pill Banner (Hidden on mobile when Compact Map View is active) */}
      <div
        className={`${
          isMobileCompactChrome ? 'hidden md:flex' : 'flex'
        } bg-white border-b border-slate-200 px-3 sm:px-4 py-1.5 sm:py-2 flex-col gap-1.5 sm:gap-2 shrink-0 text-xs`}
      >
        {/* Stats Section Header with Expand/Collapse Button (ภาพ 2 กรอบสีน้ำเงิน) */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsStatsExpanded((prev) => !prev)}
            className="flex items-center gap-1.5 text-slate-800 hover:text-indigo-600 font-bold text-[11px] sm:text-xs cursor-pointer select-none text-left"
          >
            <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>สถิติที่นั่ง</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium">
              ผู้เข้าร่วม: {stats.totalParticipants} • จัดแล้ว {stats.assignedCount}/{stats.totalCapacity}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsStatsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-md border border-indigo-200 transition cursor-pointer shrink-0"
            title={isStatsExpanded ? 'คลิกเพื่อยุบแถบสถิติ' : 'คลิกเพื่อคลี่แสดงสถิติทั้งหมด'}
          >
            {isStatsExpanded ? (
              <>
                <span>ยุบสถิติ</span>
                <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                <span>คลี่ออก</span>
                <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>
        </div>

        {/* Stats Details (Collapsible) */}
        {isStatsExpanded && (
          <>
            {inspectionDay === 'ALL' ? (
              <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap text-slate-600 text-[11px] sm:text-xs pt-0.5">
                <span className="flex items-center gap-1 font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    ผู้เข้าร่วม: <b className="text-slate-900">{stats.totalParticipants}</b> คน
                  </span>
                  <button
                    type="button"
                    onClick={onDeduplicateRegistrations}
                    disabled={isDeduplicating}
                    className="p-0.5 hover:text-amber-700 hover:bg-amber-100 rounded transition text-slate-400 cursor-pointer ml-0.5"
                    title="รีเซ็ต/ล้างรายชื่อที่ซ้ำซ้อนให้ตรงกับจำนวนจริง (309 คน)"
                  >
                    <RotateCcw
                      className={`w-3 h-3 ${isDeduplicating ? 'animate-spin text-amber-600' : ''}`}
                    />
                  </button>
                </span>
                <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  ความจุ: <b className="text-slate-900">{stats.totalCapacity}</b> ที่
                </span>
                <span className="flex items-center gap-1 bg-blue-50 text-blue-800 px-2 py-0.5 rounded-md font-semibold border border-blue-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                  จัดแล้ว: <b>{stats.assignedCount}</b> ที่ (
                  {stats.totalParticipants > 0
                    ? Math.round((stats.assignedCount / stats.totalParticipants) * 100)
                    : 0}
                  %)
                </span>
                <span className="flex items-center gap-1 bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md font-semibold border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  เข้าที่นั่ง: <b>{stats.checkedInCount}</b> คน
                </span>
                <span className="flex items-center gap-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                  ว่าง: <b>{stats.vacantCount}</b> ที่
                </span>
                {stats.unassignedCount > 0 && (
                  <span className="flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 font-bold">
                    ⚠️ ยังไม่มีที่นั่ง: {stats.unassignedCount} คน
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap text-slate-600 text-[11px] sm:text-xs pt-0.5">
                <span className="flex items-center gap-1 font-extrabold text-indigo-950 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                  <span>{INSPECTION_PERIODS.find((p) => p.id === inspectionPeriod)?.icon}</span>
                  <span>
                    ตรวจวันที่ {inspectionDay}
                    {formatEventDayShortDate(eventStartDate, inspectionDay)
                      ? ` (${formatEventDayShortDate(eventStartDate, inspectionDay)})`
                      : ''}{' '}
                    •{' '}
                    {INSPECTION_PERIODS.find((p) => p.id === inspectionPeriod)?.nameTh}
                  </span>
                </span>
                <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  มีที่นั่ง: <b className="text-slate-900">{stats.assignedCount}</b> ที่
                </span>
                <span className="flex items-center gap-1 bg-blue-50 text-blue-900 px-2 py-0.5 rounded-md font-bold border border-blue-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                  สแกนแล้ว: <b>{dailyStats?.scannedTotal || 0}</b> คน
                </span>
                <span className="flex items-center gap-1 bg-emerald-50 text-emerald-900 px-2 py-0.5 rounded-md font-bold border border-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  อยู่ที่นั่ง: <b>{dailyStats?.presentInSeat || 0}</b> คน
                </span>
                <span
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-black ${
                    (dailyStats?.totalAbsentCount ?? dailyStats?.absentFromSeat ?? 0) > 0
                      ? 'bg-rose-600 text-white border border-rose-300 animate-pulse shadow-xs cursor-pointer'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                  onClick={() =>
                    (dailyStats?.totalAbsentCount ?? dailyStats?.absentFromSeat ?? 0) > 0 &&
                    onOpenAbsentReport()
                  }
                >
                  <span>
                    🚨 ขาด/ที่นั่งว่าง: {dailyStats?.totalAbsentCount ?? dailyStats?.absentFromSeat ?? 0}{' '}
                    คน
                  </span>
                </span>
                <span className="flex items-center gap-1 bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md border border-slate-200">
                  ยังไม่สแกน: <b>{dailyStats?.notScanned || 0}</b> คน
                </span>
                {(dailyStats?.unscannedPresent || 0) > 0 && (
                  <span className="flex items-center gap-1 bg-amber-50 text-amber-900 px-2 py-0.5 rounded-md border border-amber-300 font-bold shrink-0">
                    ⚠️ อยู่ที่นั่งแต่ไม่สแกน: {dailyStats?.unscannedPresent} คน
                  </span>
                )}
                <span className="text-[10.5px] text-indigo-700 bg-indigo-50/70 px-2 py-0.5 rounded-md border border-indigo-100">
                  💡 แตะช่องที่นั่งบนผังเพื่อบันทึก &quot;นั่งอยู่ปกติ&quot; หรือ &quot;ที่นั่งว่าง (ไม่อยู่)&quot;
                </span>
              </div>
            )}
          </>
        )}

        {/* Color Legend Section (ภาพ 2 กรอบสีแดง/ส้ม: รองรับมือถือไม่ล้นจอ + ปุ่มยุบ/คลี่ออก) */}
        <div className="w-full pt-1 border-t border-slate-200 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsLegendExpanded((prev) => !prev)}
              className="flex items-center gap-1.5 text-slate-800 hover:text-amber-700 font-bold text-[11px] sm:text-xs cursor-pointer select-none"
            >
              <Palette className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>สัญลักษณ์สีที่นั่ง</span>
            </button>
            <button
              type="button"
              onClick={() => setIsLegendExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200 transition cursor-pointer shrink-0"
              title={isLegendExpanded ? 'คลิกเพื่อยุบแถบสัญลักษณ์สี' : 'คลิกเพื่อคลี่แสดงสัญลักษณ์สีทั้งหมด'}
            >
              {isLegendExpanded ? (
                <>
                  <span>ยุบสัญลักษณ์สี</span>
                  <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  <span>คลี่ออก</span>
                  <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </div>

          {/* Color Badges (Responsive Flex-Wrap so they never overflow mobile screen) */}
          {isLegendExpanded && (
            <div className="w-full flex items-center gap-1.5 flex-wrap pt-0.5 text-[10px] sm:text-[11px]">
              {inspectionDay === 'ALL' ? (
                <>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-black shadow-2xs whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-slate-950" />
                    <span>พระภิกษุ ({stats.statusCounts.MONK})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-yellow-900 text-amber-100 font-extrabold shadow-2xs whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-amber-300" />
                    <span>ภิกษุณี/Inter ({stats.statusCounts.BHIKKHUNI})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-600 text-white font-extrabold shadow-2xs whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-white" />
                    <span>สามเณร ({stats.statusCounts.SAMANERA})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-950 font-bold border border-amber-300 shadow-2xs whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>แม่ชี ({stats.statusCounts.MAECHI})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 text-white font-extrabold shadow-2xs whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-white" />
                    <span>ฆราวาสชาย ({stats.statusCounts.LAY_MALE})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-700 text-white font-extrabold shadow-2xs whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-white" />
                    <span>ฆราวาสหญิง ({stats.statusCounts.LAY_FEMALE})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-300 font-medium whitespace-nowrap">
                    <span className="w-2 h-2 rounded-xs bg-slate-200 border border-slate-400" />
                    <span>ว่าง ({stats.vacantCount})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-600 font-medium whitespace-nowrap">
                    <span>— ทางเดิน/เสา ({stats.disabledCount})</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold border border-emerald-300 whitespace-nowrap">
                    <span>✓ เช็คอินแล้ว</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-600 text-white font-bold whitespace-nowrap">
                    <span>🟢 นั่งอยู่ปกติ</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-600 text-white font-black animate-pulse whitespace-nowrap">
                    <span>🚨 สแกนแต่ที่นั่งว่าง (ไม่อยู่)</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-600 text-white font-medium whitespace-nowrap">
                    <span>🔵 สแกนแล้วรอตรวจ</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-200 text-slate-600 font-medium whitespace-nowrap opacity-60">
                    <span>⚪ ยังไม่สแกน (ขาด)</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-bold whitespace-nowrap">
                    <span>⚠️ นั่งอยู่แต่ไม่สแกน</span>
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
