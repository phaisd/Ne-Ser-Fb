'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  UserCheck,
  Plus,
  Search,
  Repeat,
  GraduationCap,
  Users,
  AlertTriangle,
  FileSpreadsheet,
  Edit3,
  Trash2,
  Power,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Archive,
} from 'lucide-react';
import type {
  AdvisorAssignment,
  AdvisorAssignmentMode,
  InstructorAccount,
  Student,
} from '@/types';
import {
  ADVISOR_MODE_META,
  ADVISOR_ROLE_LABELS,
  DEGREE_CATEGORY_OPTIONS,
  STANDARD_MAJOR_OPTIONS,
} from '@/lib/advisor';
import { downloadXlsx } from '@/lib/utils';
import { confirmDialog } from '@/lib/confirm';
import { AdvisorAssignmentModal } from './AdvisorAssignmentModal';

interface EnrichedAssignment extends AdvisorAssignment {
  effectiveStudentCount?: number;
  inactiveStudentCount?: number;
}

interface AdvisorStatsResponse {
  totalActiveStudents: number;
  assignedActiveStudents: number;
  unassignedActiveStudentsCount: number;
  unassignedStudents: Array<{
    studentCode: string;
    fullName: string;
    degree?: string;
    major?: string;
    yearLevel?: number;
    programType?: string;
  }>;
  activeAssignmentsCount: number;
  fixedYearCount: number;
  cohortCount: number;
  individualCount: number;
  advisorLoad: Array<{ advisorId: string; name: string; studentCount: number }>;
}

interface AdminAdvisorsTabProps {
  instructors: InstructorAccount[];
  students: Student[];
  isSuperAdmin: boolean;
  setActionSuccess: (msg: string | null) => void;
}

