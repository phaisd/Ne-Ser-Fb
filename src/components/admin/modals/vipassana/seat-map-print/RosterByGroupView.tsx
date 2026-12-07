'use client';

import React from 'react';
import { EyeOff } from 'lucide-react';
import type { StudentEvent, EventSeatingConfig } from '@/types/event';
import { detectParticipantStatus, STATUS_THEMES } from '@/services/events/seatingUtils';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import {
  isGroupEnglish,
  getEnglishStatusLabel,
  getVenueText,
  getPeriodText,
  getEffectiveAdvisor,
  computeEffectiveStudentRowHeight,
} from './printHelpers';
import type {
  DocLanguageMode,
  GroupRosterItem,
  PrintColorMode,
  PrintOrientation,
  VisibleColumnsState,
} from './types';

interface RosterByGroupViewProps {
  event: StudentEvent;
  config: EventSeatingConfig;
  displayedGroupRosters: GroupRosterItem[];
  docLanguage: DocLanguageMode;
  customRosterDate: string;
  setCustomRosterDate: (val: string) => void;
  groupAdvisorOverrides: Record<string, string>;
  setGroupAdvisorOverrides: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  visibleColumns: VisibleColumnsState;
  visibleColCount: number;
  hasHiddenColumns: boolean;
  toggleColumn: (key: keyof VisibleColumnsState) => void;
  resetAllColumns: () => void;
  colorMode: PrintColorMode;
  orientation: PrintOrientation;
  autoFitStudentRows: boolean;
  studentRowHeightPx: number;
  advisorSignHeightPx: number;
  customVenue?: string;
  groupVenueOverrides?: Record<string, string>;
  onChangeGroupVenue?: (groupId: string, val: string) => void;
}

