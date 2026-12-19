'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Users,
  Award,
  AlertTriangle,
  ClipboardList,
  Info,
  BookOpen,
} from 'lucide-react';
import {
  DEFAULT_NO_SYSTEM_REMARK_EN,
  DEFAULT_NO_SYSTEM_REMARK_TH,
  type StudentInterviewSummaryRow,
  type GroupInterviewSummaryStats,
  type InterviewSessionStatus,
} from './interviewSummaryHelpers';

export interface VipassanaInterviewSummaryViewProps {
  studentSummaries: StudentInterviewSummaryRow[];
  groupSummaries: GroupInterviewSummaryStats[];
  selectedGroup: number | 'ALL';
  onSelectGroup: (group: number | 'ALL') => void;
  meditationMaster: string;
  sessionDate: string;
  isEnglishProgram: boolean;
  searchQuery: string;
}

function renderSessionCell(status: InterviewSessionStatus, sessionNumber: number, groupHeldSessions: number[]) {
  if (status === 'PASS') {
    return (
      <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-black text-[11px] print:bg-transparent print:text-black print:p-0 print:text-[9px]">
        ✓ ผ่าน
      </span>
    );
  }
  if (status === 'NOT_PASS') {
    return (
      <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 font-black text-[11px] print:bg-transparent print:text-black print:p-0 print:text-[9px]">
        ✗ ไม่ผ่าน
      </span>
    );
  }
  const wasHeld = groupHeldSessions.includes(sessionNumber);
  return (
    <span
      className={`text-[10.5px] font-medium print:text-[8.5px] ${
        wasHeld ? 'text-amber-700 print:text-black' : 'text-slate-400 print:text-slate-600'
      }`}
    >
      {wasHeld ? 'ขาดสอบ' : '—'}
    </span>
  );
}

