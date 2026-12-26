'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  UserCheck,
  Users,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  FileSpreadsheet,
  Printer,
  Search,
  Clock,
  Plus,
  Repeat,
  GraduationCap,
  RefreshCw,
  Edit3,
  Trash2,
  Briefcase,
  Settings2,
  Lock,
  Eye,
  Shield,
  Loader2,
  CalendarClock,
} from 'lucide-react';
import type {
  AdviseeOverviewItem,
  AdvisingAppointmentRequest,
  AdvisingLogEntry,
  AdvisorAssignment,
  AuthUser,
  SystemSettings,
} from '@/types';
import { getAuthUser, isAdminOrOfficer, saveAuthSession } from '@/lib/auth-client';
import { ADVISOR_MODE_META, ADVISOR_ROLE_LABELS, formatThaiBuddhistDate } from '@/lib/advisor';
import { downloadXlsx } from '@/lib/utils';
import { confirmDialog } from '@/lib/confirm';
import {
  AdviseeDetailDrawer,
  ADVISING_CATEGORY_LABELS,
  ADVISING_STATUS_META,
} from '@/components/advisor/AdviseeDetailDrawer';
import { AdvisingLogModal } from '@/components/advisor/AdvisingLogModal';
import { AdvisorOfficeHoursModal } from '@/components/advisor/AdvisorOfficeHoursModal';
import {
  AdvisorOfficialFormsModal,
  type OfficialAdvisorFormType,
} from '@/components/advisor/AdvisorOfficialFormsModal';

interface AdvisorProfileData {
  id: string;
  name: string;
  nameEn?: string;
  ecclesiasticalTitle?: string;
  department?: string;
  email: string;
  phoneNumber?: string;
  advisorOfficeHours: string;
  advisorContactNote: string;
  showPhoneToAdvisees: boolean;
}

interface AdvisorSummaryStats {
  totalAdvisees: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  openFollowUps: number;
  totalLogsCount: number;
}

type AdvisorPageTab = 'ADVISEES' | 'APPOINTMENTS' | 'LOGS' | 'QA_REPORT';