export const RosterByGroupView: React.FC<RosterByGroupViewProps> = ({
  event,
  config,
  displayedGroupRosters,
  docLanguage,
  customRosterDate,
  setCustomRosterDate,
  groupAdvisorOverrides,
  setGroupAdvisorOverrides,
  visibleColumns,
  visibleColCount,
  hasHiddenColumns,
  toggleColumn,
  resetAllColumns,
  colorMode,
  orientation,
  autoFitStudentRows,
  studentRowHeightPx,
  advisorSignHeightPx,
  customVenue,
  groupVenueOverrides,
  onChangeGroupVenue,
}) => {
  return (
    <div className="flex flex-col gap-8 print:gap-0 w-full">
      {displayedGroupRosters.length === 0 ? (
        <div className="bg-white border border-slate-300 p-8 rounded-xl shadow-md text-center text-slate-500">
          ไม่พบข้อมูลนิสิตในกลุ่มที่เลือก
        </div>
      ) : (
        displayedGroupRosters.map((group, gIdx) => {
          const { defaultAdvisor, effectiveAdvisor } = getEffectiveAdvisor(
            event,
            groupAdvisorOverrides,
            group.groupId,
            group.groupNumber
          );
          const groupDisplayName = formatGroupDisplay(
            group.groupNumber || parseInt(group.groupId, 10) || 1,
            group.registrations,
            group.groupName
          );
          const isEn = isGroupEnglish(group, docLanguage);
          const displayedDateValue =
            customRosterDate === 'วันที่.......เดือน .................... พ.ศ. ........' && isEn
              ? 'Date: ...... Month: .................... B.E./A.D. ........'
              : customRosterDate;

          const rightColSpan = visibleColumns.signature
            ? Math.max(1, Math.min(3, Math.floor(visibleColCount / 2.5)))
            : 1;
          const leftColSpan = Math.max(1, visibleColCount - rightColSpan);

          const effectiveRowHeightPx = computeEffectiveStudentRowHeight({
            autoFit: autoFitStudentRows,
            manualHeightPx: studentRowHeightPx,
            studentCount: group.registrations.length,
            advisorSignHeightPx,
            orientation,
          });

          return (
            <div
              key={group.groupId}
              id={`seatmap-group-page-${group.groupId}`}
              className="group-roster-page bg-white border border-slate-300 p-4 sm:p-6 rounded-xl shadow-md text-slate-900 flex flex-col justify-between print:border-none print:shadow-none print:p-0 print:rounded-none"
            >
              <div>
                <div className="border-b-2 border-slate-800 pb-2.5 flex flex-col gap-2">
                  <div className="text-center space-y-0.5">
                    <div className="text-sm sm:text-base font-bold text-slate-800 tracking-wide">
                      {isEn
                        ? 'Faculty of Buddhism, Mahachulalongkornrajavidyalaya University'
                        : 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
                    </div>

                    <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center justify-center gap-2">
                      <span>
                        {isEn
                          ? 'Daily Student Attendance Roster'
                          : 'บัญชีรายชื่อนิสิตเข้าร่วมแบบรายวัน'}
                      </span>
                      <span className="text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 print:border-slate-400 print:bg-slate-100">
                        {groupDisplayName}
                      </span>
                    </h2>

                    <div className="text-sm sm:text-base font-bold text-slate-900">
                      {isEn
                        ? 'Vipassana Meditation Practicum Project, Faculty of Buddhism'
                        : event.title || 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน นิสิตคณะพุทธศาสตร์'}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-end justify-between gap-2 pt-1 text-xs text-slate-700">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 self-start sm:self-auto min-w-0">
                      {(() => {
                        const defaultGroupVenue = getVenueText(event, config, isEn, customVenue);
                        const effectiveGroupVenue =
                          groupVenueOverrides && groupVenueOverrides[group.groupId] !== undefined
                            ? groupVenueOverrides[group.groupId]
                            : defaultGroupVenue;
                        return (
                          <span className="inline-flex items-center gap-1 max-w-full">
                            <span className="shrink-0">• {isEn ? 'Venue:' : 'สถานที่:'}</span>
                            {onChangeGroupVenue ? (
                              <>
                                <input
                                  type="text"
                                  value={effectiveGroupVenue}
                                  onChange={(e) => onChangeGroupVenue(group.groupId, e.target.value)}
                                  placeholder={defaultGroupVenue}
                                  title={
                                    isEn
                                      ? 'Click to edit venue for this group'
                                      : 'คลิกเพื่อแก้ไขสถานที่เฉพาะกลุ่มนี้ได้โดยตรง'
                                  }
                                  className="print:hidden bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden text-xs text-slate-700 font-medium px-0.5 cursor-text max-w-full"
                                  style={{
                                    width: `${Math.max((effectiveGroupVenue || defaultGroupVenue).length + 3, 24)}ch`,
                                  }}
                                />
                                <span className="hidden print:inline">
                                  {effectiveGroupVenue || defaultGroupVenue}
                                </span>
                              </>
                            ) : (
                              <span>{effectiveGroupVenue || defaultGroupVenue}</span>
                            )}
                          </span>
                        );
                      })()}
                      {event.startDate && (
                        <span>
                          • {isEn ? 'Period:' : 'ช่วงเวลา:'} {getPeriodText(event, isEn)}
                        </span>
                      )}
                    </div>

                    <div className="text-right text-xs shrink-0 flex flex-col items-end self-end font-medium">
                      <div className="font-bold text-slate-900">
                        {isEn
                          ? `Total: ${group.registrations.length} monks/persons`
                          : `จำนวน: ${group.registrations.length} รูป/คน`}
                      </div>
                      <div className="text-xs text-slate-800 mt-0.5">
                        <input
                          type="text"
                          value={displayedDateValue}
                          onChange={(e) => setCustomRosterDate(e.target.value)}
                          className="text-right bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden print:border-none print:p-0 text-xs text-slate-800 font-medium cursor-text"
                          style={{ width: `${Math.max(displayedDateValue.length + 2, 32)}ch` }}
                          title="คลิกเพื่อแก้ไขวันที่ เดือน ปี ได้โดยตรง"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {hasHiddenColumns && (
                  <div className="no-print my-2 flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-800">
                    <div className="flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        มีการซ่อนบางคอลัมน์ (แสดง {visibleColCount}/8 คอลัมน์) สามารถคลิกปุ่ม ×
                        ที่หัวตารางเพื่อซ่อน หรือกดเปิดจากเมนู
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

                <div className="w-full overflow-x-auto print:overflow-visible my-2.5">
                  <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 text-[10px]">
                        <th className="border-r border-slate-300 px-1 py-1.5 w-9 text-center whitespace-nowrap">
                          {isEn ? 'No.' : 'ที่'}
                        </th>
                        {visibleColumns.seatNumber && (
                          <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[56px]">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                {isEn ? 'Seat No.' : 'เลขที่นั่ง'}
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
                                {isEn ? 'Group' : 'รหัสกลุ่ม'}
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
                                {isEn ? 'Student ID' : 'รหัสนิสิต'}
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
                          {isEn ? 'Full Name' : 'ชื่อ - นามสกุล'}
                        </th>
                        {visibleColumns.major && (
                          <th className="border-r border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap w-28">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                {isEn ? 'Major / Year' : 'สาขาวิชา / ชั้นปี'}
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
                                {isEn ? 'Status' : 'สถานะ'}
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
                          <th className="px-1.5 py-1.5 w-28 sm:w-32 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                {isEn ? 'Signature' : 'ลายมือชื่อ / เช็คอิน'}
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
                      {group.registrations.map((reg, idx) => {
                        const isChecked = Boolean(reg.seatCheckinAt);
                        const cat = detectParticipantStatus(reg.studentName, reg.role).category;
                        const theme = STATUS_THEMES[cat];

                        return (
                          <tr
                            key={reg.id || idx}
                            style={{ height: `${effectiveRowHeightPx}px` }}
                            className={`border-b border-slate-200 ${
                              idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                            }`}
                          >
                            <td className="border-r border-slate-300 px-1 py-1 text-center font-medium text-slate-500 text-[11px] whitespace-nowrap align-middle">
                              {idx + 1}
                            </td>
                            {visibleColumns.seatNumber && (
                              <td className="border-r border-slate-300 px-1 py-1 text-center font-black text-slate-900 whitespace-nowrap text-[11px] align-middle">
                                {reg.seatNumber || '—'}
                              </td>
                            )}
                            {visibleColumns.groupSpecificCode && (
                              <td className="border-r border-slate-300 px-1 py-1 text-center font-bold text-slate-800 whitespace-nowrap text-[11px] align-middle">
                                {reg.groupSpecificCode ||
                                  (reg.groupNumber
                                    ? isEn
                                      ? `Grp ${reg.groupNumber}`
                                      : `กลุ่ม ${reg.groupNumber}`
                                    : '—')}
                              </td>
                            )}
                            {visibleColumns.studentCode && (
                              <td className="border-r border-slate-300 px-1 py-1 font-mono text-slate-700 whitespace-nowrap text-center text-[10px] align-middle">
                                {reg.studentCode || '—'}
                              </td>
                            )}
                            <td className="border-r border-slate-300 px-2 py-1 font-bold text-slate-900 whitespace-nowrap text-[11px] align-middle">
                              {reg.studentName}
                            </td>
                            {visibleColumns.major && (
                              <td className="border-r border-slate-300 px-1.5 py-1 text-slate-600 text-[9.5px] whitespace-nowrap leading-tight align-middle">
                                {reg.major || reg.department || '—'}{' '}
                                {reg.yearLevel
                                  ? isEn
                                    ? `Yr ${reg.yearLevel}`
                                    : `ปี ${reg.yearLevel}`
                                  : ''}
                              </td>
                            )}
                            {visibleColumns.status && (
                              <td className="border-r border-slate-300 px-1 py-1 text-center whitespace-nowrap align-middle">
                                <span
                                  className={`inline-block px-1 py-0.5 rounded-xs text-[8.5px] font-bold ${
                                    colorMode === 'COLOR' && theme
                                      ? theme.badgeClass
                                      : 'bg-slate-200 text-slate-800'
                                  }`}
                                >
                                  {isEn
                                    ? getEnglishStatusLabel(cat)
                                    : theme
                                    ? theme.shortLabel
                                    : 'ผู้เข้าร่วม'}
                                </span>
                              </td>
                            )}
                            {visibleColumns.signature && (
                              <td className="px-2 py-1 text-center text-xs whitespace-nowrap align-bottom">
                                {isChecked ? (
                                  <span className="inline-block pb-0.5 text-emerald-700 font-bold text-[10px]">
                                    {isEn ? '✓ Checked' : '✓ เช็คอินแล้ว'}
                                  </span>
                                ) : (
                                  <span className="inline-block w-full border-b border-dotted border-slate-400 mb-1 select-none text-transparent">
                                    .
                                  </span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}

                      {/* Advisor Sign-Off Row (Generous height above dotted line for handwritten signature) */}
                      <tr
                        style={{ height: `${advisorSignHeightPx}px` }}
                        className="border-t-2 border-slate-700 bg-slate-50 font-medium print:bg-white break-inside-avoid"
                      >
                        <td
                          colSpan={leftColSpan}
                          className="border-r border-slate-300 px-3 pt-4 pb-2.5 text-left text-xs text-slate-800 align-bottom"
                        >
                          <div className="flex items-end gap-2 flex-wrap sm:flex-nowrap">
                            <span className="font-bold text-slate-900 shrink-0 text-xs">
                              {isEn ? 'Group Advisor / Instructor:' : 'อาจารย์ดูแลกลุ่ม:'}
                            </span>
                            <span className="print:hidden flex-1 min-w-[140px]">
                              <input
                                type="text"
                                value={
                                  groupAdvisorOverrides[group.groupId] !== undefined
                                    ? groupAdvisorOverrides[group.groupId]
                                    : defaultAdvisor
                                }
                                onChange={(e) =>
                                  setGroupAdvisorOverrides((prev) => ({
                                    ...prev,
                                    [group.groupId]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  isEn
                                    ? 'Advisor name or leave dotted line...'
                                    : 'ระบุชื่ออาจารย์ดูแลกลุ่ม หรือเว้นว่างเป็นจุดไข่ปลา...'
                                }
                                className="bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden text-xs font-semibold text-slate-900 w-full max-w-[260px]"
                                title={
                                  isEn
                                    ? 'Click to edit advisor name'
                                    : 'คลิกเพื่อระบุ/แก้ไขชื่ออาจารย์ดูแลกลุ่ม'
                                }
                              />
                            </span>
                            <span className="hidden print:inline font-semibold text-slate-900 text-xs">
                              {effectiveAdvisor.trim()
                                ? effectiveAdvisor
                                : '....................................................................................'}
                            </span>
                          </div>
                        </td>
                        <td
                          colSpan={rightColSpan}
                          className="px-3 pt-4 pb-2.5 text-center text-xs text-slate-800 align-bottom"
                        >
                          <div className="flex items-end justify-center gap-2 whitespace-nowrap">
                            <span className="font-bold text-slate-900 shrink-0 text-xs">
                              {isEn ? 'Signature:' : 'ลงลายมือชื่อ:'}
                            </span>
                            <span className="inline-block border-b border-dotted border-slate-600 w-36 sm:w-44 text-transparent select-none overflow-hidden">
                              &nbsp;
                            </span>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-slate-300 pt-2.5 mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <div>
                  {isEn
                    ? `Total in group: ${group.registrations.length} monks/persons • ${groupDisplayName}`
                    : `รวมนิสิตในกลุ่ม ${group.registrations.length} รูป/คน • ${groupDisplayName}`}
                  {displayedGroupRosters.length > 1 && (
                    <span className="ml-2 font-mono text-[10px]">
                      (
                      {isEn
                        ? `Group ${gIdx + 1} of ${displayedGroupRosters.length}`
                        : `กลุ่มที่ ${gIdx + 1}/${displayedGroupRosters.length}`}
                      )
                    </span>
                  )}
                </div>
                <div>
                  {isEn
                    ? 'Information System of Vipassana Practicum, Faculty of Buddhism, MCU'
                    : 'ระบบสารสนเทศวิปัสสนากัมมัฏฐาน คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
