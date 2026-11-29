'use client';

import React from 'react';
import { Pencil } from 'lucide-react';
import {
  MeditationPeriodConfig,
  PeriodStatus,
  StudentAttendanceRow,
} from './types';

export interface VipassanaAttendanceTableProps {
  attendanceRows: StudentAttendanceRow[];
  selectedGroup: number | 'ALL';
  p1Conf: MeditationPeriodConfig;
  p2Conf: MeditationPeriodConfig;
  p3Conf: MeditationPeriodConfig;
  p4Conf: MeditationPeriodConfig;
  setIsEditingPeriods: (editing: boolean) => void;
  handleSetPeriodStatus: (id: string, period: 'p1' | 'p2' | 'p3' | 'p4', status: PeriodStatus) => void;
  handleSetTime: (id: string, period: 'p1' | 'p2' | 'p3' | 'p4', time: string) => void;
  handleSetRemark: (id: string, remark: string) => void;
}

export const VipassanaAttendanceTable: React.FC<VipassanaAttendanceTableProps> = ({
  attendanceRows,
  selectedGroup,
  p1Conf,
  p2Conf,
  p3Conf,
  p4Conf,
  setIsEditingPeriods,
  handleSetPeriodStatus,
  handleSetTime,
  handleSetRemark,
}) => {
  return (
    <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse min-w-[850px]">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px]">
              <th className="py-2.5 px-3 font-bold text-center w-12">ที่</th>
              <th className="py-2.5 px-3 font-bold w-20">เลขเฉพาะ</th>
              <th className="py-2.5 px-3 font-bold w-24">รหัสนิสิต</th>
              <th className="py-2.5 px-3 font-bold min-w-[180px]">ชื่อ ฉายา/นามสกุล</th>
              <th className="py-2.5 px-2 font-bold text-center w-14">พรรษา</th>
              <th className="py-2.5 px-2 font-bold text-center w-16">กลุ่ม</th>
              <th className="py-2.5 px-2 font-bold text-center bg-amber-50/70 border-l border-r border-amber-200">
                <div>{p1Conf.nameTh}</div>
                <button
                  type="button"
                  onClick={() => setIsEditingPeriods(true)}
                  className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/80 border border-amber-300 text-[9.5px] font-mono text-amber-950 font-bold cursor-pointer hover:bg-amber-100 transition shadow-2xs"
                  title="คลิกเพื่อแก้ไขช่วงเวลานี้"
                >
                  <Pencil className="w-2.5 h-2.5 text-amber-700" />
                  <span>{p1Conf.time}</span>
                </button>
              </th>
              <th className="py-2.5 px-2 font-bold text-center bg-blue-50/70 border-r border-blue-200">
                <div>{p2Conf.nameTh}</div>
                <button
                  type="button"
                  onClick={() => setIsEditingPeriods(true)}
                  className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/80 border border-blue-300 text-[9.5px] font-mono text-blue-950 font-bold cursor-pointer hover:bg-blue-100 transition shadow-2xs"
                  title="คลิกเพื่อแก้ไขช่วงเวลานี้"
                >
                  <Pencil className="w-2.5 h-2.5 text-blue-700" />
                  <span>{p2Conf.time}</span>
                </button>
              </th>
              <th className="py-2.5 px-2 font-bold text-center bg-emerald-50/70 border-r border-emerald-200">
                <div>{p3Conf.nameTh}</div>
                <button
                  type="button"
                  onClick={() => setIsEditingPeriods(true)}
                  className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/80 border border-emerald-300 text-[9.5px] font-mono text-emerald-950 font-bold cursor-pointer hover:bg-emerald-100 transition shadow-2xs"
                  title="คลิกเพื่อแก้ไขช่วงเวลานี้"
                >
                  <Pencil className="w-2.5 h-2.5 text-emerald-700" />
                  <span>{p3Conf.time}</span>
                </button>
              </th>
              <th className="py-2.5 px-2 font-bold text-center bg-purple-50/70 border-r border-purple-200">
                <div>{p4Conf.nameTh}</div>
                <button
                  type="button"
                  onClick={() => setIsEditingPeriods(true)}
                  className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/80 border border-purple-300 text-[9.5px] font-mono text-purple-950 font-bold cursor-pointer hover:bg-purple-100 transition shadow-2xs"
                  title="คลิกเพื่อแก้ไขช่วงเวลานี้"
                >
                  <Pencil className="w-2.5 h-2.5 text-purple-700" />
                  <span>{p4Conf.time}</span>
                </button>
              </th>
              <th className="py-2.5 px-3 font-bold min-w-[120px]">หมายเหตุ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attendanceRows.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-8 text-center text-slate-400">
                  ไม่พบนิสิตในกลุ่มนี้ หรือยังไม่มีการลงทะเบียน
                </td>
              </tr>
            ) : (
              attendanceRows.map((row, idx) => {
                const periods: Array<{ key: 'p1' | 'p2' | 'p3' | 'p4'; val: PeriodStatus }> = [
                  { key: 'p1', val: row.p1 },
                  { key: 'p2', val: row.p2 },
                  { key: 'p3', val: row.p3 },
                  { key: 'p4', val: row.p4 },
                ];

                return (
                  <tr key={row.registrationId} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-2.5 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-700 bg-amber-50/30">
                      {row.groupSpecificCode || '-'}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{row.studentCode}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      <div>{row.studentName}</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        {row.major ? `สาขา${row.major}` : ''} {row.yearLevel ? `ปี ${row.yearLevel}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-600">{row.vasa || '-'}</td>
                    <td className="py-2.5 px-2 text-center">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {row.groupNumber || (selectedGroup !== 'ALL' ? selectedGroup : '-')}
                      </span>
                    </td>

                    {/* 4 Periods Status Selectors */}
                    {periods.map(({ key, val }) => {
                      const timeVal = row[`${key}Time` as keyof StudentAttendanceRow];
                      return (
                        <td key={key} className="py-1.5 px-1.5 text-center align-middle">
                          <div className="flex flex-col items-center justify-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSetPeriodStatus(row.registrationId, key, 'PRESENT')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                                  val === 'PRESENT'
                                    ? 'bg-emerald-600 text-white shadow-2xs ring-1 ring-emerald-700 font-extrabold'
                                    : 'bg-slate-100 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200/60'
                                }`}
                                title={val === 'PRESENT' ? 'คลิกซ้ำเพื่อสลับกลับเป็น "รอเช็ค"' : 'มา (Present)'}
                              >
                                มา
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetPeriodStatus(row.registrationId, key, 'LATE')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                                  val === 'LATE'
                                    ? 'bg-amber-500 text-white shadow-2xs ring-1 ring-amber-600 font-extrabold'
                                    : 'bg-slate-100 text-slate-500 hover:bg-amber-50 hover:text-amber-700 border border-slate-200/60'
                                }`}
                                title={val === 'LATE' ? 'คลิกซ้ำเพื่อสลับกลับเป็น "รอเช็ค"' : 'สาย (Late)'}
                              >
                                สาย
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetPeriodStatus(row.registrationId, key, 'SICK')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                                  val === 'SICK'
                                    ? 'bg-blue-600 text-white shadow-2xs ring-1 ring-blue-700 font-extrabold'
                                    : 'bg-slate-100 text-slate-500 hover:bg-blue-50 hover:text-blue-700 border border-slate-200/60'
                                }`}
                                title={val === 'SICK' ? 'คลิกซ้ำเพื่อสลับกลับเป็น "รอเช็ค"' : 'ป่วย (Sick)'}
                              >
                                ป่วย
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetPeriodStatus(row.registrationId, key, 'ABSENT')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                                  val === 'ABSENT'
                                    ? 'bg-rose-600 text-white shadow-2xs ring-1 ring-rose-700 font-extrabold'
                                    : 'bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-700 border border-slate-200/60'
                                }`}
                                title={val === 'ABSENT' ? 'คลิกซ้ำเพื่อสลับกลับเป็น "รอเช็ค"' : 'ขาด (Absent)'}
                              >
                                ขาด
                              </button>
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              <input
                                type="text"
                                placeholder="--:--"
                                value={timeVal ? String(timeVal) : ''}
                                onChange={(e) => handleSetTime(row.registrationId, key, e.target.value)}
                                className={`w-14 text-center text-[9.5px] font-mono border rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-purple-500/20 ${
                                  val === 'UNCHECKED'
                                    ? 'border-slate-200 bg-slate-50/50 text-slate-400'
                                    : 'border-slate-300 bg-white text-slate-800'
                                }`}
                                title="คลิกเพื่อแก้ไขเวลาเข้าจริง (เช่น 04:15 หรือ 04:15:00)"
                              />
                            </div>
                          </div>
                        </td>
                      );
                    })}

                    <td className="py-1.5 px-2">
                      <input
                        type="text"
                        placeholder="บันทึก..."
                        value={row.remark || ''}
                        onChange={(e) => handleSetRemark(row.registrationId, e.target.value)}
                        className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-400"
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