function AdvisorDashboardContent() {
  const searchParams = useSearchParams();
  const requestedInstructorId = searchParams.get('instructorId');

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [instructor, setInstructor] = useState<AdvisorProfileData | null>(null);
  const [assignments, setAssignments] = useState<AdvisorAssignment[]>([]);
  const [advisees, setAdvisees] = useState<AdviseeOverviewItem[]>([]);
  const [summary, setSummary] = useState<AdvisorSummaryStats>({
    totalAdvisees: 0,
    criticalCount: 0,
    warningCount: 0,
    infoCount: 0,
    openFollowUps: 0,
    totalLogsCount: 0,
  });
  const [logs, setLogs] = useState<AdvisingLogEntry[]>([]);
  const [appointments, setAppointments] = useState<AdvisingAppointmentRequest[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, { location: string; reply: string }>>({});
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // UI Filters
  const [activeTab, setActiveTab] = useState<AdvisorPageTab>('ADVISEES');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING' | 'VISA' | 'ATTENDANCE'>('ALL');
  const [search, setSearch] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [logStatusFilter, setLogStatusFilter] = useState<string>('ALL');

  // Selection for group advising
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());

  // Modals & Drawer
  const [drawerItem, setDrawerItem] = useState<AdviseeOverviewItem | null>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<AdvisingLogEntry | null>(null);
  const [logTargetAdvisees, setLogTargetAdvisees] = useState<AdviseeOverviewItem[]>([]);
  const [isOfficeHoursOpen, setIsOfficeHoursOpen] = useState(false);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [a4ModalState, setA4ModalState] = useState<{
    isOpen: boolean;
    formType: OfficialAdvisorFormType;
    studentCode?: string;
  }>({ isOpen: false, formType: 'SEMESTER_QA' });

  // Auth resolve
  useEffect(() => {
    const localUser = getAuthUser();
    if (localUser) {
      setCurrentUser(localUser);
      setAuthChecked(true);
    }
    fetch('/api/auth')
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated && d.user) {
          setCurrentUser(d.user);
          saveAuthSession(d.user, true);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  const isStaffOrInstructor = useMemo(() => {
    if (!currentUser) return false;
    if (isAdminOrOfficer(currentUser)) return true;
    const role = String(currentUser.role || '').toUpperCase();
    return role === 'INSTRUCTOR' || role === 'VIPASSANA_MASTER';
  }, [currentUser]);

  const loadAdvisorData = useCallback(async () => {
    if (!isStaffOrInstructor) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (requestedInstructorId) qs.set('instructorId', requestedInstructorId);
      if (includeInactive) qs.set('includeInactive', 'true');

      const [advRes, logsRes, apptRes, settingsRes] = await Promise.all([
        fetch(`/api/advisors/my-advisees?${qs.toString()}`).then((r) => r.json()),
        fetch('/api/advisors/logs').then((r) => r.json()),
        fetch(
          `/api/advisors/appointments${requestedInstructorId ? `?advisorId=${encodeURIComponent(requestedInstructorId)}` : ''}`
        )
          .then((r) => r.json())
          .catch(() => null),
        fetch('/api/system-settings').then((r) => r.json()).catch(() => null),
      ]);

      if (advRes.success) {
        setInstructor(advRes.instructor || null);
        setAssignments(Array.isArray(advRes.assignments) ? advRes.assignments : []);
        setAdvisees(Array.isArray(advRes.advisees) ? advRes.advisees : []);
        if (advRes.summary) setSummary(advRes.summary);
      }
      if (logsRes.success && Array.isArray(logsRes.data)) {
        setLogs(logsRes.data);
      }
      if (apptRes?.success && Array.isArray(apptRes.data)) {
        setAppointments(apptRes.data);
      }
      if (settingsRes?.success && settingsRes.data) {
        setSystemSettings(settingsRes.data);
      }
    } catch {
      // ignore gracefully
    } finally {
      setLoading(false);
    }
  }, [isStaffOrInstructor, requestedInstructorId, includeInactive]);

  useEffect(() => {
    if (authChecked && isStaffOrInstructor) {
      loadAdvisorData();
    } else if (authChecked) {
      setLoading(false);
    }
  }, [authChecked, isStaffOrInstructor, loadAdvisorData]);

  const filteredAdvisees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return advisees.filter((item) => {
      if (selectedAssignmentId !== 'ALL' && item.assignmentId !== selectedAssignmentId) {
        return false;
      }
      if (riskFilter === 'CRITICAL' && item.highestSeverity !== 'CRITICAL') return false;
      if (
        riskFilter === 'WARNING' &&
        item.highestSeverity !== 'CRITICAL' &&
        item.highestSeverity !== 'WARNING'
      ) {
        return false;
      }
      if (
        riskFilter === 'VISA' &&
        !item.warnings.some((w) => w.code.startsWith('VISA') || w.code.startsWith('PASSPORT'))
      ) {
        return false;
      }
      if (
        riskFilter === 'ATTENDANCE' &&
        !item.warnings.some((w) => w.code.startsWith('ATTENDANCE'))
      ) {
        return false;
      }
      if (!q) return true;
      const s = item.student;
      return (
        s.studentCode?.toLowerCase().includes(q) ||
        s.fullName?.toLowerCase().includes(q) ||
        s.firstName?.toLowerCase().includes(q) ||
        s.lastName?.toLowerCase().includes(q) ||
        s.major?.toLowerCase().includes(q) ||
        s.nationality?.toLowerCase().includes(q)
      );
    });
  }, [advisees, selectedAssignmentId, riskFilter, search]);

  const ownAdviseeCodeSet = useMemo(
    () => new Set(advisees.map((a) => String(a.student.studentCode || '').trim().toLowerCase())),
    [advisees]
  );

  const visibleLogs = useMemo(() => {
    return logs.filter((l) => {
      const matchesOwn =
        (instructor && l.advisorId === instructor.id) ||
        ownAdviseeCodeSet.has(String(l.studentCode || '').trim().toLowerCase());
      if (!matchesOwn) return false;
      if (logStatusFilter !== 'ALL' && l.status !== logStatusFilter) return false;
      return true;
    });
  }, [logs, instructor, ownAdviseeCodeSet, logStatusFilter]);

  // QA Report Aggregates
  const qaStats = useMemo(() => {
    const byCategory = new Map<string, number>();
    let resolvedCount = 0;
    let followUpCount = 0;
    const uniqueAdvisedStudents = new Set<string>();

    for (const log of visibleLogs) {
      byCategory.set(log.category, (byCategory.get(log.category) || 0) + 1);
      if (log.status === 'RESOLVED') resolvedCount++;
      if (log.status === 'FOLLOW_UP' || log.status === 'OPEN') followUpCount++;
      uniqueAdvisedStudents.add(log.studentCode);
    }

    const total = visibleLogs.length;
    const resolutionRate = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;
    const coverageRate =
      advisees.length > 0 ? Math.round((uniqueAdvisedStudents.size / advisees.length) * 100) : 0;

    return {
      total,
      resolvedCount,
      followUpCount,
      uniqueAdvisedCount: uniqueAdvisedStudents.size,
      resolutionRate,
      coverageRate,
      byCategory: Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [visibleLogs, advisees.length]);

  const toggleSelectCode = (code: string) => {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleQuickResolveLog = async (log: AdvisingLogEntry) => {
    const res = await fetch('/api/advisors/logs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: log.id, status: 'RESOLVED' }),
    });
    const data = await res.json();
    if (data.success) {
      setToastMsg('อัปเดตสถานะเป็น "ดำเนินการแล้ว" เรียบร้อย');
      loadAdvisorData();
    }
  };

  const handleDeleteLog = async (log: AdvisingLogEntry) => {
    const ok = await confirmDialog({
      title: 'ยืนยันการลบบันทึกการให้คำปรึกษา',
      message: `ต้องการลบบันทึกหัวข้อ "${log.topic}" ของ ${log.studentNameSnapshot} หรือไม่?`,
      confirmLabel: 'ลบบันทึก',
      variant: 'danger',
    });
    if (!ok) return;

    const res = await fetch(`/api/advisors/logs?id=${encodeURIComponent(log.id)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (data.success) {
      setToastMsg('ลบบันทึกการให้คำปรึกษาเรียบร้อยแล้ว');
      loadAdvisorData();
    }
  };

  const pendingAppointmentsCount = useMemo(
    () => appointments.filter((a) => a.status === 'PENDING').length,
    [appointments]
  );

  const handleUpdateAppointmentStatus = async (
    appt: AdvisingAppointmentRequest,
    nextStatus: AdvisingAppointmentRequest['status']
  ) => {
    const draft = replyDrafts[appt.id];
    const res = await fetch('/api/advisors/appointments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: appt.id,
        status: nextStatus,
        meetingLocationOrLink: draft?.location ?? appt.meetingLocationOrLink,
        advisorReply: draft?.reply ?? appt.advisorReply,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setToastMsg(data.message || 'อัปเดตสถานะการนัดหมายเรียบร้อยแล้ว');
      loadAdvisorData();
    }
  };

  const handleExportQaExcel = () => {
    const adviseeRows = advisees.map((item, idx) => [
      idx + 1,
      item.student.studentCode,
      item.student.fullName || `${item.student.firstName} ${item.student.lastName}`,
      item.student.degree || '-',
      item.student.major || '-',
      item.student.yearLevel || '-',
      item.assignmentTitle,
      ADVISOR_MODE_META[item.assignmentMode]?.shortLabel || item.assignmentMode,
      item.student.gpa || '-',
      item.warnings.map((w) => w.title).join('; ') || 'ปกติ',
      item.recentLogsCount,
    ]);

    const logRows = visibleLogs.map((l, idx) => [
      idx + 1,
      l.sessionDate,
      `${l.semester}/${l.academicYear}`,
      l.studentCode,
      l.studentNameSnapshot,
      ADVISING_CATEGORY_LABELS[l.category] || l.category,
      l.topic,
      l.visibility === 'ADVISOR_ONLY' ? '[บันทึกความลับอาจารย์]' : l.summary,
      ADVISING_STATUS_META[l.status]?.label || l.status,
    ]);

    downloadXlsx(
      `advisor-qa-report-${new Date().toISOString().slice(0, 10)}.xlsx`,
      [
        {
          name: 'นิสิตในที่ปรึกษา',
          title: `รายชื่อนิสิตในความดูแล — ${instructor?.name || ''}`,
          headers: [
            'ลำดับ',
            'รหัสนิสิต',
            'ชื่อ-นามสกุล',
            'ระดับ',
            'สาขาวิชา',
            'ชั้นปี',
            'กลุ่ม/คำสั่ง',
            'รูปแบบ',
            'GPA',
            'สัญญาณแจ้งเตือน',
            'จำนวนครั้งที่ปรึกษา',
          ],
          rows: adviseeRows,
        },
        {
          name: 'บันทึกการให้คำปรึกษา_QA',
          title: `รายงานสรุปการให้คำปรึกษา (QA) — ${instructor?.name || ''}`,
          headers: [
            'ลำดับ',
            'วันที่',
            'ภาค/ปี',
            'รหัสนิสิต',
            'ชื่อนิสิต',
            'ประเภทเรื่อง',
            'หัวข้อ',
            'สรุปผลการให้คำปรึกษา',
            'สถานะ',
          ],
          rows: logRows,
        },
      ]
    );
  };

  if (!authChecked) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500 text-sm gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
      </div>
    );
  }

  if (!isStaffOrInstructor) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
        <UserCheck className="w-12 h-12 text-orange-500 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">
          สงวนสิทธิ์เฉพาะอาจารย์ที่ปรึกษาและเจ้าหน้าที่
        </h1>
        <p className="text-xs text-slate-500">
          กรุณาเข้าสู่ระบบด้วยบัญชีอาจารย์เพื่อดูรายชื่อนิสิตในความดูแล สัญญาณแจ้งเตือน และบันทึกการให้คำปรึกษา
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-bold"
          >
            เข้าสู่ระบบอาจารย์
          </Link>
          <Link
            href="/students/profile"
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
          >
            หน้าโปรไฟล์นิสิต
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950 text-white rounded-3xl p-6 shadow-lg print:bg-white print:text-black print:border print:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-teal-200 print:hidden">
              <UserCheck className="w-3.5 h-3.5" />
              ระบบอาจารย์ที่ปรึกษานิสิต (Academic Advisor Portal)
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              {instructor?.name || currentUser?.name || 'อาจารย์ที่ปรึกษา'}
            </h1>
            <p className="text-xs text-slate-300 print:text-slate-600">
              {instructor?.ecclesiasticalTitle ? `${instructor.ecclesiasticalTitle} • ` : ''}
              {instructor?.department || 'คณะพุทธศาสตร์'}
              {instructor?.advisorOfficeHours
                ? ` • เวลาให้คำปรึกษา: ${instructor.advisorOfficeHours}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setA4ModalState({ isOpen: true, formType: 'SEMESTER_QA' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              พิมพ์แบบฟอร์ม A4 (บป.1–3)
            </button>
            <button
              type="button"
              onClick={() => setIsOfficeHoursOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              ตั้งค่า Office Hours
            </button>
            <Link
              href="/workload"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
            >
              <Briefcase className="w-3.5 h-3.5 text-sky-300" />
              ภาระงานสอน
            </Link>
            {isAdminOrOfficer(currentUser) && (
              <Link
                href="/admin?tab=ADVISORS"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm"
              >
                <Settings2 className="w-3.5 h-3.5" />
                จัดการแต่งตั้ง (Admin)
              </Link>
            )}
          </div>
        </div>

        {/* Assigned Group Badges */}
        {assignments.length > 0 && (
          <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setSelectedAssignmentId('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                selectedAssignmentId === 'ALL'
                  ? 'bg-white text-slate-900 border-white'
                  : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
              }`}
            >
              ทุกกลุ่มในความดูแล ({advisees.length})
            </button>
            {assignments.map((asgn) => {
              const cnt = advisees.filter((a) => a.assignmentId === asgn.id).length;
              const active = selectedAssignmentId === asgn.id;
              return (
                <button
                  key={asgn.id}
                  type="button"
                  onClick={() => setSelectedAssignmentId(asgn.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-white/10 text-slate-100 border-white/20 hover:bg-white/20'
                  }`}
                >
                  {asgn.mode === 'FIXED_YEAR' ? (
                    <Repeat className="w-3 h-3" />
                  ) : asgn.mode === 'COHORT_UNTIL_GRAD' ? (
                    <GraduationCap className="w-3 h-3" />
                  ) : (
                    <UserCheck className="w-3 h-3" />
                  )}
                  <span>{asgn.title}</span>
                  <span className="opacity-75">({cnt})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Toast */}
      {toastMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toastMsg}</span>
          </div>
          <button type="button" onClick={() => setToastMsg(null)} className="cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500">นิสิตในความดูแล</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {summary.totalAdvisees}
            <span className="text-xs font-medium text-slate-500 ml-1">รูป/คน</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTab('ADVISEES');
            setRiskFilter(riskFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL');
          }}
          className="text-left bg-rose-50/70 p-4 rounded-2xl border border-rose-200 hover:bg-rose-50 transition cursor-pointer"
        >
          <div className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" /> กลุ่มเสี่ยงวิกฤต
          </div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">{summary.criticalCount}</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('ADVISEES');
            setRiskFilter(riskFilter === 'WARNING' ? 'ALL' : 'WARNING');
          }}
          className="text-left bg-amber-50/70 p-4 rounded-2xl border border-amber-200 hover:bg-amber-50 transition cursor-pointer"
        >
          <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> กลุ่มเฝ้าระวัง
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{summary.warningCount}</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('LOGS');
            setLogStatusFilter('FOLLOW_UP');
          }}
          className="text-left bg-indigo-50/70 p-4 rounded-2xl border border-indigo-200 hover:bg-indigo-50 transition cursor-pointer"
        >
          <div className="text-[11px] font-bold text-indigo-800">เคสกำลังติดตาม</div>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1">{summary.openFollowUps}</div>
        </button>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500">บันทึกคำปรึกษาสะสม</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {summary.totalLogsCount}
            <span className="text-xs font-medium text-slate-500 ml-1">ครั้ง</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 print:hidden">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ADVISEES' as const, label: `นิสิตในที่ปรึกษา (${advisees.length})`, icon: Users, badge: 0 },
              {
                id: 'APPOINTMENTS' as const,
                label: `คำขอนัดพบ (${appointments.length})`,
                icon: CalendarClock,
                badge: pendingAppointmentsCount,
              },
              { id: 'LOGS' as const, label: `บันทึกการให้คำปรึกษา (${visibleLogs.length})`, icon: MessageSquare, badge: 0 },
              { id: 'QA_REPORT' as const, label: 'รายงานประกันคุณภาพ (QA)', icon: FileSpreadsheet, badge: 0 },
            ] as const
          ).map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === id
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {advisees.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEditingLog(null);
                const selectedList = advisees.filter((a) =>
                  selectedCodes.has(a.student.studentCode)
                );
                setLogTargetAdvisees(selectedList.length > 0 ? selectedList : advisees);
                setIsLogModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {selectedCodes.size > 0
                ? `บันทึกคำปรึกษาที่เลือก (${selectedCodes.size})`
                : 'บันทึกประชุมกลุ่ม / ให้คำปรึกษา'}
            </button>
          )}
          <button
            type="button"
            onClick={loadAdvisorData}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 cursor-pointer"
            title="รีเฟรชข้อมูล"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TAB 1: ADVISEES & EARLY WARNING */}
      {activeTab === 'ADVISEES' && (
        <div className="space-y-4">
          {/* Search & Risk Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 flex flex-col md:flex-row gap-3 items-center justify-between print:hidden">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารหัสนิสิต, ชื่อ, สาขา, สัญชาติ..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด' },
                  { id: 'CRITICAL', label: '🔴 วิกฤต' },
                  { id: 'WARNING', label: '🟠 เสี่ยงทั้งหมด' },
                  { id: 'ATTENDANCE', label: '📅 เวลาเรียน' },
                  { id: 'VISA', label: '🛂 วีซ่า/Passport' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRiskFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    riskFilter === f.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(e) => setIncludeInactive(e.target.checked)}
                />
                รวมที่จบแล้ว
              </label>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
              กำลังโหลดรายชื่อนิสิตในความดูแลและวิเคราะห์สัญญาณแจ้งเตือน...
            </div>
          ) : filteredAdvisees.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">
                {advisees.length === 0
                  ? 'ยังไม่มีนิสิตในความดูแลที่ถูกมอบหมายให้ท่านในขณะนี้'
                  : 'ไม่พบนิสิตที่ตรงกับเงื่อนไขการกรอง'}
              </div>
              {advisees.length === 0 && isAdminOrOfficer(currentUser) && (
                <Link
                  href="/admin?tab=ADVISORS"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold mt-2"
                >
                  ไปที่หน้าแต่งตั้งอาจารย์ที่ปรึกษา (/admin)
                </Link>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-3 text-left w-10">
                        <input
                          type="checkbox"
                          checked={
                            filteredAdvisees.length > 0 &&
                            filteredAdvisees.every((a) => selectedCodes.has(a.student.studentCode))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCodes(
                                new Set(filteredAdvisees.map((a) => a.student.studentCode))
                              );
                            } else {
                              setSelectedCodes(new Set());
                            }
                          }}
                        />
                      </th>
                      <th className="px-3 py-3 text-left">นิสิต</th>
                      <th className="px-3 py-3 text-left">กลุ่ม / รูปแบบ</th>
                      <th className="px-3 py-3 text-left">สัญญาณแจ้งเตือน (Early Warning)</th>
                      <th className="px-3 py-3 text-center">คำปรึกษา</th>
                      <th className="px-3 py-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAdvisees.map((item) => {
                      const s = item.student;
                      const fullName =
                        s.fullName || `${s.title || ''} ${s.firstName} ${s.lastName}`.trim();
                      const modeMeta = ADVISOR_MODE_META[item.assignmentMode];
                      return (
                        <tr
                          key={s.studentCode}
                          className={`hover:bg-slate-50/80 transition ${
                            item.highestSeverity === 'CRITICAL'
                              ? 'bg-rose-50/30'
                              : item.highestSeverity === 'WARNING'
                              ? 'bg-amber-50/20'
                              : ''
                          }`}
                        >
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              checked={selectedCodes.has(s.studentCode)}
                              onChange={() => toggleSelectCode(s.studentCode)}
                            />
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setDrawerItem(item)}
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-mono text-[11px] font-bold text-orange-600">
                                {s.studentCode}
                              </div>
                              <div className="font-bold text-slate-900 group-hover:text-orange-600">
                                {fullName}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {s.major || '-'} • ปี {s.yearLevel || '-'}
                                {s.gpa ? ` • GPA ${s.gpa}` : ''}
                              </div>
                            </button>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${modeMeta.badgeClass}`}
                            >
                              {modeMeta.shortLabel}
                            </span>
                            <div className="text-[10px] text-slate-500 mt-0.5 max-w-[180px] truncate">
                              {ADVISOR_ROLE_LABELS[item.roleType]}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            {item.warnings.length === 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                <CheckCircle2 className="w-3 h-3" /> ปกติ
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {item.warnings.slice(0, 3).map((w, idx) => (
                                  <span
                                    key={`${w.code}-${idx}`}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                      w.severity === 'CRITICAL'
                                        ? 'bg-rose-100 text-rose-800 border-rose-200'
                                        : w.severity === 'WARNING'
                                        ? 'bg-amber-100 text-amber-900 border-amber-200'
                                        : 'bg-sky-100 text-sky-800 border-sky-200'
                                    }`}
                                    title={w.detail}
                                  >
                                    {w.title}
                                  </span>
                                ))}
                                {item.warnings.length > 3 && (
                                  <span className="text-[10px] font-bold text-slate-500">
                                    +{item.warnings.length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <div className="font-bold text-slate-800">{item.recentLogsCount} ครั้ง</div>
                            {item.openFollowUpsCount > 0 && (
                              <div className="text-[10px] font-bold text-amber-700">
                                ติดตาม {item.openFollowUpsCount}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDrawerItem(item)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                              >
                                แฟ้ม 360°
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLog(null);
                                  setLogTargetAdvisees([item]);
                                  setIsLogModalOpen(true);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-200 text-[11px] font-bold text-orange-700 cursor-pointer"
                              >
                                + บันทึก
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1.5: STUDENT APPOINTMENT REQUESTS */}
      {activeTab === 'APPOINTMENTS' && (
        <div className="space-y-3">
          {appointments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <CalendarClock className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">
                ยังไม่มีคำขอนัดหมายเข้าพบจากนิสิตในขณะนี้
              </div>
              <p className="text-xs text-slate-500">
                เมื่อนิสิตกดปุ่ม &ldquo;ขอนัดเข้าพบอาจารย์&rdquo; ในหน้าโปรไฟล์นิสิต (/students/profile) รายการจะปรากฏที่นี่ทันที
              </p>
            </div>
          ) : (
            appointments.map((appt) => {
              const draft = replyDrafts[appt.id] || {
                location: appt.meetingLocationOrLink || '',
                reply: appt.advisorReply || '',
              };
              const matchedAdvisee = advisees.find((a) => a.student.studentCode === appt.studentCode);
              return (
                <div
                  key={appt.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-orange-600">{appt.studentCode}</span>
                        <span className="font-extrabold text-slate-900 text-sm">{appt.studentName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            appt.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : appt.status === 'CONFIRMED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : appt.status === 'COMPLETED'
                              ? 'bg-slate-100 text-slate-700 border-slate-200'
                              : appt.status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-sky-50 text-sky-700 border-sky-200'
                          }`}
                        >
                          {appt.status === 'PENDING'
                            ? 'รอยืนยันนัดหมาย'
                            : appt.status === 'CONFIRMED'
                            ? 'ยืนยันนัดแล้ว'
                            : appt.status === 'RESCHEDULED'
                            ? 'ขอเลื่อนเวลา'
                            : appt.status === 'COMPLETED'
                            ? 'เข้าพบแล้ว'
                            : 'ยกเลิกแล้ว'}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        📅 <strong>{formatThaiBuddhistDate(appt.preferredDate)}</strong> เวลา{' '}
                        <strong>{appt.preferredTimeSlot}</strong> •{' '}
                        {appt.channel === 'ONLINE' ? 'ออนไลน์ (Zoom/Meet)' : 'เข้าพบโดยตรง'} •{' '}
                        {ADVISING_CATEGORY_LABELS[appt.category] || appt.category}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-700">
                    {appt.message}
                  </div>

                  {(appt.status === 'PENDING' || appt.status === 'CONFIRMED' || appt.status === 'RESCHEDULED') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <input
                        type="text"
                        value={draft.location}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [appt.id]: { ...draft, location: e.target.value },
                          }))
                        }
                        placeholder="ห้องพักอาจารย์ / ลิงก์ Zoom / Google Meet..."
                        className="px-3 py-2 rounded-xl border border-slate-200"
                      />
                      <input
                        type="text"
                        value={draft.reply}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [appt.id]: { ...draft, reply: e.target.value },
                          }))
                        }
                        placeholder="ข้อความตอบกลับนิสิต (เช่น ยินดีครับ นำใบเกรดมาด้วย)..."
                        className="px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {appt.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUpdateAppointmentStatus(appt, 'CONFIRMED')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          ✓ ยืนยันนัดหมาย
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateAppointmentStatus(appt, 'RESCHEDULED')}
                          className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 font-bold cursor-pointer"
                        >
                          ขอเลื่อนวัน-เวลา
                        </button>
                      </>
                    )}
                    {(appt.status === 'CONFIRMED' || appt.status === 'PENDING') && matchedAdvisee && (
                      <button
                        type="button"
                        onClick={async () => {
                          await handleUpdateAppointmentStatus(appt, 'COMPLETED');
                          setEditingLog(null);
                          setLogTargetAdvisees([matchedAdvisee]);
                          setIsLogModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer"
                      >
                        เสร็จสิ้น & บันทึกคำปรึกษา
                      </button>
                    )}
                    {appt.status !== 'CANCELLED' && appt.status !== 'COMPLETED' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateAppointmentStatus(appt, 'CANCELLED')}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: ADVISING LOGS */}
      {activeTab === 'LOGS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-2xl border border-slate-200/80">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'ทุกสถานะ' },
                  { id: 'FOLLOW_UP', label: 'กำลังติดตามผล' },
                  { id: 'OPEN', label: 'เปิดเคส' },
                  { id: 'RESOLVED', label: 'ดำเนินการแล้ว' },
                  { id: 'REFERRED', label: 'ส่งต่อคณะ' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setLogStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    logStatusFilter === st.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {visibleLogs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
              ยังไม่มีบันทึกการให้คำปรึกษาในเงื่อนไขนี้
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleLogs.map((log) => {
                const stMeta = ADVISING_STATUS_META[log.status] || ADVISING_STATUS_META.RESOLVED;
                return (
                  <div
                    key={log.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-orange-600">
                            {log.studentCode}
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {log.studentNameSnapshot}
                          </span>
                          <span className="text-slate-400">• {log.sessionDate}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {ADVISING_CATEGORY_LABELS[log.category] || log.category}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${stMeta.badgeClass}`}>
                            {stMeta.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                            {log.visibility === 'ADVISOR_ONLY' ? (
                              <>
                                <Lock className="w-3 h-3 text-rose-500" /> ลับเฉพาะอาจารย์
                              </>
                            ) : log.visibility === 'FACULTY_ADMIN' ? (
                              <>
                                <Shield className="w-3 h-3 text-purple-500" /> ประสานงานคณะ
                              </>
                            ) : (
                              <>
                                <Eye className="w-3 h-3 text-emerald-500" /> นิสิตดูได้
                              </>
                            )}
                          </span>
                        </div>
                        <div className="font-bold text-slate-800 text-sm">{log.topic}</div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {log.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            onClick={() => handleQuickResolveLog(log)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-[11px] cursor-pointer"
                          >
                            ✓ ปิดเคส
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLog(log);
                            setLogTargetAdvisees([]);
                            setIsLogModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLog(log)}
                          className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-600 whitespace-pre-line">{log.summary}</p>
                    {log.actionPlan && (
                      <div className="text-[11px] text-indigo-700 bg-indigo-50/70 px-3 py-1.5 rounded-xl">
                        <strong>แนวทางติดตาม:</strong> {log.actionPlan}
                        {log.nextFollowUpDate && ` • นัดติดตาม: ${log.nextFollowUpDate}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QA REPORT & EXPORT */}
      {activeTab === 'QA_REPORT' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                รายงานสรุปผลการปฏิบัติหน้าที่อาจารย์ที่ปรึกษา (IQA / AUN-QA Report)
              </h2>
              <p className="text-xs text-slate-500">
                อาจารย์ที่ปรึกษา: {instructor?.name || currentUser?.name} • จำนวนนิสิตในความดูแล {advisees.length} รูป/คน
              </p>
            </div>
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setA4ModalState({ isOpen: true, formType: 'SEMESTER_QA' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                พิมพ์แบบฟอร์ม A4 ทางการ (บป.3)
              </button>
              <button
                type="button"
                onClick={handleExportQaExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                ส่งออก Excel (.xlsx)
              </button>
            </div>
          </div>

          {/* Official Standard A4 Forms Launcher Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
            <button
              type="button"
              onClick={() =>
                setA4ModalState({
                  isOpen: true,
                  formType: 'INDIVIDUAL',
                  studentCode: advisees[0]?.student.studentCode,
                })
              }
              className="text-left p-4 rounded-2xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50/40 transition space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                  แบบฟอร์ม บป.1
                </span>
                <Printer className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                แบบบันทึกการให้คำปรึกษารายบุคคล (A4)
              </div>
              <p className="text-[11px] text-slate-500">
                หัวตรา มจร./คณะ, ข้อมูลนิสิต, ตารางประวัติการเข้าพบ, ตัวเลือกซ่อนความลับ PDPA และช่องลงชื่อนิสิต–อาจารย์
              </p>
            </button>

            <button
              type="button"
              onClick={() => setA4ModalState({ isOpen: true, formType: 'GROUP' })}
              className="text-left p-4 rounded-2xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50/40 transition space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                  แบบฟอร์ม บป.2
                </span>
                <Printer className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                รายงานประชุมกลุ่ม + ใบเซ็นชื่อ & ภาพถ่าย (A4)
              </div>
              <p className="text-[11px] text-slate-500">
                พิมพ์สรุปการประชุม/ปฐมนิเทศกลุ่ม, ตารางรายชื่อผู้เข้าร่วม (หรือใบเซ็นชื่อเปล่า) และภาคผนวกภาพถ่ายกิจกรรม 2×2
              </p>
            </button>

            <button
              type="button"
              onClick={() => setA4ModalState({ isOpen: true, formType: 'SEMESTER_QA' })}
              className="text-left p-4 rounded-2xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50/40 transition space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-800 text-[10px] font-extrabold">
                  แบบฟอร์ม บป.3
                </span>
                <Printer className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                สรุปรายภาคเรียน + ลงนาม 3 ระดับ (A4)
              </div>
              <p className="text-[11px] text-slate-500">
                สรุปตัวชี้วัด IQA/AUN-QA, สถิติ 7 หมวด, กลุ่มเสี่ยง Early Warning, ข้อเสนอแนะถึงคณะ และช่องลงนามอาจารย์–หัวหน้าภาค–คณบดี
              </p>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">จำนวนครั้งที่ให้คำปรึกษา</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{qaStats.total}</div>
            </div>
            <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200">
              <div className="text-xs text-teal-800">นิสิตที่ได้รับคำปรึกษาแล้ว</div>
              <div className="text-2xl font-extrabold text-teal-700 mt-1">
                {qaStats.uniqueAdvisedCount} ({qaStats.coverageRate}%)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-800">อัตราการแก้ไข/ปิดเคส</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                {qaStats.resolutionRate}%
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-xs text-amber-800">เคสที่อยู่ระหว่างติดตาม</div>
              <div className="text-2xl font-extrabold text-amber-700 mt-1">
                {qaStats.followUpCount}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold text-slate-700 uppercase">
              สรุปสถิติแยกตามประเภทประเด็นการให้คำปรึกษา
            </h3>
            {qaStats.byCategory.length === 0 ? (
              <p className="text-xs text-slate-400">ยังไม่มีข้อมูลสถิติการให้คำปรึกษา</p>
            ) : (
              <div className="space-y-2">
                {qaStats.byCategory.map(([cat, count]) => {
                  const pct = qaStats.total > 0 ? Math.round((count / qaStats.total) * 100) : 0;
                  return (
                    <div key={cat} className="space-y-1 text-xs">
                      <div className="flex justify-between font-bold text-slate-700">
                        <span>{ADVISING_CATEGORY_LABELS[cat] || cat}</span>
                        <span>
                          {count} ครั้ง ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-orange-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Drawers & Modals */}
      <AdviseeDetailDrawer
        item={drawerItem}
        logs={logs}
        onClose={() => setDrawerItem(null)}
        onAddLog={(item) => {
          setDrawerItem(null);
          setEditingLog(null);
          setLogTargetAdvisees([item]);
          setIsLogModalOpen(true);
        }}
        onPrintIndividualForm={(item) => {
          setDrawerItem(null);
          setA4ModalState({
            isOpen: true,
            formType: 'INDIVIDUAL',
            studentCode: item.student.studentCode,
          });
        }}
      />

      <AdvisorOfficialFormsModal
        isOpen={a4ModalState.isOpen}
        onClose={() => setA4ModalState((prev) => ({ ...prev, isOpen: false }))}
        initialFormType={a4ModalState.formType}
        initialStudentCode={a4ModalState.studentCode}
        instructor={instructor}
        assignments={assignments}
        advisees={advisees}
        logs={visibleLogs}
        settings={systemSettings}
      />

      <AdvisingLogModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        editingLog={editingLog}
        targetAdvisees={logTargetAdvisees}
        allAdvisees={advisees}
        onSaved={(msg) => {
          setToastMsg(msg);
          setSelectedCodes(new Set());
          loadAdvisorData();
        }}
      />

      <AdvisorOfficeHoursModal
        isOpen={isOfficeHoursOpen}
        onClose={() => setIsOfficeHoursOpen(false)}
        initialOfficeHours={instructor?.advisorOfficeHours || ''}
        initialContactNote={instructor?.advisorContactNote || ''}
        initialShowPhone={Boolean(instructor?.showPhoneToAdvisees)}
        instructorId={instructor?.id}
        onSaved={(updated) => {
          setInstructor((prev) => (prev ? { ...prev, ...updated } : prev));
          setToastMsg('บันทึกเวลาให้คำปรึกษาและช่องทางติดต่อเรียบร้อยแล้ว');
        }}
      />
    </div>
  );
}

export default function AdvisorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-slate-500 text-sm gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
          กำลังโหลดระบบอาจารย์ที่ปรึกษา...
        </div>
      }
    >
      <AdvisorDashboardContent />
    </Suspense>
  );
}
