'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  CheckSquare,
  CheckCircle,
  Menu,
  ChevronRight,
  Sparkles,
  Lock,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { getAuthUser, saveAuthSession, clearAuthSession, isAdminOrOfficer, canAccessAdminConsole } from '@/lib/auth-client';
import {
  Student,
  AuthUser,
  UserAccount,
  Course,
  TimetableItem,
  AttendanceRecord,
  StudentEvent,
  EventRegistration,
} from '@/types';
import { toast } from '@/lib/toast';
import { AdminSidebar, AdminTab } from '@/components/admin/AdminSidebar';
import { hasProjectDuty } from '@/lib/events/projectDuty';
import ThemeModeToggle from '@/components/ThemeModeToggle';
import {
  useAdminSettings,
  useAdminUsers,
  useAdminCertificates,
  useAdminStudents,
  useAdminCourses,
  useAdminTimetables,
  useAdminAttendance,
} from '@/hooks/admin';

const TabLoadingFallback = () => (
  <div className="flex flex-col items-center justify-center p-12 min-h-[360px] text-slate-500 gap-3">
    <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
    <span className="text-xs font-bold text-slate-600">กำลังโหลดส่วนงาน...</span>
  </div>
);

// Dynamic Tab Components
const AdminDashboardTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminDashboardTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminCertificatesTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminCertificatesTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminAdmissionsTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminAdmissionsTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminUsersTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminUsersTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminBrandingTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminBrandingTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminSheetsTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminSheetsTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminStudentsTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminStudentsTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminCoursesTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminCoursesTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminTimetablesTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminTimetablesTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminAttendanceTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminAttendanceTab),
  { loading: TabLoadingFallback, ssr: false }
);
const AdminEventsTab = dynamic(
  () => import('@/components/admin/tabs').then((m) => m.AdminEventsTab),
  { loading: TabLoadingFallback, ssr: false }
);

// Dynamic Modals (only downloaded when opened)
const AddUserModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.AddUserModal),
  { ssr: false }
);
const EditUserModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.EditUserModal),
  { ssr: false }
);
const AdminCertificatePreviewModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.AdminCertificatePreviewModal),
  { ssr: false }
);
const CertRejectModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.CertRejectModal),
  { ssr: false }
);
const ArchiveSummaryModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.ArchiveSummaryModal),
  { ssr: false }
);
const TeachingSlipModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.TeachingSlipModal),
  { ssr: false }
);
const BatchTeachingSlipsModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.BatchTeachingSlipsModal),
  { ssr: false }
);
const BulkPromotionModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.BulkPromotionModal),
  { ssr: false }
);
const NewAcademicYearWorkflowModal = dynamic(
  () => import('@/components/admin/NewAcademicYearWorkflowModal').then((m) => m.NewAcademicYearWorkflowModal),
  { ssr: false }
);
const StudentDeleteModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.StudentDeleteModal),
  { ssr: false }
);
const AutoProvisionModal = dynamic(
  () => import('@/components/admin/modals').then((m) => m.AutoProvisionModal),
  { ssr: false }
);

const VALID_ADMIN_TABS: AdminTab[] = [
  'DASHBOARD',
  'CERTIFICATES',
  'STUDENTS',
  'ADMISSIONS',
  'COURSES',
  'TIMETABLES',
  'ATTENDANCE',
  'EVENTS',
  'USERS',
  'BRANDING',
  'SHEETS',
];