export const VipassanaInterviewSummaryView: React.FC<VipassanaInterviewSummaryViewProps> = ({
  studentSummaries,
  groupSummaries,
  selectedGroup,
  onSelectGroup,
  meditationMaster,
  sessionDate,
  isEnglishProgram,
  searchQuery,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PASS' | 'NOT_PASS' | 'ABSENT' | 'NO_SYSTEM'
  >('ALL');

  // Filter by selected group and search query
  const groupScopedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentSummaries.filter((r) => {
      const matchGroup = selectedGroup === 'ALL' || r.groupNumber === selectedGroup;
      const matchQuery =
        !q ||
        r.studentCode.toLowerCase().includes(q) ||
        (r.groupSpecificCode && r.groupSpecificCode.toLowerCase().includes(q)) ||
        r.studentName.toLowerCase().includes(q);
      return matchGroup && matchQuery;
    });
  }, [studentSummaries, selectedGroup, searchQuery]);

  const displayedStudents = useMemo(() => {
    if (statusFilter === 'ALL') return groupScopedStudents;
    if (statusFilter === 'PASS') return groupScopedStudents.filter((r) => r.finalStatus === 'PASS');
    if (statusFilter === 'NO_SYSTEM') {
      return groupScopedStudents.filter((r) => r.finalStatus === 'NO_SYSTEM_DATA');
    }
    if (statusFilter === 'ABSENT') {
      return groupScopedStudents.filter(
        (r) => r.finalStatus === 'NOT_PASS' && r.failReason === 'ABSENT_NO_EXAM'
      );
    }
    return groupScopedStudents.filter((r) => r.finalStatus === 'NOT_PASS');
  }, [groupScopedStudents, statusFilter]);

  const summaryStats = useMemo(() => {
    const total = groupScopedStudents.length;
    const passed = groupScopedStudents.filter((r) => r.finalStatus === 'PASS').length;
    const notPassed = groupScopedStudents.filter((r) => r.finalStatus === 'NOT_PASS').length;
    const noSystemData = groupScopedStudents.filter((r) => r.finalStatus === 'NO_SYSTEM_DATA').length;
    const failedByAbsent = groupScopedStudents.filter(
      (r) => r.finalStatus === 'NOT_PASS' && r.failReason === 'ABSENT_NO_EXAM'
    ).length;
    const failedByExam = notPassed - failedByAbsent;
    const evaluatedGroupTotal = total - noSystemData;
    const passPercent =
      evaluatedGroupTotal > 0 ? Math.round((passed / evaluatedGroupTotal) * 100) : 0;

    const heldSet = new Set<number>();
    groupScopedStudents.forEach((r) => r.groupHeldSessions.forEach((s) => heldSet.add(s)));
    const heldSessions = Array.from(heldSet).sort((a, b) => a - b);
    const noSystemGroupsCount = groupSummaries.filter((g) => g.isNotUsingSystem).length;

    return {
      total,
      passed,
      notPassed,
      noSystemData,
      failedByExam,
      failedByAbsent,
      evaluatedGroupTotal,
      passPercent,
      heldSessions,
      noSystemGroupsCount,
      isWholeScopeNoSystem: total > 0 && noSystemData === total,
    };
  }, [groupScopedStudents, groupSummaries]);

  const activeGroupInfo = useMemo(() => {
    if (selectedGroup === 'ALL') return null;
    return groupSummaries.find((g) => g.groupNumber === selectedGroup) || null;
  }, [groupSummaries, selectedGroup]);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Criteria Rule Explanation Banner */}
      <div className="p-2.5 sm:p-3 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-950 text-[11px] sm:text-xs flex items-start gap-2 print:p-1.5 print:rounded-none print:border-black print:bg-white print:text-black print:text-[9px]">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 print:hidden" />
        <div className="space-y-0.5 leading-snug">
          <div className="font-extrabold">
            เกณฑ์สรุปผลการปฏิบัติ (สอบอารมณ์สติปัฏฐาน 4 — รองรับการจัดสอบ 1, 2 หรือ 3 ครั้งตามกลุ่ม):
          </div>
          <div className="text-amber-900/90 print:text-black">
            • <strong className="text-emerald-800 print:text-black">สอบผ่าน:</strong>{' '}
            สอบผ่านอย่างน้อย 1 ครั้ง (1/1, 1/2, 2/2, 1/3, 2/3, 3/3) &nbsp;|&nbsp;{' '}
            • <strong className="text-rose-800 print:text-black">สอบไม่ผ่าน:</strong>{' '}
            ไม่ผ่านทุกครั้งที่จัดสอบ (2/2, 3/3) หรือขาดสอบในกลุ่มที่บันทึกผ่านระบบ &nbsp;|&nbsp;{' '}
            • <strong className="text-indigo-800 print:text-black">ไม่ได้ใช้ระบบ:</strong>{' '}
            ทั้งกลุ่มไม่มีผลสอบในระบบ (อาจารย์อาจใช้สมุดบัญชีสอบอารมณ์แทน)
          </div>
        </div>
      </div>

      {/* Prominent Notice when the entire selected group has 0 records in the system */}
      {summaryStats.isWholeScopeNoSystem && (
        <div className="p-3 rounded-2xl bg-indigo-50/90 border border-indigo-200 text-indigo-950 text-xs flex items-start gap-2.5 shadow-2xs print:p-2 print:rounded-none print:border-black print:bg-white print:text-black print:text-[9.5px]">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 print:hidden">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 leading-snug">
            <div className="font-extrabold">
              พระวิปัสสนาจารย์ประจำกลุ่มนี้ยังไม่ได้บันทึกผลสอบผ่านระบบออนไลน์ (0 ครั้ง)
            </div>
            <p className="text-indigo-900/90 print:text-black">
              อาจารย์ประจำกลุ่มอาจใช้การบันทึกแบบเดิมใน <strong>สมุดบัญชีสอบอารมณ์</strong>{' '}
              แทนระบบนี้ ระบบจึงแสดงสถานะเป็น <strong>&quot;ไม่ได้ใช้ระบบ&quot;</strong>{' '}
              (ไม่นับว่านิสิตสอบไม่ผ่าน) โปรดตรวจสอบผลสอบจากสมุดบัญชีสอบอารมณ์ของพระประจำกลุ่ม
            </p>
          </div>
        </div>
      )}

      {/* KPI Summary Cards (Screen) */}
      <div className="print:hidden grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 truncate">ผู้ปฏิบัติทั้งหมด</div>
            <div className="text-lg font-black text-slate-900 leading-tight">
              {summaryStats.total}{' '}
              <span className="text-xs font-bold text-slate-500">รูป/คน</span>
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {activeGroupInfo ? activeGroupInfo.groupLabel : `รวม ${groupSummaries.length} กลุ่ม`}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-white border border-amber-200 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-amber-800 truncate">รอบที่บันทึกในระบบ</div>
            <div className="text-lg font-black text-amber-950 leading-tight">
              {summaryStats.heldSessions.length}{' '}
              <span className="text-xs font-bold text-amber-700">ครั้ง</span>
            </div>
            <div className="text-[10.5px] text-amber-700 truncate">
              {summaryStats.heldSessions.length > 0
                ? `ครั้งที่ ${summaryStats.heldSessions.join(', ')}`
                : 'ไม่ได้บันทึกผ่านระบบ'}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-800 truncate">สรุปสอบผ่าน</div>
            <div className="text-lg font-black text-emerald-950 leading-tight">
              {summaryStats.passed}{' '}
              <span className="text-xs font-extrabold text-emerald-700">
                ({summaryStats.passPercent}%)
              </span>
            </div>
            <div className="text-[10.5px] text-emerald-700 truncate">ผ่านอย่างน้อย 1 ครั้ง</div>
          </div>
        </div>

        {summaryStats.isWholeScopeNoSystem ? (
          <div className="p-3 rounded-2xl bg-indigo-50/80 border border-indigo-200 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-indigo-800 truncate">ไม่ได้ใช้ระบบนี้</div>
              <div className="text-lg font-black text-indigo-950 leading-tight">
                {summaryStats.noSystemData}{' '}
                <span className="text-xs font-extrabold text-indigo-700">รูป/คน</span>
              </div>
              <div className="text-[10.5px] text-indigo-700 truncate">ตรวจจากสมุดบัญชีสอบอารมณ์</div>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-rose-50/80 border border-rose-200 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-rose-800 truncate">สรุปสอบไม่ผ่าน</div>
              <div className="text-lg font-black text-rose-950 leading-tight">
                {summaryStats.notPassed}{' '}
                <span className="text-xs font-extrabold text-rose-700">
                  (
                  {summaryStats.evaluatedGroupTotal > 0
                    ? Math.round((summaryStats.notPassed / summaryStats.evaluatedGroupTotal) * 100)
                    : 0}
                  %)
                </span>
              </div>
              <div className="text-[10.5px] text-rose-700 truncate">
                ไม่ผ่านสอบ {summaryStats.failedByExam} • ขาดสอบ {summaryStats.failedByAbsent}
                {summaryStats.noSystemData > 0
                  ? ` • ไม่ใช้ระบบ ${summaryStats.noSystemData}`
                  : ''}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Compact KPI Bar */}
      <div className="hidden print:flex items-center justify-between border border-black px-2 py-1 text-[9.5px] font-bold text-black">
        <span>ผู้ปฏิบัติทั้งหมด: {summaryStats.total} รูป/คน</span>
        <span>
          บันทึกในระบบ: {summaryStats.heldSessions.length} ครั้ง
          {summaryStats.heldSessions.length > 0
            ? ` (ครั้งที่ ${summaryStats.heldSessions.join(', ')})`
            : ' (ไม่ได้ใช้ระบบนี้)'}
        </span>
        {summaryStats.isWholeScopeNoSystem ? (
          <span>
            สถานะ: พระวิปัสสนาจารย์ไม่ได้บันทึกผ่านระบบ (ตรวจสอบจากสมุดบัญชีสอบอารมณ์)
          </span>
        ) : (
          <>
            <span>
              สอบผ่าน: {summaryStats.passed} รูป/คน ({summaryStats.passPercent}%)
            </span>
            <span>
              สอบไม่ผ่าน: {summaryStats.notPassed} รูป/คน
              {summaryStats.noSystemData > 0
                ? ` • ไม่ได้ใช้ระบบ: ${summaryStats.noSystemData} รูป/คน`
                : ` (ไม่ผ่านสอบ ${summaryStats.failedByExam} / ขาดสอบ ${summaryStats.failedByAbsent})`}
            </span>
          </>
        )}
      </div>

      {/* Group-by-Group Overview Table (shown when viewing ALL groups) */}
      {selectedGroup === 'ALL' && groupSummaries.length > 0 && (
        <div className="interview-print-table-wrap border border-slate-300 rounded-2xl overflow-x-auto bg-white shadow-2xs print:overflow-visible print:border-none print:rounded-none print:shadow-none">
          <div className="px-3.5 py-2 bg-amber-50/80 border-b border-amber-200/80 flex items-center justify-between print:bg-white print:border-none print:px-0 print:py-1">
            <h4 className="font-extrabold text-xs sm:text-sm text-amber-950 print:text-black print:text-[10.5px]">
              📊 ตารางสรุปผลการปฏิบัติแยกตามกลุ่ม ({groupSummaries.length} กลุ่ม)
            </h4>
            <span className="text-[11px] text-amber-800 font-semibold print:hidden">
              คลิก &quot;ดูรายกลุ่ม&quot; เพื่อดูรายชื่อและพิมพ์ใบสรุปเฉพาะกลุ่ม
            </span>
          </div>

          <table className="interview-print-summary-table w-full border-collapse text-left text-xs print:text-[9px]">
            <thead className="bg-slate-100 text-slate-800 font-bold print:bg-white print:text-black">
              <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black">
                <th className="px-2.5 py-2 text-left">กลุ่ม</th>
                <th className="px-2.5 py-2 text-left">พระวิปัสสนาจารย์ประจำกลุ่ม</th>
                <th className="px-2 py-2 w-24">รอบที่บันทึก</th>
                <th className="px-2 py-2 w-16">ทั้งหมด</th>
                <th className="px-2 py-2 w-20 text-emerald-800 print:text-black">สอบผ่าน</th>
                <th className="px-2 py-2 w-20 text-rose-800 print:text-black">ไม่ผ่านสอบ</th>
                <th className="px-2 py-2 w-24 text-amber-900 print:text-black">ขาดสอบ</th>
                <th className="px-2 py-2 min-w-[140px]">อัตราผ่าน / หมายเหตุ</th>
                <th className="px-2 py-2 w-20 print:hidden">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 print:divide-black">
              {groupSummaries.map((g) => (
                <tr
                  key={g.groupNumber}
                  className={`divide-x divide-slate-200 print:divide-black ${
                    g.isNotUsingSystem
                      ? 'bg-indigo-50/30 hover:bg-indigo-50/60 print:bg-white'
                      : 'hover:bg-amber-50/40'
                  }`}
                >
                  <td className="px-2.5 py-1.5 font-extrabold text-slate-900 print:text-black whitespace-nowrap">
                    {g.groupLabel}
                  </td>
                  <td className="px-2.5 py-1.5 text-slate-700 print:text-black">
                    {g.masters.length > 0 ? g.masters.join(', ') : '—'}
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono text-[11px]">
                    {g.isNotUsingSystem ? (
                      <span className="text-indigo-700 font-bold print:text-black">ไม่ได้ใช้ระบบ</span>
                    ) : (
                      `${g.heldSessions.length} ครั้ง (${g.heldSessions.join(',')})`
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono font-bold">{g.total}</td>
                  <td className="px-2 py-1.5 text-center font-mono font-black text-emerald-700 print:text-black">
                    {g.isNotUsingSystem ? '—' : g.passed}
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono font-bold text-rose-700 print:text-black">
                    {g.isNotUsingSystem ? '—' : g.failedByExam}
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono font-bold text-amber-800 print:text-black">
                    {g.isNotUsingSystem ? '—' : g.failedByAbsent}
                  </td>
                  <td className="px-2 py-1.5 text-center font-bold">
                    {g.isNotUsingSystem ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[10.5px] font-bold print:bg-transparent print:text-black print:p-0 print:text-[8.5px]">
                        <BookOpen className="w-3 h-3 shrink-0 print:hidden" />
                        <span>ไม่ใช้ระบบนี้ (ดูสมุดบัญชีฯ)</span>
                      </span>
                    ) : (
                      <span
                        className={`px-1.5 py-0.5 rounded-md font-mono font-black text-[11px] print:bg-transparent print:p-0 ${
                          g.passPercent >= 80
                            ? 'bg-emerald-100 text-emerald-800'
                            : g.passPercent > 0
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {g.passPercent}%
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-center print:hidden">
                    {g.groupNumber > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelectGroup(g.groupNumber)}
                        className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] cursor-pointer transition whitespace-nowrap"
                      >
                        ดูรายกลุ่ม
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Filter Bar (Screen only) */}
      <div className="print:hidden flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            ทั้งหมด ({summaryStats.total})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PASS')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
              statusFilter === 'PASS'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>สอบผ่าน ({summaryStats.passed})</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('NOT_PASS')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
              statusFilter === 'NOT_PASS'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>สอบไม่ผ่านทั้งหมด ({summaryStats.notPassed})</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('ABSENT')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
              statusFilter === 'ABSENT'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50'
            }`}
          >
            ขาดสอบ ({summaryStats.failedByAbsent})
          </button>
          {summaryStats.noSystemData > 0 && (
            <button
              type="button"
              onClick={() => setStatusFilter('NO_SYSTEM')}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
                statusFilter === 'NO_SYSTEM'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-indigo-800 border-indigo-300 hover:bg-indigo-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>ไม่ได้ใช้ระบบ ({summaryStats.noSystemData})</span>
            </button>
          )}
        </div>

        {selectedGroup !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectGroup('ALL')}
            className="text-xs font-bold text-amber-800 hover:text-amber-950 underline cursor-pointer"
          >
            ดูภาพรวมทุกกลุ่ม
          </button>
        )}
      </div>

      {/* Detailed Student Summary Table */}
      <div className="interview-print-table-wrap border border-slate-300 rounded-2xl overflow-x-auto bg-white shadow-xs print:overflow-visible print:border-none print:rounded-none print:shadow-none">
        <table className="interview-print-summary-table w-full border-collapse text-left text-xs print:text-[9px]">
          <thead className="bg-slate-100 text-slate-800 font-bold print:bg-white print:text-black">
            {/* Print-Only Repeating Context Row */}
            <tr className="interview-print-context-row hidden print:table-row">
              <th colSpan={8} className="text-left font-bold text-[10px] text-black">
                {isEnglishProgram ? (
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      Practice Summary • Group :{' '}
                      <strong>{selectedGroup === 'ALL' ? 'All Groups' : selectedGroup}</strong>
                    </span>
                    <span>
                      Meditation Master :{' '}
                      <strong>{meditationMaster || '........................................'}</strong>
                    </span>
                    <span>Date: {sessionDate || '......../....../......'}</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      สรุปผลการสอบอารมณ์ • กลุ่มที่ :{' '}
                      <strong>{selectedGroup === 'ALL' ? 'ทุกกลุ่ม' : selectedGroup}</strong>
                    </span>
                    <span>
                      พระวิปัสสนาจารย์ :{' '}
                      <strong>
                        {meditationMaster || '..................................................'}
                      </strong>
                    </span>
                    <span>
                      จัดสอบทั้งหมด :{' '}
                      <strong>{summaryStats.heldSessions.length} ครั้ง</strong>
                    </span>
                  </div>
                )}
              </th>
            </tr>

            <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black">
              <th className="px-2 py-2 w-16">ที่ / รหัส</th>
              <th className="px-3 py-2 text-left min-w-[170px]">ชื่อ ฉายา / นามสกุล</th>
              <th className="px-2 py-2 w-20">ครั้งที่ 1</th>
              <th className="px-2 py-2 w-20">ครั้งที่ 2</th>
              <th className="px-2 py-2 w-20">ครั้งที่ 3</th>
              <th className="px-2 py-2 w-32">สถิติการสอบ</th>
              <th className="px-2 py-2 w-28">สรุปผลปฏิบัติ</th>
              <th className="px-3 py-2 text-left min-w-[140px]">หมายเหตุ / ข้อแนะนำ</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 print:divide-black">
            {displayedStudents.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  ไม่พบรายชื่อผู้ปฏิบัติตามตัวกรองที่เลือก
                </td>
              </tr>
            ) : (
              displayedStudents.map((row, idx) => {
                const defaultNoSystemNote = isEnglishProgram
                  ? DEFAULT_NO_SYSTEM_REMARK_EN
                  : DEFAULT_NO_SYSTEM_REMARK_TH;
                const displayRemarks = row.isGroupNotUsingSystem
                  ? row.latestRemarks
                    ? `${defaultNoSystemNote} • ${row.latestRemarks}`
                    : defaultNoSystemNote
                  : row.latestRemarks || '—';

                return (
                  <tr
                    key={row.regId}
                    className={`divide-x divide-slate-200 print:divide-black ${
                      row.finalStatus === 'PASS'
                        ? 'hover:bg-emerald-50/40'
                        : row.finalStatus === 'NO_SYSTEM_DATA'
                        ? 'bg-indigo-50/20 hover:bg-indigo-50/40 print:bg-white'
                        : 'bg-rose-50/20 hover:bg-rose-50/50 print:bg-white'
                    }`}
                  >
                    <td className="px-2 py-1.5 text-center font-mono font-bold text-slate-700 print:text-black">
                      {row.groupSpecificCode || row.studentCode || idx + 1}
                    </td>
                    <td className="px-2.5 py-1.5 font-bold text-slate-900 print:text-black leading-tight">
                      <div>{row.studentName}</div>
                      <div className="text-[10px] font-normal text-slate-500 print:text-black flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono">{row.studentCode}</span>
                        {selectedGroup === 'ALL' && row.groupNumber && (
                          <span>• กลุ่ม {row.groupNumber}</span>
                        )}
                        {row.yearLevel && <span>• ปี {row.yearLevel}</span>}
                      </div>
                    </td>
                    <td className="px-1.5 py-1.5 text-center">
                      {renderSessionCell(row.s1, 1, row.groupHeldSessions)}
                    </td>
                    <td className="px-1.5 py-1.5 text-center">
                      {renderSessionCell(row.s2, 2, row.groupHeldSessions)}
                    </td>
                    <td className="px-1.5 py-1.5 text-center">
                      {renderSessionCell(row.s3, 3, row.groupHeldSessions)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-bold text-[11px] print:text-[8.5px]">
                      <span
                        className={
                          row.finalStatus === 'PASS'
                            ? 'text-emerald-800 print:text-black'
                            : row.finalStatus === 'NO_SYSTEM_DATA'
                            ? 'text-indigo-700 print:text-black'
                            : row.failReason === 'ABSENT_NO_EXAM'
                            ? 'text-amber-800 print:text-black'
                            : 'text-rose-800 print:text-black'
                        }
                      >
                        {row.ratioLabel}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      {row.finalStatus === 'PASS' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[11px] shadow-2xs print:bg-transparent print:text-black print:border print:border-black print:px-1.5 print:text-[8.5px]">
                          <span>✓ สอบผ่าน</span>
                        </span>
                      ) : row.finalStatus === 'NO_SYSTEM_DATA' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-300 font-extrabold text-[11px] print:bg-transparent print:text-black print:border-black print:px-1.5 print:text-[8.5px]">
                          <BookOpen className="w-3 h-3 shrink-0 print:hidden" />
                          <span>ไม่ได้ใช้ระบบ</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white font-black text-[11px] shadow-2xs print:bg-transparent print:text-black print:border print:border-black print:px-1.5 print:text-[8.5px]">
                          <span>✗ สอบไม่ผ่าน</span>
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-2.5 py-1.5 text-[11px] print:text-black print:text-[8.5px] break-words ${
                        row.isGroupNotUsingSystem
                          ? 'text-indigo-800 font-semibold'
                          : 'text-slate-600'
                      }`}
                    >
                      {displayRemarks}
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
