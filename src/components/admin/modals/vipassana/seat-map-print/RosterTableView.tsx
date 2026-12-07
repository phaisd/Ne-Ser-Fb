'use client';

import React from 'react';
import { EyeOff } from 'lucide-react';
import type { StudentEvent, EventRegistration, EventSeatingConfig } from '@/types/event';
import { detectParticipantStatus, STATUS_THEMES } from '@/services/events/seatingUtils';
import type { PrintColorMode, VisibleColumnsState } from './types';

interface RosterTableViewProps {
  event: StudentEvent;
  config: EventSeatingConfig;
  sortedRegistrations: EventRegistration[];
  visibleColumns: VisibleColumnsState;
  visibleColCount: number;
  hasHiddenColumns: boolean;
  toggleColumn: (key: keyof VisibleColumnsState) => void;
  resetAllColumns: () => void;
  colorMode: PrintColorMode;
  printDateStr: string;
  studentRowHeightPx: number;
  customVenue?: string;
  setCustomVenue?: (val: string) => void;
}

export const RosterTableView: React.FC<RosterTableViewProps> = ({
  event,
  config,
  sortedRegistrations,
  visibleColumns,
  visibleColCount,
  hasHiddenColumns,
  toggleColumn,
  resetAllColumns,
  colorMode,
  printDateStr,
  studentRowHeightPx,
  customVenue,
  setCustomVenue,
}) => {
  const defaultVenue = event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย';
  const effectiveVenue = customVenue !== undefined ? customVenue : defaultVenue;

  return (
    <div
      id="seatmap-roster-table-view"
      className="bg-white border border-slate-300 p-4 sm:p-6 rounded-xl shadow-md text-slate-900 flex flex-col gap-4 print:border-none print:shadow-none print:p-0 print:rounded-none"
    >
      {/* Header */}
      <div className="border-b-2 border-slate-800 pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
          </div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
            บัญชีรายชื่อนิสิตเรียงตามลำดับที่นั่ง (Seating Attendance Roster)
          </h2>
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
          </div>
        </div>

        <div className="text-right text-xs">
          <div className="font-bold text-slate-800">
            จำนวนผู้จัดที่นั่ง: {sortedRegistrations.length} คน
          </div>
          <div className="text-[10px] text-slate-500">พิมพ์เมื่อ: {printDateStr}</div>
        </div>
      </div>

      {/* Notice when columns are hidden */}
      {hasHiddenColumns && (
        <div className="no-print flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-800">
          <div className="flex items-center gap-1.5">
            <EyeOff className="w-3.5 h-3.5 text-amber-600" />
            <span>
              มีการซ่อนบางคอลัมน์ (แสดง {visibleColCount}/8 คอลัมน์) สามารถคลิกปุ่ม × ที่หัวตารางเพื่อซ่อน
              หรือกดเปิดจากเมนู
            </span>
          </div>
          <button
            type="button"
            onClick={resetAllColumns}
            className="text-blue-600 hover:text-blue-800 font-bold cursor-pointer underline"
          >
            แสดงทุกคอลัมน์
          </button>
        </div>
      )}

      {/* Table */}
      <div className="w-full overflow-x-auto print:overflow-visible">
        <table className="w-full border-collapse border border-slate-300 text-left text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 text-[10px]">
              <th className="border-r border-slate-300 px-1 py-1.5 w-9 text-center whitespace-nowrap">
                ที่
              </th>
              {visibleColumns.seatNumber && (
                <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[56px]">
                  <div className="flex items-center justify-center gap-0.5 group">
                    <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                      เลขที่นั่ง
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleColumn('seatNumber')}
                      className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                      title="คลิกเพื่อซ่อนคอลัมน์นี้"
                    >
                      ×
                    </button>
                  </div>
                </th>
              )}
              {visibleColumns.groupSpecificCode && (
                <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[58px]">
                  <div className="flex items-center justify-center gap-0.5 group">
                    <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                      รหัสกลุ่ม
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleColumn('groupSpecificCode')}
                      className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                      title="คลิกเพื่อซ่อนคอลัมน์นี้"
                    >
                      ×
                    </button>
                  </div>
                </th>
              )}
              {visibleColumns.studentCode && (
                <th className="border-r border-slate-300 px-1 py-1.5 w-20 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-0.5 group">
                    <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                      รหัสนิสิต
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleColumn('studentCode')}
                      className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                      title="คลิกเพื่อซ่อนคอลัมน์นี้"
                    >
                      ×
                    </button>
                  </div>
                </th>
              )}
              <th className="border-r border-slate-300 px-2 py-1.5 whitespace-nowrap text-left min-w-[120px]">
                ชื่อ - นามสกุล
              </th>
              {visibleColumns.major && (
                <th className="border-r border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap w-28">
                  <div className="flex items-center justify-center gap-0.5 group">
                    <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                      สาขาวิชา / ชั้นปี
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleColumn('major')}
                      className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                      title="คลิกเพื่อซ่อนคอลัมน์นี้"
                    >
                      ×
                    </button>
                  </div>
                </th>
              )}
              {visibleColumns.status && (
                <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[50px]">
                  <div className="flex items-center justify-center gap-0.5 group">
                    <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                      สถานะ
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleColumn('status')}
                      className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                      title="คลิกเพื่อซ่อนคอลัมน์นี้"
                    >
                      ×
                    </button>
                  </div>
                </th>
              )}
              {visibleColumns.signature && (
                <th className="px-1.5 py-1.5 w-24 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-0.5 group">
                    <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                      ลายมือชื่อ / เช็คอิน
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleColumn('signature')}
                      className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                      title="คลิกเพื่อซ่อนคอลัมน์นี้"
                    >
                      ×
                    </button>
                  </div>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sortedRegistrations.map((reg, idx) => {
              const isChecked = Boolean(reg.seatCheckinAt);
              const cat = detectParticipantStatus(reg.studentName, reg.role).category;
              const theme = STATUS_THEMES[cat];

              return (
                <tr
                  key={reg.id || idx}
                  style={{ height: `${studentRowHeightPx}px` }}
                  className={`border-b border-slate-200 ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`}
                >
                  <td className="border-r border-slate-300 px-1 py-1 text-center font-medium text-slate-500 text-[11px] whitespace-nowrap">
                    {idx + 1}
                  </td>
                  {visibleColumns.seatNumber && (
                    <td className="border-r border-slate-300 px-1 py-1 text-center font-black text-slate-900 whitespace-nowrap text-[11px]">
                      {reg.seatNumber}
                    </td>
                  )}
                  {visibleColumns.groupSpecificCode && (
                    <td className="border-r border-slate-300 px-1 py-1 text-center font-bold text-slate-800 whitespace-nowrap text-[11px]">
                      {reg.groupSpecificCode || (reg.groupNumber ? `กลุ่ม ${reg.groupNumber}` : '—')}
                    </td>
                  )}
                  {visibleColumns.studentCode && (
                    <td className="border-r border-slate-300 px-1 py-1 font-mono text-slate-700 whitespace-nowrap text-center text-[10px]">
                      {reg.studentCode || '—'}
                    </td>
                  )}
                  <td className="border-r border-slate-300 px-2 py-1 font-bold text-slate-900 whitespace-nowrap text-[11px]">
                    {reg.studentName}
                  </td>
                  {visibleColumns.major && (
                    <td className="border-r border-slate-300 px-1.5 py-1 text-slate-600 text-[9.5px] whitespace-nowrap leading-tight">
                      {reg.major || reg.department || '—'} {reg.yearLevel ? `ปี ${reg.yearLevel}` : ''}
                    </td>
                  )}
                  {visibleColumns.status && (
                    <td className="border-r border-slate-300 px-1 py-1 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-1 py-0.5 rounded-xs text-[8.5px] font-bold ${
                          colorMode === 'COLOR' && theme
                            ? theme.badgeClass
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {theme ? theme.shortLabel : 'ผู้เข้าร่วม'}
                      </span>
                    </td>
                  )}
                  {visibleColumns.signature && (
                    <td className="px-1.5 py-1 text-center text-xs whitespace-nowrap">
                      {isChecked ? (
                        <span className="text-emerald-700 font-bold text-[10px]">✓ เช็คอินแล้ว</span>
                      ) : (
                        <span className="text-slate-300 font-mono text-[10px]">
                          [ &nbsp; &nbsp; &nbsp; &nbsp; ]
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-300 pt-3 flex items-center justify-between text-[11px] text-slate-500">
        <div>รวมผู้มีที่นั่งทั้งหมด {sortedRegistrations.length} รายการ</div>
        <div>ระบบสารสนเทศวิปัสสนากัมมัฏฐาน คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย</div>
      </div>
    </div>
  );
};
