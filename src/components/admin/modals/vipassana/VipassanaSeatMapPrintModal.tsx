'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Image as ImageIcon, Loader2 } from 'lucide-react';
import type { StudentEvent, EventRegistration, EventSeatingConfig } from '@/types/event';
import { normalizeSeatCode } from '@/services/events/seatingUtils';
import { getErrorMessage } from '@/lib/utils/error';
import { toast } from '@/lib/toast';
import type {
  DocLanguageMode,
  PrintColorMode,
  PrintMode,
  PrintOrientation,
  PrintSideFilter,
  RowsPerPageOption,
  VisibleColumnsState,
} from './seat-map-print/types';
import {
  DEFAULT_STUDENT_ROW_HEIGHT_PX,
  DEFAULT_ADVISOR_SIGN_HEIGHT_PX,
  clampStudentRowHeight,
  clampAdvisorSignHeight,
  computeSeatMapStats,
  buildZonePrintPages,
  buildGroupRosterList,
  exportSeatMapToPng,
} from './seat-map-print/printHelpers';
import { PrintConfigBar } from './seat-map-print/PrintConfigBar';
import { PrintSettingsDrawer } from './seat-map-print/PrintSettingsDrawer';
import { AllZonesOverviewView } from './seat-map-print/AllZonesOverviewView';
import { ByZonePrintView } from './seat-map-print/ByZonePrintView';
import { RosterTableView } from './seat-map-print/RosterTableView';
import { RosterByGroupView } from './seat-map-print/RosterByGroupView';

interface VipassanaSeatMapPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  config: EventSeatingConfig;
  registrations: EventRegistration[];
}

const DEFAULT_VISIBLE_COLUMNS: VisibleColumnsState = {
  seatNumber: true,
  groupSpecificCode: true,
  studentCode: true,
  major: true,
  status: true,
  signature: true,
};

const ROSTER_HEIGHTS_STORAGE_KEY = 'mcu_seatmap_roster_heights_v1';
const SHOW_ZONE_PREFIX_STORAGE_KEY = 'mcu_seatmap_show_zone_prefix_v1';

