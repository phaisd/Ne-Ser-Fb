'use client';

import React from 'react';
import type { StudentEvent, EventRegistration, EventSeatingConfig } from '@/types/event';
import { detectParticipantStatus, STATUS_THEMES } from '@/services/events/seatingUtils';
import { formatSeatCode, formatRowLabel } from '../seat-map';
import { formatZoneDisplayName } from './printHelpers';
import type { PrintColorMode, RowsPerPageOption, ZonePrintPageItem } from './types';

interface ByZonePrintViewProps {
  event: StudentEvent;
  config: EventSeatingConfig;
  zonePrintPages: ZonePrintPageItem[];
  rowsPerPageMode: RowsPerPageOption;
  disabledSet: Set<string>;
  seatOccupantMap: Map<string, EventRegistration>;
  colorMode: PrintColorMode;
  showNames: boolean;
  showGroupCode: boolean;
  showStudentCode: boolean;
  showMajor: boolean;
  showZonePrefix?: boolean;
  zoneTitleOverrides?: Record<string, string>;
  onChangeZoneTitle?: (zoneId: string, val: string) => void;
  printDateStr: string;
  customVenue?: string;
  zoneVenueOverrides?: Record<string, string>;
  onChangeZoneVenue?: (zoneId: string, val: string) => void;
}

