'use client';

import React from 'react';
import type { EventSeatingConfig, SeatZone } from '@/types/event';
import {
  STATUS_THEMES,
  normalizeSeatCode,
  type ParticipantStatusCategory,
} from '@/services/events/seatingUtils';
import {
  ZONE_COLORS,
  getZoneColumnSections,
  type InspectedSeatInfo,
  type MatchedEmptySeatInfo,
  type MatchedParticipantInfo,
  type OccupiedSeatInfo,
} from './seatingLookupHelpers';

interface SeatingZoneGridProps {
  filteredZones: SeatZone[];
  zoomLevel: number;
  viewMode: 'SPLIT' | 'FULL' | 'SEC1' | 'SEC2';
  disabledSet: Set<string>;
  occupiedMap: Map<string, OccupiedSeatInfo>;
  seatingConfig: EventSeatingConfig | null;
  matchedParticipant: MatchedParticipantInfo | null;
  matchedEmptySeat?: MatchedEmptySeatInfo | null;
  onInspectSeat: (info: InspectedSeatInfo) => void;
}

export const SeatingZoneGrid: React.FC<SeatingZoneGridProps> = ({
  filteredZones,
  zoomLevel,
  viewMode,
  disabledSet,
  occupiedMap,
  seatingConfig,
  matchedParticipant,
  matchedEmptySeat,
  onInspectSeat,
}) => {
  return (
    <div
      className="flex flex-col gap-5 sm:gap-6 transition-transform duration-150 origin-top w-full items-start sm:items-center"
      style={{ transform: `scale(${zoomLevel})` }}
    >
      {filteredZones.map((zone) => {
        const zoneColor = ZONE_COLORS[zone.color] || ZONE_COLORS.amber;
        const sections = getZoneColumnSections(zone, disabledSet);
        const canSplit = sections.hasAisle || sections.section2Cols.length > 0;
        const activeView = canSplit ? viewMode : 'FULL';

        let prefix = (zone.prefix ?? '').trim().toUpperCase();
        if ((prefix === 'A' || prefix === 'A-') && zone.rows <= 26) {
          prefix = '';
        }

        const renderGridCard = (cols: number[], title?: string, badge?: string) => (
          <div className="w-full flex flex-col items-start sm:items-center">
            {title && (
              <div className="w-full flex items-center justify-between pb-1.5 mb-2 border-b border-slate-800/80 text-xs">
                <span className="font-bold text-amber-300">{title}</span>
                {badge && (
                  <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700">
                    {badge}
                  </span>
                )}
              </div>
            )}

            {/* Columns header */}
            <div className="flex items-center gap-1.5 mb-1">
              <div className="w-6 text-center text-[10px] font-bold text-slate-500">แถว</div>
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${cols.length}, minmax(32px, 1fr))`,
                }}
              >
                {cols.map((cIdx) => (
                  <div
                    key={cIdx}
                    className="text-center text-[9px] font-bold text-slate-400 bg-slate-800/70 py-0.5 rounded"
                  >
                    {cIdx + 1 < 10 ? `0${cIdx + 1}` : `${cIdx + 1}`}
                  </div>
                ))}
              </div>
            </div>

            {/* Rows */}
            <div className="flex flex-col gap-1.5">
              {Array.from({ length: zone.rows }, (_, rIdx) => {
                const rowChar = String.fromCharCode(65 + rIdx);
                return (
                  <div key={rIdx} className="flex items-center gap-1.5">
                    <div className="w-6 text-center text-xs font-bold text-slate-400 bg-slate-800 py-1 rounded">
                      {rowChar}
                    </div>
                    <div
                      className="grid gap-1.5"
                      style={{
                        gridTemplateColumns: `repeat(${cols.length}, minmax(32px, 1fr))`,
                      }}
                    >
                      {cols.map((cIdx) => {
                        const colStr = cIdx + 1 < 10 ? `0${cIdx + 1}` : `${cIdx + 1}`;
                        const seatCode =
                          zone.rows <= 26
                            ? `${prefix}${rowChar}-${colStr}`
                            : `${prefix}${rIdx + 1}-${colStr}`;
                        const normSeat = normalizeSeatCode(seatCode);
                        const isDisabled = disabledSet.has(normSeat);
                        const isMatchedUserSeat =
                          Boolean(matchedParticipant?.seatNumber) &&
                          normalizeSeatCode(matchedParticipant?.seatNumber || '') === normSeat;
                        const isMatchedEmptySeat =
                          Boolean(matchedEmptySeat?.seatNumber) &&
                          normalizeSeatCode(matchedEmptySeat?.seatNumber || '') === normSeat;
                        const occupantInfo =
                          occupiedMap.get(normSeat) || occupiedMap.get(seatCode.toUpperCase());

                        const designatedCategory = (seatingConfig?.seatDesignations || {})[
                          normSeat
                        ] as ParticipantStatusCategory | undefined;
                        const designatedTheme = designatedCategory
                          ? STATUS_THEMES[designatedCategory]
                          : null;

                        if (isDisabled) {
                          return (
                            <div
                              key={cIdx}
                              data-matched-seat={isMatchedEmptySeat ? 'true' : undefined}
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[8px] select-none ${
                                isMatchedEmptySeat
                                  ? 'bg-rose-950 border-2 border-rose-400 text-rose-200 ring-2 ring-rose-400/70 animate-pulse'
                                  : 'bg-slate-950 border border-dashed border-slate-800 text-slate-700'
                              }`}
                              title={isMatchedEmptySeat ? `ที่นั่ง ${seatCode} (ทางเดิน/เสา/ปิดใช้งาน)` : undefined}
                            >
                              {isMatchedEmptySeat ? 'ทางเดิน' : '—'}
                            </div>
                          );
                        }

                        if (isMatchedUserSeat) {
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              data-matched-seat="true"
                              onClick={() =>
                                onInspectSeat({
                                  seatCode,
                                  occupant: matchedParticipant || undefined,
                                  statusCategory: occupantInfo?.statusCategory,
                                  designated: designatedCategory,
                                })
                              }
                              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-400 text-slate-950 font-black flex flex-col items-center justify-center ring-4 ring-amber-300 ring-offset-2 ring-offset-slate-900 scale-115 z-20 shadow-xl shadow-amber-500/40 animate-pulse cursor-pointer"
                              title={`ที่นั่ง ${seatCode}: ${matchedParticipant?.studentName || 'ที่นั่งของคุณ'}`}
                            >
                              <span className="text-[9px] leading-tight font-black">
                                {seatCode}
                              </span>
                              <span className="text-[7px] font-black uppercase">📍จุดนี้</span>
                            </button>
                          );
                        }

                        if (isMatchedEmptySeat) {
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              data-matched-seat="true"
                              onClick={() =>
                                onInspectSeat({
                                  seatCode,
                                  designated: designatedCategory,
                                })
                              }
                              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-cyan-400 text-slate-950 font-black flex flex-col items-center justify-center ring-4 ring-cyan-300 ring-offset-2 ring-offset-slate-900 scale-115 z-20 shadow-xl shadow-cyan-500/40 animate-pulse cursor-pointer"
                              title={`ที่นั่ง ${seatCode} (ว่าง)`}
                            >
                              <span className="text-[9px] leading-tight font-black">
                                {seatCode}
                              </span>
                              <span className="text-[7px] font-black">ว่าง</span>
                            </button>
                          );
                        }

                        if (occupantInfo) {
                          const occCategory = occupantInfo.statusCategory || 'UNKNOWN';
                          const theme = STATUS_THEMES[occCategory] || STATUS_THEMES.UNKNOWN;

                          return (
                            <button
                              key={cIdx}
                              type="button"
                              onClick={() =>
                                onInspectSeat({
                                  seatCode,
                                  occupant: occupantInfo,
                                  statusCategory: occCategory,
                                  designated: designatedCategory,
                                })
                              }
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg ${theme.bgClass} ${theme.textClass} border ${theme.borderClass} font-bold flex flex-col items-center justify-center shadow-xs cursor-pointer active:scale-95 transition`}
                              title={`ที่นั่ง ${seatCode}: ${theme.label}`}
                            >
                              <span className="text-[9px] leading-tight">{seatCode}</span>
                              <span className="text-[7px] opacity-95 truncate max-w-[28px]">
                                {theme.shortLabel}
                              </span>
                            </button>
                          );
                        }

                        if (designatedTheme) {
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              onClick={() =>
                                onInspectSeat({
                                  seatCode,
                                  designated: designatedCategory,
                                })
                              }
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg ${designatedTheme.designatedBgClass} ${designatedTheme.designatedBorderClass} ${designatedTheme.designatedTextClass} font-bold flex flex-col items-center justify-center cursor-pointer active:scale-95 transition`}
                              title={`ที่นั่ง ${seatCode}: สงวนสำหรับ ${designatedTheme.label}`}
                            >
                              <span className="text-[9px] leading-tight">{seatCode}</span>
                              <span className="text-[7px] opacity-90 truncate max-w-[28px]">
                                {designatedTheme.shortLabel}
                              </span>
                            </button>
                          );
                        }

                        return (
                          <button
                            key={cIdx}
                            type="button"
                            onClick={() => onInspectSeat({ seatCode })}
                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-900 border border-slate-800 text-slate-500 font-medium flex items-center justify-center hover:border-slate-600 active:scale-95 transition cursor-pointer"
                            title={`ที่นั่ง ${seatCode} (ว่าง)`}
                          >
                            <span className="text-[9px]">{seatCode}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

        return (
          <div
            key={zone.id}
            className="bg-slate-900/90 rounded-2xl p-3 sm:p-5 border border-slate-800 flex flex-col items-start sm:items-center w-full max-w-4xl"
          >
            {/* Zone Title */}
            <div className="w-full flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${zoneColor.bg}`} />
                <span className="font-extrabold text-sm text-white">{zone.name}</span>
              </div>
              <span className="text-xs text-slate-400">{zone.description || ''}</span>
            </div>

            {/* Grid Views */}
            {activeView === 'SPLIT' && canSplit ? (
              <div className="w-full flex flex-col gap-5 items-start sm:items-center">
                <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-amber-500/30 bg-amber-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                  {renderGridCard(
                    sections.section1Cols,
                    `🏛️ ${zone.name} • ฝั่ง I (${sections.section1Label})`,
                    `${sections.section1Cols.length} คอลัมน์`
                  )}
                </div>

                <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                  {renderGridCard(
                    sections.section2Cols,
                    `🏛️ ${zone.name} • ฝั่ง II (${sections.section2Label})`,
                    `${sections.section2Cols.length} คอลัมน์`
                  )}
                </div>
              </div>
            ) : activeView === 'SEC1' && canSplit ? (
              <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-amber-500/30 bg-amber-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                {renderGridCard(
                  sections.section1Cols,
                  `🏛️ ${zone.name} • ฝั่ง I (${sections.section1Label})`,
                  `${sections.section1Cols.length} คอลัมน์`
                )}
              </div>
            ) : activeView === 'SEC2' && canSplit ? (
              <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                {renderGridCard(
                  sections.section2Cols,
                  `🏛️ ${zone.name} • ฝั่ง II (${sections.section2Label})`,
                  `${sections.section2Cols.length} คอลัมน์`
                )}
              </div>
            ) : (
              <div className="w-full overflow-x-auto flex flex-col items-start sm:items-center pb-2">
                {canSplit && (
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <div className="w-6 shrink-0" />
                    <div
                      className="grid gap-1.5 text-center font-black text-[10px]"
                      style={{
                        gridTemplateColumns: `repeat(${zone.cols}, minmax(32px, 1fr))`,
                      }}
                    >
                      <div
                        style={{ gridColumn: `span ${sections.section1Cols.length}` }}
                        className="bg-amber-900/40 text-amber-300 border border-amber-600/40 rounded py-0.5"
                      >
                        🏛️ ฝั่ง I ({sections.section1Label})
                      </div>
                      {sections.hasAisle && (
                        <div className="bg-slate-800 text-slate-400 rounded py-0.5 text-[9px] flex items-center justify-center font-bold">
                          ทางเดิน
                        </div>
                      )}
                      {sections.section2Cols.length > 0 && (
                        <div
                          style={{ gridColumn: `span ${sections.section2Cols.length}` }}
                          className="bg-blue-900/40 text-blue-300 border border-blue-600/40 rounded py-0.5"
                        >
                          🏛️ ฝั่ง II ({sections.section2Label})
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {renderGridCard(Array.from({ length: zone.cols }, (_, i) => i))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const InspectedSeatDialog: React.FC<{
  inspectedSeatInfo: InspectedSeatInfo;
  onClose: () => void;
}> = ({ inspectedSeatInfo, onClose }) => {
  const occ = inspectedSeatInfo.occupant;
  const occName = occ
    ? ('displayName' in occ && occ.displayName) || ('studentName' in occ && occ.studentName) || ''
    : '';
  const occCheckedIn = occ
    ? Boolean(
        ('isCheckedIn' in occ && occ.isCheckedIn) || ('seatCheckedIn' in occ && occ.seatCheckedIn)
      )
    : false;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 p-4 bg-slate-900/95 border-t border-slate-700 backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom duration-200">
      <div className="max-w-md mx-auto flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-black text-amber-400">
              ที่นั่ง: {inspectedSeatInfo.seatCode}
            </span>
            {occCheckedIn && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                ✓ เช็คอินแล้ว
              </span>
            )}
          </div>
          {occ ? (
            <div className="text-xs text-slate-300 mt-1 space-y-0.5">
              <div className="font-bold text-white text-sm">{occName}</div>
              {occ.groupNumber && (
                <div className="text-amber-300 font-medium">กลุ่มที่ {occ.groupNumber}</div>
              )}
              {inspectedSeatInfo.statusCategory && (
                <div className="text-[11px] text-slate-400">
                  สถานะ: {STATUS_THEMES[inspectedSeatInfo.statusCategory]?.label}
                </div>
              )}
            </div>
          ) : inspectedSeatInfo.designated ? (
            <div className="text-xs text-slate-300 mt-1">
              สงวนสำหรับ:{' '}
              <span className="text-amber-300 font-bold">
                {STATUS_THEMES[inspectedSeatInfo.designated]?.label}
              </span>
            </div>
          ) : (
            <div className="text-xs text-slate-500 mt-1">(ที่นั่งว่าง ยังไม่มีการจัดที่นั่ง)</div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-lg border border-slate-700 transition cursor-pointer"
        >
          ปิด
        </button>
      </div>
    </div>
  );
};