function readSavedShowZonePrefix(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SHOW_ZONE_PREFIX_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

interface SavedRosterHeights {
  autoFitStudentRows: boolean;
  studentRowHeightPx: number;
  advisorSignHeightPx: number;
}

function readSavedRosterHeights(): SavedRosterHeights {
  const defaults: SavedRosterHeights = {
    autoFitStudentRows: true,
    studentRowHeightPx: DEFAULT_STUDENT_ROW_HEIGHT_PX,
    advisorSignHeightPx: DEFAULT_ADVISOR_SIGN_HEIGHT_PX,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(ROSTER_HEIGHTS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedRosterHeights>;
    return {
      autoFitStudentRows:
        typeof parsed.autoFitStudentRows === 'boolean' ? parsed.autoFitStudentRows : true,
      studentRowHeightPx:
        typeof parsed.studentRowHeightPx === 'number'
          ? clampStudentRowHeight(parsed.studentRowHeightPx)
          : DEFAULT_STUDENT_ROW_HEIGHT_PX,
      advisorSignHeightPx:
        typeof parsed.advisorSignHeightPx === 'number'
          ? clampAdvisorSignHeight(parsed.advisorSignHeightPx)
          : DEFAULT_ADVISOR_SIGN_HEIGHT_PX,
    };
  } catch {
    return defaults;
  }
}

export const VipassanaSeatMapPrintModal: React.FC<VipassanaSeatMapPrintModalProps> = ({
  isOpen,
  onClose,
  event,
  config,
  registrations,
}) => {
  const [printMode, setPrintMode] = useState<PrintMode>('ALL_ZONES_OVERVIEW');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('ALL');
  const [sideFilter, setSideFilter] = useState<PrintSideFilter>('FULL');
  const [rowsPerPageMode, setRowsPerPageMode] = useState<RowsPerPageOption>('AUTO');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('ALL');
  const [customRosterDate, setCustomRosterDate] = useState<string>(
    'วันที่.......เดือน .................... พ.ศ. ........'
  );
  const [groupAdvisorOverrides, setGroupAdvisorOverrides] = useState<Record<string, string>>({});
  const [rosterGroupFilterSeated, setRosterGroupFilterSeated] = useState<boolean>(false);
  const [orientation, setOrientation] = useState<PrintOrientation>('LANDSCAPE');
  const [showNames, setShowNames] = useState<boolean>(true);
  const [showGroupCode, setShowGroupCode] = useState<boolean>(true);
  const [showStudentCode, setShowStudentCode] = useState<boolean>(true);
  const [showMajor, setShowMajor] = useState<boolean>(false);
  const [showZonePrefix, setShowZonePrefix] = useState<boolean>(readSavedShowZonePrefix);
  const [colorMode, setColorMode] = useState<PrintColorMode>('COLOR');
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [pngProgress, setPngProgress] = useState<string | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<VisibleColumnsState>(DEFAULT_VISIBLE_COLUMNS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [docLanguage, setDocLanguage] = useState<DocLanguageMode>('AUTO');
  const [rosterHeights, setRosterHeights] = useState<SavedRosterHeights>(readSavedRosterHeights);

  const defaultEventVenue =
    event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย';

  interface SavedVenueOverrides {
    customVenue: string;
    zoneVenues: Record<string, string>;
    groupVenues: Record<string, string>;
  }

  const venueStorageKey = `mcu_seatmap_venues_v1_${event.id}`;
  const [venueState, setVenueState] = useState<SavedVenueOverrides>(() => {
    const fallback: SavedVenueOverrides = {
      customVenue: defaultEventVenue,
      zoneVenues: {},
      groupVenues: {},
    };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(venueStorageKey);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SavedVenueOverrides>;
      return {
        customVenue:
          typeof parsed.customVenue === 'string' && parsed.customVenue.trim()
            ? parsed.customVenue
            : defaultEventVenue,
        zoneVenues:
          parsed.zoneVenues && typeof parsed.zoneVenues === 'object' ? parsed.zoneVenues : {},
        groupVenues:
          parsed.groupVenues && typeof parsed.groupVenues === 'object' ? parsed.groupVenues : {},
      };
    } catch {
      return fallback;
    }
  });

  const { customVenue, zoneVenues, groupVenues } = venueState;

  const setCustomVenue = (val: string) => {
    setVenueState((prev) => ({ ...prev, customVenue: val }));
  };

  const handleChangeZoneVenue = (zoneId: string, val: string) => {
    setVenueState((prev) => ({
      ...prev,
      zoneVenues: { ...prev.zoneVenues, [zoneId]: val },
    }));
  };

  const handleChangeGroupVenue = (groupId: string, val: string) => {
    setVenueState((prev) => ({
      ...prev,
      groupVenues: { ...prev.groupVenues, [groupId]: val },
    }));
  };

  const handleResetAllVenues = () => {
    setVenueState({
      customVenue: defaultEventVenue,
      zoneVenues: {},
      groupVenues: {},
    });
  };

  const hasPerItemVenueOverrides =
    Object.keys(zoneVenues).length > 0 || Object.keys(groupVenues).length > 0;

  const zoneTitleStorageKey = `mcu_seatmap_zone_titles_v1_${event.id}`;
  const [zoneTitleOverrides, setZoneTitleOverrides] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(zoneTitleStorageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const handleChangeZoneTitle = (zoneId: string, val: string) => {
    setZoneTitleOverrides((prev) => ({ ...prev, [zoneId]: val }));
  };

  const handleResetZoneTitles = () => {
    setZoneTitleOverrides({});
  };

  const hasZoneTitleOverrides = Object.keys(zoneTitleOverrides).length > 0;

  const { autoFitStudentRows, studentRowHeightPx, advisorSignHeightPx } = rosterHeights;

  const setAutoFitStudentRows = (val: boolean) => {
    setRosterHeights((prev) => ({ ...prev, autoFitStudentRows: val }));
  };

  const setStudentRowHeightPx = (val: number) => {
    setRosterHeights((prev) => ({
      ...prev,
      studentRowHeightPx: clampStudentRowHeight(val),
    }));
  };

  const setAdvisorSignHeightPx = (val: number) => {
    setRosterHeights((prev) => ({
      ...prev,
      advisorSignHeightPx: clampAdvisorSignHeight(val),
    }));
  };

  const handleResetRosterHeights = () => {
    setRosterHeights({
      autoFitStudentRows: true,
      studentRowHeightPx: DEFAULT_STUDENT_ROW_HEIGHT_PX,
      advisorSignHeightPx: DEFAULT_ADVISOR_SIGN_HEIGHT_PX,
    });
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(ROSTER_HEIGHTS_STORAGE_KEY, JSON.stringify(rosterHeights));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [mounted, rosterHeights]);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(venueStorageKey, JSON.stringify(venueState));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [mounted, venueStorageKey, venueState]);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(SHOW_ZONE_PREFIX_STORAGE_KEY, String(showZonePrefix));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [mounted, showZonePrefix]);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(zoneTitleStorageKey, JSON.stringify(zoneTitleOverrides));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [mounted, zoneTitleStorageKey, zoneTitleOverrides]);

  const visibleColCount = useMemo(
    () =>
      1 +
      (visibleColumns.seatNumber ? 1 : 0) +
      (visibleColumns.groupSpecificCode ? 1 : 0) +
      (visibleColumns.studentCode ? 1 : 0) +
      1 +
      (visibleColumns.major ? 1 : 0) +
      (visibleColumns.status ? 1 : 0) +
      (visibleColumns.signature ? 1 : 0),
    [visibleColumns]
  );

  const hasHiddenColumns = useMemo(
    () => Object.values(visibleColumns).some((v) => !v),
    [visibleColumns]
  );

  const toggleColumn = (key: keyof VisibleColumnsState) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetAllColumns = () => setVisibleColumns(DEFAULT_VISIBLE_COLUMNS);

  const handleSelectMode = (mode: PrintMode) => {
    setPrintMode(mode);
    setOrientation(mode === 'ROSTER_TABLE' || mode === 'ROSTER_BY_GROUP' ? 'PORTRAIT' : 'LANDSCAPE');
  };

  const seatOccupantMap = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations.forEach((r) => {
      if (r.seatNumber) {
        const raw = r.seatNumber.trim().toUpperCase();
        map.set(raw, r);
        const norm = normalizeSeatCode(raw);
        if (norm) map.set(norm, r);
      }
    });
    return map;
  }, [registrations]);

  const disabledSet = useMemo(
    () => new Set((config.disabledSeats || []).map((s) => s.trim().toUpperCase())),
    [config.disabledSeats]
  );

  const stats = useMemo(
    () => computeSeatMapStats(config.zones, disabledSet, registrations),
    [config.zones, disabledSet, registrations]
  );

  const displayedZones = useMemo(
    () =>
      printMode === 'BY_ZONE' && selectedZoneId !== 'ALL'
        ? config.zones.filter((z) => z.id === selectedZoneId)
        : config.zones,
    [config.zones, printMode, selectedZoneId]
  );

  const effectiveRowsPerPage = useMemo(() => {
    if (rowsPerPageMode === 'ALL') return 0;
    if (rowsPerPageMode === 'AUTO') return orientation === 'LANDSCAPE' ? 8 : 12;
    return parseInt(rowsPerPageMode, 10) || 8;
  }, [rowsPerPageMode, orientation]);

  const zonePrintPages = useMemo(
    () =>
      buildZonePrintPages(
        displayedZones,
        disabledSet,
        sideFilter,
        seatOccupantMap,
        effectiveRowsPerPage
      ),
    [displayedZones, disabledSet, sideFilter, seatOccupantMap, effectiveRowsPerPage]
  );

  const sortedRegistrations = useMemo(
    () =>
      [...registrations]
        .filter((r) => Boolean(r.seatNumber))
        .sort((a, b) =>
          (a.seatNumber || '').localeCompare(b.seatNumber || '', undefined, {
            numeric: true,
            sensitivity: 'base',
          })
        ),
    [registrations]
  );

  const groupDataList = useMemo(
    () =>
      buildGroupRosterList(
        registrations,
        rosterGroupFilterSeated,
        event.meditationConfig?.groupAssignments
      ),
    [registrations, rosterGroupFilterSeated, event.meditationConfig?.groupAssignments]
  );

  const displayedGroupRosters = useMemo(
    () =>
      printMode === 'ROSTER_BY_GROUP' && selectedGroupId !== 'ALL'
        ? groupDataList.filter((g) => g.groupId === selectedGroupId)
        : groupDataList,
    [groupDataList, printMode, selectedGroupId]
  );

  const handleTriggerPrint = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
    }, 250);
  };

  const handleSaveToPng = async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    setPngProgress('เตรียมบันทึกรูปภาพ...');
    try {
      await exportSeatMapToPng({
        printMode,
        eventTitle: event.title,
        zonePrintPages,
        displayedGroupRosters,
        showZonePrefix,
        zoneTitleOverrides,
        onProgress: setPngProgress,
      });
    } catch (err: unknown) {
      console.error('Save to PNG failed:', err);
      toast.error(getErrorMessage(err) || 'บันทึกรูปภาพ PNG ไม่สำเร็จ');
    } finally {
      setIsExportingPng(false);
      setPngProgress(null);
    }
  };

  if (!isOpen || !mounted) return null;

  const printDateStr = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return createPortal(
    <div
      id="vipassana-seatmap-portal-root"
      className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:inset-auto print:z-auto"
    >
      <style>{`
        @media print {
          @page {
            size: ${orientation === 'LANDSCAPE' ? 'A4 landscape' : 'A4 portrait'};
            margin: 6mm 6mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 100% !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(#vipassana-seatmap-portal-root) {
            display: none !important;
            visibility: hidden !important;
          }
          #vipassana-seatmap-portal-root {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            visibility: visible !important;
          }
          #vipassana-seatmap-portal-root * {
            visibility: visible !important;
          }
          #vipassana-seatmap-portal-root > div {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            max-height: none !important;
            max-width: none !important;
            border: none !important;
            box-shadow: none !important;
          }
          .no-print, .print\\:hidden { display: none !important; }
          #vipassana-seatmap-print-wrapper {
            position: static !important;
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }
          .zone-page-break {
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: ${rowsPerPageMode === 'ALL' ? 'auto' : 'avoid'} !important;
            break-inside: ${rowsPerPageMode === 'ALL' ? 'auto' : 'avoid'} !important;
          }
          .zone-page-break:last-of-type,
          .zone-page-break:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .group-roster-page {
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
            height: auto !important;
            min-height: 0 !important;
          }
          .group-roster-page:last-of-type,
          .group-roster-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          table { page-break-inside: auto !important; break-inside: auto !important; }
          thead { display: table-header-group !important; }
          tr { page-break-inside: avoid !important; break-inside: avoid !important; }
        }
      `}</style>

      {/* Main Dialog Window */}
      <div className="bg-slate-100 rounded-2xl w-full max-w-7xl max-h-[96vh] flex flex-col shadow-2xl border border-slate-300 overflow-hidden print:max-h-none print:w-full print:rounded-none print:border-none print:shadow-none print:bg-white print:overflow-visible">
        {/* TOP TOOLBAR */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-2">
                <span>พิมพ์ผังที่นั่ง & ตารางตรวจเช็ค A4</span>
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  รองรับ A4 สองรูปแบบ
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                เลือกรูปแบบการพิมพ์ที่ต้องการ: แบบรวมทุกโซนใน 1 หน้า หรือ แยกโซนละ 1 หน้า A4
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleSaveToPng}
              disabled={isExportingPng || isPrinting}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
              title="บันทึกผังที่นั่งหรือตารางเป็นรูปภาพ PNG ความละเอียดสูง"
            >
              {isExportingPng ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-200" />
                  <span>{pngProgress || 'กำลังบันทึก PNG...'}</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4 text-emerald-200" />
                  <span>บันทึกเป็นรูปภาพ (Save to PNG)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTriggerPrint}
              disabled={isPrinting || isExportingPng}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-blue-200" />
              <span>พิมพ์ออกเครื่องพิมพ์ / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* COMPACT 1-ROW PRINT CONFIG BAR */}
        <PrintConfigBar
          config={config}
          printMode={printMode}
          onSelectMode={handleSelectMode}
          selectedZoneId={selectedZoneId}
          setSelectedZoneId={setSelectedZoneId}
          selectedGroupId={selectedGroupId}
          setSelectedGroupId={setSelectedGroupId}
          groupDataList={groupDataList}
          visibleColCount={visibleColCount}
          hasHiddenColumns={hasHiddenColumns}
          colorMode={colorMode}
          orientation={orientation}
          showZonePrefix={showZonePrefix}
          setShowZonePrefix={setShowZonePrefix}
          isSettingsOpen={isSettingsOpen}
          onToggleSettings={() => setIsSettingsOpen((v) => !v)}
        />

        {/* WORKSPACE: LIVE A4 PREVIEW + SIDE SETTINGS DRAWER */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden print:block print:overflow-visible">
        {/* PRINT PREVIEW SCROLL CONTAINER */}
        <div className="flex-1 min-w-0 overflow-auto p-4 sm:p-6 bg-slate-200/70 flex justify-center print:p-0 print:bg-white print:overflow-visible">
          <div
            id="vipassana-seatmap-print-wrapper"
            className={`w-full flex flex-col gap-8 print:max-w-none print:w-full print:gap-0 transition-all duration-200 ${
              orientation === 'PORTRAIT' ? 'max-w-[850px]' : 'max-w-[1100px]'
            }`}
          >
            {printMode === 'ALL_ZONES_OVERVIEW' && (
              <AllZonesOverviewView
                event={event}
                config={config}
                stats={stats}
                sideFilter={sideFilter}
                disabledSet={disabledSet}
                seatOccupantMap={seatOccupantMap}
                colorMode={colorMode}
                showNames={showNames}
                showGroupCode={showGroupCode}
                showStudentCode={showStudentCode}
                showZonePrefix={showZonePrefix}
                zoneTitleOverrides={zoneTitleOverrides}
                onChangeZoneTitle={handleChangeZoneTitle}
                printDateStr={printDateStr}
                customVenue={customVenue}
                setCustomVenue={setCustomVenue}
              />
            )}

            {printMode === 'BY_ZONE' && (
              <ByZonePrintView
                event={event}
                config={config}
                zonePrintPages={zonePrintPages}
                rowsPerPageMode={rowsPerPageMode}
                disabledSet={disabledSet}
                seatOccupantMap={seatOccupantMap}
                colorMode={colorMode}
                showNames={showNames}
                showGroupCode={showGroupCode}
                showStudentCode={showStudentCode}
                showMajor={showMajor}
                showZonePrefix={showZonePrefix}
                zoneTitleOverrides={zoneTitleOverrides}
                onChangeZoneTitle={handleChangeZoneTitle}
                printDateStr={printDateStr}
                customVenue={customVenue}
                zoneVenueOverrides={zoneVenues}
                onChangeZoneVenue={handleChangeZoneVenue}
              />
            )}

            {printMode === 'ROSTER_TABLE' && (
              <RosterTableView
                event={event}
                config={config}
                sortedRegistrations={sortedRegistrations}
                visibleColumns={visibleColumns}
                visibleColCount={visibleColCount}
                hasHiddenColumns={hasHiddenColumns}
                toggleColumn={toggleColumn}
                resetAllColumns={resetAllColumns}
                colorMode={colorMode}
                printDateStr={printDateStr}
                studentRowHeightPx={studentRowHeightPx}
                customVenue={customVenue}
                setCustomVenue={setCustomVenue}
              />
            )}

            {printMode === 'ROSTER_BY_GROUP' && (
              <RosterByGroupView
                event={event}
                config={config}
                displayedGroupRosters={displayedGroupRosters}
                docLanguage={docLanguage}
                customRosterDate={customRosterDate}
                setCustomRosterDate={setCustomRosterDate}
                groupAdvisorOverrides={groupAdvisorOverrides}
                setGroupAdvisorOverrides={setGroupAdvisorOverrides}
                visibleColumns={visibleColumns}
                visibleColCount={visibleColCount}
                hasHiddenColumns={hasHiddenColumns}
                toggleColumn={toggleColumn}
                resetAllColumns={resetAllColumns}
                colorMode={colorMode}
                orientation={orientation}
                autoFitStudentRows={autoFitStudentRows}
                studentRowHeightPx={studentRowHeightPx}
                advisorSignHeightPx={advisorSignHeightPx}
                customVenue={customVenue}
                groupVenueOverrides={groupVenues}
                onChangeGroupVenue={handleChangeGroupVenue}
              />
            )}
          </div>
        </div>

        {/* COLLAPSIBLE SETTINGS SIDE DRAWER (Hidden in Print) */}
        <PrintSettingsDrawer
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          printMode={printMode}
          sideFilter={sideFilter}
          setSideFilter={setSideFilter}
          rowsPerPageMode={rowsPerPageMode}
          setRowsPerPageMode={setRowsPerPageMode}
          customRosterDate={customRosterDate}
          setCustomRosterDate={setCustomRosterDate}
          rosterGroupFilterSeated={rosterGroupFilterSeated}
          setRosterGroupFilterSeated={setRosterGroupFilterSeated}
          visibleColumns={visibleColumns}
          setVisibleColumns={setVisibleColumns}
          visibleColCount={visibleColCount}
          toggleColumn={toggleColumn}
          resetAllColumns={resetAllColumns}
          showNames={showNames}
          setShowNames={setShowNames}
          showGroupCode={showGroupCode}
          setShowGroupCode={setShowGroupCode}
          showStudentCode={showStudentCode}
          setShowStudentCode={setShowStudentCode}
          showMajor={showMajor}
          setShowMajor={setShowMajor}
          showZonePrefix={showZonePrefix}
          setShowZonePrefix={setShowZonePrefix}
          hasZoneTitleOverrides={hasZoneTitleOverrides}
          onResetZoneTitles={handleResetZoneTitles}
          docLanguage={docLanguage}
          setDocLanguage={setDocLanguage}
          colorMode={colorMode}
          setColorMode={setColorMode}
          orientation={orientation}
          setOrientation={setOrientation}
          autoFitStudentRows={autoFitStudentRows}
          setAutoFitStudentRows={setAutoFitStudentRows}
          studentRowHeightPx={studentRowHeightPx}
          setStudentRowHeightPx={setStudentRowHeightPx}
          advisorSignHeightPx={advisorSignHeightPx}
          setAdvisorSignHeightPx={setAdvisorSignHeightPx}
          onResetRosterHeights={handleResetRosterHeights}
          customVenue={customVenue}
          setCustomVenue={setCustomVenue}
          defaultEventVenue={defaultEventVenue}
          hasPerItemVenueOverrides={hasPerItemVenueOverrides}
          onResetAllVenues={handleResetAllVenues}
        />
        </div>
      </div>
    </div>,
    document.body
  );
};
