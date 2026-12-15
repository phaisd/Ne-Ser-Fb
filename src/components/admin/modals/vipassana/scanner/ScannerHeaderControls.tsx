import React from 'react';
import {
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  X,
  RefreshCw,
  Users,
  CalendarDays,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ArrowLeftRight,
} from 'lucide-react';
import type { StudentEvent, EventRegistration, SpecialSessionConfig } from '@/types/event';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { computeEventDayDateInfo, computeEventTotalDays } from '../attendanceEvalHelpers';
import {
  PERIOD_CONFIG,
  type PeriodKey,
  type ScannerSessionMode,
  type SpecialScanActionMode,
} from './types';
import { SPECIAL_SESSION_TYPE_META, formatThaiDateDisplay } from '../specialSessionsHelpers';

export interface ScannerHeaderControlsProps {
  event: StudentEvent;
  scannerMode?: ScannerSessionMode;
  setScannerMode?: (mode: ScannerSessionMode) => void;
  specialSessions?: SpecialSessionConfig[];
  selectedSpecialSessionId?: string;
  setSelectedSpecialSessionId?: (id: string) => void;
  activeSpecialSession?: SpecialSessionConfig;
  specialScanAction?: SpecialScanActionMode;
  setSpecialScanAction?: (mode: SpecialScanActionMode) => void;
  selectedPeriod: PeriodKey;
  setSelectedPeriod: (period: PeriodKey) => void;
  selectedDayNumber: number;
  setSelectedDayNumber: (day: number) => void;
  selectedGroup: number | 'ALL';
  setSelectedGroup: (group: number | 'ALL') => void;
  availableGroups: number[];
  registrations: EventRegistration[];
  stats: { checkedCount: number; total: number; percent: number };
  offlineQueueCount: number;
  syncOfflineQueue: () => void;
  isSyncingOffline: boolean;
  isScreenLocked: boolean;
  setIsScreenLocked: React.Dispatch<React.SetStateAction<boolean>>;
  soundEnabled: boolean;
  setSoundEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  onClose: () => void;
  isToolbarCollapsed: boolean;
  setIsToolbarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  showAdvancedControls: boolean;
  setShowAdvancedControls: React.Dispatch<React.SetStateAction<boolean>>;
  scannerOfficerName: string;
  setScannerOfficerName: (name: string) => void;
  evalMode: 'AUTO' | 'MANUAL';
  setEvalMode: (mode: 'AUTO' | 'MANUAL') => void;
  manualStatus: 'PRESENT' | 'LATE' | 'SICK';
  setManualStatus: (status: 'PRESENT' | 'LATE' | 'SICK') => void;
  showConfigDrawer: boolean;
  setShowConfigDrawer: React.Dispatch<React.SetStateAction<boolean>>;
  lateThresholdMinutes: number;
  setLateThresholdMinutes: (mins: number) => void;
}

