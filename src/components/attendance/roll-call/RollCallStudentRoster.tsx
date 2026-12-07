'use client';

import React from 'react';
import type { AttendanceStatus, Student } from '@/types';

export interface RollCallGroupedSection {
  groupKey: string;
  meta: {
    badgeColor: string;
    labelTh: string;
    labelEn: string;
  };
  items: Array<Student & { indexInMajor?: number }>;
}

interface RollCallStudentRosterProps {
  filteredGroupedSections: RollCallGroupedSection[];
  activeProgramMode: string;
  attendanceMap: Record<string, AttendanceStatus>;
  customEnrolledCodeSet: Set<string>;
  onStatusChange: (studentCode: string, status: AttendanceStatus) => void;
  onRemoveEnrollment: (studentCode: string, studentName: string) => void;
}

export const RollCallStudentRoster: React.FC<RollCallStudentRosterProps> = ({
  filteredGroupedSections,
  activeProgramMode,
  attendanceMap,
  customEnrolledCodeSet,
  onStatusChange,
  onRemoveEnrollment,
}) => {
  return (
    <>
      {/* 1. Mobile Card View */}
      <div className="block sm:hidden divide-y divide-slate-200">
        {filteredGroupedSections.map((sec) => (
          <div key={`m-sec-${sec.groupKey}`} className="space-y-3 p-3 bg-slate-50/60">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1 pt-1">
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${sec.meta.badgeColor}`}
              >
                {activeProgramMode === 'ENGLISH' ? sec.meta.labelEn : sec.meta.labelTh}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                จำนวน {sec.items.length} รูป/คน
              </span>
            </div>

            <div className="space-y-2.5">
              {sec.items.map((s) => {
                const currentStatus = attendanceMap[s.studentCode] || 'PRESENT';
                return (
                  <div
                    key={`m-card-${s.studentCode}`}
                    className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm sm:text-base text-slate-900 leading-snug">
                          {s.indexInMajor}.{' '}
                          {s.fullName || `${s.title || ''} ${s.firstName} ${s.lastName}`}
                        </div>
                        <div className="flex items-center gap-2 pt-1 flex-wrap">
                          <span className="font-mono font-extrabold text-sm sm:text-base text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 shadow-2xs">
                            {s.studentCode}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="text-xs text-slate-500 font-medium truncate">
                            {s.major || sec.meta.labelTh.replace(/^สาขาวิชา/, '')}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                          currentStatus === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : currentStatus === 'LATE'
                            ? 'bg-amber-100 text-amber-800'
                            : currentStatus === 'ABSENT'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {currentStatus === 'PRESENT'
                          ? 'มาปกติ'
                          : currentStatus === 'LATE'
                          ? 'มาสาย'
                          : currentStatus === 'ABSENT'
                          ? 'ขาดเรียน'
                          : 'ลากิจ/ป่วย'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onStatusChange(s.studentCode, 'PRESENT')}
                        className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center min-h-[42px] cursor-pointer ${
                          currentStatus === 'PRESENT'
                            ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/30'
                            : 'bg-slate-100 text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        มา
                      </button>
                      <button
                        type="button"
                        onClick={() => onStatusChange(s.studentCode, 'LATE')}
                        className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center min-h-[42px] cursor-pointer ${
                          currentStatus === 'LATE'
                            ? 'bg-yellow-500 text-slate-950 shadow-xs ring-2 ring-yellow-400/40'
                            : 'bg-slate-100 text-slate-700 hover:bg-yellow-50'
                        }`}
                      >
                        สาย
                      </button>
                      <button
                        type="button"
                        onClick={() => onStatusChange(s.studentCode, 'ABSENT')}
                        className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center min-h-[42px] cursor-pointer ${
                          currentStatus === 'ABSENT'
                            ? 'bg-red-600 text-white shadow-xs ring-2 ring-red-500/30'
                            : 'bg-slate-100 text-slate-700 hover:bg-red-50'
                        }`}
                      >
                        ขาด
                      </button>
                      <button
                        type="button"
                        onClick={() => onStatusChange(s.studentCode, 'LEAVE')}
                        className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center min-h-[42px] cursor-pointer ${
                          currentStatus === 'LEAVE'
                            ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-500/30'
                            : 'bg-slate-100 text-slate-700 hover:bg-blue-50'
                        }`}
                      >
                        ลา
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 2. Desktop Table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50/50 text-xs uppercase font-semibold text-slate-400 border-b">
            <tr>
              <th className="px-6 py-3.5 w-16">ลำดับ</th>
              <th className="px-6 py-3.5 w-32">รหัสนิสิต</th>
              <th className="px-6 py-3.5">ชื่อ - นามสกุล</th>
              <th className="px-6 py-3.5">สาขาวิชา</th>
              <th className="px-6 py-3.5 text-center w-64">สถานะการเข้าเรียน</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredGroupedSections.map((sec) => (
              <React.Fragment key={sec.groupKey}>
                <tr className="bg-slate-100/90 border-y border-slate-200">
                  <td colSpan={5} className="px-6 py-2.5 text-xs font-extrabold text-slate-800">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${sec.meta.badgeColor}`}
                        >
                          {activeProgramMode === 'ENGLISH' ? sec.meta.labelEn : sec.meta.labelTh}
                        </span>
                        <span className="text-slate-500 font-normal text-[11px]">
                          ({activeProgramMode === 'ENGLISH' ? sec.meta.labelTh : sec.meta.labelEn})
                        </span>
                      </div>
                      <span className="text-slate-600 font-bold text-[11px]">
                        จำนวน {sec.items.length} รูป/คน (ลำดับที่ 1 - {sec.items.length})
                      </span>
                    </div>
                  </td>
                </tr>
                {sec.items.map((s) => {
                  const currentStatus = attendanceMap[s.studentCode] || 'PRESENT';
                  return (
                    <tr
                      key={`${sec.groupKey}-${s.studentCode}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-6 py-4 text-xs font-mono font-bold text-slate-500">
                        {s.indexInMajor}
                      </td>
                      <td className="px-6 py-4 font-mono font-extrabold text-sm sm:text-base text-emerald-800 tracking-tight whitespace-nowrap">
                        {s.studentCode}
                      </td>
                      <td className="px-6 py-4 font-medium text-sm sm:text-base text-slate-900">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>
                            {s.fullName || `${s.title || ''} ${s.firstName} ${s.lastName}`}
                          </span>
                          {customEnrolledCodeSet.has(s.studentCode.toLowerCase().trim()) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs">
                              <span>⚡ เทียบโอน/เดินเรียน</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRemoveEnrollment(
                                    s.studentCode,
                                    s.fullName || s.studentCode
                                  );
                                }}
                                className="text-amber-700 hover:text-rose-700 hover:bg-amber-200/80 rounded-full w-3.5 h-3.5 flex items-center justify-center transition cursor-pointer"
                                title="นำนิสิตเทียบโอนท่านนี้ออกจากห้องเรียนนี้"
                              >
                                ✕
                              </button>
                            </span>
                          )}
                          {(s.programType || '').toUpperCase() === 'ENGLISH' ||
                          (!['ไทย', 'Thai'].includes(s.nationality || '') &&
                            s.programType !== 'THAI') ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              🌐 Inter
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              🇹🇭 ภาคไทย
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {s.major || sec.meta.labelTh.replace(/^สาขาวิชา/, '')}
                      </td>
                      <td className="px-3 sm:px-6 py-3.5">
                        <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                          <button
                            type="button"
                            onClick={() => onStatusChange(s.studentCode, 'PRESENT')}
                            className={`min-h-[38px] min-w-[38px] sm:min-w-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                              currentStatus === 'PRESENT'
                                ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30'
                                : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                          >
                            มา
                          </button>
                          <button
                            type="button"
                            onClick={() => onStatusChange(s.studentCode, 'LATE')}
                            className={`min-h-[38px] min-w-[38px] sm:min-w-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                              currentStatus === 'LATE'
                                ? 'bg-yellow-500 text-slate-950 shadow-sm ring-2 ring-yellow-400/40'
                                : 'bg-slate-100 text-slate-700 hover:bg-yellow-50 hover:text-yellow-700'
                            }`}
                          >
                            สาย
                          </button>
                          <button
                            type="button"
                            onClick={() => onStatusChange(s.studentCode, 'ABSENT')}
                            className={`min-h-[38px] min-w-[38px] sm:min-w-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                              currentStatus === 'ABSENT'
                                ? 'bg-red-600 text-white shadow-sm ring-2 ring-red-500/30'
                                : 'bg-slate-100 text-slate-700 hover:bg-red-50 hover:text-red-700'
                            }`}
                          >
                            ขาด
                          </button>
                          <button
                            type="button"
                            onClick={() => onStatusChange(s.studentCode, 'LEAVE')}
                            className={`min-h-[38px] min-w-[38px] sm:min-w-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                              currentStatus === 'LEAVE'
                                ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/30'
                                : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                            }`}
                          >
                            ลา
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};