export default function AdminConsolePage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('DASHBOARD');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Core Data Counts & Loading
  const [studentsCount, setStudentsCount] = useState({ total: 0, thai: 0, intl: 0 });
  const [coursesCount, setCoursesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Academic Archives
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState<boolean>(false);
  const [isNewYearWorkflowModalOpen, setIsNewYearWorkflowModalOpen] = useState<boolean>(false);
  const [archivingYear, setArchivingYear] = useState<string>('2569');
  const [academicArchives, setAcademicArchives] = useState<any[]>([]);
  const [archiveLoading, setArchiveLoading] = useState<boolean>(false);

  // Sheets status
  const [sheetStatus, setSheetStatus] = useState<any>(null);
  const [syncingSheet, setSyncingSheet] = useState(false);

  // Current admin session
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Data collections for full views
  const [studentsList, setStudentsList] = useState<Student[]>([]);
  const [coursesList, setCoursesList] = useState<Course[]>([]);
  const [timetablesList, setTimetablesList] = useState<TimetableItem[]>([]);
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [eventsList, setEventsList] = useState<StudentEvent[]>([]);
  const [eventRegistrationsList, setEventRegistrationsList] = useState<EventRegistration[]>([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);

  // Distinct Academic Years for teaching and courses (sorted latest first)
  const availableAcademicYears = useMemo(() => {
    const set = new Set<string>();
    timetablesList.forEach((t) => {
      if (t.academicYear) set.add(String(t.academicYear).trim());
    });
    coursesList.forEach((c) => {
      if (c.academicYear) set.add(String(c.academicYear).trim());
    });
    if (set.size === 0) set.add('2569');
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [timetablesList, coursesList]);

  // Role Access Checks
  const isSuperAdmin = useMemo(() => {
    return (
      currentUser?.role === 'SUPER_ADMIN' ||
      currentUser?.isSuperAdmin === true ||
      currentUser?.email === 'phaisal.dis@mcu.ac.th'
    );
  }, [currentUser]);

  const isOfficer = useMemo(() => {
    const isRegularOfficer = currentUser?.role === 'OFFICER';
    const isActing =
      Boolean(currentUser?.isActingOfficer) &&
      currentUser?.role !== 'ADMIN' &&
      currentUser?.role !== 'SUPER_ADMIN';
    return (isRegularOfficer || isActing) && !isSuperAdmin;
  }, [currentUser, isSuperAdmin]);

  const isVipassanaMaster = useMemo(() => {
    return currentUser?.role === 'VIPASSANA_MASTER';
  }, [currentUser]);

  const isInstructorOnly = useMemo(() => {
    return (
      currentUser?.role === 'INSTRUCTOR' &&
      !isOfficer &&
      !isSuperAdmin &&
      !currentUser?.isActingOfficer
    );
  }, [currentUser, isOfficer, isSuperAdmin]);

  const isProjectDutyHolder = useMemo(() => {
    return hasProjectDuty(currentUser, eventsList, eventRegistrationsList);
  }, [currentUser, eventsList, eventRegistrationsList]);

  // Load Data function definition (hoisted for hooks)
  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetch('/api/certificates').then((res) => res.json()),
      fetch('/api/students').then((res) => res.json()),
      fetch('/api/courses').then((res) => res.json()),
      fetch('/api/timetables').then((res) => res.json()),
      fetch('/api/attendance').then((res) => res.json()),
      fetch('/api/users').then((res) => res.json()),
      fetch('/api/system-settings').then((res) => res.json()),
      fetch('/api/sheets-sync').then((res) => res.json()),
      fetch('/api/events').then((res) => res.json()),
    ])
      .then(([reqRes, stdRes, crsRes, ttbRes, attRes, usrRes, setRes, shtRes, evtRes]) => {
        if (reqRes.success) adminCerts.setRequests(reqRes.data);
        if (stdRes.success) {
          setStudentsList(stdRes.data);
          const total = stdRes.data.length;
          const eng = stdRes.data.filter((s: Student) => {
            const p = String(s.programType || '').toUpperCase().trim();
            if (p === 'ENGLISH') return true;
            if (p === 'THAI') return false;
            const cName = String(s.curriculumName || '').toLowerCase();
            const major = String(s.major || '').toLowerCase();
            const remarks = String(s.remarks || '').toLowerCase();
            return (
              cName.includes('english') ||
              cName.includes('international') ||
              cName.includes('inter') ||
              cName.includes('ภาษาอังกฤษ') ||
              cName.includes('นานาชาติ') ||
              major.includes('english') ||
              major.includes('international') ||
              major.includes('ภาษาอังกฤษ') ||
              major.includes('นานาชาติ') ||
              remarks.includes('english') ||
              remarks.includes('inter') ||
              remarks.includes('ภาษาอังกฤษ')
            );
          }).length;
          const thai = total - eng;
          setStudentsCount({ total, thai, intl: eng });
        }
        if (crsRes.success) {
          setCoursesList(crsRes.data);
          setCoursesCount(crsRes.data.length);
        }
        if (ttbRes.success) setTimetablesList(ttbRes.data);
        if (attRes.success) setAttendanceList(attRes.data);
        if (usrRes.success) {
          adminUsers.setUsers(usrRes.data);
          // Sync currentUser name with the real account in database
          setCurrentUser((prev: AuthUser | null) => {
            if (!prev) return prev;
            const prevEmail = (prev.email || '').toLowerCase().trim();
            const prevGmail = (prev.gmail || '').toLowerCase().trim();
            const prevEmailVariants = [
              prevEmail,
              prevEmail.replace(/suppapan/g, 'supapan'),
              prevEmail.replace(/supapan/g, 'suppapan'),
            ].filter(Boolean);

            const matched = (usrRes.data as UserAccount[]).find(
              (u) =>
                (prev.id && u.id === prev.id) ||
                prevEmailVariants.some(
                  (v) =>
                    u.email?.toLowerCase() === v ||
                    u.gmail?.toLowerCase() === v ||
                    (Array.isArray(u.aliases) && u.aliases.some((al: string) => al.toLowerCase() === v))
                ) ||
                (prevGmail && (u.email?.toLowerCase() === prevGmail || u.gmail?.toLowerCase() === prevGmail))
            );
            const fullNameAccount =
              prevEmail === 'phaisal.dis@mcu.ac.th'
                ? (usrRes.data as UserAccount[]).find((u) => u.email === 'phaisa.vilo@gmail.com') || matched
                : matched;

            if (fullNameAccount && fullNameAccount.name) {
              const roleLabel =
                prev.role === 'SUPER_ADMIN' || prev.isSuperAdmin || prevEmail === 'phaisal.dis@mcu.ac.th'
                  ? 'ผู้ดูแลระบบสูงสุด'
                  : prev.role === 'OFFICER'
                  ? 'เจ้าหน้าที่'
                  : prev.role === 'ADMIN'
                  ? 'ผู้ดูแลระบบ'
                  : fullNameAccount.isActingOfficer
                  ? 'อาจารย์ผู้สอน • ช่วยงานเจ้าหน้าที่'
                  : 'อาจารย์ผู้สอน';
              const cleanBaseName = String(fullNameAccount.name).replace(/\s*\(.*?\)\s*$/, '').trim();
              const formattedName = `${cleanBaseName} (${roleLabel})`;
              const updatedUser = {
                ...prev,
                name: formattedName,
                nameEn: fullNameAccount.nameEn || prev.nameEn,
                aliases: fullNameAccount.aliases || prev.aliases,
                isActingOfficer: Boolean(fullNameAccount.isActingOfficer),
                isProjectCoordinator: Boolean(fullNameAccount.isProjectCoordinator),
              };
              saveAuthSession(updatedUser, true);
              return updatedUser;
            }
            if (prev.name && prev.name.includes('อาจารย์ไพศาล')) {
              const updatedUser = {
                ...prev,
                name: 'พระมหาไพศาล ดิษฐพันธ์ (ผู้ดูแลระบบสูงสุด)',
              };
              saveAuthSession(updatedUser, true);
              return updatedUser;
            }
            return prev;
          });
        }
        if (setRes.success && setRes.data) adminSettings.setSettings(setRes.data);
        if (shtRes) setSheetStatus(shtRes);
        if (evtRes && evtRes.success) {
          setEventsList(evtRes.events || []);
          setEventRegistrationsList(evtRes.registrations || []);
        }
      })
      .finally(() => {
        setEventsLoaded(true);
        setLoading(false);
      });
  };

  // Admin Custom Hooks
  const adminSettings = useAdminSettings({
    onSuccess: (msg) => setActionSuccess(msg),
  });

  const adminUsers = useAdminUsers({
    isOfficer,
    loadData,
    setActionSuccess,
    timetablesList,
    coursesList,
    studentsList,
    availableAcademicYears,
  });

  const adminCerts = useAdminCertificates({
    loadData,
    setActionSuccess,
  });

  const adminStudents = useAdminStudents({
    studentsList,
    setStudentsList,
    setStudentsCount,
    currentUser,
    loadData,
  });

  const adminCourses = useAdminCourses({
    coursesList,
    setCoursesList,
    onRefreshCourses: loadData,
    setActionSuccess,
  });

  const adminTimetables = useAdminTimetables({ timetablesList });

  const adminAttendance = useAdminAttendance({ attendanceList });

  // Tab Switching & URL Sync with Browser History
  const handleTabChange = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.pushState({ adminTab: tab }, '', url.toString());
    }
  }, []);

  // Browser Back/Forward navigation listener
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as AdminTab | null;
      if (tabParam && VALID_ADMIN_TABS.includes(tabParam)) {
        setActiveTab(tabParam);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleToggleEventStatus = async (regId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ATTENDED' ? 'REGISTERED' : 'ATTENDED';
    const res = await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'checkin', registrationId: regId, status: nextStatus }),
    });
    if (res.ok) {
      setEventRegistrationsList((prev) =>
        prev.map((r) => (r.id === regId ? { ...r, status: nextStatus } : r))
      );
    }
  };

  useEffect(() => {
    loadData();
    const checkAuth = async () => {
      try {
        let user = getAuthUser();
        const res = await fetch('/api/auth');
        const d = await res.json();
        if (d.authenticated && d.user) {
          user = d.user;
          saveAuthSession(d.user, true);
        } else if (user && (user.email || user.id)) {
          // Restore signed server session cookie if client session exists in localStorage/cookie
          const syncRes = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sync-session',
              email: user.email,
              gmail: user.gmail,
              id: user.id,
              rememberMe: true,
            }),
          });
          const syncData = await syncRes.json();
          if (syncData.success && syncData.user) {
            user = syncData.user;
            saveAuthSession(syncData.user, true);
            loadData();
          }
        }
        setCurrentUser(user);
      } catch (e) {
      } finally {
        setAuthChecked(true);
      }
    };
    checkAuth();

    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const tabParam = urlParams.get('tab') as AdminTab | null;
        if (tabParam && VALID_ADMIN_TABS.includes(tabParam)) {
          setActiveTab(tabParam);
        }
        if (urlParams.get('promote') === 'true') {
          setTimeout(() => {
            adminStudents.openPromotionModal();
          }, 600);
        }
      }
    } catch (e) {}
  }, []);

  // Redirect Officer, Vipassana Master, and Instructor away from restricted tabs
  useEffect(() => {
    if (isOfficer && (activeTab === 'BRANDING' || activeTab === 'SHEETS')) {
      handleTabChange('DASHBOARD');
    }
    if (isVipassanaMaster && (activeTab === 'BRANDING' || activeTab === 'SHEETS' || activeTab === 'USERS')) {
      handleTabChange('EVENTS');
    }
    if (isInstructorOnly) {
      const hasDuty = Boolean(
        isProjectDutyHolder ||
          currentUser?.isProjectCoordinator ||
          currentUser?.isMeditationStaff
      );
      if (!eventsLoaded && activeTab === 'EVENTS') {
        return;
      }
      if (!hasDuty && activeTab !== 'ATTENDANCE') {
        handleTabChange('ATTENDANCE');
      } else if (hasDuty && activeTab !== 'EVENTS' && activeTab !== 'ATTENDANCE') {
        handleTabChange('ATTENDANCE');
      }
    }
  }, [isOfficer, isVipassanaMaster, isInstructorOnly, isProjectDutyHolder, eventsLoaded, currentUser, activeTab, handleTabChange]);

  const handleArchiveYear = async () => {
    if (!confirm(`ยืนยันการสรุปปิดยอดและจัดเก็บประวัติปีการศึกษา ${archivingYear} หรือไม่?`)) return;
    setArchiveLoading(true);
    try {
      const res = await fetch('/api/archives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: archivingYear }),
      });
      const data = await res.json();
      if (data.success) {
        const msg = `สรุปปิดยอดและจัดเก็บประวัติปีการศึกษา ${archivingYear} สำเร็จเรียบร้อย`;
        setActionSuccess(msg);
        toast.success(msg);
        fetch('/api/archives')
          .then((r) => r.json())
          .then((d) => d.success && setAcademicArchives(d.data));
        setIsArchiveModalOpen(false);
      } else {
        toast.error('เกิดข้อผิดพลาด: ' + data.error);
      }
    } catch (err: unknown) {
      toast.error('การจัดเก็บประวัติล้มเหลว: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setArchiveLoading(false);
    }
  };

  // Google Sheets Initial Sync
  const handleInitialSync = async () => {
    if (!confirm('ยืนยันการส่งออกข้อมูลตั้งต้นทั้งหมดไปยัง Google Sheets?')) return;
    setSyncingSheet(true);
    try {
      const res = await fetch('/api/sheets-sync', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        const msg = `ซิงค์ข้อมูล Google Sheets สำเร็จ! (${data.syncedTabs.join(', ')})`;
        setActionSuccess(msg);
        toast.success(msg);
        loadData();
      } else {
        toast.error('เกิดข้อผิดพลาด: ' + data.error);
      }
    } catch (e: unknown) {
      toast.error((e instanceof Error ? e.message : String(e)));
    } finally {
      setSyncingSheet(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch (e) {}
    clearAuthSession();
    window.location.href = '/login';
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-white">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
          <span className="text-xs font-bold text-slate-300">กำลังตรวจสอบสิทธิ์ Admin Console...</span>
        </div>
      </div>
    );
  }

  // Strictly block non-admin / non-staff / unauthenticated users from Admin Console
  if (!currentUser || !canAccessAdminConsole(currentUser)) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-800 rounded-3xl border border-slate-700 shadow-2xl p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">
              สงวนสิทธิ์เฉพาะผู้ดูแลระบบ เจ้าหน้าที่ อาจารย์ และพระวิปัสสนาจารย์
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {currentUser
                ? `บัญชีของคุณ (${currentUser.name}) ไม่มีสิทธิ์เข้าถึงส่วนงานนี้ กรุณาติดต่อผู้ดูแลระบบ`
                : 'กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ เจ้าหน้าที่ หรือพระวิปัสสนาจารย์เพื่อเข้าใช้งาน'}
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            {currentUser ? (
              <Link
                href="/attendance"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
              >
                <CheckSquare className="w-4 h-4" />
                <span>ไปยังระบบเช็คชื่ออาจารย์</span>
              </Link>
            ) : (
              <Link
                href={`/login?redirect=${encodeURIComponent(
                  typeof window !== 'undefined'
                    ? `${window.location.pathname}${window.location.search}`
                    : '/admin'
                )}`}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
              >
                <Lock className="w-4 h-4" />
                <span>เข้าสู่ระบบเพื่อเข้าหน้าโครงการนี้</span>
              </Link>
            )}
            <Link
              href="/"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold transition"
            >
              <span>กลับหน้าหลัก</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 font-sans print:h-auto print:overflow-visible print:block print:bg-white">
      <AdminSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        settings={adminSettings.settings}
        pendingRequestsCount={adminCerts.pendingRequests.length}
        studentsTotalCount={studentsCount.total}
        isOfficer={isOfficer}
        isSuperAdmin={isSuperAdmin}
        isVipassanaMaster={isVipassanaMaster}
        isInstructorOnly={isInstructorOnly}
        hasProjectDuty={isProjectDutyHolder}
        currentUser={currentUser}
        handleLogout={handleLogout}
      />

      {/* ─────────────────────────────────────────────────────────────
          MAIN CONTENT AREA WITH TOP HEADER
         ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden print:overflow-visible print:block print:h-auto min-w-0">
        {/* Top Navbar */}
        <header className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 shrink-0 shadow-sm print:hidden">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-semibold text-slate-400 min-w-0">
              <span className="hidden sm:inline text-slate-800 font-bold shrink-0">Admin Console</span>
              <ChevronRight className="hidden sm:inline w-3.5 h-3.5 shrink-0" />
              <span className="text-orange-600 font-bold uppercase truncate">
                {activeTab === 'DASHBOARD' && 'ภาพรวมระบบ (Dashboard)'}
                {activeTab === 'CERTIFICATES' && 'งานอนุมัติหนังสือรับรอง'}
                {activeTab === 'STUDENTS' && 'งานทะเบียนนิสิต'}
                {activeTab === 'ADMISSIONS' && 'ระบบรับสมัครและขึ้นทะเบียนนิสิตใหม่'}
                {activeTab === 'COURSES' && 'หลักสูตรและรายวิชา'}
                {activeTab === 'TIMETABLES' && 'ตารางเรียนและตารางสอน'}
                {activeTab === 'ATTENDANCE' && 'บันทึกเวลาเรียน'}
                {activeTab === 'EVENTS' && 'งานกิจกรรมและโครงการนิสิต'}
                {activeTab === 'USERS' && 'จัดการผู้ใช้งานและบทบาท'}
                {activeTab === 'BRANDING' && 'ตั้งค่าโลโก้และข้อความระบบ'}
                {activeTab === 'SHEETS' && 'การเชื่อมต่อ Google Sheets API'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {sheetStatus?.connected ? (
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Google Sheets เชื่อมต่อแล้ว
              </span>
            ) : (
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                โหมดข้อมูลภายใน (Local)
              </span>
            )}

            {!isVipassanaMaster && !isInstructorOnly && (
              <button
                type="button"
                onClick={() => setIsNewYearWorkflowModalOpen(true)}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold transition shadow-sm cursor-pointer shrink-0"
                title="ดูคำแนะนำขั้นตอนการทำงานเมื่อเปิดปีการศึกษาใหม่"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="hidden sm:inline">ขั้นตอนเปิดปีการศึกษาใหม่</span>
                <span className="sm:hidden">เปิดปีใหม่</span>
              </button>
            )}

            {/* Day / Night Mode Toggle (โหมดกลางวัน / โหมดกลางคืน) */}
            <ThemeModeToggle variant="pill" className="shrink-0" />

            <Link
              href="/"
              onClick={(e) => {
                if (activeTab === 'EVENTS' || isVipassanaMaster || isInstructorOnly) {
                  const ok = window.confirm(
                    '⚠️ ท่านต้องการออกจากหน้าระบบตรวจเช็คชื่อ / สอบอารมณ์ เพื่อกลับไปหน้าหลัก (หน้าบ้าน) หรือไม่?\n(กด "ยกเลิก" เพื่ออยู่หน้าปฏิบัติงานเดิม)'
                  );
                  if (!ok) {
                    e.preventDefault();
                  }
                }
              }}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition shadow-sm shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">กลับสู่หน้าบ้าน (Public)</span>
              <span className="sm:hidden">หน้าบ้าน</span>
            </Link>
          </div>
        </header>

        {/* Action Alert Banner */}
        {actionSuccess && (
          <div className="mx-3 sm:mx-6 mt-3 sm:mt-4 p-3.5 sm:p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center justify-between shadow-sm animate-in fade-in print:hidden">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
            <button
              onClick={() => setActionSuccess(null)}
              className="text-emerald-700 font-bold ml-4 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Main Scrollable Canvas */}
        <main
          className={`flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 space-y-4 sm:space-y-6 ${
            activeTab !== 'EVENTS' && activeTab !== 'ATTENDANCE'
              ? 'print:hidden'
              : 'print:overflow-visible print:p-0 print:space-y-0 print:block print:h-auto'
          }`}
        >
          {/* TAB A: DASHBOARD OVERVIEW */}
          {activeTab === 'DASHBOARD' && (
            <AdminDashboardTab
              pendingRequests={adminCerts.pendingRequests}
              approvedRequests={adminCerts.approvedRequests}
              studentsCount={studentsCount}
              studentsList={studentsList}
              coursesCount={coursesCount}
              coursesList={coursesList}
              users={adminUsers.users}
              setActiveTab={handleTabChange}
              setStatusFilter={adminCerts.setStatusFilter}
              setApprovingId={adminCerts.setApprovingId}
              onOpenArchiveModal={() => setIsArchiveModalOpen(true)}
            />
          )}

          {/* TAB B: CERTIFICATES MANAGEMENT */}
          {activeTab === 'CERTIFICATES' && (
            <AdminCertificatesTab
              requests={adminCerts.requests}
              filteredRequests={adminCerts.filteredRequests}
              availableYears={adminCerts.availableYears}
              filterYear={adminCerts.filterYear}
              setFilterYear={adminCerts.setFilterYear}
              setArchivingYear={setArchivingYear}
              setIsArchiveModalOpen={setIsArchiveModalOpen}
              setAcademicArchives={setAcademicArchives}
              statusFilter={adminCerts.statusFilter}
              setStatusFilter={adminCerts.setStatusFilter}
              pendingRequests={adminCerts.pendingRequests}
              approvedRequests={adminCerts.approvedRequests}
              rejectedRequests={adminCerts.rejectedRequests}
              search={adminCerts.search}
              setSearch={adminCerts.setSearch}
              unmaskPassport={adminCerts.unmaskPassport}
              setUnmaskPassport={adminCerts.setUnmaskPassport}
              formatPassport={adminCerts.formatPassport}
              approvingId={adminCerts.approvingId}
              setApprovingId={adminCerts.setApprovingId}
              docNoInput={adminCerts.docNoInput}
              setDocNoInput={adminCerts.setDocNoInput}
              handleApprove={adminCerts.handleApprove}
              handleOpenRejectModal={adminCerts.handleOpenRejectModal}
              setPreviewRequest={adminCerts.setPreviewRequest}
              setPreviewTab={adminCerts.setPreviewTab}
              onRefreshData={loadData}
              onSuccessMessage={(msg) => setActionSuccess(msg)}
            />
          )}

          {/* TAB B.5: ADMISSIONS & NEW STUDENT ENROLLMENT */}
          {activeTab === 'ADMISSIONS' && (
            <AdminAdmissionsTab
              settings={adminSettings.settings}
              setSettings={adminSettings.setSettings}
              onRefreshStudents={loadData}
              setActionSuccess={setActionSuccess}
            />
          )}

          {/* TAB C: USER & ROLE MANAGEMENT */}
          {activeTab === 'USERS' && (
            <AdminUsersTab
              users={adminUsers.users}
              filteredUsers={adminUsers.filteredUsers}
              studentsList={studentsList}
              userSearch={adminUsers.userSearch}
              setUserSearch={adminUsers.setUserSearch}
              userRoleFilter={adminUsers.userRoleFilter}
              setUserRoleFilter={adminUsers.setUserRoleFilter}
              isScanningInstructors={adminUsers.isScanningInstructors}
              handleScanTimetables={adminUsers.handleScanTimetables}
              setIsAddUserOpen={adminUsers.setIsAddUserOpen}
              setActiveTab={handleTabChange}
              setStudentSearch={adminStudents.setStudentSearch}
              handleStartEditUser={(u) => adminUsers.handleStartEditUser(u as UserAccount)}
              handleOpenTeachingSlip={(u) => adminUsers.handleOpenTeachingSlip(u as UserAccount)}
              handleCopyLineTeachingMessage={(u) => adminUsers.handleCopyLineTeachingMessage(u as UserAccount)}
              copiedLineUserId={adminUsers.copiedLineUserId}
              handleToggleSuspend={adminUsers.handleToggleSuspend}
              handleUpdateRole={adminUsers.handleUpdateRole}
              handleToggleActingOfficer={adminUsers.handleToggleActingOfficer}
              handleResetPassword={adminUsers.handleResetPassword}
              handleDeleteUser={adminUsers.handleDeleteUser}
              handleMergeDuplicateUsers={adminUsers.handleMergeDuplicateUsers}
              isDuplicateModalOpen={adminUsers.isDuplicateModalOpen}
              setIsDuplicateModalOpen={adminUsers.setIsDuplicateModalOpen}
              forcePasswordChangeOnFirstLogin={adminSettings.settings?.forcePasswordChangeOnFirstLogin !== false}
              onToggleForcePasswordChange={adminSettings.handleToggleForcePasswordChange}
              onOpenNewYearWorkflow={() => setIsNewYearWorkflowModalOpen(true)}
              onOpenBatchTeachingSlips={() => adminUsers.setIsBatchTeachingSlipOpen(true)}
              isOfficer={isOfficer}
              isSuperAdmin={isSuperAdmin}
              onRefresh={loadData}
            />
          )}

          {/* TAB D: BRANDING & SYSTEM SETTINGS */}
          {!isOfficer && activeTab === 'BRANDING' && (
            <AdminBrandingTab
              settings={adminSettings.settings}
              setSettings={adminSettings.setSettings}
              savingSettings={adminSettings.savingSettings}
              setSavingSettings={adminSettings.setSavingSettings}
              handleSaveSettings={adminSettings.handleSaveSettings}
              handleLogoFileUpload={adminSettings.handleLogoFileUpload}
              uploadingLogo={adminSettings.uploadingLogo}
              logoFileInputRef={adminSettings.logoFileInputRef}
              setActionSuccess={setActionSuccess}
              activeSignatoriesList={adminSettings.activeSignatoriesList}
              isAddingSignatory={adminSettings.isAddingSignatory}
              setIsAddingSignatory={adminSettings.setIsAddingSignatory}
              newSignatoryForm={adminSettings.newSignatoryForm}
              setNewSignatoryForm={adminSettings.setNewSignatoryForm}
              handleAddSignatory={adminSettings.handleAddSignatory}
              handleResetSignatories={adminSettings.handleResetSignatories}
              editingSignatoryId={adminSettings.editingSignatoryId}
              setEditingSignatoryId={adminSettings.setEditingSignatoryId}
              editSignatoryForm={adminSettings.editSignatoryForm}
              setEditSignatoryForm={adminSettings.setEditSignatoryForm}
              handleSaveEditSignatory={adminSettings.handleSaveEditSignatory}
              handleDeleteSignatory={adminSettings.handleDeleteSignatory}
            />
          )}

          {/* TAB E: GOOGLE SHEETS SETTINGS */}
          {!isOfficer && activeTab === 'SHEETS' && (
            <AdminSheetsTab
              sheetStatus={sheetStatus}
              syncingSheet={syncingSheet}
              onInitialSync={handleInitialSync}
            />
          )}

          {/* TAB F: STUDENTS MANAGEMENT VIEW */}
          {activeTab === 'STUDENTS' && (
            <AdminStudentsTab
              studentsCount={studentsCount}
              filteredStudents={adminStudents.filteredStudents}
              allStudents={studentsList}
              onRefresh={() => loadData()}
              studentSearch={adminStudents.studentSearch}
              setStudentSearch={adminStudents.setStudentSearch}
              studentProgramFilter={adminStudents.studentProgramFilter}
              setStudentProgramFilter={adminStudents.setStudentProgramFilter}
              studentStatusFilter={adminStudents.studentStatusFilter}
              setStudentStatusFilter={adminStudents.setStudentStatusFilter}
              studentYearFilter={adminStudents.studentYearFilter}
              setStudentYearFilter={adminStudents.setStudentYearFilter}
              unmaskPassport={adminCerts.unmaskPassport}
              setUnmaskPassport={adminCerts.setUnmaskPassport}
              adminSelectedStudentCodes={adminStudents.adminSelectedStudentCodes}
              setAdminSelectedStudentCodes={adminStudents.setAdminSelectedStudentCodes}
              isAllAdminStudentsSelected={adminStudents.isAllAdminStudentsSelected}
              toggleSelectAllAdminStudents={adminStudents.toggleSelectAllAdminStudents}
              toggleSelectAdminStudent={adminStudents.toggleSelectAdminStudent}
              openPromotionModal={adminStudents.openPromotionModal}
              openDeleteBulkStudentsModal={adminStudents.openDeleteBulkStudentsModal}
              openDeleteSingleStudentModal={adminStudents.openDeleteSingleStudentModal}
              settings={adminSettings.settings}
            />
          )}

          {/* TAB G: COURSES MANAGEMENT VIEW */}
          {activeTab === 'COURSES' && (
            <AdminCoursesTab
              coursesCount={coursesCount}
              filteredCourses={adminCourses.filteredCourses}
              courseSearch={adminCourses.courseSearch}
              setCourseSearch={adminCourses.setCourseSearch}
              courseProgramFilter={adminCourses.courseProgramFilter}
              setCourseProgramFilter={adminCourses.setCourseProgramFilter}
              instructors={adminUsers.users.filter((u) => u.role === 'INSTRUCTOR')}
              onRefreshCourses={loadData}
            />
          )}

          {/* TAB H: TIMETABLES MANAGEMENT VIEW */}
          {activeTab === 'TIMETABLES' && (
            <AdminTimetablesTab
              timetablesList={timetablesList}
              filteredTimetables={adminTimetables.filteredTimetables}
              timetableSearch={adminTimetables.timetableSearch}
              setTimetableSearch={adminTimetables.setTimetableSearch}
              timetableYearFilter={adminTimetables.timetableYearFilter}
              setTimetableYearFilter={adminTimetables.setTimetableYearFilter}
              timetableSemesterFilter={adminTimetables.timetableSemesterFilter}
              setTimetableSemesterFilter={adminTimetables.setTimetableSemesterFilter}
              timetableDayFilter={adminTimetables.timetableDayFilter}
              setTimetableDayFilter={adminTimetables.setTimetableDayFilter}
              timetableMajorFilter={adminTimetables.timetableMajorFilter}
              setTimetableMajorFilter={adminTimetables.setTimetableMajorFilter}
              timetableProgramFilter={adminTimetables.timetableProgramFilter}
              setTimetableProgramFilter={adminTimetables.setTimetableProgramFilter}
              handleScanTimetables={adminUsers.handleScanTimetables}
              isScanningInstructors={adminUsers.isScanningInstructors}
            />
          )}

          {/* TAB I: ATTENDANCE MANAGEMENT VIEW */}
          {activeTab === 'ATTENDANCE' && (
            <AdminAttendanceTab
              attendanceList={attendanceList}
              filteredAttendance={adminAttendance.filteredAttendance}
              attendanceSearch={adminAttendance.attendanceSearch}
              setAttendanceSearch={adminAttendance.setAttendanceSearch}
              attendanceStatusFilter={adminAttendance.attendanceStatusFilter}
              setAttendanceStatusFilter={adminAttendance.setAttendanceStatusFilter}
              timetablesList={timetablesList}
              studentsList={studentsList}
              currentUser={currentUser}
              logoUrl={adminSettings.settings.logoUrl}
              onRefresh={loadData}
            />
          )}

          {/* TAB J: EVENTS MANAGEMENT VIEW */}
          {activeTab === 'EVENTS' && (
            <AdminEventsTab
              eventsList={eventsList}
              registrationsList={eventRegistrationsList}
              onToggleStatus={handleToggleEventStatus}
              currentUser={currentUser}
              onRefresh={() => {
                fetch('/api/events')
                  .then((r) => r.json())
                  .then((d) => {
                    if (d.success) {
                      setEventsList(d.events || []);
                      setEventRegistrationsList(d.registrations || []);
                    }
                  });
                loadData();
              }}
              settings={adminSettings.settings}
            />
          )}
        </main>

        {/* Admin Footer */}
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-2.5 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2 text-[11px] text-slate-500 dark:text-slate-400 print:hidden z-10 transition-colors">
          <div className="flex items-center gap-1.5 text-center sm:text-left">
            <span>
              © พ.ศ. 2569 {adminSettings.settings?.facultyNameTh || 'คณะพุทธศาสตร์'} {adminSettings.settings?.universityNameTh || 'มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/60 shadow-2xs">
              Dev. By สำนักงานคณบดีคณะพุทธศาสตร์ พ.ศ. 2569
            </span>
          </div>
        </footer>
      </div>

      {/* MODALS */}
      <AddUserModal
        isOpen={adminUsers.isAddUserOpen}
        newUserForm={adminUsers.newUserForm}
        setNewUserForm={adminUsers.setNewUserForm}
        isOfficer={isOfficer}
        onClose={() => adminUsers.setIsAddUserOpen(false)}
        onSubmit={adminUsers.handleCreateUser}
      />

      <EditUserModal
        editingUser={adminUsers.editingUser}
        editUserForm={adminUsers.editUserForm}
        setEditUserForm={adminUsers.setEditUserForm as any}
        editUserSaving={adminUsers.editUserSaving}
        isOfficer={isOfficer}
        onClose={() => adminUsers.setEditingUser(null)}
        onSubmit={adminUsers.handleSaveEditUser}
      />

      <AdminCertificatePreviewModal
        previewRequest={adminCerts.previewRequest}
        setPreviewRequest={adminCerts.setPreviewRequest}
        previewTab={adminCerts.previewTab}
        setPreviewTab={adminCerts.setPreviewTab}
        requests={adminCerts.requests}
        settings={adminSettings.settings}
        activeSignatoriesList={adminSettings.activeSignatoriesList}
        currentUser={currentUser}
        handleApprove={adminCerts.handleApprove}
        handleOpenRejectModal={adminCerts.handleOpenRejectModal}
        setRejectReasonInput={adminCerts.setRejectReasonInput}
        loadData={loadData}
        setActionSuccess={setActionSuccess}
      />

      <CertRejectModal
        rejectingRequest={adminCerts.rejectingRequest}
        rejectReasonInput={adminCerts.rejectReasonInput}
        setRejectReasonInput={adminCerts.setRejectReasonInput}
        rejectSubmitting={adminCerts.rejectSubmitting}
        onClose={() => adminCerts.setRejectingRequest(null)}
        onConfirm={adminCerts.handleConfirmReject}
      />

      <ArchiveSummaryModal
        isOpen={isArchiveModalOpen}
        availableYears={adminCerts.availableYears}
        archivingYear={archivingYear}
        setArchivingYear={setArchivingYear}
        requests={adminCerts.requests}
        academicArchives={academicArchives}
        archiveLoading={archiveLoading}
        onArchiveYear={handleArchiveYear}
        onClose={() => setIsArchiveModalOpen(false)}
      />

      <TeachingSlipModal
        user={adminUsers.teachingSlipUser}
        teachingSlipQr={adminUsers.teachingSlipQr}
        availableAcademicYears={availableAcademicYears}
        getCoursesForInstructor={adminUsers.getCoursesForInstructor}
        onCopyLineMessage={adminUsers.handleCopyLineTeachingMessage}
        onClose={() => adminUsers.setTeachingSlipUser(null)}
        settings={adminSettings.settings}
        signatories={adminSettings.activeSignatoriesList}
        adminName={currentUser?.name || 'ผู้ดูแลระบบ'}
      />

      <BatchTeachingSlipsModal
        isOpen={adminUsers.isBatchTeachingSlipOpen}
        onClose={() => adminUsers.setIsBatchTeachingSlipOpen(false)}
        instructors={adminUsers.users.filter(
          (u) =>
            u.role === 'INSTRUCTOR' ||
            u.role === 'ADMIN' ||
            u.role === 'OFFICER' ||
            u.role === 'SUPER_ADMIN'
        )}
        allUsers={adminUsers.users}
        availableAcademicYears={availableAcademicYears}
        getCoursesForInstructor={adminUsers.getCoursesForInstructor}
        settings={adminSettings.settings}
        signatories={adminSettings.activeSignatoriesList}
        adminName={currentUser?.name || 'ผู้ดูแลระบบ'}
      />

      <BulkPromotionModal
        isOpen={adminStudents.isPromotionModalOpen}
        onClose={() => adminStudents.setIsPromotionModalOpen(false)}
        showConfirm={adminStudents.showPromotionConfirm}
        setShowConfirm={adminStudents.setShowPromotionConfirm}
        promotionStats={adminStudents.promotionStats}
        promotionTargetYear={adminStudents.promotionTargetYear}
        setPromotionTargetYear={adminStudents.setPromotionTargetYear}
        promotionProgramFilter={adminStudents.promotionProgramFilter}
        setPromotionProgramFilter={adminStudents.setPromotionProgramFilter}
        promotionActionFilter={adminStudents.promotionActionFilter}
        setPromotionActionFilter={adminStudents.setPromotionActionFilter}
        promotionSearch={adminStudents.promotionSearch}
        setPromotionSearch={adminStudents.setPromotionSearch}
        filteredPromotionItems={adminStudents.filteredPromotionItems}
        setFilteredPromotionSelection={adminStudents.setFilteredPromotionSelection}
        setFilteredPromotionAction={adminStudents.setFilteredPromotionAction}
        onResetRecommendation={adminStudents.openPromotionModal}
        onToggleSelect={adminStudents.togglePromotionSelect}
        onActionChange={adminStudents.handlePromotionItemActionChange}
        onCustomFieldChange={adminStudents.handlePromotionCustomFieldChange}
        promotionSubmitting={adminStudents.promotionSubmitting}
        onExecuteBulkPromotion={adminStudents.handleExecuteBulkPromotion}
      />

      <NewAcademicYearWorkflowModal
        isOpen={isNewYearWorkflowModalOpen}
        onClose={() => setIsNewYearWorkflowModalOpen(false)}
        onNavigateTab={(tab) => handleTabChange(tab)}
        onOpenArchiveModal={() => setIsArchiveModalOpen(true)}
      />

      <StudentDeleteModal
        isOpen={adminStudents.studentDeleteModal.isOpen}
        isBulk={adminStudents.studentDeleteModal.isBulk}
        targets={adminStudents.studentDeleteModal.targets}
        isDeleting={adminStudents.isDeletingStudents}
        onClose={() =>
          adminStudents.setStudentDeleteModal({ isOpen: false, targets: [], isBulk: false })
        }
        onConfirm={adminStudents.handleConfirmDeleteStudents}
      />

      <AutoProvisionModal
        isOpen={adminUsers.provisionModal.isOpen}
        totalTimetableInstructors={adminUsers.provisionModal.totalTimetableInstructors}
        existingCount={adminUsers.provisionModal.existingCount}
        newCount={adminUsers.provisionModal.newCount}
        alreadyExisting={adminUsers.provisionModal.alreadyExisting}
        candidates={adminUsers.provisionModal.candidates}
        isSubmitting={adminUsers.isSubmittingProvision}
        onToggleCandidateSelect={adminUsers.handleToggleCandidateSelect}
        onUpdateCandidateField={adminUsers.handleUpdateCandidateField}
        onClose={() => adminUsers.setProvisionModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={adminUsers.handleConfirmBatchProvision}
      />
    </div>
  );
}
