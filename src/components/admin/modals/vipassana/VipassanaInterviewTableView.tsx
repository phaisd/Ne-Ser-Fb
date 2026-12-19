'use client';

import React from 'react';
import type { SatipatthanaChecklist } from '@/types/event';
import type { EditableInterviewRow } from './VipassanaInterviewCardView';

export interface ChecklistFieldDefinition {
  key: keyof SatipatthanaChecklist;
  labelTh: string;
  labelEn: string;
  group: 'KAYA_MAIN' | 'KAYA_SUB' | 'VEDANA' | 'CITTA' | 'DHAMMA';
}

export interface VipassanaInterviewTableViewProps {
  rows: EditableInterviewRow[];
  selectedSession: number;
  selectedGroup?: number | 'ALL';
  meditationMaster?: string;
  sessionDate?: string;
  isEnglishProgram?: boolean;
  checklistFields: ChecklistFieldDefinition[];
  layoutMode: 'TABLE' | 'CARD';
  onToggleCheck: (regId: string, key: keyof SatipatthanaChecklist) => void;
  onSetResult: (regId: string, result: 'PASS' | 'NOT_PASS' | 'PENDING') => void;
  onUpdateRemarks: (regId: string, remarks: string) => void;
}

export const VipassanaInterviewTableView: React.FC<VipassanaInterviewTableViewProps> = ({
  rows,
  selectedSession,
  selectedGroup = 'ALL',
  meditationMaster = '',
  sessionDate = '',
  isEnglishProgram = false,
  checklistFields,
  layoutMode,
  onToggleCheck,
  onSetResult,
  onUpdateRemarks,
}) => {
  return (
    <div
      className={`interview-print-table-wrap ${
        layoutMode === 'CARD' ? 'hidden print:block' : 'block'
      } border border-slate-300 rounded-2xl overflow-x-auto shadow-xs print:overflow-visible print:border-none print:rounded-none print:shadow-none bg-white`}
    >
      <table className="interview-print-table w-full border-collapse text-left text-[11px] print:text-[8.5px]">
        <colgroup>
          <col className="print-col-no" />
          <col className="print-col-name" />
          <col className="print-col-age" />
          <col className="print-col-vasa" />
          <col className="print-col-group" />
          <col className="print-col-year" />
          {/* Kaya Main (4) */}
          <col className="print-col-kaya-main" />
          <col className="print-col-kaya-main" />
          <col className="print-col-kaya-main" />
          <col className="print-col-kaya-main" />
          {/* Kaya Sub (5) */}
          <col className="print-col-kaya-sub" />
          <col className="print-col-kaya-sub" />
          <col className="print-col-kaya-sub" />
          <col className="print-col-kaya-sub" />
          <col className="print-col-kaya-sub" />
          {/* Vedana (3) */}
          <col className="print-col-vedana" />
          <col className="print-col-vedana" />
          <col className="print-col-vedana" />
          {/* Citta (3) */}
          <col className="print-col-citta" />
          <col className="print-col-citta" />
          <col className="print-col-citta" />
          {/* Dhamma (2) */}
          <col className="print-col-dhamma" />
          <col className="print-col-dhamma" />
          {/* Result (2) */}
          <col className="print-col-result" />
          <col className="print-col-result" />
          {/* Remarks (1) */}
          <col className="print-col-remarks" />
        </colgroup>

        {/* Complex Table Header matching official PDF — repeats automatically on every printed page */}
        <thead className="bg-slate-100 text-slate-800 font-bold print:bg-white print:text-black">
          {/* Print-Only Repeating Context Row (appears cleanly at top of Page 1, Page 2, ...) */}
          <tr className="interview-print-context-row hidden print:table-row">
            <th colSpan={26} className="text-left font-bold text-[10px] text-black">
              {isEnglishProgram ? (
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Group : <strong>{selectedGroup === 'ALL' ? 'All' : selectedGroup}</strong>
                  </span>
                  <span>
                    Meditation Master :{' '}
                    <strong>{meditationMaster || '........................................'}</strong>
                  </span>
                  <span>
                    Exam Session #{selectedSession}
                    {sessionDate ? ` • Date: ${sessionDate}` : ''}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span>
                    กลุ่มที่ : <strong>{selectedGroup === 'ALL' ? 'ทั้งหมด' : selectedGroup}</strong>
                  </span>
                  <span>
                    พระวิปัสสนาจารย์ :{' '}
                    <strong>
                      {meditationMaster || '....................................................'}
                    </strong>
                  </span>
                  <span>
                    สอบอารมณ์ ครั้งที่ : <strong>{selectedSession}</strong>
                  </span>
                </div>
              )}
            </th>
          </tr>

          {/* Row 1: Main Category Groups */}
          <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black">
            <th rowSpan={3} className="px-2 py-1 print:px-0.5 print:py-1 w-12 text-center">
              ที่ (No.)
            </th>
            <th rowSpan={3} className="px-3 py-1 print:px-1.5 print:py-1 min-w-[150px] print:min-w-0 text-left">
              ชื่อ ฉายา/นามสกุล (Name/Pali Name)
            </th>
            <th rowSpan={3} className="px-1.5 py-1 print:px-0.5 print:py-1 w-10 text-center">
              อายุ
            </th>
            <th rowSpan={3} className="px-1.5 py-1 print:px-0.5 print:py-1 w-10 text-center">
              พรรษา
            </th>
            <th rowSpan={3} className="px-1.5 py-1 print:px-0.5 print:py-1 w-10 text-center">
              กลุ่ม
            </th>
            <th rowSpan={3} className="px-2 py-1 print:px-0.5 print:py-1 w-16 text-center">
              ชั้นปี/สาขา
            </th>
            {/* Satipatthana 4 Groups */}
            <th
              colSpan={9}
              className="px-2 py-1 print:px-1 print:py-0.5 bg-amber-100/60 print:bg-white font-extrabold text-amber-950 print:text-black"
            >
              กายานุปัสสนาสติปัฏฐาน (Kayanupassa-satipatthana)
            </th>
            <th
              colSpan={3}
              className="px-2 py-1 print:px-0.5 print:py-0.5 bg-blue-100/60 print:bg-white font-extrabold text-blue-950 print:text-black"
            >
              เวทนาฯ (Vedana)
            </th>
            <th
              colSpan={3}
              className="px-2 py-1 print:px-0.5 print:py-0.5 bg-purple-100/60 print:bg-white font-extrabold text-purple-950 print:text-black"
            >
              จิตตาฯ (Citta)
            </th>
            <th
              colSpan={2}
              className="px-2 py-1 print:px-0.5 print:py-0.5 bg-rose-100/60 print:bg-white font-extrabold text-rose-950 print:text-black"
            >
              ธัมมาฯ (Dhamma)
            </th>
            <th
              colSpan={2}
              className="px-2 py-1 print:px-0.5 print:py-0.5 bg-emerald-100/60 print:bg-white font-extrabold text-emerald-950 print:text-black"
            >
              ผลการปฏิบัติ ครั้งที่ {selectedSession}
            </th>
            <th rowSpan={3} className="px-3 py-1 print:px-1 print:py-1 min-w-[120px] print:min-w-0 text-left">
              หมายเหตุ / ข้อแนะนำ
            </th>
          </tr>

          {/* Row 2: Sub-Groups */}
          <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black text-[10px] print:text-[7.5px]">
            <th colSpan={4} className="py-0.5 print:px-0.5 bg-amber-50 print:bg-white">
              อิริยาบถหลัก (Main)
            </th>
            <th colSpan={5} className="py-0.5 print:px-0.5 bg-amber-50/70 print:bg-white">
              อิริยาบถย่อย (Activities)
            </th>
            <th colSpan={3} className="py-0.5 print:px-0.5 bg-blue-50 print:bg-white">
              ขณะยืน/นั่ง
            </th>
            <th colSpan={3} className="py-0.5 print:px-0.5 bg-purple-50 print:bg-white">
              ขณะปฏิบัติ
            </th>
            <th colSpan={2} className="py-0.5 print:px-0.5 bg-rose-50 print:bg-white">
              ขณะปฏิบัติเกิด
            </th>
            <th
              rowSpan={2}
              className="py-1 print:px-0.5 w-12 bg-emerald-50 text-emerald-800 print:bg-white print:text-black"
            >
              ผ่าน
            </th>
            <th
              rowSpan={2}
              className="py-1 print:px-0.5 w-12 bg-red-50 text-red-800 print:bg-white print:text-black"
            >
              ไม่ผ่าน
            </th>
          </tr>

          {/* Row 3: Individual Check Items */}
          <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black text-[9.5px] print:text-[7px] leading-tight">
            {/* Kaya Main */}
            <th className="py-1 px-0.5 w-8">ขณะยืน</th>
            <th className="py-1 px-0.5 w-8">ขณะเดิน</th>
            <th className="py-1 px-0.5 w-8">ขณะนั่ง</th>
            <th className="py-1 px-0.5 w-8">ขณะนอน</th>
            {/* Kaya Sub */}
            <th className="py-1 px-0.5 w-8">สรงน้ำ</th>
            <th className="py-1 px-0.5 w-8">นุ่งห่ม</th>
            <th className="py-1 px-0.5 w-8">ฉัน</th>
            <th className="py-1 px-0.5 w-8">ขับถ่าย</th>
            <th className="py-1 px-0.5 w-8">อื่นๆ</th>
            {/* Vedana */}
            <th className="py-1 px-0.5 w-8">สุข</th>
            <th className="py-1 px-0.5 w-8">ทุกข์</th>
            <th className="py-1 px-0.5 w-8">เฉยๆ</th>
            {/* Citta */}
            <th className="py-1 px-0.5 w-8">ราคะ</th>
            <th className="py-1 px-0.5 w-8">โทสะ</th>
            <th className="py-1 px-0.5 w-8">โมหะ</th>
            {/* Dhamma */}
            <th className="py-1 px-0.5 w-10">นิวรณ์ 5</th>
            <th className="py-1 px-0.5 w-12">อายตนะ 6</th>
          </tr>
        </thead>

        {/* Table Body */}
        <tbody className="divide-y divide-slate-200 print:divide-black">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={26} className="px-4 py-8 text-center text-slate-400">
                ไม่พบรายชื่อนิสิตในกลุ่มนี้
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={row.regId}
                className="hover:bg-amber-50/40 transition divide-x divide-slate-200 print:divide-black"
              >
                {/* Code / No. */}
                <td className="px-1.5 py-1.5 print:px-0.5 print:py-1 text-center font-mono font-bold text-slate-700 print:text-black">
                  {row.groupSpecificCode || row.studentCode || idx + 1}
                </td>

                {/* Name */}
                <td className="px-2 py-1.5 print:px-1 print:py-1 font-bold text-slate-900 print:text-black leading-tight">
                  <div>{row.studentName}</div>
                  {row.groupSpecificCode && row.studentCode && (
                    <div className="font-mono text-[9.5px] text-slate-400 print:hidden font-normal">
                      {row.studentCode}
                    </div>
                  )}
                </td>

                {/* Age */}
                <td className="px-1 py-1 print:px-0.5 text-center font-mono text-slate-600 print:text-black">
                  {row.age || '-'}
                </td>

                {/* Vasa */}
                <td className="px-1 py-1 print:px-0.5 text-center font-mono text-slate-600 print:text-black">
                  {row.vasa || '-'}
                </td>

                {/* Group */}
                <td className="px-1 py-1 print:px-0.5 text-center font-mono font-bold text-amber-900 print:text-black">
                  {row.groupNumber || '-'}
                </td>

                {/* Major / Year */}
                <td className="px-1.5 py-1 print:px-0.5 text-center font-mono text-[10px] print:text-[8px] text-slate-600 print:text-black">
                  {row.yearLevel ? `ปี ${row.yearLevel}` : ''}
                </td>

                {/* 17 Check Columns */}
                {checklistFields.map((field) => {
                  const val = row.checklist[field.key];
                  return (
                    <td
                      key={field.key}
                      onClick={() => onToggleCheck(row.regId, field.key)}
                      className={`p-0 print:py-1 text-center font-bold text-xs print:text-[9px] cursor-pointer select-none transition ${
                        val === true
                          ? 'bg-emerald-50 text-emerald-800 font-black'
                          : val === false
                          ? 'bg-red-50 text-red-800 font-black'
                          : 'hover:bg-slate-100 text-slate-300'
                      }`}
                      title={`คลิกเพื่อเช็ค: ${field.labelTh}`}
                    >
                      {val === true ? '/' : val === false ? 'X' : ''}
                    </td>
                  );
                })}

                {/* Result: PASS */}
                <td
                  onClick={() => onSetResult(row.regId, 'PASS')}
                  className={`p-1 print:p-0.5 text-center cursor-pointer select-none transition ${
                    row.result === 'PASS'
                      ? 'bg-emerald-100/80 font-black text-emerald-800'
                      : 'hover:bg-emerald-50 text-slate-300'
                  }`}
                >
                  {row.result === 'PASS' ? '✓' : ''}
                </td>

                {/* Result: NOT_PASS */}
                <td
                  onClick={() => onSetResult(row.regId, 'NOT_PASS')}
                  className={`p-1 print:p-0.5 text-center cursor-pointer select-none transition ${
                    row.result === 'NOT_PASS'
                      ? 'bg-red-100/80 font-black text-red-800'
                      : 'hover:bg-red-50 text-slate-300'
                  }`}
                >
                  {row.result === 'NOT_PASS' ? '✗' : ''}
                </td>

                {/* Remarks (Interactive input on screen, clean wrapped text on print) */}
                <td className="p-1 print:px-1 print:py-0.5 align-middle">
                  <input
                    type="text"
                    value={row.remarks}
                    onChange={(e) => onUpdateRemarks(row.regId, e.target.value)}
                    placeholder="คำแนะนำ..."
                    className="print:hidden w-full px-1.5 py-0.5 text-[10.5px] bg-transparent outline-none focus:bg-white rounded border border-transparent focus:border-amber-400"
                  />
                  <div className="hidden print:block text-[8px] leading-tight text-black break-words">
                    {row.remarks}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
