'use client';

import React from 'react';
import type { EventRegistration, SpecialSessionAttendanceEntry, SpecialSessionConfig, StudentEvent } from '@/types/event';
import { formatAttendanceNumeral } from '../attendanceEvalHelpers';
import {
  formatOfficialThaiHeaderLines,
  formatThaiDateDisplay,
  getEntryForSession,
} from '../specialSessionsHelpers';

export interface SpecialSessionPrintHeaderOverrides {
  printHeading?: string;
  title?: string;
  printSubtitle?: string;
  speakerLabel?: string;
  speaker?: string;
}

interface SpecialSessionPrintSheetProps {
  event: StudentEvent;
  session: SpecialSessionConfig;
  selectedGroup: number | 'ALL';
  registrations: EventRegistration[];
  entryOverrides?: Record<string, SpecialSessionAttendanceEntry>;
  headerOverrides?: SpecialSessionPrintHeaderOverrides;
  hideCheckmarks: boolean;
  showPrintDate: boolean;
  printBlankRows: boolean;
  useThaiNumerals: boolean;
  advisors?: string[];
}

function renderUnbreakableThaiLine(line: string): React.ReactNode {
  const tokens = line.split(/(\s+)/);
  return tokens.map((part, idx) => {
    if (!part) return null;
    if (/^\s+$/.test(part)) return ' ';
    if (part.length <= 45) {
      return (
        <span key={idx} className="inline-block whitespace-nowrap">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SpecialSessionPrintSheet: React.FC<SpecialSessionPrintSheetProps> = ({
  event,
  session,
  selectedGroup,
  registrations,
  entryOverrides,
  headerOverrides,
  hideCheckmarks,
  showPrintDate,
  printBlankRows,
  useThaiNumerals,
  advisors,
}) => {
  const fmt = (val: string | number | undefined | null) =>
    formatAttendanceNumeral(val, useThaiNumerals);

  const dateText = showPrintDate
    ? formatThaiDateDisplay(session.date, { useThaiNumerals })
    : '........................................';

  const locationRaw = (session.location || event.location || 'อาคารวิปัสสนาธุระ มจร').trim();
  const locationText = locationRaw.startsWith('ณ') ? locationRaw : `ณ ${locationRaw}`;
  const groupTitle =
    selectedGroup === 'ALL'
      ? 'ทุกกลุ่ม (รวมทั้งหมด)'
      : `กลุ่มที่ ${fmt(selectedGroup)}`;

  const showBadgeCol = Boolean(session.trackBadgePickup);
  const blankCount = printBlankRows ? Math.max(0, 20 - registrations.length) : 0;

  const defaultHeading = `บัญชีลงชื่อเข้าร่วมกิจกรรม${showBadgeCol ? ' และรับป้ายชื่อประจำตัว' : ''}`;
  const effectiveHeading = (
    headerOverrides?.printHeading ?? session.printHeading ?? ''
  ).trim() || defaultHeading;

  const effectiveTitle = (headerOverrides?.title ?? session.title ?? '').trim();
  const effectiveSubtitle = (
    headerOverrides?.printSubtitle ?? session.printSubtitle ?? event.title ?? ''
  ).trim();
  const effectiveSpeaker = (headerOverrides?.speaker ?? session.speaker ?? '').trim();
  const effectiveSpeakerLabel = (
    headerOverrides?.speakerLabel ?? session.speakerLabel ?? ''
  ).trim() || 'วิทยากร / ผู้บริหาร';

  const headingLines = formatOfficialThaiHeaderLines(fmt(effectiveHeading), 80);
  const titleLines = formatOfficialThaiHeaderLines(fmt(effectiveTitle), 74);
  const subtitleLines = formatOfficialThaiHeaderLines(fmt(effectiveSubtitle), 80);

  return (
    <div className="flex flex-col items-center print:block print:w-full">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 8mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
            height: auto !important;
            min-height: 100% !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #official-a4-sheet,
          #official-a4-sheet * {
            visibility: visible !important;
          }
          #official-a4-sheet {
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #000000 !important;
            display: block !important;
            overflow: visible !important;
          }
          #official-a4-sheet thead tr {
            background-color: #f1f5f9 !important;
            color: #000000 !important;
          }
          #official-a4-sheet th,
          #official-a4-sheet td {
            border-color: #000000 !important;
            color: #000000 !important;
          }
          .special-print-table {
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          .special-print-table thead {
            display: table-header-group !important;
          }
          .special-print-table tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .print\\:hidden, .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        id="official-a4-sheet"
        className="w-full max-w-[210mm] bg-white text-black shadow-lg border border-slate-200 p-5 sm:p-8 print:shadow-none print:border-0 print:p-0"
        style={{ fontFamily: "'Sarabun', 'TH Sarabun New', 'Tahoma', sans-serif" }}
      >
        {/* Official Header */}
        <div className="text-center space-y-1 mb-4">
          {headingLines.map((line, i) => (
            <div key={`h-${i}`} className="text-[15px] font-bold leading-snug">
              {renderUnbreakableThaiLine(line)}
            </div>
          ))}
          {titleLines.map((line, i) => (
            <div key={`t-${i}`} className="text-[16px] font-extrabold leading-snug">
              {renderUnbreakableThaiLine(line)}
            </div>
          ))}
          {subtitleLines.length > 0 && (
            <div className="space-y-0.5 pt-0.5">
              {subtitleLines.map((line, i) => (
                <div key={`sub-${i}`} className="text-[13.5px] font-semibold leading-snug">
                  {renderUnbreakableThaiLine(line)}
                </div>
              ))}
            </div>
          )}
          {effectiveSpeaker && (
            <div className="text-[13px] font-bold pt-0.5">
              {renderUnbreakableThaiLine(`${effectiveSpeakerLabel}: ${fmt(effectiveSpeaker)}`)}
            </div>
          )}
          <div className="text-[13px] flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 pt-0.5">
            <span>
              วันที่ <strong className="font-bold">{dateText}</strong>
            </span>
            {session.timeRange && (
              <span>
                เวลา <strong className="font-bold">{fmt(session.timeRange)}</strong>
              </span>
            )}
            <span>
              <strong className="font-bold">{fmt(locationText)}</strong>
            </span>
          </div>
          <div className="text-[13px] font-bold pt-0.5">
            {groupTitle} (จำนวนผู้มีรายชื่อ {fmt(registrations.length)} รูป/คน)
          </div>
        </div>

        {/* Table */}
        <table className="special-print-table w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-slate-100 print:bg-slate-100">
              <th className="border border-black px-1.5 py-1.5 text-center w-9">ที่</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-24">รหัสนิสิต</th>
              <th className="border border-black px-2 py-1.5 text-left">ชื่อ - นามสกุล / ฉายา</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-14">กลุ่ม</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-16">ที่นั่ง</th>
              {showBadgeCol && (
                <th className="border border-black px-1.5 py-1.5 text-center w-24">
                  รับบัตรคล้องคอ
                </th>
              )}
              <th className="border border-black px-1.5 py-1.5 text-center w-28">
                ลงชื่อเข้าร่วม
              </th>
              <th className="border border-black px-1.5 py-1.5 text-center w-24">หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>
            {registrations.map((reg, idx) => {
              const entry = getEntryForSession(reg, session.id, entryOverrides);
              return (
                <tr key={reg.id}>
                  <td className="border border-black px-1.5 py-1 text-center font-medium">
                    {fmt(idx + 1)}
                  </td>
                  <td className="border border-black px-1.5 py-1 text-center font-mono text-[11px]">
                    <div>{fmt(reg.studentCode)}</div>
                    {reg.groupSpecificCode && (
                      <div className="text-[10px] text-slate-600">{fmt(reg.groupSpecificCode)}</div>
                    )}
                  </td>
                  <td className="border border-black px-2 py-1 text-left">
                    <div className="font-semibold leading-tight">{reg.studentName}</div>
                    {reg.major && (
                      <div className="text-[10px] text-slate-600 leading-tight">{reg.major}</div>
                    )}
                  </td>
                  <td className="border border-black px-1 py-1 text-center">
                    {fmt(reg.groupNumber || '-')}
                  </td>
                  <td className="border border-black px-1 py-1 text-center font-mono font-bold text-[11px]">
                    {fmt(reg.seatNumber || '-')}
                  </td>
                  {showBadgeCol && (
                    <td className="border border-black px-1.5 py-1 text-center">
                      {!hideCheckmarks && entry.badgeReceived ? (
                        <div className="leading-tight">
                          <span className="font-bold">✓ รับแล้ว</span>
                          {entry.badgeReceivedAt && (
                            <div className="text-[9.5px] font-mono">
                              {fmt(entry.badgeReceivedAt.substring(0, 5))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-300">&nbsp;</span>
                      )}
                    </td>
                  )}
                  <td className="border border-black px-1.5 py-1 text-center">
                    {!hideCheckmarks && entry.checkedIn ? (
                      <div className="leading-tight">
                        <span className="font-bold">✓ เข้าร่วม</span>
                        {entry.checkedInAt && (
                          <div className="text-[9.5px] font-mono">
                            {fmt(entry.checkedInAt.substring(0, 5))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-300">&nbsp;</span>
                    )}
                  </td>
                  <td className="border border-black px-1.5 py-1 text-left text-[10.5px]">
                    {entry.remark || ''}
                  </td>
                </tr>
              );
            })}

            {Array.from({ length: blankCount }, (_, i) => (
              <tr key={`blank-${i}`}>
                <td className="border border-black px-1.5 py-2 text-center">
                  {fmt(registrations.length + i + 1)}
                </td>
                <td className="border border-black px-1.5 py-2">&nbsp;</td>
                <td className="border border-black px-2 py-2">&nbsp;</td>
                <td className="border border-black px-1 py-2">&nbsp;</td>
                <td className="border border-black px-1 py-2">&nbsp;</td>
                {showBadgeCol && <td className="border border-black px-1.5 py-2">&nbsp;</td>}
                <td className="border border-black px-1.5 py-2">&nbsp;</td>
                <td className="border border-black px-1.5 py-2">&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Summary & Sign-off Footer */}
        <div className="mt-4 pt-2 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 text-[12px]">
          <div className="space-y-0.5">
            <div>
              สรุปยอด: ผู้มีรายชื่อทั้งหมด <strong>{fmt(registrations.length)}</strong> รูป/คน
              {!hideCheckmarks && (
                <>
                  {' '}• เข้าร่วมจริง{' '}
                  <strong>
                    {fmt(
                      registrations.filter((r) => getEntryForSession(r, session.id, entryOverrides).checkedIn).length
                    )}
                  </strong>{' '}
                  รูป/คน
                  {showBadgeCol && (
                    <>
                      {' '}• รับบัตรแล้ว{' '}
                      <strong>
                        {fmt(
                          registrations.filter((r) => getEntryForSession(r, session.id, entryOverrides).badgeReceived)
                            .length
                        )}
                      </strong>{' '}
                      รูป/คน
                    </>
                  )}
                </>
              )}
            </div>
            {advisors && advisors.length > 0 && (
              <div className="text-[11px] text-slate-700">
                อาจารย์ผู้ดูแลประจำกลุ่ม: {advisors.join(', ')}
              </div>
            )}
          </div>

          <div className="text-center min-w-[220px] self-end space-y-1 pt-2">
            <div>ลงชื่อ .....................................................................</div>
            <div>( ..................................................................... )</div>
            <div className="text-[11px]">อาจารย์ผู้ดูแล / เจ้าหน้าที่ผู้ตรวจเช็ค</div>
          </div>
        </div>
      </div>
    </div>
  );
};
