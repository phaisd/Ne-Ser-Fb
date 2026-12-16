'use client';

import React from 'react';
import { Award, Check, CheckCircle2, Eye, X, XCircle } from 'lucide-react';
import type { StudentEvaluationRow } from '../evaluation';

interface VipassanaEvaluationTableProps {
  filteredRows: StudentEvaluationRow[];
  selectedRegIds: Set<string>;
  statusOverrides: Record<string, 'PASS' | 'NOT_PASS' | 'RESET'>;
  updatingId: string | null;
  onSelectAllFiltered: () => void;
  onToggleSelect: (id: string) => void;
  onUpdateEvaluationStatus: (regId: string, result: 'PASS' | 'NOT_PASS' | 'RESET') => void;
  onPreviewCertificate?: (regId: string) => void;
  isMeditation?: boolean;
  certTitleTh?: string;
}

export const VipassanaEvaluationTable: React.FC<VipassanaEvaluationTableProps> = ({
  filteredRows,
  selectedRegIds,
  statusOverrides,
  updatingId,
  onSelectAllFiltered,
  onToggleSelect,
  onUpdateEvaluationStatus,
  onPreviewCertificate,
  isMeditation = true,
  certTitleTh = 'วุฒิบัตร',
}) => {
  return (
    <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-50/40">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
            <tr>
              <th className="p-3 w-10 text-center">
                <input
                  type="checkbox"
                  checked={filteredRows.length > 0 && selectedRegIds.size === filteredRows.length}
                  onChange={onSelectAllFiltered}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
              </th>
              <th className="p-3 w-12 text-center">กลุ่ม</th>
              <th className="p-3 w-24">รหัส</th>
              <th className="p-3 min-w-[160px]">ชื่อ-ฉายา / นามสกุล</th>
              <th className="p-3 text-center">หลักสูตร / สาขา</th>
              {/* Attendance Header */}
              <th className="p-3 bg-amber-50 text-amber-950 text-center border-l border-amber-200">
                เข้าเวลา (รอบ)
              </th>
              <th className="p-3 bg-amber-50 text-amber-950 text-center">ขาด (รอบ)</th>
              <th className="p-3 bg-amber-50 text-amber-950 text-center">เกณฑ์เวลา</th>
              {/* Interview Header (Meditation) OR Check-in Status (General Events) */}
              {isMeditation ? (
                <>
                  <th className="p-3 bg-purple-50 text-purple-950 text-center border-l border-purple-200">
                    สอบ 1
                  </th>
                  <th className="p-3 bg-purple-50 text-purple-950 text-center">สอบ 2</th>
                  <th className="p-3 bg-purple-50 text-purple-950 text-center">สอบ 3</th>
                  <th className="p-3 bg-purple-50 text-purple-950 text-center">ผลสอบอารมณ์</th>
                </>
              ) : (
                <th className="p-3 bg-sky-50 text-sky-950 text-center border-l border-sky-200">
                  สถานะลงทะเบียน / เช็คชื่อ
                </th>
              )}
              {/* Overall & Cert Header */}
              <th className="p-3 bg-emerald-50 text-emerald-950 text-center border-l border-emerald-200 min-w-[150px]">
                ผลรวมโครงการ
              </th>
              <th className="p-3 text-right">{certTitleTh}ดิจิทัล</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={14} className="p-12 text-center text-slate-400">
                  ไม่พบข้อมูลนิสิตตามเงื่อนไขที่เลือก
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isSelected = selectedRegIds.has(row.id);

                return (
                  <tr
                    key={row.id}
                    onClick={() => onToggleSelect(row.id)}
                    className={`transition cursor-pointer select-none ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(row.id)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </td>
                    <td className="p-3 text-center font-bold text-amber-900">
                      {row.groupNumber || '-'}
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-800">
                      <div>{row.groupSpecificCode || row.studentCode}</div>
                      {row.groupSpecificCode && (
                        <div className="text-[10px] text-slate-400 font-normal">
                          {row.studentCode}
                        </div>
                      )}
                    </td>
                    <td className="p-3 font-bold text-slate-900">
                      <div>{row.studentName}</div>
                      {row.vasa && (
                        <span className="text-[10px] text-purple-700 font-normal">
                          พรรษา {row.vasa}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center text-[11px]">
                      <div>{row.degreeLevel || 'ปริญญาตรี'}</div>
                      <div className="text-[10px] text-slate-400">
                        {row.programType === 'ENGLISH' ? '🌐 Inter' : '🇹🇭 ภาคไทย'} • ปี{' '}
                        {row.yearLevel || 1}
                      </div>
                    </td>

                    {/* Attendance Columns */}
                    <td className="p-3 text-center font-mono font-bold text-amber-950 bg-amber-50/40 border-l border-amber-200">
                      <div>
                        {row.attendedPeriods} / {row.effectiveTotalPeriods ?? row.totalPeriodsRequired}
                      </div>
                      {(row.sickPeriods ?? 0) > 0 && (
                        <div className="text-[9.5px] font-sans font-medium text-sky-700">
                          ป่วย {row.sickPeriods} รอบ
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-center font-mono text-slate-600 bg-amber-50/40">
                      {row.absentPeriods > 0 ? (
                        <span className="text-rose-600 font-bold">{row.absentPeriods}</span>
                      ) : (
                        <span className="text-emerald-700">0</span>
                      )}
                    </td>
                    <td className="p-3 text-center bg-amber-50/40">
                      {row.attendancePassed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{row.attendancePercent}% (ผ่าน)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 text-rose-800">
                          <XCircle className="w-3 h-3" />
                          <span>{row.attendancePercent}% (ไม่ถึง)</span>
                        </span>
                      )}
                    </td>

                    {/* Interview Columns (Meditation) OR Registration Check-in Column (General Projects) */}
                    {isMeditation ? (
                      <>
                        <td className="p-3 text-center font-mono bg-purple-50/40 border-l border-purple-200">
                          {row.interviewS1 === 'PASS' ? (
                            <span className="text-emerald-700 font-bold">✓</span>
                          ) : row.interviewS1 === 'NOT_PASS' ? (
                            <span className="text-rose-600 font-bold">✗</span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="p-3 text-center font-mono bg-purple-50/40">
                          {row.interviewS2 === 'PASS' ? (
                            <span className="text-emerald-700 font-bold">✓</span>
                          ) : row.interviewS2 === 'NOT_PASS' ? (
                            <span className="text-rose-600 font-bold">✗</span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="p-3 text-center font-mono bg-purple-50/40">
                          {row.interviewS3 === 'PASS' ? (
                            <span className="text-emerald-700 font-bold">✓</span>
                          ) : row.interviewS3 === 'NOT_PASS' ? (
                            <span className="text-rose-600 font-bold">✗</span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="p-3 text-center bg-purple-50/40">
                          {row.interviewsPassed ? (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800">
                              ผ่านครบ
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800">
                              รอประเมิน
                            </span>
                          )}
                        </td>
                      </>
                    ) : (
                      <td className="p-3 text-center bg-sky-50/40 border-l border-sky-200">
                        {row.registration.status === 'ATTENDED' || row.attendancePassed ? (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800">
                            เช็คชื่อเข้าร่วมแล้ว
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-600">
                            ลงทะเบียนแล้ว
                          </span>
                        )}
                      </td>
                    )}

                    {/* Combined Overall Decision: ผ่าน, ไม่ผ่าน, ดุลยพินิจ */}
                    <td className="p-3 text-center border-l border-emerald-200 bg-emerald-50/30">
                      {row.overallStatus === 'PASSED' ? (
                        <div
                          className="flex items-center justify-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-600 text-white shadow-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ผ่านโครงการ</span>
                          </span>
                          <button
                            type="button"
                            disabled={updatingId === row.id}
                            onClick={() => onUpdateEvaluationStatus(row.id, 'NOT_PASS')}
                            title="คลิกเพื่อเปลี่ยนเป็น ไม่ผ่าน"
                            className="text-[10.5px] font-bold text-slate-400 hover:text-rose-600 underline cursor-pointer p-0.5"
                          >
                            เปลี่ยน
                          </button>
                          {(row.registration.finalMeditationResult || statusOverrides[row.id]) && (
                            <button
                              type="button"
                              disabled={updatingId === row.id}
                              onClick={() => onUpdateEvaluationStatus(row.id, 'RESET')}
                              title="คืนค่าผลตามเกณฑ์คำนวณอัตโนมัติ"
                              className="text-[11px] font-bold text-slate-400 hover:text-indigo-600 cursor-pointer p-0.5"
                            >
                              ↺
                            </button>
                          )}
                        </div>
                      ) : row.overallStatus === 'FAILED' ? (
                        <div
                          className="flex items-center justify-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                            <span>ไม่ผ่าน</span>
                          </span>
                          <button
                            type="button"
                            disabled={updatingId === row.id}
                            onClick={() => onUpdateEvaluationStatus(row.id, 'PASS')}
                            title="ดุลยพินิจ: คลิกเพื่อเปลี่ยนเป็น ผ่านโครงการ"
                            className="text-[10.5px] font-bold text-slate-400 hover:text-emerald-700 underline cursor-pointer p-0.5"
                          >
                            เปลี่ยน
                          </button>
                          {(row.registration.finalMeditationResult || statusOverrides[row.id]) && (
                            <button
                              type="button"
                              disabled={updatingId === row.id}
                              onClick={() => onUpdateEvaluationStatus(row.id, 'RESET')}
                              title="คืนค่าผลตามเกณฑ์คำนวณอัตโนมัติ"
                              className="text-[11px] font-bold text-slate-400 hover:text-indigo-600 cursor-pointer p-0.5"
                            >
                              ↺
                            </button>
                          )}
                        </div>
                      ) : (
                        <div
                          className="flex items-center justify-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={updatingId === row.id}
                            onClick={() => onUpdateEvaluationStatus(row.id, 'PASS')}
                            title="ดุลยพินิจคณะกรรมการ: ปรับผลเป็น ผ่านโครงการ"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>ผ่าน</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === row.id}
                            onClick={() => onUpdateEvaluationStatus(row.id, 'NOT_PASS')}
                            title="ดุลยพินิจคณะกรรมการ: ปรับผลเป็น ไม่ผ่าน"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5 stroke-[3]" />
                            <span>ไม่ผ่าน</span>
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Certificate Info */}
                    <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {row.certificateIssued ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreviewCertificate?.(row.id)}
                            title="คลิกเพื่อดูและพิมพ์วุฒิบัตรดิจิทัลฉบับจริง (A4)"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-mono font-bold bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 transition cursor-pointer"
                          >
                            <Award className="w-3 h-3 text-purple-700 shrink-0" />
                            <span>{row.certificateDocNo || 'ออกแล้ว'}</span>
                            <Eye className="w-3 h-3 text-purple-600 shrink-0 ml-0.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-[11px] text-slate-400">ยังไม่ออก</span>
                          {onPreviewCertificate && (
                            <button
                              type="button"
                              onClick={() => onPreviewCertificate(row.id)}
                              title="ดูตัวอย่างแบบฟอร์มวุฒิบัตรของนิสิตท่านนี้"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>ตัวอย่าง</span>
                            </button>
                          )}
                        </div>
                      )}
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
