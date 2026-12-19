'use client';

import React, { useMemo, useState } from 'react';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Save,
  Printer,
  BookOpen,
  MessageSquareText,
  Loader2,
  Search,
  BarChart3,
} from 'lucide-react';
import type { StudentEvent, EventRegistration } from '@/types/event';
import { toast } from '@/lib/toast';
import { formatAttendanceNumeral } from '../attendanceEvalHelpers';
import {
  buildAttendanceSummaryData,
  type LocalDayAttendanceOverlay,
  type AttendanceSummaryStatus,
} from './attendanceSummaryHelpers';

export interface VipassanaAttendanceSummaryPanelProps {
  event: StudentEvent;
  registrations: EventRegistration[];
  selectedGroup: number | 'ALL';
  onSelectGroup: (group: number | 'ALL') => void;
  localAttendanceByDay: LocalDayAttendanceOverlay;
  useThaiNumerals: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onDataUpdated?: () => void;
  onPrintSummary: () => void;
}

export const VipassanaAttendanceSummaryPanel: React.FC<VipassanaAttendanceSummaryPanelProps> = ({
  event,
  registrations,
  selectedGroup,
  onSelectGroup,
  localAttendanceByDay,
  useThaiNumerals,
  searchQuery,
  onSearchChange,
  onDataUpdated,
  onPrintSummary,
}) => {
  const fmt = (val: string | number) => formatAttendanceNumeral(val, useThaiNumerals);

  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PASS' | 'BELOW_TARGET' | 'NOT_PASS' | 'HAS_REMARK' | 'NO_SYSTEM'
  >('ALL');

  // Editable student remarks (keyed by registrationId)
  const [editedStudentRemarks, setEditedStudentRemarks] = useState<Record<string, string>>({});
  const [savedStudentRemarks, setSavedStudentRemarks] = useState<Record<string, string>>({});
  // Editable group-level notes (keyed by groupNumber string)
  const [editedGroupNotes, setEditedGroupNotes] = useState<Record<string, string>>({});
  const [savedGroupNotes, setSavedGroupNotes] = useState<Record<string, string>>({});
  const [isSavingRemarks, setIsSavingRemarks] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const { criteria, studentSummaries, groupSummaries } = useMemo(
    () =>
      buildAttendanceSummaryData({
        registrations,
        event,
        localAttendanceByDay,
      }),
    [registrations, event, localAttendanceByDay]
  );

  const getBaseStudentRemark = (regId: string, serverRemark: string) =>
    Object.prototype.hasOwnProperty.call(savedStudentRemarks, regId)
      ? savedStudentRemarks[regId]
      : serverRemark;

  const getStudentRemarkValue = (regId: string, serverRemark: string) =>
    Object.prototype.hasOwnProperty.call(editedStudentRemarks, regId)
      ? editedStudentRemarks[regId]
      : getBaseStudentRemark(regId, serverRemark);

  const getBaseGroupNote = (groupNum: number, serverNote: string) => {
    const key = String(groupNum);
    return Object.prototype.hasOwnProperty.call(savedGroupNotes, key)
      ? savedGroupNotes[key]
      : serverNote;
  };

  const getGroupNoteValue = (groupNum: number, serverNote: string) => {
    const key = String(groupNum);
    return Object.prototype.hasOwnProperty.call(editedGroupNotes, key)
      ? editedGroupNotes[key]
      : getBaseGroupNote(groupNum, serverNote);
  };

  const dirtyStudentEntries = useMemo(() => {
    const list: Array<{ registrationId: string; remarks: string }> = [];
    Object.entries(editedStudentRemarks).forEach(([regId, val]) => {
      const serverRemark = studentSummaries.find((s) => s.regId === regId)?.remarks ?? '';
      const base = Object.prototype.hasOwnProperty.call(savedStudentRemarks, regId)
        ? savedStudentRemarks[regId]
        : serverRemark;
      if (val.trim() !== base.trim()) {
        list.push({ registrationId: regId, remarks: val.trim() });
      }
    });
    return list;
  }, [editedStudentRemarks, savedStudentRemarks, studentSummaries]);

  const dirtyGroupEntries = useMemo(() => {
    const list: Array<{ groupKey: string; groupNumber: number; notes: string }> = [];
    Object.entries(editedGroupNotes).forEach(([gKey, val]) => {
      const gNum = parseInt(gKey, 10);
      const serverNote = groupSummaries.find((g) => g.groupNumber === gNum)?.groupNotes ?? '';
      const base = Object.prototype.hasOwnProperty.call(savedGroupNotes, gKey)
        ? savedGroupNotes[gKey]
        : serverNote;
      if (val.trim() !== base.trim()) {
        list.push({ groupKey: gKey, groupNumber: gNum, notes: val.trim() });
      }
    });
    return list;
  }, [editedGroupNotes, savedGroupNotes, groupSummaries]);

  const totalDirtyCount = dirtyStudentEntries.length + dirtyGroupEntries.length;

  const handleSaveAllRemarks = async () => {
    if (totalDirtyCount === 0) return;
    setIsSavingRemarks(true);
    setSavedNotice(null);
    const studentsToSave = [...dirtyStudentEntries];
    const groupsToSave = [...dirtyGroupEntries];
    try {
      const tasks: Promise<void>[] = [];

      if (studentsToSave.length > 0) {
        tasks.push(
          (async () => {
            const res = await fetch('/api/events', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'save_vipassana_remarks',
                eventId: event.id,
                records: studentsToSave,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || 'บันทึกหมายเหตุนิสิตไม่สำเร็จ');
            }
          })()
        );
      }

      if (groupsToSave.length > 0) {
        tasks.push(
          (async () => {
            const existingAssignments = { ...(event.meditationConfig?.groupAssignments || {}) };
            groupsToSave.forEach(({ groupKey, groupNumber, notes }) => {
              existingAssignments[groupKey] = {
                ...(existingAssignments[groupKey] || { groupNumber }),
                groupNumber,
                notes,
              };
            });
            const updatedConfig = {
              ...(event.meditationConfig || {}),
              groupAssignments: existingAssignments,
            };
            const res = await fetch('/api/events', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'update_event',
                id: event.id,
                updates: { meditationConfig: updatedConfig },
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || 'บันทึกหมายเหตุประจำกลุ่มไม่สำเร็จ');
            }
          })()
        );
      }

      await Promise.all(tasks);

      if (studentsToSave.length > 0) {
        setSavedStudentRemarks((prev) => {
          const next = { ...prev };
          studentsToSave.forEach(({ registrationId, remarks }) => {
            next[registrationId] = remarks;
          });
          return next;
        });
      }
      if (groupsToSave.length > 0) {
        setSavedGroupNotes((prev) => {
          const next = { ...prev };
          groupsToSave.forEach(({ groupKey, notes }) => {
            next[groupKey] = notes;
          });
          return next;
        });
      }

      const savedCount = studentsToSave.length + groupsToSave.length;
      setSavedNotice(`บันทึกหมายเหตุเรียบร้อยแล้ว (${savedCount} รายการ)`);
      toast.success(`บันทึกหมายเหตุสำเร็จ ${savedCount} รายการ`);
      if (onDataUpdated) onDataUpdated();
      setTimeout(() => setSavedNotice(null), 3500);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกหมายเหตุ');
    } finally {
      setIsSavingRemarks(false);
    }
  };

  // Scope students by group and search query
  const groupScopedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentSummaries.filter((r) => {
      const matchGroup = selectedGroup === 'ALL' || r.groupNumber === selectedGroup;
      const currentRemark = getStudentRemarkValue(r.regId, r.remarks).toLowerCase();
      const matchQuery =
        !q ||
        r.studentCode.toLowerCase().includes(q) ||
        (r.groupSpecificCode && r.groupSpecificCode.toLowerCase().includes(q)) ||
        r.studentName.toLowerCase().includes(q) ||
        currentRemark.includes(q);
      return matchGroup && matchQuery;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentSummaries, selectedGroup, searchQuery, editedStudentRemarks]);

  const displayedStudents = useMemo(() => {
    if (statusFilter === 'ALL') return groupScopedStudents;
    if (statusFilter === 'HAS_REMARK') {
      return groupScopedStudents.filter(
        (r) => getStudentRemarkValue(r.regId, r.remarks).trim().length > 0
      );
    }
    if (statusFilter === 'NO_SYSTEM') {
      return groupScopedStudents.filter((r) => r.status === 'NO_SYSTEM_DATA');
    }
    return groupScopedStudents.filter((r) => r.status === statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupScopedStudents, statusFilter, editedStudentRemarks]);

  const scopeStats = useMemo(() => {
    const total = groupScopedStudents.length;
    const passed = groupScopedStudents.filter((r) => r.status === 'PASS').length;
    const belowTarget = groupScopedStudents.filter((r) => r.status === 'BELOW_TARGET').length;
    const notPassed = groupScopedStudents.filter((r) => r.status === 'NOT_PASS').length;
    const noSystem = groupScopedStudents.filter((r) => r.status === 'NO_SYSTEM_DATA').length;
    const hasRemark = groupScopedStudents.filter(
      (r) => getStudentRemarkValue(r.regId, r.remarks).trim().length > 0
    ).length;
    const activePool = groupScopedStudents.filter((r) => r.status !== 'NO_SYSTEM_DATA');
    const avgPercent =
      activePool.length > 0
        ? Math.round(activePool.reduce((sum, r) => sum + r.attendancePercent, 0) / activePool.length)
        : 0;
    const activeGroup =
      selectedGroup !== 'ALL'
        ? groupSummaries.find((g) => g.groupNumber === selectedGroup) || null
        : null;
    const recordedDaysCount = activeGroup
      ? activeGroup.recordedDaysCount
      : Math.max(0, ...groupSummaries.map((g) => g.recordedDaysCount));

    return {
      total,
      passed,
      belowTarget,
      notPassed,
      noSystem,
      hasRemark,
      avgPercent,
      recordedDaysCount,
      activeGroup,
      isWholeScopeNoSystem: total > 0 && noSystem === total,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupScopedStudents, groupSummaries, selectedGroup, editedStudentRemarks]);

  const renderStatusBadge = (status: AttendanceSummaryStatus) => {
    if (status === 'PASS') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[10.5px] print:bg-transparent print:text-black print:border print:border-black print:px-1 print:text-[8.5px]">
          ✓ ผ่านเกณฑ์
        </span>
      );
    }
    if (status === 'NOT_PASS') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white font-black text-[10.5px] print:bg-transparent print:text-black print:border print:border-black print:px-1 print:text-[8.5px]">
          ✗ ขาดเกินเกณฑ์
        </span>
      );
    }
    if (status === 'NO_SYSTEM_DATA') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-300 font-bold text-[10.5px] print:bg-transparent print:text-black print:border-black print:px-1 print:text-[8.5px]">
          📘 ยังไม่ใช้ระบบ
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10.5px] print:bg-transparent print:text-black print:border-black print:px-1 print:text-[8.5px]">
        ⏳ ยังไม่ครบเกณฑ์
      </span>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Print-Only Header */}
      <div className="hidden print:block text-center mb-2">
        <h2 className="text-[13.5px] font-extrabold text-black leading-snug">
          รายงานสรุปผลรวมการเข้าปฏิบัติวิปัสสนากัมมัฏฐาน (4 รอบ/วัน)
        </h2>
        <p className="text-[11px] font-bold text-black mt-0.5">{event.title}</p>
        <div className="flex items-center justify-between text-[10px] font-bold text-black border-b-2 border-black pb-1 mt-1.5">
          <span>
            กลุ่ม:{' '}
            {scopeStats.activeGroup
              ? scopeStats.activeGroup.groupLabel
              : `ทุกกลุ่ม (${groupSummaries.length} กลุ่ม)`}
          </span>
          <span>
            เกณฑ์: {fmt(criteria.totalDays)} วัน × {fmt(criteria.periodsPerDay)} รอบ ={' '}
            {fmt(criteria.totalDays * criteria.periodsPerDay)} รอบ (≥{' '}
            {fmt(criteria.minAttendancePercent)}%, ขาดไม่เกิน {fmt(criteria.maxAbsentPeriodsForPass)}{' '}
            รอบ)
          </span>
          <span>ผู้ปฏิบัติทั้งหมด: {fmt(scopeStats.total)} รูป/คน</span>
        </div>
      </div>

      {/* Top Action Strip: Criteria + Save Remarks + Print Summary */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-purple-50/80 border border-purple-200/90 px-3 py-2 rounded-2xl text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <BarChart3 className="w-4 h-4 text-purple-700 shrink-0" />
          <span className="font-extrabold text-purple-950">สรุปผลรวมเข้าปฏิบัติ:</span>
          <span className="text-[11px] font-semibold text-purple-900">
            ฐาน {fmt(criteria.totalDays)} วัน × {fmt(criteria.periodsPerDay)} รอบ ={' '}
            <strong>{fmt(criteria.totalDays * criteria.periodsPerDay)} รอบ</strong> (ผ่าน ≥{' '}
            {fmt(criteria.minAttendancePercent)}% • ขาดไม่เกิน{' '}
            {fmt(criteria.maxAbsentPeriodsForPass)} รอบ)
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {savedNotice && (
            <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{savedNotice}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveAllRemarks}
            disabled={isSavingRemarks || totalDirtyCount === 0}
            className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs ${
              totalDirtyCount > 0
                ? 'bg-purple-600 hover:bg-purple-700 text-white animate-pulse'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
            }`}
            title="บันทึกหมายเหตุนิสิตและหมายเหตุกลุ่มที่แก้ไขทั้งหมดลงระบบ"
          >
            {isSavingRemarks ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {isSavingRemarks
                ? 'กำลังบันทึก...'
                : totalDirtyCount > 0
                ? `บันทึกหมายเหตุ (${totalDirtyCount})`
                : 'บันทึกหมายเหตุ'}
            </span>
          </button>

          <button
            type="button"
            onClick={onPrintSummary}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            title="พิมพ์หน้าสรุปผลรวมเข้าปฏิบัติ (A4 แนวนอน)"
          >
            <Printer className="w-3.5 h-3.5 text-purple-700" />
            <span>พิมพ์สรุป A4</span>
          </button>
        </div>
      </div>

      {/* KPI Cards (Screen) */}
      <div className="print:hidden grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 truncate">ผู้ปฏิบัติทั้งหมด</div>
            <div className="text-lg font-black text-slate-900 leading-tight">
              {fmt(scopeStats.total)}{' '}
              <span className="text-xs font-bold text-slate-500">รูป/คน</span>
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {scopeStats.activeGroup
                ? scopeStats.activeGroup.groupLabel
                : `รวม ${fmt(groupSummaries.length)} กลุ่ม`}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-white border border-purple-200 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-purple-800 truncate">เฉลี่ยเข้าปฏิบัติ</div>
            <div className="text-lg font-black text-purple-950 leading-tight">
              {scopeStats.isWholeScopeNoSystem ? '—' : `${fmt(scopeStats.avgPercent)}%`}
            </div>
            <div className="text-[10.5px] text-purple-700 truncate">
              บันทึกแล้ว {fmt(scopeStats.recordedDaysCount)}/{fmt(criteria.totalDays)} วัน
            </div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-800 truncate">ผ่านเกณฑ์เวลา</div>
            <div className="text-lg font-black text-emerald-950 leading-tight">
              {fmt(scopeStats.passed)}{' '}
              <span className="text-xs font-extrabold text-emerald-700">รูป/คน</span>
            </div>
            <div className="text-[10.5px] text-emerald-700 truncate">
              ครบ ≥ {fmt(criteria.minAttendancePercent)}% ตามเกณฑ์
            </div>
          </div>
        </div>

        {scopeStats.isWholeScopeNoSystem ? (
          <div className="p-3 rounded-2xl bg-indigo-50/80 border border-indigo-200 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-indigo-800 truncate">ยังไม่บันทึกในระบบ</div>
              <div className="text-lg font-black text-indigo-950 leading-tight">
                {fmt(scopeStats.noSystem)}{' '}
                <span className="text-xs font-extrabold text-indigo-700">รูป/คน</span>
              </div>
              <div className="text-[10.5px] text-indigo-700 truncate">อาจเช็คชื่อในใบกระดาษ</div>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-amber-900 truncate">
                ยังไม่ครบ / ขาดเกินเกณฑ์
              </div>
              <div className="text-lg font-black text-amber-950 leading-tight">
                {fmt(scopeStats.belowTarget + scopeStats.notPassed)}{' '}
                <span className="text-xs font-extrabold text-amber-800">รูป/คน</span>
              </div>
              <div className="text-[10.5px] text-amber-800 truncate">
                ยังไม่ครบ {fmt(scopeStats.belowTarget)} • ขาดเกิน {fmt(scopeStats.notPassed)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Editable Group-Level Summary Remark (when viewing a single group) */}
      {scopeStats.activeGroup && (
        <div className="bg-white border border-purple-200 rounded-2xl p-3 shadow-2xs space-y-1.5 print:border-black print:rounded-none print:p-2 print:shadow-none">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              htmlFor="group-summary-note-input"
              className="font-extrabold text-purple-950 flex items-center gap-1.5 print:text-black"
            >
              <MessageSquareText className="w-4 h-4 text-purple-600 print:hidden" />
              <span>หมายเหตุภาพรวม {scopeStats.activeGroup.groupLabel} (แก้ไขเพิ่มเติมทีหลังได้):</span>
            </label>
            {scopeStats.activeGroup.advisors.length > 0 && (
              <span className="text-[11px] text-slate-500 print:text-black truncate max-w-xs">
                ผู้ดูแล: {scopeStats.activeGroup.advisors.join(', ')}
              </span>
            )}
          </div>
          <input
            id="group-summary-note-input"
            type="text"
            value={getGroupNoteValue(
              scopeStats.activeGroup.groupNumber,
              scopeStats.activeGroup.groupNotes
            )}
            onChange={(e) =>
              setEditedGroupNotes((prev) => ({
                ...prev,
                [String(scopeStats.activeGroup!.groupNumber)]: e.target.value,
              }))
            }
            placeholder="พิมพ์หมายเหตุภาพรวมของกลุ่มนี้ เช่น เช็คชื่อด้วยเอกสารกระดาษบางวัน / มีนิสิตอาพาธส่งใบลาแล้ว..."
            className="print:hidden w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50/70 focus:bg-white text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <div className="hidden print:block text-[9.5px] text-black">
            {getGroupNoteValue(
              scopeStats.activeGroup.groupNumber,
              scopeStats.activeGroup.groupNotes
            ) || '—'}
          </div>
        </div>
      )}

      {/* Group-by-Group Overview Table (when viewing ALL groups) */}
      {selectedGroup === 'ALL' && groupSummaries.length > 0 && (
        <div className="border border-slate-300 rounded-2xl overflow-x-auto bg-white shadow-2xs print:overflow-visible print:border-none print:rounded-none print:shadow-none">
          <div className="px-3.5 py-2 bg-purple-50/80 border-b border-purple-200/80 flex items-center justify-between print:bg-white print:border-none print:px-0 print:py-1">
            <h4 className="font-extrabold text-xs sm:text-sm text-purple-950 print:text-black print:text-[10.5px]">
              📊 สรุปผลรวมการเข้าปฏิบัติแยกแต่ละกลุ่ม ({fmt(groupSummaries.length)} กลุ่ม)
            </h4>
            <span className="text-[11px] text-purple-800 font-semibold print:hidden">
              แก้ไขหมายเหตุแต่ละกลุ่มได้โดยตรง แล้วกด &quot;บันทึกหมายเหตุ&quot; ด้านบน
            </span>
          </div>

          <table className="w-full border-collapse text-left text-xs print:text-[9px] attendance-summary-print-table">
            <thead className="bg-slate-100 text-slate-800 font-bold print:bg-white print:text-black">
              <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black">
                <th className="px-2.5 py-2 text-left whitespace-nowrap">กลุ่ม</th>
                <th className="px-2.5 py-2 text-left">อาจารย์ / ผู้ดูแลกลุ่ม</th>
                <th className="px-2 py-2 w-16">นิสิต</th>
                <th className="px-2 py-2 w-20">บันทึกแล้ว</th>
                <th className="px-2 py-2 w-16 text-emerald-800 print:text-black">มา</th>
                <th className="px-2 py-2 w-14 text-amber-800 print:text-black">สาย</th>
                <th className="px-2 py-2 w-14 text-blue-800 print:text-black">ป่วย</th>
                <th className="px-2 py-2 w-14 text-rose-800 print:text-black">ขาด</th>
                <th className="px-2 py-2 w-20">เฉลี่ย (%)</th>
                <th className="px-2 py-2 w-20 text-emerald-800 print:text-black">ผ่านเกณฑ์</th>
                <th className="px-2.5 py-2 text-left min-w-[180px]">หมายเหตุกลุ่ม (แก้ไขได้)</th>
                <th className="px-2 py-2 w-20 print:hidden">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 print:divide-black">
              {groupSummaries.map((g) => {
                const noteVal = getGroupNoteValue(g.groupNumber, g.groupNotes);
                const isNoteDirty =
                  noteVal.trim() !== getBaseGroupNote(g.groupNumber, g.groupNotes).trim();
                return (
                  <tr
                    key={g.groupNumber}
                    className={`divide-x divide-slate-200 print:divide-black ${
                      g.isNotUsingSystem
                        ? 'bg-indigo-50/25 hover:bg-indigo-50/50 print:bg-white'
                        : 'hover:bg-purple-50/40'
                    }`}
                  >
                    <td className="px-2.5 py-1.5 font-extrabold text-slate-900 print:text-black whitespace-nowrap">
                      {g.groupLabel}
                    </td>
                    <td className="px-2.5 py-1.5 text-[11px] text-slate-700 print:text-black">
                      {g.advisors.length > 0
                        ? g.advisors.join(', ')
                        : g.vipassanaMasters.length > 0
                        ? g.vipassanaMasters.join(', ')
                        : '—'}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-bold">
                      {fmt(g.totalStudents)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono text-[11px]">
                      {g.isNotUsingSystem ? (
                        <span className="text-indigo-700 font-bold print:text-black">ยังไม่บันทึก</span>
                      ) : (
                        `${fmt(g.recordedDaysCount)}/${fmt(criteria.totalDays)} วัน`
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-bold text-emerald-700 print:text-black">
                      {g.isNotUsingSystem ? '—' : fmt(g.totalPresent)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-bold text-amber-700 print:text-black">
                      {g.isNotUsingSystem ? '—' : fmt(g.totalLate)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-bold text-blue-700 print:text-black">
                      {g.isNotUsingSystem ? '—' : fmt(g.totalSick)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-bold text-rose-700 print:text-black">
                      {g.isNotUsingSystem ? '—' : fmt(g.totalAbsent)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-black">
                      {g.isNotUsingSystem ? (
                        <span className="text-indigo-700 text-[10.5px] font-bold print:text-black">
                          ไม่ใช้ระบบ
                        </span>
                      ) : (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[11px] print:bg-transparent print:p-0 ${
                            g.avgAttendancePercent >= criteria.minAttendancePercent
                              ? 'bg-emerald-100 text-emerald-800'
                              : g.avgAttendancePercent > 0
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {fmt(g.avgAttendancePercent)}%
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-black text-emerald-700 print:text-black">
                      {g.isNotUsingSystem
                        ? '—'
                        : `${fmt(g.passedCount)}/${fmt(g.totalStudents)}`}
                    </td>
                    <td className="px-2 py-1 align-middle">
                      <input
                        type="text"
                        value={noteVal}
                        onChange={(e) =>
                          setEditedGroupNotes((prev) => ({
                            ...prev,
                            [String(g.groupNumber)]: e.target.value,
                          }))
                        }
                        placeholder="เพิ่มหมายเหตุกลุ่ม..."
                        className={`print:hidden w-full px-2 py-1 rounded-lg border text-[11px] outline-none transition ${
                          isNoteDirty
                            ? 'border-amber-400 bg-amber-50/70 ring-1 ring-amber-300 font-semibold text-slate-900'
                            : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-purple-400 text-slate-800'
                        }`}
                      />
                      <div className="hidden print:block text-[8.5px] text-black break-words">
                        {noteVal || (g.isNotUsingSystem ? 'ยังไม่ได้บันทึกเวลาผ่านระบบ' : '—')}
                      </div>
                    </td>
                    <td className="px-2 py-1.5 text-center print:hidden">
                      {g.groupNumber > 0 && (
                        <button
                          type="button"
                          onClick={() => onSelectGroup(g.groupNumber)}
                          className="px-2 py-0.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-950 font-bold text-[11px] cursor-pointer transition whitespace-nowrap"
                        >
                          ดูรายกลุ่ม
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Search + Filter Bar for Student Detail Table (Screen only) */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="relative min-w-[160px] sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหารหัส ชื่อ หรือหมายเหตุ..."
              className="w-full pl-8 pr-2.5 py-1 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            ทั้งหมด ({fmt(scopeStats.total)})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PASS')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === 'PASS'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
            }`}
          >
            ✓ ผ่านเกณฑ์ ({fmt(scopeStats.passed)})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('BELOW_TARGET')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === 'BELOW_TARGET'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50'
            }`}
          >
            ⏳ ยังไม่ครบ ({fmt(scopeStats.belowTarget)})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('NOT_PASS')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === 'NOT_PASS'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
            }`}
          >
            ✗ ขาดเกินเกณฑ์ ({fmt(scopeStats.notPassed)})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('HAS_REMARK')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === 'HAS_REMARK'
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-purple-900 border-purple-300 hover:bg-purple-50'
            }`}
          >
            📝 มีหมายเหตุ ({fmt(scopeStats.hasRemark)})
          </button>
          {scopeStats.noSystem > 0 && (
            <button
              type="button"
              onClick={() => setStatusFilter('NO_SYSTEM')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                statusFilter === 'NO_SYSTEM'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-indigo-800 border-indigo-300 hover:bg-indigo-50'
              }`}
            >
              📘 ไม่ใช้ระบบ ({fmt(scopeStats.noSystem)})
            </button>
          )}
        </div>

        {selectedGroup !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectGroup('ALL')}
            className="text-xs font-bold text-purple-800 hover:text-purple-950 underline cursor-pointer self-start sm:self-center shrink-0"
          >
            ดูตารางภาพรวมทุกกลุ่ม
          </button>
        )}
      </div>

      {/* Detailed Student Cumulative Attendance Table with Editable Remarks */}
      <div className="border border-slate-300 rounded-2xl overflow-x-auto bg-white shadow-xs print:overflow-visible print:border-none print:rounded-none print:shadow-none">
        <table className="w-full border-collapse text-left text-xs print:text-[9px] attendance-summary-print-table">
          <thead className="bg-slate-100 text-slate-800 font-bold print:bg-white print:text-black">
            <tr className="border-b border-slate-300 print:border-black text-center divide-x divide-slate-200 print:divide-black">
              <th className="px-2 py-2 w-16">ที่ / รหัส</th>
              <th className="px-2.5 py-2 text-left min-w-[165px]">ชื่อ ฉายา / นามสกุล</th>
              <th className="px-1.5 py-2 w-14 text-emerald-800 print:text-black">มา</th>
              <th className="px-1.5 py-2 w-14 text-amber-800 print:text-black">สาย</th>
              <th className="px-1.5 py-2 w-14 text-blue-800 print:text-black">ป่วย</th>
              <th className="px-1.5 py-2 w-14 text-rose-800 print:text-black">ขาด</th>
              <th className="px-2 py-2 w-36">รวมเข้าปฏิบัติ</th>
              <th className="px-2 py-2 w-28">สถานะ</th>
              <th className="px-2.5 py-2 text-left min-w-[200px]">
                หมายเหตุ (แก้ไขเพิ่มเติมได้)
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 print:divide-black">
            {displayedStudents.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                  ไม่พบรายชื่อผู้ปฏิบัติตามตัวกรองที่เลือก
                </td>
              </tr>
            ) : (
              displayedStudents.map((row, idx) => {
                const remarkVal = getStudentRemarkValue(row.regId, row.remarks);
                const isDirty =
                  remarkVal.trim() !== getBaseStudentRemark(row.regId, row.remarks).trim();
                return (
                  <tr
                    key={row.regId}
                    className={`divide-x divide-slate-200 print:divide-black ${
                      row.status === 'PASS'
                        ? 'hover:bg-emerald-50/35'
                        : row.status === 'NOT_PASS'
                        ? 'bg-rose-50/20 hover:bg-rose-50/45 print:bg-white'
                        : 'hover:bg-purple-50/35'
                    }`}
                  >
                    <td className="px-2 py-1.5 text-center font-mono font-bold text-slate-700 print:text-black">
                      {row.groupSpecificCode || row.studentCode || fmt(idx + 1)}
                    </td>
                    <td className="px-2.5 py-1.5 font-bold text-slate-900 print:text-black leading-tight">
                      <div>{row.studentName}</div>
                      <div className="text-[10px] font-normal text-slate-500 print:text-black flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono">{row.studentCode}</span>
                        {selectedGroup === 'ALL' && row.groupNumber && (
                          <span>• กลุ่ม {fmt(row.groupNumber)}</span>
                        )}
                        {row.yearLevel && <span>• ปี {fmt(row.yearLevel)}</span>}
                      </div>
                    </td>
                    <td className="px-1.5 py-1.5 text-center font-mono font-bold text-emerald-700 print:text-black">
                      {row.isGroupNotUsingSystem ? '—' : fmt(row.presentCount)}
                    </td>
                    <td className="px-1.5 py-1.5 text-center font-mono font-bold text-amber-700 print:text-black">
                      {row.isGroupNotUsingSystem ? '—' : fmt(row.lateCount)}
                    </td>
                    <td className="px-1.5 py-1.5 text-center font-mono font-bold text-blue-700 print:text-black">
                      {row.isGroupNotUsingSystem ? '—' : fmt(row.sickCount)}
                    </td>
                    <td className="px-1.5 py-1.5 text-center font-mono font-bold text-rose-700 print:text-black">
                      {row.isGroupNotUsingSystem ? '—' : fmt(row.absentCount)}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      {row.isGroupNotUsingSystem ? (
                        <span className="text-[11px] text-indigo-700 font-semibold print:text-black">
                          ไม่มีข้อมูลในระบบ
                        </span>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="font-mono font-extrabold text-[11px] text-slate-900 print:text-black">
                            {fmt(row.attendedPeriods)}/{fmt(row.effectiveTotalPeriods)} รอบ (
                            {fmt(row.attendancePercent)}%)
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden print:hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.status === 'PASS'
                                  ? 'bg-emerald-500'
                                  : row.status === 'NOT_PASS'
                                  ? 'bg-rose-500'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.min(100, row.attendancePercent)}%` }}
                            />
                          </div>
                          <div className="text-[9.5px] text-slate-500 print:text-black">
                            ครบ {fmt(criteria.periodsPerDay)} รอบ: {fmt(row.fullDaysCompleted)} วัน
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-center">{renderStatusBadge(row.status)}</td>
                    <td className="px-2 py-1 align-middle">
                      <input
                        type="text"
                        value={remarkVal}
                        onChange={(e) =>
                          setEditedStudentRemarks((prev) => ({
                            ...prev,
                            [row.regId]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && totalDirtyCount > 0) {
                            e.preventDefault();
                            void handleSaveAllRemarks();
                          }
                        }}
                        placeholder="พิมพ์หมายเหตุเพิ่มเติม..."
                        className={`print:hidden w-full px-2 py-1 rounded-lg border text-[11px] outline-none transition ${
                          isDirty
                            ? 'border-amber-400 bg-amber-50/70 ring-1 ring-amber-300 font-semibold text-slate-900'
                            : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-purple-500 text-slate-800'
                        }`}
                      />
                      <div className="hidden print:block text-[8.5px] text-black break-words">
                        {remarkVal || '—'}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Floating Save Reminder if unsaved remarks exist */}
      {totalDirtyCount > 0 && (
        <div className="print:hidden sticky bottom-2 z-20 flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-purple-900 text-white shadow-xl border border-purple-400/50 text-xs animate-in fade-in slide-in-from-bottom-2">
          <span className="font-bold">
            ✏️ มีหมายเหตุที่แก้ไขไว้ยังไม่ได้บันทึก {totalDirtyCount} รายการ
          </span>
          <button
            type="button"
            onClick={handleSaveAllRemarks}
            disabled={isSavingRemarks}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer transition shadow-sm"
          >
            {isSavingRemarks ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>บันทึกหมายเหตุทั้งหมด</span>
          </button>
        </div>
      )}
    </div>
  );
};