export const ByZonePrintView: React.FC<ByZonePrintViewProps> = ({
  event,
  config,
  zonePrintPages,
  rowsPerPageMode,
  disabledSet,
  seatOccupantMap,
  colorMode,
  showNames,
  showGroupCode,
  showStudentCode,
  showMajor,
  showZonePrefix = true,
  zoneTitleOverrides,
  onChangeZoneTitle,
  printDateStr,
  customVenue,
  zoneVenueOverrides,
  onChangeZoneVenue,
}) => {
  const defaultVenue = (customVenue || '').trim() || event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย';
  return (
    <div className="flex flex-col gap-8 print:gap-0">
      {zonePrintPages.length === 0 ? (
        <div className="bg-white border border-slate-300 p-10 rounded-xl text-center text-slate-500 text-sm">
          ไม่พบฝั่งที่นั่งตามเงื่อนไขที่เลือก (โซนที่เลือกอาจไม่มีการแบ่งฝั่ง II)
        </div>
      ) : (
        zonePrintPages.map((pg, pageIdx) => {
          const { zone, sideKey, sideBadge, colRangeLabel, colIndices, rowIndices } = pg;
          const firstRowChar = formatRowLabel(zone, rowIndices[0] ?? 0);
          const lastRowChar = formatRowLabel(zone, rowIndices[rowIndices.length - 1] ?? 0);
          const isContinuedPage = pg.pageIndexInSide > 0;
          const isLastPageOfSide = pg.pageIndexInSide === pg.totalPagesInSide - 1;
          const sideTitleFull = sideBadge
            ? `${sideKey === 'SEC1' ? '👈' : '👉'} ${sideBadge} (${colRangeLabel})`
            : colRangeLabel;
          const defaultZoneTitle = formatZoneDisplayName(zone, showZonePrefix);
          const hasCustomTitle =
            zoneTitleOverrides !== undefined && zoneTitleOverrides[zone.id] !== undefined;
          const displayZoneName = hasCustomTitle
            ? zoneTitleOverrides[zone.id]
            : defaultZoneTitle;
          const trimmedZoneName = displayZoneName.trim();
          const zoneBadgeText = (zone.description || 'ผังประจำโซน').trim();
          const shouldShowZoneBadge =
            (showZonePrefix && !hasCustomTitle) || zoneBadgeText !== trimmedZoneName;

          return (
            <div
              key={pg.pageId}
              id={pg.pageId}
              className={`zone-page-break bg-white border border-slate-300 p-5 sm:p-7 rounded-xl shadow-md text-slate-900 flex flex-col justify-between ${
                rowsPerPageMode === 'ALL' ? '' : 'min-h-[90vh] print:min-h-[98vh]'
              } print:border-none print:shadow-none print:p-0 print:rounded-none`}
            >
              {/* Top Header */}
              <div className="flex flex-col gap-2.5">
                <div className="border-b-2 border-slate-800 pb-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
                    </div>
                    <h2 className="text-base sm:text-xl font-black text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
                      {onChangeZoneTitle ? (
                        <span className="inline-flex items-center gap-1 max-w-full">
                          <span className="print:hidden inline-flex items-center gap-1 max-w-full">
                            <span className="shrink-0">
                              {trimmedZoneName || defaultZoneTitle ? 'ผังที่นั่ง:' : 'ผังที่นั่ง'}
                            </span>
                            <input
                              type="text"
                              value={displayZoneName}
                              onChange={(e) => onChangeZoneTitle(zone.id, e.target.value)}
                              placeholder={defaultZoneTitle || 'คลิกเพิ่มชื่อหัวผัง'}
                              title="คลิกเพื่อแก้ไขชื่อหัวผังที่นั่งเฉพาะโซนนี้ได้โดยตรง"
                              className="bg-transparent border-b border-dashed border-transparent hover:border-blue-400 focus:border-blue-500 focus:bg-blue-50/40 focus:outline-hidden font-black text-slate-900 tracking-tight px-0.5 rounded-xs cursor-text max-w-full"
                              style={{
                                width: `${Math.max((displayZoneName || defaultZoneTitle || 'ชื่อหัวผัง').length + 2, 12)}ch`,
                              }}
                            />
                          </span>
                          <span className="hidden print:inline">
                            {trimmedZoneName ? `ผังที่นั่ง: ${trimmedZoneName}` : 'ผังที่นั่ง'}
                          </span>
                        </span>
                      ) : (
                        <span>{trimmedZoneName ? `ผังที่นั่ง: ${trimmedZoneName}` : 'ผังที่นั่ง'}</span>
                      )}
                      {sideBadge && (
                        <span
                          className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                            sideKey === 'SEC1'
                              ? 'bg-orange-100 text-orange-900 border-orange-300'
                              : 'bg-indigo-100 text-indigo-900 border-indigo-300'
                          }`}
                        >
                          {sideTitleFull}
                        </span>
                      )}
                      {shouldShowZoneBadge && (
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          {zoneBadgeText}
                        </span>
                      )}
                      {pg.totalPagesInSide > 1 && (
                        <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300">
                          แผ่นที่ {pg.pageIndexInSide + 1}/{pg.totalPagesInSide} (แถว {firstRowChar}–
                          {lastRowChar}
                          {isContinuedPage ? ' • ต่อ' : ''})
                        </span>
                      )}
                    </h2>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                      <span className="font-bold text-slate-800">{event.title}</span>
                      {(() => {
                        const zoneVenueValue =
                          zoneVenueOverrides && zoneVenueOverrides[zone.id] !== undefined
                            ? zoneVenueOverrides[zone.id]
                            : defaultVenue;
                        return (
                          <span className="inline-flex items-center gap-1 max-w-full">
                            <span className="shrink-0">• สถานที่:</span>
                            {onChangeZoneVenue ? (
                              <>
                                <input
                                  type="text"
                                  value={zoneVenueValue}
                                  onChange={(e) => onChangeZoneVenue(zone.id, e.target.value)}
                                  placeholder={defaultVenue}
                                  title="คลิกเพื่อแก้ไขสถานที่เฉพาะโซนนี้ได้โดยตรง"
                                  className="print:hidden bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden text-xs text-slate-700 font-medium px-0.5 cursor-text max-w-full"
                                  style={{
                                    width: `${Math.max((zoneVenueValue || defaultVenue).length + 3, 24)}ch`,
                                  }}
                                />
                                <span className="hidden print:inline">
                                  {zoneVenueValue || defaultVenue}
                                </span>
                              </>
                            ) : (
                              <span>{zoneVenueValue || defaultVenue}</span>
                            )}
                          </span>
                        );
                      })()}
                      {event.startDate && (
                        <span>
                          • วันที่: {new Date(event.startDate).toLocaleDateString('th-TH')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Zone / Side Summary Badges */}
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg p-2 text-center text-xs shrink-0">
                    <div className="px-2">
                      <div className="font-extrabold text-slate-800">{pg.sideCapacity}</div>
                      <div className="text-[10px] text-slate-500">
                        {sideBadge ? 'ความจุฝั่งนี้' : 'ความจุโซน'}
                      </div>
                    </div>
                    <div className="w-px h-6 bg-slate-300" />
                    <div className="px-2">
                      <div className="font-extrabold text-blue-700">{pg.sideOccupants}</div>
                      <div className="text-[10px] text-slate-500">จัดที่แล้ว</div>
                    </div>
                    <div className="w-px h-6 bg-slate-300" />
                    <div className="px-2">
                      <div className="font-extrabold text-emerald-700">{pg.sideCheckedIn}</div>
                      <div className="text-[10px] text-slate-500">เข้าที่นั่งแล้ว</div>
                    </div>
                    <div className="w-px h-6 bg-slate-300" />
                    <div className="px-2">
                      <div className="font-extrabold text-amber-700">
                        {Math.max(0, pg.sideCapacity - pg.sideOccupants)}
                      </div>
                      <div className="text-[10px] text-slate-500">ว่าง</div>
                    </div>
                  </div>
                </div>

                {/* Stage Front / Continuation Banner */}
                <div
                  className={`w-full py-1.5 px-4 rounded-lg font-black text-center text-xs tracking-wider shadow-2xs border ${
                    isContinuedPage
                      ? 'bg-amber-100 border-amber-400 text-amber-950'
                      : 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 border-amber-600 text-slate-950'
                  }`}
                >
                  {isContinuedPage
                    ? `▲ ต่อจากหน้าก่อน${trimmedZoneName ? ` • ${trimmedZoneName}` : ''}${
                        sideBadge ? ` • ${sideBadge} (${colRangeLabel})` : ''
                      } • แถว ${firstRowChar}–${lastRowChar} (ด้านหน้าหอประชุมอยู่ด้านบน) ▲`
                    : `▲ ทิศทางด้านหน้าเวที / แท่นบรรยาย / พระวิปัสสนาจารย์ (STAGE FRONT)${
                        sideBadge ? ` — ${sideBadge}` : ''
                      } ▲`}
                </div>

                {/* Seat Matrix Table */}
                <div className="my-1 overflow-x-auto">
                  <table className="w-full table-fixed border-separate border-spacing-1">
                    <thead>
                      {sideBadge && (
                        <tr>
                          <th
                            colSpan={colIndices.length + 1}
                            className={`py-1 px-2 text-center text-[10px] font-black rounded-xs border ${
                              sideKey === 'SEC1'
                                ? 'bg-orange-50 text-orange-900 border-orange-200'
                                : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                            }`}
                          >
                            {trimmedZoneName ? `${trimmedZoneName} • ${sideTitleFull}` : sideTitleFull}
                          </th>
                        </tr>
                      )}
                      <tr>
                        <th className="w-8 text-center text-[10px] font-black text-slate-500 py-1 bg-slate-100 rounded-xs border border-slate-200">
                          แถว
                        </th>
                        {colIndices.map((c) => (
                          <th
                            key={c}
                            className="text-center text-[10px] font-black text-slate-600 py-1 bg-slate-100 rounded-xs border border-slate-200"
                          >
                            {c + 1 < 10 ? `0${c + 1}` : c + 1}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rowIndices.map((r) => {
                        const rowChar = formatRowLabel(zone, r);
                        return (
                          <tr key={r} className="break-inside-avoid">
                            <td className="w-8 text-center align-middle text-xs font-black text-slate-700 bg-slate-200/90 rounded-xs border border-slate-300">
                              {rowChar}
                            </td>
                            {colIndices.map((c) => {
                              const seatCode = formatSeatCode(zone, r, c);
                              const isDisabled = disabledSet.has(seatCode.toUpperCase());
                              const occupant = seatOccupantMap.get(seatCode.toUpperCase());
                              const isCheckedIn = Boolean(occupant?.seatCheckinAt);

                              if (isDisabled) {
                                return (
                                  <td key={c} className="p-0 align-top">
                                    <div className="h-16 sm:h-[4.5rem] rounded-md bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-[9px] text-slate-400 font-bold">
                                      <span>ทางเดิน</span>
                                    </div>
                                  </td>
                                );
                              }

                              const cat = occupant
                                ? detectParticipantStatus(occupant.studentName, occupant.role)
                                    .category
                                : null;
                              const theme = cat ? STATUS_THEMES[cat] : null;

                              let cellClass = 'bg-white border-slate-300 text-slate-800';
                              if (colorMode === 'COLOR' && occupant && theme) {
                                cellClass = `${theme.bgClass} ${theme.textClass} ${theme.borderClass}`;
                              } else if (colorMode === 'INK_SAVER' && occupant) {
                                cellClass = 'bg-slate-50 border-slate-400 text-slate-900 font-bold';
                              }

                              return (
                                <td key={c} className="p-0 align-top">
                                  <div
                                    className={`h-16 sm:h-[4.5rem] p-1 rounded-md border text-center flex flex-col justify-between overflow-hidden shadow-2xs ${cellClass}`}
                                  >
                                    <div className="flex items-center justify-between border-b border-black/10 pb-0.5">
                                      <span className="text-[10px] font-black tracking-tight">
                                        {seatCode}
                                      </span>
                                      {isCheckedIn ? (
                                        <span className="text-[8px] font-extrabold px-1 rounded-xs bg-emerald-600 text-white">
                                          ✓ เช็คแล้ว
                                        </span>
                                      ) : (
                                        <span className="text-[8px] font-medium opacity-60">
                                          [ &nbsp; ]
                                        </span>
                                      )}
                                    </div>

                                    {occupant ? (
                                      <div className="flex-1 flex flex-col justify-center leading-tight my-0.5 overflow-hidden">
                                        {showNames && (
                                          <div className="text-[9.5px] font-black truncate">
                                            {occupant.studentName}
                                          </div>
                                        )}
                                        {showGroupCode &&
                                          (occupant.groupSpecificCode || occupant.groupNumber) && (
                                            <div className="text-[8.5px] font-extrabold opacity-95 truncate mt-0.5">
                                              {occupant.groupSpecificCode ? (
                                                <span className="underline">
                                                  {occupant.groupSpecificCode}
                                                </span>
                                              ) : (
                                                <span>กลุ่ม {occupant.groupNumber}</span>
                                              )}
                                            </div>
                                          )}
                                        {showStudentCode && occupant.studentCode && (
                                          <div className="text-[7.5px] sm:text-[8px] font-mono font-bold tracking-tighter whitespace-nowrap opacity-90 mt-0.5">
                                            {occupant.studentCode}
                                          </div>
                                        )}
                                        {showMajor && occupant.major && (
                                          <div className="text-[7px] opacity-80 truncate">
                                            {occupant.major}{' '}
                                            {occupant.yearLevel ? `ปี ${occupant.yearLevel}` : ''}
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex-1 flex items-center justify-center text-[10px] text-slate-300 font-bold">
                                        (ว่าง)
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bottom Sign-off Section */}
              <div className="border-t border-slate-300 pt-2.5 mt-3 flex flex-col sm:flex-row items-end justify-between gap-4 text-xs text-slate-700">
                <div className="space-y-0.5">
                  <div className="font-bold">
                    หมายเหตุการตรวจเช็ค:{' '}
                    {sideBadge && (
                      <span className="text-slate-600 font-semibold">
                        ({trimmedZoneName ? `${trimmedZoneName} • ${sideBadge}` : sideBadge})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    ตรวจเช็คผู้เข้าที่นั่งประจำโซน • หากมีการสลับที่นั่งกรุณาแจ้งฝ่ายทะเบียนกลาง
                  </div>
                  <div className="text-[10px] text-slate-400">
                    พิมพ์เมื่อ: {printDateStr} • หน้า {pageIdx + 1}/{zonePrintPages.length}
                    {pg.totalPagesInSide > 1
                      ? ` (ชุด ${sideBadge || trimmedZoneName || 'ผังที่นั่ง'} แผ่น ${pg.pageIndexInSide + 1}/${pg.totalPagesInSide})`
                      : ''}
                  </div>
                </div>

                {isLastPageOfSide ? (
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <div className="w-44 border-b border-dotted border-slate-500 pb-5 mb-1" />
                      <div className="text-[11px] font-semibold text-slate-800">
                        ( ................................................................ )
                      </div>
                      <div className="text-[10px] text-slate-500">
                        อาจารย์ / เจ้าหน้าที่ผู้ดูแลโซน
                      </div>
                    </div>

                    <div className="text-center">
                      <div className="w-44 border-b border-dotted border-slate-500 pb-5 mb-1" />
                      <div className="text-[11px] font-semibold text-slate-800">
                        ( ................................................................ )
                      </div>
                      <div className="text-[10px] text-slate-500">
                        พระวิปัสสนาจารย์ / ผู้ตรวจการณ์
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-lg border border-blue-200">
                    มีต่อหน้าถัดไป ({pg.pageIndexInSide + 2}/{pg.totalPagesInSide}) →
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
