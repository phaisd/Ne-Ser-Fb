'use client';

import React from 'react';
import type { StudentEvent, EventRegistration, EventSeatingConfig } from '@/types/event';
import { detectParticipantStatus, STATUS_THEMES } from '@/services/events/seatingUtils';
import { formatSeatCode, getZoneColumnSections, formatRowLabel } from '../seat-map';
import { formatZoneDisplayName } from './printHelpers';
import type { PrintColorMode, PrintSideFilter, SeatMapStats } from './types';

interface AllZonesOverviewViewProps {
  event: StudentEvent;
  config: EventSeatingConfig;
  stats: SeatMapStats;
  sideFilter: PrintSideFilter;
  disabledSet: Set<string>;
  seatOccupantMap: Map<string, EventRegistration>;
  colorMode: PrintColorMode;
  showNames: boolean;
  showGroupCode: boolean;
  showStudentCode: boolean;
  showZonePrefix?: boolean;
  zoneTitleOverrides?: Record<string, string>;
  onChangeZoneTitle?: (zoneId: string, val: string) => void;
  printDateStr: string;
  customVenue?: string;
  setCustomVenue?: (val: string) => void;
}

export const AllZonesOverviewView: React.FC<AllZonesOverviewViewProps> = ({
  event,
  config,
  stats,
  sideFilter,
  disabledSet,
  seatOccupantMap,
  colorMode,
  showNames,
  showGroupCode,
  showStudentCode,
  showZonePrefix = true,
  zoneTitleOverrides,
  onChangeZoneTitle,
  printDateStr,
  customVenue,
  setCustomVenue,
}) => {
  const defaultVenue = event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย';
  const effectiveVenue = customVenue !== undefined ? customVenue : defaultVenue;

  const overviewCellHeightClass =
    showNames && showGroupCode && showStudentCode
      ? 'min-h-12 sm:min-h-[3.25rem]'
      : 'h-9 sm:h-11';

  return (
    <div
      id="seatmap-all-zones-view"
      className="bg-white border border-slate-300 p-6 sm:p-8 rounded-xl shadow-md text-slate-900 flex flex-col gap-4 print:border-none print:shadow-none print:p-0 print:rounded-none"
    >
      {/* Document Header */}
      <div className="border-b-2 border-slate-800 pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
          </div>
          <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
            ผังที่นั่งรวมโครงการปฏิบัติวิปัสสนากัมมัฏฐาน (Seating Master Plan - All Zones)
          </h1>
          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 mt-0.5">
            <span className="font-bold text-slate-800">{event.title}</span>
            <span className="inline-flex items-center gap-1 max-w-full">
              <span className="shrink-0">• สถานที่:</span>
              {setCustomVenue ? (
                <>
                  <input
                    type="text"
                    value={effectiveVenue}
                    onChange={(e) => setCustomVenue(e.target.value)}
                    placeholder={defaultVenue}
                    title="คลิกเพื่อแก้ไขชื่อสถานที่ที่ต้องการพิมพ์"
                    className="print:hidden bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden text-xs text-slate-700 font-medium px-0.5 cursor-text max-w-full"
                    style={{ width: `${Math.max((effectiveVenue || defaultVenue).length + 3, 24)}ch` }}
                  />
                  <span className="hidden print:inline">{effectiveVenue || defaultVenue}</span>
                </>
              ) : (
                <span>{effectiveVenue || defaultVenue}</span>
              )}
            </span>
            {event.startDate && (
              <span>
                • วันที่: {new Date(event.startDate).toLocaleDateString('th-TH')}
                {event.endDate && ` - ${new Date(event.endDate).toLocaleDateString('th-TH')}`}
              </span>
            )}
          </div>
        </div>

        {/* Summary Stats Box */}
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg p-2 text-center text-xs shrink-0">
          <div className="px-2">
            <div className="font-extrabold text-slate-800">{stats.activeCapacity}</div>
            <div className="text-[10px] text-slate-500">ความจุรวม</div>
          </div>
          <div className="w-px h-6 bg-slate-300" />
          <div className="px-2">
            <div className="font-extrabold text-blue-700">{stats.assignedCount}</div>
            <div className="text-[10px] text-slate-500">จัดแล้ว</div>
          </div>
          <div className="w-px h-6 bg-slate-300" />
          <div className="px-2">
            <div className="font-extrabold text-emerald-700">{stats.checkedInCount}</div>
            <div className="text-[10px] text-slate-500">เข้าที่นั่ง</div>
          </div>
          <div className="w-px h-6 bg-slate-300" />
          <div className="px-2">
            <div className="font-extrabold text-amber-700">{stats.vacantCount}</div>
            <div className="text-[10px] text-slate-500">ที่ว่าง</div>
          </div>
        </div>
      </div>

      {/* Stage Front Banner */}
      <div className="w-full py-1.5 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 border border-amber-600 rounded-lg text-slate-950 font-black text-center text-xs tracking-wider shadow-2xs">
        ▲ ด้านหน้าหอประชุม / แท่นบรรยาย / พระวิปัสสนาจารย์ (STAGE FRONT) ▲
      </div>

      {/* Grid of all zones */}
      <div className="flex flex-col gap-6">
        {config.zones.map((zone) => {
          const sections = getZoneColumnSections(zone, disabledSet);
          const canSplit = sections.hasAisle || sections.section2Cols.length > 0;
          const activeCols =
            canSplit && sideFilter === 'SEC1'
              ? sections.section1Cols
              : canSplit && sideFilter === 'SEC2'
              ? sections.section2Cols
              : Array.from({ length: zone.cols }, (_, i) => i);
          const activeSideLabel =
            canSplit && sideFilter === 'SEC1'
              ? `👈 ฝั่ง I (ฝั่งซ้าย) • ${sections.section1Label}`
              : canSplit && sideFilter === 'SEC2'
              ? `👉 ฝั่ง II (ฝั่งขวา) • ${sections.section2Label}`
              : '';
          if (activeCols.length === 0) return null;
          const defaultZoneTitle = formatZoneDisplayName(zone, showZonePrefix);
          const hasCustomTitle =
            zoneTitleOverrides !== undefined && zoneTitleOverrides[zone.id] !== undefined;
          const displayZoneName = hasCustomTitle
            ? zoneTitleOverrides[zone.id]
            : defaultZoneTitle;
          const trimmedZoneName = displayZoneName.trim();
          const showOverviewDesc =
            (showZonePrefix && !hasCustomTitle) ||
            (zone.description || '').trim() !== trimmedZoneName;

          return (
            <div
              key={zone.id}
              className="border border-slate-300 rounded-lg p-3 bg-slate-50/50 flex flex-col gap-2"
            >
              {/* Zone Subhead */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                <div className="font-extrabold text-xs sm:text-sm text-slate-800 flex flex-wrap items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                  {onChangeZoneTitle ? (
                    <>
                      <input
                        type="text"
                        value={displayZoneName}
                        onChange={(e) => onChangeZoneTitle(zone.id, e.target.value)}
                        placeholder={defaultZoneTitle || 'ระบุชื่อโซน'}
                        title="คลิกเพื่อแก้ไขชื่อโซนนี้ได้โดยตรง"
                        className="print:hidden bg-transparent border-b border-dashed border-transparent hover:border-blue-400 focus:border-blue-500 focus:bg-blue-50/40 focus:outline-hidden font-extrabold text-xs sm:text-sm text-slate-800 px-0.5 rounded-xs cursor-text max-w-full"
                        style={{
                          width: `${Math.max((displayZoneName || defaultZoneTitle || 'ชื่อโซน').length + 2, 10)}ch`,
                        }}
                      />
                      {trimmedZoneName && <span className="hidden print:inline">{trimmedZoneName}</span>}
                    </>
                  ) : (
                    trimmedZoneName && <span>{trimmedZoneName}</span>
                  )}
                  {activeSideLabel && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-900 border border-orange-300">
                      {activeSideLabel}
                    </span>
                  )}
                  <span className="text-xs font-normal text-slate-500">
                    ({zone.rows} แถว × {activeCols.length} คอลัมน์ = {zone.rows * activeCols.length} ที่นั่ง)
                  </span>
                </div>
                {showOverviewDesc && (
                  <span className="text-[11px] text-slate-500">{zone.description || ''}</span>
                )}
              </div>

              {/* Column Numbers Header */}
              <div className="flex items-center gap-1">
                <div className="w-5 text-center text-[9px] font-bold text-slate-400">แถว</div>
                <div
                  className="grid gap-1 flex-1"
                  style={{ gridTemplateColumns: `repeat(${activeCols.length}, minmax(0, 1fr))` }}
                >
                  {activeCols.map((c) => (
                    <div
                      key={c}
                      className="text-center text-[9px] font-bold text-slate-400 py-0.5 bg-slate-100 rounded-xs"
                    >
                      {c + 1 < 10 ? `0${c + 1}` : c + 1}
                    </div>
                  ))}
                </div>
              </div>

              {/* Seat Rows Matrix */}
              <div className="flex flex-col gap-1">
                {Array.from({ length: zone.rows }, (_, r) => {
                  const rowChar = formatRowLabel(zone, r);
                  return (
                    <div key={r} className="flex items-center gap-1">
                      <div className="w-5 text-center text-[10px] font-black text-slate-600 bg-slate-200/80 rounded-xs py-0.5">
                        {rowChar}
                      </div>
                      <div
                        className="grid gap-1 flex-1"
                        style={{ gridTemplateColumns: `repeat(${activeCols.length}, minmax(0, 1fr))` }}
                      >
                        {activeCols.map((c) => {
                          const seatCode = formatSeatCode(zone, r, c);
                          const isDisabled = disabledSet.has(seatCode.toUpperCase());
                          const occupant = seatOccupantMap.get(seatCode.toUpperCase());
                          const isCheckedIn = Boolean(occupant?.seatCheckinAt);

                          if (isDisabled) {
                            return (
                              <div
                                key={c}
                                className={`${overviewCellHeightClass} rounded-xs bg-slate-200/60 border border-slate-300 flex items-center justify-center text-[8px] text-slate-400 font-bold`}
                                title="ทางเดิน / เสา"
                              >
                                —
                              </div>
                            );
                          }

                          const cat = occupant
                            ? detectParticipantStatus(occupant.studentName, occupant.role).category
                            : null;
                          const theme = cat ? STATUS_THEMES[cat] : null;

                          let bgStyle = 'bg-white border-slate-300 text-slate-800';
                          if (colorMode === 'COLOR' && occupant && theme) {
                            bgStyle = `${theme.bgClass} ${theme.textClass} ${theme.borderClass}`;
                          } else if (colorMode === 'INK_SAVER' && occupant) {
                            bgStyle = 'bg-slate-100 border-slate-400 text-slate-900 font-bold';
                          }

                          return (
                            <div
                              key={c}
                              className={`${overviewCellHeightClass} p-0.5 rounded-xs border text-center flex flex-col justify-between overflow-hidden relative ${bgStyle}`}
                            >
                              <div className="text-[9px] font-black leading-none flex items-center justify-between px-0.5">
                                <span>{seatCode}</span>
                                {isCheckedIn && (
                                  <span className="text-[8px] font-extrabold text-emerald-800 bg-white/90 px-0.5 rounded-xs">
                                    ✓
                                  </span>
                                )}
                              </div>

                              {occupant ? (
                                <div className="flex-1 flex flex-col justify-center leading-none overflow-hidden my-0.5">
                                  {showGroupCode &&
                                    (occupant.groupSpecificCode || occupant.groupNumber) && (
                                      <div className="text-[8px] font-black truncate opacity-90">
                                        {occupant.groupSpecificCode || `กลุ่ม ${occupant.groupNumber}`}
                                      </div>
                                    )}
                                  {showStudentCode && occupant.studentCode && (
                                    <div className="text-[7px] sm:text-[7.5px] font-mono font-bold tracking-tighter truncate opacity-85">
                                      {occupant.studentCode}
                                    </div>
                                  )}
                                  {showNames && (
                                    <div className="text-[8px] font-semibold truncate leading-tight">
                                      {occupant.studentName.replace(
                                        /^(พระมหา|พระครู|พระ|สามเณร|นาย|นางสาว|นาง)/,
                                        ''
                                      )}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="flex-1 flex items-center justify-center text-[8px] text-slate-300 font-bold">
                                  ว่าง
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Legend & Document Footer */}
      <div className="border-t border-slate-300 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-slate-600">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-slate-700">สัญลักษณ์สี:</span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-amber-500 text-slate-950 font-black">
            พระภิกษุ ({stats.statusCounts.MONK})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-yellow-900 text-amber-100 font-extrabold">
            ภิกษุณี/Inter ({stats.statusCounts.BHIKKHUNI})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-orange-600 text-white font-extrabold">
            สามเณร ({stats.statusCounts.SAMANERA})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-amber-100 text-amber-950 font-bold border border-amber-300">
            แม่ชี ({stats.statusCounts.MAECHI})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-blue-600 text-white font-extrabold">
            ฆราวาสชาย ({stats.statusCounts.LAY_MALE})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-emerald-700 text-white font-extrabold">
            ฆราวาสหญิง ({stats.statusCounts.LAY_FEMALE})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-white text-slate-600 border border-slate-300">
            ว่าง ({stats.vacantCount})
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-slate-200 text-slate-600">
            — ทางเดิน ({stats.disabledCount})
          </span>
        </div>

        <div className="text-right text-slate-400 shrink-0">
          พิมพ์เมื่อ: {printDateStr} • ระบบสารสนเทศวิปัสสนากัมมัฏฐาน คณะพุทธศาสตร์ มจร
        </div>
      </div>
    </div>
  );
};