export const ScannerHeaderControls: React.FC<ScannerHeaderControlsProps> = ({
  event,
  scannerMode = 'MEDITATION_4P',
  setScannerMode,
  specialSessions = [],
  selectedSpecialSessionId,
  setSelectedSpecialSessionId,
  activeSpecialSession,
  specialScanAction = 'CHECKIN',
  setSpecialScanAction,
  selectedPeriod,
  setSelectedPeriod,
  selectedDayNumber,
  setSelectedDayNumber,
  selectedGroup,
  setSelectedGroup,
  availableGroups,
  registrations,
  stats,
  offlineQueueCount,
  syncOfflineQueue,
  isSyncingOffline,
  isScreenLocked,
  setIsScreenLocked,
  soundEnabled,
  setSoundEnabled,
  onClose,
  isToolbarCollapsed,
  setIsToolbarCollapsed,
  showAdvancedControls,
  setShowAdvancedControls,
  scannerOfficerName,
  setScannerOfficerName,
  evalMode,
  setEvalMode,
  manualStatus,
  setManualStatus,
  showConfigDrawer,
  setShowConfigDrawer,
  lateThresholdMinutes,
  setLateThresholdMinutes,
}) => {
  const hasCustomAdvancedState =
    evalMode === 'MANUAL' || Boolean(scannerOfficerName.trim()) || showConfigDrawer;

  const selectedDayInfo = computeEventDayDateInfo(event.startDate, selectedDayNumber);

  return (
    <>
      {/* HEADER: Single crisp row on mobile (~48px) so Camera Scanner starts high on screen */}
      <div className="px-3 py-2 sm:px-5 sm:py-3.5 border-b border-slate-200 bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1 space-y-0.5">
          {/* Desktop Badges Row */}
          <div className="hidden sm:flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-full text-xs font-black bg-emerald-500 text-slate-950 dark:!text-slate-950 flex items-center gap-1.5 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping" />
              <span>LIVE SCANNER</span>
            </span>
            {offlineQueueCount === 0 ? (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>พร้อมใช้งาน</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={syncOfflineQueue}
                disabled={isSyncingOffline}
                className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 dark:!text-slate-950 flex items-center gap-1 shadow-sm transition cursor-pointer animate-pulse"
                title="คลิกเพื่อส่งข้อมูลที่บันทึกออฟไลน์ขึ้นเซิร์ฟเวอร์ทันที"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingOffline ? 'animate-spin' : ''}`} />
                <span>รอซิงค์ {offlineQueueCount}</span>
              </button>
            )}
            <span className="hidden md:inline text-xs text-purple-200 font-medium">
              จุดสแกนเช็คชื่ออัตโนมัติ (Barcode / QR / ป้ายคล้องคอ)
            </span>
          </div>

          {/* Mobile Compact Single-Line Title + Live/Offline Status */}
          <div className="flex sm:hidden items-center gap-1.5 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0" title="ระบบพร้อมสแกน">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
            </span>
            <h3 className="font-extrabold text-sm tracking-tight truncate">
              {scannerMode === 'SPECIAL_SESSION' && activeSpecialSession
                ? activeSpecialSession.title
                : 'เช็คชื่อ 4 รอบ'}
            </h3>
            {offlineQueueCount > 0 && (
              <button
                type="button"
                onClick={syncOfflineQueue}
                disabled={isSyncingOffline}
                className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 dark:!text-slate-950 flex items-center gap-1 shrink-0 cursor-pointer animate-pulse"
                title="คลิกเพื่อซิงค์ข้อมูลออฟไลน์"
              >
                <RefreshCw className={`w-2.5 h-2.5 ${isSyncingOffline ? 'animate-spin' : ''}`} />
                <span>{offlineQueueCount}</span>
              </button>
            )}
          </div>

          {/* Desktop Full Title & Event Subtitle */}
          <h3 className="hidden sm:block font-extrabold text-lg tracking-tight truncate">
            {scannerMode === 'SPECIAL_SESSION' && activeSpecialSession
              ? `สแกนกิจกรรมพิเศษ: ${activeSpecialSession.title}`
              : `สแกนเช็คชื่อปฏิบัติธรรม 4 รอบ (${PERIOD_CONFIG[selectedPeriod].nameTh})`}
          </h3>
          <p className="hidden sm:block text-xs text-purple-200/80 line-clamp-1">
            {event.title}
          </p>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Screen Lock Toggle */}
          <button
            type="button"
            onClick={() => setIsScreenLocked((v) => !v)}
            className={`px-2 py-1.5 sm:px-2.5 rounded-xl transition cursor-pointer flex items-center gap-1 text-xs font-bold border ${
              isScreenLocked
                ? 'bg-amber-400 text-slate-950 dark:!text-slate-950 border-amber-300 shadow-xs'
                : 'bg-purple-800/80 text-purple-100 border-purple-700 hover:bg-purple-700'
            }`}
            title={
              isScreenLocked
                ? 'กำลังล็อกหน้าจอป้องกันมือไปโดนปุ่มออก (คลิกเพื่อปลดล็อกเมื่อต้องการออกจากหน้านี้)'
                : 'คลิกเพื่อล็อกหน้าจอป้องกันการเผลอกดออก'
            }
          >
            {isScreenLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span className="sm:hidden">{isScreenLocked ? 'ล็อก' : 'ปลด'}</span>
            <span className="hidden sm:inline">{isScreenLocked ? 'ล็อกจออยู่' : 'ปลดล็อกแล้ว'}</span>
          </button>

          {/* Sound Mute Toggle */}
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`p-1.5 sm:px-3 sm:py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 text-xs font-bold border ${
              soundEnabled
                ? 'bg-purple-800/80 text-purple-100 border-purple-700/70 hover:bg-purple-700'
                : 'bg-rose-900/70 text-rose-200 hover:bg-rose-800 border-rose-400/40'
            }`}
            title={soundEnabled ? 'ปิดเสียงแจ้งเตือน (ใช้ข้อความแจ้งบนจอและสั่นแทน)' : 'เปิดเสียงแจ้งเตือน'}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-400" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'เสียงเปิด' : 'โหมดเงียบ'}</span>
          </button>

          {!isScreenLocked && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl text-purple-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="ปิดหน้าต่างสแกน"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* SETTINGS / PERIOD SELECTOR TOOLBAR */}
      <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-slate-50 border-b border-slate-200 flex flex-col gap-1.5 text-xs shrink-0">
        {isToolbarCollapsed ? (
          /* COLLAPSED SUMMARY STRIP: Keeps active period, day, group & count visible in 1 slim row */
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              <span className="px-2 py-0.5 rounded-lg bg-purple-700 text-white font-extrabold text-[11px] shrink-0">
                {scannerMode === 'SPECIAL_SESSION' && activeSpecialSession
                  ? '🙏 กิจกรรมพิเศษ'
                  : PERIOD_CONFIG[selectedPeriod].shortNameTh}
              </span>
              {scannerMode === 'MEDITATION_4P' && (
                <span className="font-bold text-slate-700 text-[11px] truncate">
                  วันที่ {selectedDayNumber} ({selectedDayInfo.dayOfMonth} {selectedDayInfo.monthShortTh})
                </span>
              )}
              {selectedGroup !== 'ALL' && (
                <span className="px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-900 font-bold text-[10.5px] shrink-0">
                  ก.{selectedGroup}
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-900 font-mono font-bold text-[11px] shrink-0">
                {stats.checkedCount}/{stats.total} ({stats.percent}%)
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsToolbarCollapsed(false);
                  setShowAdvancedControls(true);
                }}
                className="p-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                title="ตั้งค่าเพิ่มเติม"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsToolbarCollapsed(false)}
                className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-[11px] flex items-center gap-0.5 transition cursor-pointer shadow-2xs"
                title="คลี่แถบรอบเวลาออก"
              >
                <span>คลี่ออก</span>
                <ChevronDown className="w-3.5 h-3.5 text-purple-700" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ROW 1: Group + Day Side-by-Side on Mobile | Full Primary Row on Desktop */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:flex-wrap">
                {/* Group Selector */}
                <div className="flex items-center gap-1 bg-purple-50/90 px-2 py-1 rounded-xl border border-purple-200 shadow-2xs min-w-0">
                  <Users className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                  <span className="hidden sm:inline font-extrabold text-purple-950 shrink-0">
                    กลุ่ม:
                  </span>
                  <select
                    aria-label="เลือกกลุ่ม"
                    value={selectedGroup}
                    onChange={(e) => {
                      const val = e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10);
                      setSelectedGroup(val);
                    }}
                    className="min-w-0 w-full sm:w-auto bg-transparent font-bold text-purple-950 text-xs focus:outline-hidden cursor-pointer truncate"
                  >
                    <option value="ALL">ทุกกลุ่ม</option>
                    {availableGroups.map((g) => (
                      <option key={g} value={g}>
                        {formatGroupDisplay(
                          g,
                          registrations,
                          event.meditationConfig?.groupAssignments?.[String(g)]?.groupName
                        )}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Day Selector (4-Period mode) OR Mode Info Badge on Mobile in Special Mode */}
                {scannerMode === 'MEDITATION_4P' ? (
                  <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-300 shadow-2xs min-w-0">
                    <CalendarDays className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <select
                      aria-label="เลือกวันที่"
                      value={selectedDayNumber}
                      onChange={(e) => setSelectedDayNumber(parseInt(e.target.value, 10))}
                      className="min-w-0 w-full sm:w-auto bg-transparent font-bold text-amber-950 text-xs focus:outline-hidden cursor-pointer truncate"
                    >
                      {Array.from(
                        { length: computeEventTotalDays(event.startDate, event.endDate, 12) },
                        (_, i) => i + 1
                      ).map((d) => {
                        const info = computeEventDayDateInfo(event.startDate, d);
                        return (
                          <option key={d} value={d}>
                            วันที่ {d} ({info.dayOfMonth} {info.monthShortTh})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ) : (
                  <div className="flex sm:hidden items-center justify-center gap-1 bg-amber-50 px-2 py-1 rounded-xl border border-amber-300 text-amber-900 font-extrabold text-[11px] truncate">
                    <span>🙏 กิจกรรมพิเศษ</span>
                  </div>
                )}

                {/* Desktop Mode Switcher: 4-Period vs Special Session */}
                {setScannerMode && (
                  <div className="hidden sm:inline-flex items-center p-0.5 bg-slate-200/80 rounded-xl border border-slate-300/60">
                    <button
                      type="button"
                      onClick={() => setScannerMode('MEDITATION_4P')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                        scannerMode === 'MEDITATION_4P'
                          ? 'bg-purple-700 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-white/60'
                      }`}
                    >
                      🧘 4 รอบปกติ
                    </button>
                    <button
                      type="button"
                      onClick={() => setScannerMode('SPECIAL_SESSION')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                        scannerMode === 'SPECIAL_SESSION'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-white/60'
                      }`}
                    >
                      🙏 พิธีเปิด/บรรยายพิเศษ
                    </button>
                  </div>
                )}

                {/* Desktop Progress Pill */}
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-lg bg-purple-100 text-purple-900 font-mono font-bold text-[11px]">
                  {stats.checkedCount}/{stats.total} ({stats.percent}%)
                </span>
              </div>

              {/* Desktop Right Controls: Options & Collapse */}
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAdvancedControls((v) => !v)}
                  className={`relative px-2 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    showAdvancedControls
                      ? 'bg-purple-700 text-white border-purple-700 shadow-2xs'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                  title="แสดง/ซ่อนชื่อผู้สแกน โหมดสถานะ และเกณฑ์เวลาสาย"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>ตัวเลือก</span>
                  {hasCustomAdvancedState && !showAdvancedControls && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsToolbarCollapsed(true)}
                  className="px-2 py-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-[11px] flex items-center gap-0.5 transition cursor-pointer shadow-2xs"
                  title="หุบแถบเครื่องมือเพื่อขยายพื้นที่กล้องสแกน"
                >
                  <span>หุบเข้า</span>
                  <ChevronUp className="w-3.5 h-3.5 text-purple-700" />
                </button>
              </div>
            </div>

            {/* ROW 2: 4-Period Switcher (Short unmistakable labels on mobile) OR Special Session Picker */}
            {scannerMode === 'SPECIAL_SESSION' ? (
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 p-1.5 bg-amber-50/90 border border-amber-200 rounded-xl">
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <span className="hidden sm:inline font-extrabold text-amber-950 text-[11px] shrink-0">
                    กิจกรรมพิเศษ:
                  </span>
                  <select
                    aria-label="เลือกกิจกรรมพิเศษ"
                    value={selectedSpecialSessionId || ''}
                    onChange={(e) => {
                      const id = e.target.value;
                      if (setSelectedSpecialSessionId) setSelectedSpecialSessionId(id);
                      const found = specialSessions.find((s) => s.id === id);
                      if (setSpecialScanAction) {
                        setSpecialScanAction(found?.trackBadgePickup ? 'BOTH' : 'CHECKIN');
                      }
                    }}
                    className="w-full sm:flex-1 sm:min-w-[180px] sm:max-w-md bg-white px-2 py-1 rounded-lg border border-amber-300 font-bold text-slate-900 text-xs outline-none cursor-pointer truncate"
                  >
                    {specialSessions.map((s) => {
                      const meta = SPECIAL_SESSION_TYPE_META[s.type] || SPECIAL_SESSION_TYPE_META.CUSTOM;
                      return (
                        <option key={s.id} value={s.id}>
                          {meta.icon} {s.title} ({formatThaiDateDisplay(s.date, { shortMonth: true })})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {activeSpecialSession?.trackBadgePickup && setSpecialScanAction && (
                  <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 bg-white p-0.5 rounded-lg border border-amber-300">
                    <button
                      type="button"
                      onClick={() => setSpecialScanAction('BOTH')}
                      className={`px-1.5 sm:px-2 py-1 sm:py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer truncate ${
                        specialScanAction === 'BOTH'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-amber-50'
                      }`}
                    >
                      <span className="sm:hidden">⚡ บัตร+เข้า</span>
                      <span className="hidden sm:inline">⚡ รับบัตร+เข้าร่วม</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpecialScanAction('CHECKIN')}
                      className={`px-1.5 sm:px-2 py-1 sm:py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer truncate ${
                        specialScanAction === 'CHECKIN'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-emerald-50'
                      }`}
                    >
                      <span className="sm:hidden">🙏 เข้าร่วม</span>
                      <span className="hidden sm:inline">🙏 เช็คเข้าร่วม</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpecialScanAction('BADGE')}
                      className={`px-1.5 sm:px-2 py-1 sm:py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer truncate ${
                        specialScanAction === 'BADGE'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-indigo-50'
                      }`}
                    >
                      <span className="sm:hidden">🪪 รับบัตร</span>
                      <span className="hidden sm:inline">🪪 รับบัตรอย่างเดียว</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-4 sm:flex sm:items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
                {(Object.keys(PERIOD_CONFIG) as PeriodKey[]).map((pkey) => {
                  const conf = PERIOD_CONFIG[pkey];
                  const isSelected = selectedPeriod === pkey;
                  return (
                    <button
                      key={pkey}
                      type="button"
                      onClick={() => setSelectedPeriod(pkey)}
                      className={`px-1 sm:px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        isSelected
                          ? 'bg-purple-700 text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                      }`}
                    >
                      <span className="sm:hidden">{conf.shortNameTh}</span>
                      <span className="hidden sm:inline">{conf.nameTh}</span>
                      <span className="text-[10px] font-mono opacity-80 hidden md:inline">
                        ({conf.timeRange})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* ROW 3 (Mobile Only): Slim Status + Quick Mode Toggle + Options + Collapse */}
            <div className="flex sm:hidden items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-900 font-mono font-bold text-[11px] shrink-0">
                  {stats.checkedCount}/{stats.total} ({stats.percent}%)
                </span>
                {setScannerMode && (
                  <button
                    type="button"
                    onClick={() =>
                      setScannerMode(
                        scannerMode === 'MEDITATION_4P' ? 'SPECIAL_SESSION' : 'MEDITATION_4P'
                      )
                    }
                    className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer shrink-0 ${
                      scannerMode === 'SPECIAL_SESSION'
                        ? 'bg-purple-50 border-purple-300 text-purple-900'
                        : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}
                    title={
                      scannerMode === 'MEDITATION_4P'
                        ? 'สลับเป็นโหมดพิธีเปิด/บรรยายพิเศษ'
                        : 'สลับกลับเป็นโหมด 4 รอบปกติ'
                    }
                  >
                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                    <span>{scannerMode === 'MEDITATION_4P' ? 'พิเศษ' : '4 รอบ'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAdvancedControls((v) => !v)}
                  className={`relative px-2 py-0.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    showAdvancedControls
                      ? 'bg-purple-700 text-white border-purple-700 shadow-2xs'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                  title="ตั้งค่าผู้สแกน โหมดสถานะ และเกณฑ์เวลาสาย"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>ตัวเลือก</span>
                  {hasCustomAdvancedState && !showAdvancedControls && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsToolbarCollapsed(true)}
                  className="px-1.5 py-0.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-bold text-[11px] flex items-center gap-0.5 transition cursor-pointer shadow-2xs"
                  title="หุบแถบเครื่องมือเพื่อขยายพื้นที่กล้องสแกน"
                >
                  <span>หุบ</span>
                  <ChevronUp className="w-3.5 h-3.5 text-purple-700" />
                </button>
              </div>
            </div>

            {/* Advanced Controls Drawer */}
            {showAdvancedControls && (
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 pt-2 border-t border-slate-200 animate-in fade-in duration-150">
                {/* Mobile Full Mode Switcher */}
                {setScannerMode && (
                  <div className="grid grid-cols-2 sm:hidden gap-1 p-0.5 bg-slate-200/80 rounded-xl border border-slate-300/60">
                    <button
                      type="button"
                      onClick={() => setScannerMode('MEDITATION_4P')}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        scannerMode === 'MEDITATION_4P'
                          ? 'bg-purple-700 text-white shadow-2xs'
                          : 'text-slate-700'
                      }`}
                    >
                      🧘 4 รอบปกติ
                    </button>
                    <button
                      type="button"
                      onClick={() => setScannerMode('SPECIAL_SESSION')}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        scannerMode === 'SPECIAL_SESSION'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-700'
                      }`}
                    >
                      🙏 พิธีเปิด/พิเศษ
                    </button>
                  </div>
                )}

                {/* Scanner Officer Name */}
                <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 sm:py-1 rounded-xl border border-slate-300 shadow-2xs">
                  <span className="font-semibold text-slate-600 text-[11px] whitespace-nowrap">
                    ผู้สแกน:
                  </span>
                  <input
                    type="text"
                    placeholder="ระบุชื่ออาจารย์/จนท..."
                    value={scannerOfficerName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setScannerOfficerName(val);
                      try {
                        localStorage.setItem('vipassana_scanner_officer_name', val);
                      } catch {}
                    }}
                    className="flex-1 sm:w-36 text-xs font-bold text-slate-800 outline-hidden bg-transparent"
                  />
                </div>

                {/* Evaluation Mode Switcher (AUTO vs MANUAL) */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-slate-200/60 p-1 rounded-xl flex-1 sm:flex-initial">
                    <button
                      type="button"
                      onClick={() => setEvalMode('AUTO')}
                      className={`px-2.5 py-1 sm:py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        evalMode === 'AUTO'
                          ? 'bg-purple-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="คำนวณ 'ทันเวลา' หรือ 'สาย' อัตโนมัติตามเวลาระบบ"
                    >
                      อัตโนมัติ (ตามเวลา)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEvalMode('MANUAL')}
                      className={`px-2.5 py-1 sm:py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        evalMode === 'MANUAL'
                          ? 'bg-purple-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="ผู้สแกนเลือกสถานะเอง เช่น กรณีต้องการบันทึกเป็นลาป่วย/ขาด"
                    >
                      กำหนดเอง
                    </button>
                  </div>

                  {/* Manual Status Buttons */}
                  {evalMode === 'MANUAL' && (
                    <div className="flex items-center gap-1">
                      {(['PRESENT', 'LATE', 'SICK'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setManualStatus(st)}
                          className={`px-2 py-1 sm:py-0.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                            manualStatus === st
                              ? st === 'PRESENT'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : st === 'LATE'
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {st === 'PRESENT' ? 'มาทัน' : st === 'LATE' ? 'มาสาย' : 'ลา/ป่วย'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Policy Drawer Trigger & Late Grace Minutes */}
                <div className="flex items-center justify-between sm:justify-start gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowConfigDrawer((v) => !v)}
                    className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                      showConfigDrawer
                        ? 'bg-amber-400 text-slate-950 dark:!text-slate-950 border-amber-300 shadow-2xs font-extrabold'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                    title="ตั้งค่าเกณฑ์เวลาเริ่มต้น-สิ้นสุด และเวลาสายของแต่ละรอบ"
                  >
                    <span>{showConfigDrawer ? 'ซ่อนตั้งเวลา' : '⚙️ เวลาเริ่มรอบ'}</span>
                  </button>

                  <div className="flex items-center gap-1 text-[11px] text-slate-500 bg-white px-2 py-1 rounded-xl border border-slate-200">
                    <span>เกณฑ์สาย:</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={lateThresholdMinutes}
                      onChange={(e) => setLateThresholdMinutes(parseInt(e.target.value, 10) || 0)}
                      className="w-10 text-center font-bold text-slate-800 bg-slate-100 rounded px-1 outline-hidden"
                    />
                    <span>นาที</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
};