export function AdminAdvisorsTab({
  instructors,
  students,
  isSuperAdmin,
  setActionSuccess,
}: AdminAdvisorsTabProps) {
  const [assignments, setAssignments] = useState<EnrichedAssignment[]>([]);
  const [stats, setStats] = useState<AdvisorStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'ALL' | AdvisorAssignmentMode>('ALL');
  const [showInactive, setShowInactive] = useState(false);
  const [showUnassignedPanel, setShowUnassignedPanel] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<AdvisorAssignment | null>(null);
  const [prefillStudentCode, setPrefillStudentCode] = useState<string | undefined>(undefined);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/advisors/assignments?includeStats=true');
      const data = await res.json();
      if (data.success) {
        setAssignments(Array.isArray(data.data) ? data.data : []);
        setStats(data.stats || null);
      }
    } catch {
      // ignore network error gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const instructorNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const inst of instructors) {
      map.set(inst.id, inst.name);
    }
    return map;
  }, [instructors]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (!showInactive && !a.isActive) return false;
      if (modeFilter !== 'ALL' && a.mode !== modeFilter) return false;
      if (!q) return true;
      const advNames = (a.advisorIds || [])
        .map((id, i) => instructorNameMap.get(id) || a.advisorNamesSnapshot?.[i] || id)
        .join(' ')
        .toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        advNames.includes(q) ||
        (a.orderNumber || '').toLowerCase().includes(q) ||
        (a.criteria?.studentCode || '').toLowerCase().includes(q)
      );
    });
  }, [assignments, showInactive, modeFilter, search, instructorNameMap]);

  const handleToggleActive = async (item: EnrichedAssignment) => {
    const nextState = !item.isActive;
    const res = await fetch('/api/advisors/assignments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, isActive: nextState }),
    });
    const data = await res.json();
    if (data.success) {
      setActionSuccess(
        nextState
          ? `เปิดใช้งานรายการ "${item.title}" แล้ว`
          : `ปิดใช้งาน/เก็บเข้าคลังประวัติรายการ "${item.title}" แล้ว`
      );
      loadAssignments();
    }
  };

  const handleDelete = async (item: EnrichedAssignment) => {
    const ok = await confirmDialog({
      title: 'ยืนยันการลบรายการแต่งตั้งอาจารย์ที่ปรึกษา',
      message: `ต้องการลบ "${item.title}" ออกจากระบบถาวรหรือไม่? (หากต้องการเก็บไว้ดูประวัติ แนะนำให้กดปุ่ม "ปิดใช้งาน" แทน)`,
      confirmLabel: 'ลบถาวร',
      variant: 'danger',
    });
    if (!ok) return;

    const res = await fetch(`/api/advisors/assignments?id=${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (data.success) {
      setActionSuccess(data.message || 'ลบรายการเรียบร้อยแล้ว');
      loadAssignments();
    }
  };

  const handleExportExcel = () => {
    const rows = assignments.map((a, idx) => {
      const advNames = (a.advisorIds || [])
        .map((id, i) => instructorNameMap.get(id) || a.advisorNamesSnapshot?.[i] || id)
        .join(', ');
      return [
        idx + 1,
        a.title,
        ADVISOR_MODE_META[a.mode]?.shortLabel || a.mode,
        ADVISOR_ROLE_LABELS[a.roleType] || a.roleType,
        advNames,
        a.effectiveStudentCount ?? 0,
        a.orderNumber || '-',
        a.effectiveFromYear || '-',
        a.isActive ? 'ใช้งานอยู่' : 'ปิดใช้งาน/จบแล้ว',
      ];
    });

    const loadRows = (stats?.advisorLoad || []).map((l, idx) => [
      idx + 1,
      l.name,
      l.studentCount,
    ]);

    downloadXlsx(
      `advisor-assignments-${new Date().toISOString().slice(0, 10)}.xlsx`,
      [
        {
          name: 'การแต่งตั้งอาจารย์ที่ปรึกษา',
          title: 'รายงานการแต่งตั้งอาจารย์ที่ปรึกษานิสิต คณะพุทธศาสตร์',
          headers: [
            'ลำดับ',
            'ชื่อกลุ่ม/รายการ',
            'รูปแบบการดูแล',
            'บทบาท',
            'อาจารย์ที่ปรึกษา',
            'จำนวนนิสิต (ปัจจุบัน)',
            'เลขที่คำสั่ง',
            'ปีการศึกษาเริ่มต้น',
            'สถานะ',
          ],
          rows,
        },
        {
          name: 'สรุปภาระงานที่ปรึกษา',
          title: 'สรุปจำนวนนิสิตในความดูแลแยกตามอาจารย์',
          headers: ['ลำดับ', 'ชื่ออาจารย์ที่ปรึกษา', 'จำนวนนิสิตที่ดูแล (รูป/คน)'],
          rows: loadRows,
        },
      ]
    );
  };

  const describeCriteria = (a: AdvisorAssignment): string => {
    const c = a.criteria || {};
    if (a.mode === 'INDIVIDUAL') {
      return `นิสิตรหัส ${c.studentCode || '-'} (${a.overridePolicy === 'SUPPLEMENT' ? 'เสริมคู่ที่ปรึกษาหลัก' : 'แทนที่กลุ่ม/ชั้นปี'})`;
    }
    const deg =
      DEGREE_CATEGORY_OPTIONS.find((d) => d.value === (c.degreeCategory || 'ALL'))?.shortLabel ||
      'ทุกระดับ';
    const maj =
      !c.majorKey || c.majorKey === 'ALL'
        ? 'ทุกสาขา'
        : STANDARD_MAJOR_OPTIONS.find((m) => m.key === c.majorKey)?.label.split(' (')[0] ||
          c.majorLabel ||
          c.majorKey;
    const prog =
      c.programType === 'ENGLISH' ? 'ภาคอังกฤษ' : c.programType === 'THAI' ? 'ภาคไทย' : 'ทุกหลักสูตร';

    if (a.mode === 'FIXED_YEAR') {
      return `${deg} • ${maj} • ${prog} • ชั้นปีที่ ${c.yearLevel ?? '-'}`;
    }

    const parts: string[] = [];
    if (c.cohortCodePrefixes?.length) {
      parts.push(`รหัสรุ่น ${c.cohortCodePrefixes.join(', ')}`);
    }
    if (c.pinnedStudentCodes?.length) {
      parts.push(`ตรึงรายชื่อ ${c.pinnedStudentCodes.length} รูป/คน`);
    }
    return `${deg} • ${maj} • ${prog} • ${parts.join(' + ') || 'กลุ่มกำหนดเอง'}`;
  };

  const coveragePct =
    stats && stats.totalActiveStudents > 0
      ? Math.round((stats.assignedActiveStudents / stats.totalActiveStudents) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-orange-600" />
            ระบบแต่งตั้งและบริหารอาจารย์ที่ปรึกษานิสิต
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            รองรับทั้งอาจารย์ที่ปรึกษาประจำชั้นปี (หมุนเวียนทุกปี), ดูแลทั้งกลุ่ม/รุ่นจนจบหลักสูตร และรายบุคคล/วิทยานิพนธ์
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/advisor"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            เปิดหน้า /advisor
          </Link>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-700 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            ส่งออก Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAssignment(null);
              setPrefillStudentCode(undefined);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            แต่งตั้งอาจารย์ที่ปรึกษา
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500">ความครอบคลุมนิสิตที่กำลังศึกษา</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-600">{coveragePct}%</span>
            <span className="text-xs text-slate-500">
              ({stats?.assignedActiveStudents ?? 0} / {stats?.totalActiveStudents ?? 0})
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${coveragePct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowUnassignedPanel((v) => !v)}
          className={`text-left p-4 rounded-2xl border shadow-xs transition cursor-pointer ${
            (stats?.unassignedActiveStudentsCount ?? 0) > 0
              ? 'bg-amber-50/80 border-amber-200 hover:bg-amber-50'
              : 'bg-white border-slate-200/80'
          }`}
        >
          <div className="text-[11px] font-bold text-amber-800 flex items-center justify-between">
            <span>นิสิตที่ยังไม่มีอาจารย์ที่ปรึกษา</span>
            {showUnassignedPanel ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">
            {stats?.unassignedActiveStudentsCount ?? 0}
            <span className="text-xs font-medium ml-1">รูป/คน</span>
          </div>
          <div className="text-[10px] text-amber-700/80 mt-1">
            คลิกเพื่อดูรายชื่อและมอบหมายทันที
          </div>
        </button>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500">กฎที่เปิดใช้งานแยกตามรูปแบบ</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
              ประจำชั้นปี: {stats?.fixedYearCount ?? 0}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              ตามรุ่นจนจบ: {stats?.cohortCount ?? 0}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200">
              รายบุคคล: {stats?.individualCount ?? 0}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500">อาจารย์ที่ปรึกษาที่ปฏิบัติหน้าที่</div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-600">
            {stats?.advisorLoad?.length ?? 0}
            <span className="text-xs font-medium text-slate-500 ml-1">รูป/ท่าน</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            เฉลี่ย{' '}
            {stats?.advisorLoad?.length
              ? Math.round((stats.assignedActiveStudents || 0) / stats.advisorLoad.length)
              : 0}{' '}
            นิสิต / อาจารย์
          </div>
        </div>
      </div>

      {/* Collapsible Unassigned Students Alert Panel */}
      {showUnassignedPanel && stats && stats.unassignedStudents.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              รายชื่อนิสิตที่กำลังศึกษาแต่ยังไม่มีอาจารย์ที่ปรึกษา ({stats.unassignedStudents.length} รูป/คน)
            </div>
            <button
              type="button"
              onClick={() => setShowUnassignedPanel(false)}
              className="text-xs font-bold text-amber-700 hover:underline cursor-pointer"
            >
              ซ่อนรายการ
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
            {stats.unassignedStudents.slice(0, 60).map((stu) => (
              <div
                key={stu.studentCode}
                className="bg-white rounded-xl p-2.5 border border-amber-200/80 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-orange-600 text-[11px]">
                    {stu.studentCode}
                  </div>
                  <div className="font-bold text-slate-800 truncate">{stu.fullName}</div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {stu.major || '-'} • ปี {stu.yearLevel || '-'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignment(null);
                    setPrefillStudentCode(stu.studentCode);
                    setIsModalOpen(true);
                  }}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[10px] cursor-pointer"
                >
                  + มอบหมาย
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อกลุ่ม, ชื่ออาจารย์, เลขที่คำสั่ง หรือรหัสนิสิต..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'ทั้งหมด' },
              { id: 'FIXED_YEAR', label: '🔁 ประจำชั้นปี' },
              { id: 'COHORT_UNTIL_GRAD', label: '🎓 ตามรุ่นจนจบ' },
              { id: 'INDIVIDUAL', label: '👤 รายบุคคล' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                modeFilter === tab.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-slate-300"
            />
            แสดงที่ปิดใช้งาน/ประวัติ
          </label>

          <button
            type="button"
            onClick={loadAssignments}
            title="รีเฟรชข้อมูล"
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Layout: Assignments List + Advisor Load Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-3">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              กำลังโหลดข้อมูลการแต่งตั้งอาจารย์ที่ปรึกษา...
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
              <UserCheck className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">
                ยังไม่มีรายการแต่งตั้งอาจารย์ที่ปรึกษาในเงื่อนไขนี้
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                กดปุ่ม &ldquo;แต่งตั้งอาจารย์ที่ปรึกษา&rdquo; เพื่อกำหนดอาจารย์ประจำชั้นปี (เช่น ปี 1 ทุกปี), อาจารย์ดูแลตามรุ่นจนจบ (เช่น รุ่น 68) หรืออาจารย์ที่ปรึกษารายบุคคล
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingAssignment(null);
                  setPrefillStudentCode(undefined);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                เริ่มแต่งตั้งอาจารย์ที่ปรึกษากลุ่มแรก
              </button>
            </div>
          ) : (
            filteredAssignments.map((item) => {
              const meta = ADVISOR_MODE_META[item.mode];
              const advNames = (item.advisorIds || []).map(
                (id, idx) => instructorNameMap.get(id) || item.advisorNamesSnapshot?.[idx] || id
              );
              const cohortFinished =
                item.isActive &&
                item.mode === 'COHORT_UNTIL_GRAD' &&
                (item.effectiveStudentCount ?? 0) === 0 &&
                (item.inactiveStudentCount ?? 0) > 0;

              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-2xl border p-4 shadow-xs space-y-3 transition ${
                    item.isActive ? 'border-slate-200/90' : 'border-slate-200 bg-slate-50/70 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${meta.badgeClass}`}
                        >
                          {item.mode === 'FIXED_YEAR' ? (
                            <Repeat className="w-3 h-3" />
                          ) : item.mode === 'COHORT_UNTIL_GRAD' ? (
                            <GraduationCap className="w-3 h-3" />
                          ) : (
                            <UserCheck className="w-3 h-3" />
                          )}
                          {meta.shortLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          {ADVISOR_ROLE_LABELS[item.roleType]}
                        </span>
                        {!item.isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                            ปิดใช้งาน / ประวัติ
                          </span>
                        )}
                        {cohortFinished && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            รุ่นนี้สำเร็จการศึกษาครบแล้ว (เก็บประวัติได้)
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600">{describeCriteria(item)}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2.5 py-1 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 text-xs font-extrabold">
                        <Users className="w-3.5 h-3.5 inline mr-1" />
                        {item.effectiveStudentCount ?? 0} รูป/คน
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAssignment(item);
                          setPrefillStudentCode(undefined);
                          setIsModalOpen(true);
                        }}
                        title="แก้ไข"
                        className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        title={item.isActive ? 'ปิดใช้งาน / เก็บเข้าประวัติ' : 'เปิดใช้งานอีกครั้ง'}
                        className="p-2 rounded-xl border border-slate-200 hover:bg-amber-50 text-amber-700 cursor-pointer"
                      >
                        {cohortFinished ? (
                          <Archive className="w-3.5 h-3.5" />
                        ) : (
                          <Power className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="ลบถาวร"
                          className="p-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-400 font-semibold">อาจารย์:</span>
                      {advNames.map((name, i) => (
                        <span
                          key={`${item.id}-adv-${i}`}
                          className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 font-bold text-[11px] border border-indigo-100"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      {item.orderNumber && <span>📄 {item.orderNumber}</span>}
                      {item.effectiveFromYear && <span>ปี {item.effectiveFromYear}</span>}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Advisor Load Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs h-fit space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
              สัดส่วนนิสิตในความดูแลรายอาจารย์
            </h3>
            <span className="text-[10px] font-bold text-slate-400">
              {stats?.advisorLoad?.length ?? 0} รูป/ท่าน
            </span>
          </div>

          {!stats?.advisorLoad?.length ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              ยังไม่มีข้อมูลภาระงานอาจารย์ที่ปรึกษา
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {stats.advisorLoad.map((row) => {
                const maxCount = Math.max(1, stats.advisorLoad[0]?.studentCount || 1);
                const pct = Math.round((row.studentCount / maxCount) * 100);
                return (
                  <div key={row.advisorId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <Link
                        href={`/advisor?instructorId=${encodeURIComponent(row.advisorId)}`}
                        className="font-bold text-slate-700 hover:text-orange-600 truncate pr-2"
                        title="คลิกเพื่อดูแดชบอร์ดนิสิตในความดูแลของอาจารย์ท่านนี้"
                      >
                        {row.name}
                      </Link>
                      <span className="font-mono font-extrabold text-orange-600 shrink-0">
                        {row.studentCount}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-400 to-amber-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      <AdvisorAssignmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingAssignment={editingAssignment}
        prefillStudentCode={prefillStudentCode}
        instructors={instructors}
        students={students}
        onSaved={(msg) => {
          setActionSuccess(msg);
          loadAssignments();
        }}
      />
    </div>
  );
}
