'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { EligibilityRowItem } from '../EligibilityTab';

export interface EligibilityGroupedSection {
  groupKey: string;
  meta: {
    badgeColor: string;
    labelTh: string;
    labelEn: string;
  };
  items: Array<EligibilityRowItem & { indexInMajor?: number }>;
}

interface EligibilityRosterViewProps {
  groupedEligibilitySections: EligibilityGroupedSection[];
  mobileViewMode: 'card' | 'table';
  eligibilitySearch: string;
  minAttendancePercent: number;
  showReasonColumn: boolean;
  tableColCount: number;
}

export const EligibilityRosterView: React.FC<EligibilityRosterViewProps> = ({
  groupedEligibilitySections,
  mobileViewMode,
  eligibilitySearch,
  minAttendancePercent,
  showReasonColumn,
  tableColCount,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden print:border-none print:shadow-none">
      {/* 1. Mobile Card View (shown on mobile when mobileViewMode === 'card') */}
      <div
        className={`${
          mobileViewMode === 'card' ? 'block sm:hidden' : 'hidden'
        } print:hidden divide-y divide-slate-200`}
      >
        {groupedEligibilitySections.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            {eligibilitySearch.trim()
              ? `ไม่พบนิสิตที่ตรงกับคำค้นหา "${eligibilitySearch}"`
              : 'ไม่พบข้อมูลนิสิตตามเงื่อนไขที่เลือก'}
          </div>
        ) : (
          groupedEligibilitySections.map((sec) => (
            <div key={`m-elig-sec-${sec.groupKey}`} className="space-y-3 p-3 bg-slate-50/60">
              {/* Major Sub-Header */}
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1 pt-1">
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${sec.meta.badgeColor}`}
                >
                  {sec.meta.labelTh}
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  จำนวน {sec.items.length} รูป/คน
                </span>
              </div>

              <div className="space-y-2.5">
                {sec.items.map((row) => {
                  const isEligible = row.status === 'ELIGIBLE';
                  const isWarning = row.status === 'WARNING';
                  const isIneligible = row.status === 'INELIGIBLE';

                  return (
                    <div
                      key={`m-card-${row.studentCode}`}
                      className={`p-3.5 rounded-2xl border shadow-2xs space-y-2.5 transition ${
                        isIneligible
                          ? 'bg-rose-50/70 border-rose-200'
                          : isWarning
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-white border-slate-200/90'
                      }`}
                    >
                      {/* Header */}
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-sm text-slate-900 leading-snug">
                            {row.indexInMajor}. {row.studentName}
                          </div>
                          <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                            <span className="font-mono font-extrabold text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200 shadow-2xs">
                              {row.studentCode}
                            </span>
                            {row.major && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="text-[11px] text-slate-500 font-medium truncate">
                                  {row.major.replace(/^สาขาวิชา/, '')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 border ${
                            isEligible
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : isWarning
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}
                        >
                          {isEligible && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                          {isWarning && <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                          {isIneligible && <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                          <span>{row.statusText}</span>
                        </span>
                      </div>

                      {/* Attendance Progress & Quota */}
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-600 flex items-center gap-1.5">
                            <span>เวลาเรียนจริง:</span>
                            <span className="font-mono font-extrabold text-slate-800">
                              {row.attendedPercent}%
                            </span>
                          </span>
                          <div>
                            {row.remainingAbsences > 0 ? (
                              <span className="text-emerald-700 font-bold text-[11px]">
                                ขาดได้อีก {row.remainingAbsences} ครั้ง
                              </span>
                            ) : row.remainingAbsences === 0 ? (
                              <span className="text-amber-800 font-bold text-[11px] px-1.5 py-0.5 rounded bg-amber-100">
                                ห้ามขาดอีก
                              </span>
                            ) : (
                              <span className="text-rose-700 font-bold text-[11px] px-1.5 py-0.5 rounded bg-rose-100">
                                เกินเกณฑ์ {Math.abs(row.remainingAbsences)} ครั้ง
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              row.attendedPercent >= minAttendancePercent
                                ? 'bg-emerald-500'
                                : row.attendedPercent >= 70
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, row.attendedPercent))}%` }}
                          />
                        </div>
                      </div>

                      {/* 4 Attendance Stats */}
                      <div className="grid grid-cols-4 gap-1.5 pt-1 text-center">
                        <div className="p-1.5 rounded-xl bg-emerald-50 border border-emerald-100/80">
                          <div className="text-[10px] font-bold text-emerald-800">มา</div>
                          <div className="text-sm font-black text-emerald-700">{row.present}</div>
                        </div>
                        <div className="p-1.5 rounded-xl bg-yellow-50 border border-yellow-100/80">
                          <div className="text-[10px] font-bold text-yellow-800">สาย</div>
                          <div className="text-sm font-black text-yellow-700">{row.late}</div>
                        </div>
                        <div className="p-1.5 rounded-xl bg-blue-50 border border-blue-100/80">
                          <div className="text-[10px] font-bold text-blue-800">ลา</div>
                          <div className="text-sm font-black text-blue-700">{row.leave}</div>
                        </div>
                        <div className="p-1.5 rounded-xl bg-rose-50 border border-rose-100/80">
                          <div className="text-[10px] font-bold text-rose-800">ขาด</div>
                          <div className="text-sm font-black text-rose-700">{row.absent}</div>
                        </div>
                      </div>

                      {/* Reason */}
                      {(showReasonColumn || row.reason) && row.reason && (
                        <div className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-200/60">
                          <span className="font-semibold text-slate-600">เงื่อนไข: </span>
                          {row.reason}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 2. Desktop Table & Print View */}
      <div
        className={`${
          mobileViewMode === 'card' ? 'hidden sm:block' : 'block'
        } print:block overflow-x-auto`}
      >
        <table className="w-full text-left text-xs text-slate-600 print:text-[10px]">
          <thead className="bg-slate-50 uppercase text-[11px] font-bold text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 w-12 text-center">ลำดับ</th>
              <th className="px-4 py-3 w-28">รหัสนิสิต</th>
              <th className="px-4 py-3">ชื่อ - นามสกุล</th>
              <th className="px-3 py-3 text-center w-12 text-emerald-700">มา</th>
              <th className="px-3 py-3 text-center w-12 text-yellow-700">สาย</th>
              <th className="px-3 py-3 text-center w-12 text-blue-700">ลา</th>
              <th className="px-3 py-3 text-center w-12 text-rose-700">ขาด</th>
              <th className="px-4 py-3 text-center w-36">เวลาเรียนจริง (%)</th>
              <th className="px-4 py-3 text-center w-28">โควตาขาดที่เหลือ</th>
              <th className="px-4 py-3 text-center w-32">สิทธิ์เข้าสอบ</th>
              {showReasonColumn && <th className="px-4 py-3">เหตุผล / เงื่อนไข</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {groupedEligibilitySections.length === 0 ? (
              <tr>
                <td colSpan={tableColCount} className="text-center py-12 text-slate-400">
                  ไม่พบข้อมูลนิสิตตามเงื่อนไขที่เลือก
                </td>
              </tr>
            ) : (
              groupedEligibilitySections.map((sec) => (
                <React.Fragment key={sec.groupKey}>
                  <tr className="bg-slate-100/90 border-y border-slate-200">
                    <td
                      colSpan={tableColCount}
                      className="px-4 py-2 font-extrabold text-slate-800 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${sec.meta.badgeColor}`}
                          >
                            {sec.meta.labelTh}
                          </span>
                          <span className="text-slate-500 font-normal text-[11px]">
                            ({sec.meta.labelEn})
                          </span>
                        </span>
                        <span className="text-slate-600 font-bold text-[11px]">
                          จำนวน {sec.items.length} รูป/คน (ลำดับที่ 1 - {sec.items.length})
                        </span>
                      </div>
                    </td>
                  </tr>
                  {sec.items.map((row) => (
                    <tr
                      key={row.studentCode}
                      className={`hover:bg-slate-50/80 transition ${
                        row.status === 'INELIGIBLE'
                          ? 'bg-rose-50/30'
                          : row.status === 'WARNING'
                          ? 'bg-amber-50/20'
                          : ''
                      }`}
                    >
                      <td className="px-4 py-2.5 text-center font-mono font-bold text-slate-500">
                        {row.indexInMajor}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-extrabold text-sm sm:text-base text-slate-800 tracking-tight whitespace-nowrap">
                        {row.studentCode}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-sm sm:text-base text-slate-900">
                        <div>{row.studentName}</div>
                        {row.major && (
                          <div className="text-[10px] text-slate-400 print:hidden">{row.major}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-emerald-700 bg-emerald-50/30">
                        {row.present}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-yellow-700 bg-yellow-50/30">
                        {row.late}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-blue-700 bg-blue-50/30">
                        {row.leave}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-rose-700 bg-rose-50/30">
                        {row.absent}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 bg-slate-100 rounded-full h-2 overflow-hidden flex-1 print:hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.attendedPercent >= minAttendancePercent
                                  ? 'bg-emerald-500'
                                  : row.attendedPercent >= 70
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${row.attendedPercent}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-slate-700 w-10 text-right print:w-auto print:text-center">
                            {row.attendedPercent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-center font-medium">
                        {row.remainingAbsences > 0 ? (
                          <span className="text-emerald-700 font-semibold">
                            ขาดได้อีก {row.remainingAbsences} ครั้ง
                          </span>
                        ) : row.remainingAbsences === 0 ? (
                          <span className="text-amber-800 font-bold px-2 py-0.5 rounded bg-amber-100">
                            ห้ามขาดอีก
                          </span>
                        ) : (
                          <span className="text-rose-700 font-bold px-2 py-0.5 rounded bg-rose-100">
                            เกิน {Math.abs(row.remainingAbsences)} ครั้ง
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            row.status === 'ELIGIBLE'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : row.status === 'WARNING'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}
                        >
                          {row.status === 'ELIGIBLE' && (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          )}
                          {row.status === 'WARNING' && (
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                          )}
                          {row.status === 'INELIGIBLE' && (
                            <XCircle className="w-3 h-3 text-rose-600" />
                          )}
                          <span>{row.statusText}</span>
                        </span>
                      </td>
                      {showReasonColumn && (
                        <td className="px-4 py-2.5 text-slate-500 text-[11px]">{row.reason}</td>
                      )}
                    </tr>
                  ))}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
