'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Printer,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  Search,
  Check,
  Save,
  FileSpreadsheet,
  Globe,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  BookOpen,
  Camera,
  Timer,
  Pencil,
  Award,
  FileDown,
  Loader2,
  MapPin,
} from 'lucide-react';
import { StudentEvent, EventRegistration } from '@/types';
import { getAuthUser } from '@/lib/auth-client';
import { toast } from '@/lib/toast';
import { exportMultiPagePdf } from '@/lib/utils/pdf-export';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { VipassanaBadgesModal } from './VipassanaBadgesModal';
import { VipassanaLiveScannerModal } from './VipassanaLiveScannerModal';
import { VipassanaInterviewSheetModal } from './VipassanaInterviewSheetModal';
import { VipassanaCombinedEvaluationModal } from './VipassanaCombinedEvaluationModal';
import { VipassanaAttendancePrintSheet, VipassanaGroupAssignmentModal } from './vipassana';
import {
  computeDailyAttendanceStats,
  computeEventDayDateInfo,
  computeEventTotalDays,
  evaluateLateAttendanceState,
  formatAttendanceNumeral,
} from './vipassana/attendanceEvalHelpers';
import { VipassanaAttendancePrintControls } from './vipassana/VipassanaAttendancePrintControls';
import {
  PeriodStatus,
  MeditationPeriodConfig,
  DEFAULT_PERIODS,
  StudentAttendanceRow,
  PeriodStats,
  AttendanceSheetViewMode,
  VipassanaAttendanceSheetHeader,
  VipassanaPeriodEditDrawer,
  VipassanaAttendanceStatsBar,
  VipassanaAttendanceTable,
  VipassanaAttendanceSummaryPanel,
} from './vipassana/attendance-sheet';
import { buildA4PrintCss, syncDynamicPrintStyle } from '@/lib/print';
import { VipassanaSpecialSessionsPanel } from './vipassana/special-sessions';

export { DEFAULT_PERIODS };
export type { MeditationPeriodConfig, PeriodStatus, StudentAttendanceRow, PeriodStats };

interface VipassanaAttendanceSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  onAttendanceSaved?: () => void;
}

export function VipassanaAttendanceSheetModal({
  isOpen,
  onClose,
  event,
  registrations,
  onAttendanceSaved,
}: VipassanaAttendanceSheetModalProps) {
  // 1. View mode: INTERACTIVE vs SPECIAL_SESSIONS vs PRINT_PREVIEW
  const [viewMode, setViewMode] = useState<AttendanceSheetViewMode>('INTERACTIVE');
  const [scannerInitialSpecialSessionId, setScannerInitialSpecialSessionId] = useState<string | null>(null);
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState<boolean>(false);
  const [showAdvancedControls, setShowAdvancedControls] = useState<boolean>(false);

  // Sync A4 Landscape print stylesheet specifically when SUMMARY view is active
  useEffect(() => {
    if (!isOpen || viewMode !== 'SUMMARY') return;
    return syncDynamicPrintStyle(
      'vipassana-attendance-summary-print-style',
      buildA4PrintCss({
        orientation: 'landscape',
        margin: '7mm 6mm',
        preserveColors: true,
        extraPrintRules: `
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
            height: auto !important;
          }
          table.attendance-summary-print-table {
            width: 100% !important;
            border-collapse: collapse !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          table.attendance-summary-print-table thead {
            display: table-header-group !important;
          }
          table.attendance-summary-print-table tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          table.attendance-summary-print-table th,
          table.attendance-summary-print-table td {
            border: 1px solid #000000 !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
          table.attendance-summary-print-table thead th {
            background: #f8fafc !important;
          }
        `,
      })
    );
  }, [isOpen, viewMode]);

  // 2. Filter states
  const [selectedGroup, setSelectedGroup] = useState<number | 'ALL'>(3);
  const [programMode, setProgramMode] = useState<'AUTO' | 'THAI' | 'ENGLISH'>('AUTO');
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [printBlankRows, setPrintBlankRows] = useState(false);
  const [hideCheckmarks, setHideCheckmarks] = useState(false);
  const [showPrintDate, setShowPrintDate] = useState(true);
  const [useThaiNumerals, setUseThaiNumerals] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('mcu_attendance_thai_numerals_v1') === 'true';
    } catch {
      return false;
    }
  });
  const handleSetUseThaiNumerals = (val: boolean) => {
    setUseThaiNumerals(val);
    try {
      window.localStorage.setItem('mcu_attendance_thai_numerals_v1', String(val));
    } catch {}
  };
  const [customLocation, setCustomLocation] = useState<string>(
    event.location || 'อาคารวิปัสสนาธุระ (อาคารสมเด็จพระพุฒาจารย์ (อาจ อาสภมหาเถร) มจร'
  );

  useEffect(() => {
    if (event.location) {
      setCustomLocation(event.location);
    }
  }, [event.location]);

  // 3. Local working copy of attendance STRICTLY isolated per dayKey (prevents Day 1 edits from leaking into Day 2..10)
  const dayKey = `day_${selectedDayNumber}`;
  type DayAttendanceMap = Record<
    string,
    {
      p1: PeriodStatus;
      p2: PeriodStatus;
      p3: PeriodStatus;
      p4: PeriodStatus;
      remark?: string;
    }
  >;
  type DayTimeMap = Record<
    string,
    {
      p1?: string;
      p2?: string;
      p3?: string;
      p4?: string;
    }
  >;
  const [attendanceStateByDay, setAttendanceStateByDay] = useState<Record<string, DayAttendanceMap>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Sub-modal states for Live Scanner & Badges Generator & Interview & Combined Eval & Group Assignment
  const [isBadgesModalOpen, setIsBadgesModalOpen] = useState(false);
  const [isLiveScannerOpen, setIsLiveScannerOpen] = useState(false);
  const [isInterviewModalOpen, setIsInterviewModalOpen] = useState(false);
  const [isCombinedEvalModalOpen, setIsCombinedEvalModalOpen] = useState(false);
  const [isGroupAssignmentModalOpen, setIsGroupAssignmentModalOpen] = useState(false);

  // Scanner Staff Officer Name (สำหรับแบบฟอร์มพิมพ์ A4 กรณีสแกน QR Code)
  const [scannerStaff, setScannerStaff] = useState<string>('');

  // Editable check-in times state STRICTLY isolated per dayKey & late threshold
  const [timeStateByDay, setTimeStateByDay] = useState<Record<string, DayTimeMap>>({});
  const [lateGraceMinutes, setLateGraceMinutes] = useState<number>(15);

  const attendanceState = useMemo<DayAttendanceMap>(
    () => attendanceStateByDay[dayKey] || {},
    [attendanceStateByDay, dayKey]
  );
  const timeState = useMemo<DayTimeMap>(
    () => timeStateByDay[dayKey] || {},
    [timeStateByDay, dayKey]
  );

  // Editable Period Configurations (04.00-04.30, 08.00-08.30, etc.)
  const [periodSettings, setPeriodSettings] = useState<MeditationPeriodConfig[]>(() => {
    if (
      event.meditationConfig?.periods &&
      Array.isArray(event.meditationConfig.periods) &&
      event.meditationConfig.periods.length === 4
    ) {
      return event.meditationConfig.periods;
    }
    return DEFAULT_PERIODS;
  });
  const [isEditingPeriods, setIsEditingPeriods] = useState(false);
  const [isSavingPeriods, setIsSavingPeriods] = useState(false);

  const p1Conf = periodSettings.find((p) => p.id === 'p1') || DEFAULT_PERIODS[0];
  const p2Conf = periodSettings.find((p) => p.id === 'p2') || DEFAULT_PERIODS[1];
  const p3Conf = periodSettings.find((p) => p.id === 'p3') || DEFAULT_PERIODS[2];
  const p4Conf = periodSettings.find((p) => p.id === 'p4') || DEFAULT_PERIODS[3];

  const handleSavePeriodSettings = async () => {
    setIsSavingPeriods(true);
    try {
      const updatedConfig = {
        ...(event.meditationConfig || {}),
        periods: periodSettings,
      };
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_event',
          id: event.id,
          updates: {
            meditationConfig: updatedConfig,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        event.meditationConfig = updatedConfig;
        setIsEditingPeriods(false);
        setSaveSuccessMsg('บันทึกการแก้ไขช่วงเวลาทั้ง 4 รอบลงในโครงการสำเร็จ');
        setTimeout(() => setSaveSuccessMsg(null), 3500);
        if (onAttendanceSaved) onAttendanceSaved();
      } else {
        toast.error('บันทึกไม่สำเร็จ: ' + (data.error || 'Unknown error'));
      }
    } catch (e: unknown) {
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อ: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsSavingPeriods(false);
    }
  };

  // Strictly deduplicate registrations by eventId and studentCode
  const uniqueRegistrations = useMemo(() => {
    const seen = new Set<string>();
    return registrations.filter((r) => {
      if (event?.id && r.eventId && r.eventId !== event.id) return false;
      const sCode = (r.studentCode || r.id || '').trim().toLowerCase();
      const key = `${r.eventId || event?.id || ''}_${sCode}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [registrations, event?.id]);

  // Available groups for this event
  const availableGroups = useMemo(() => {
    const groupNums = new Set<number>();
    uniqueRegistrations.forEach((r) => {
      if (r.groupNumber) groupNums.add(r.groupNumber);
      else if (r.groupName) {
        const m = r.groupName.match(/\d+/);
        if (m) groupNums.add(parseInt(m[0], 10));
      }
    });
    // Add default groups if none found
    if (groupNums.size === 0) {
      [1, 2, 3, 12].forEach((g) => groupNums.add(g));
    }
    return Array.from(groupNums).sort((a, b) => a - b);
  }, [uniqueRegistrations]);

  // Determine current active language/program
  const activeProgram = useMemo<'THAI' | 'ENGLISH'>(() => {
    if (programMode !== 'AUTO') return programMode;
    // Group 12 is explicitly Thai program (แม่ชี/ฆราวาส ภาคไทย)
    if (selectedGroup === 12) return 'THAI';
    // Check registrations in this group
    const inGroup = uniqueRegistrations.filter((r) => r.groupNumber === selectedGroup);
    const engCount = inGroup.filter((r) => r.programType === 'ENGLISH' || r.programType === 'INTER').length;
    if (inGroup.length > 0 && engCount > inGroup.length / 2) return 'ENGLISH';
    return 'THAI';
  }, [programMode, selectedGroup, uniqueRegistrations]);

  // Filtered registrations for selected group & search
  const groupRegistrations = useMemo(() => {
    return uniqueRegistrations.filter((r) => {
      // Group filter
      if (selectedGroup !== 'ALL') {
        const gNum = r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : 0);
        if (gNum !== selectedGroup) return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCode = r.studentCode.toLowerCase().includes(q);
        const matchName = r.studentName.toLowerCase().includes(q);
        if (!matchCode && !matchName) return false;
      }
      return true;
    });
  }, [uniqueRegistrations, selectedGroup, searchQuery]);

  // Current Group Assignment (Advisors & Vipassana Masters)
  const currentGroupAssignment = useMemo(() => {
    if (selectedGroup === 'ALL') return null;
    const gKey = String(selectedGroup);
    return event.meditationConfig?.groupAssignments?.[gKey] || null;
  }, [selectedGroup, event.meditationConfig?.groupAssignments]);

  // Detected Scanner / Staff names from recordedBy or group advisors
  const detectedScanners = useMemo(() => {
    const setNames = new Set<string>();
    uniqueRegistrations.forEach((r) => {
      const savedForDay = r.dailyAttendance?.[dayKey];
      if (!savedForDay) return;
      ['p1', 'p2', 'p3', 'p4'].forEach((pk) => {
        const staff = (savedForDay as any)[pk]?.recordedBy;
        if (staff && staff !== 'STAFF_SCANNER' && !staff.includes('@')) {
          setNames.add(staff);
        }
      });
    });
    if (currentGroupAssignment?.advisors) {
      currentGroupAssignment.advisors.forEach((a) => setNames.add(a));
    }
    return Array.from(setNames);
  }, [uniqueRegistrations, dayKey, currentGroupAssignment]);

  // Dynamic academic year for attendance print sheets
  const rawAcademicYear = event?.academicYear ? parseInt(event.academicYear, 10) : null;
  const eventYearTh = rawAcademicYear && rawAcademicYear > 2500 ? String(rawAcademicYear) : '2569';
  const eventYearCe = rawAcademicYear && rawAcademicYear > 2500 ? String(rawAcademicYear - 543) : '2026';

  // Sync / Initialize attendanceState when group or day changes (Default: UNCHECKED)
  const attendanceRows: StudentAttendanceRow[] = useMemo(() => {
    return groupRegistrations.map((r) => {
      const savedForDay = r.dailyAttendance?.[dayKey];
      const localState = attendanceState[r.id];

      const p1 = (localState?.p1 || (savedForDay?.p1?.status as PeriodStatus) || 'UNCHECKED');
      const p2 = (localState?.p2 || (savedForDay?.p2?.status as PeriodStatus) || 'UNCHECKED');
      const p3 = (localState?.p3 || (savedForDay?.p3?.status as PeriodStatus) || 'UNCHECKED');
      const p4 = (localState?.p4 || (savedForDay?.p4?.status as PeriodStatus) || 'UNCHECKED');
      const p1Time = timeState[r.id]?.p1 !== undefined ? timeState[r.id]?.p1 : (savedForDay?.p1?.checkInTime || '');
      const p2Time = timeState[r.id]?.p2 !== undefined ? timeState[r.id]?.p2 : (savedForDay?.p2?.checkInTime || '');
      const p3Time = timeState[r.id]?.p3 !== undefined ? timeState[r.id]?.p3 : (savedForDay?.p3?.checkInTime || '');
      const p4Time = timeState[r.id]?.p4 !== undefined ? timeState[r.id]?.p4 : (savedForDay?.p4?.checkInTime || '');
      const remark = localState?.remark ?? r.remarks ?? '';

      return {
        registrationId: r.id,
        studentCode: r.studentCode,
        studentName: r.studentName,
        groupSpecificCode: r.groupSpecificCode || '',
        vasa: r.vasa || '',
        groupNumber: r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : undefined),
        groupName: r.groupName,
        programType: r.programType,
        yearLevel: r.yearLevel,
        major: r.major,
        p1,
        p2,
        p3,
        p4,
        p1Time,
        p2Time,
        p3Time,
        p4Time,
        remark,
      };
    });
  }, [groupRegistrations, dayKey, attendanceState, timeState]);

  // Helper to read existing saved statuses for the active dayKey so editing one period never wipes other saved periods
  const getSavedDayRow = (regId: string): {
    p1: PeriodStatus;
    p2: PeriodStatus;
    p3: PeriodStatus;
    p4: PeriodStatus;
    remark?: string;
  } => {
    const reg = uniqueRegistrations.find((r) => r.id === regId);
    const savedForDay = reg?.dailyAttendance?.[dayKey];
    return {
      p1: (savedForDay?.p1?.status as PeriodStatus) || 'UNCHECKED',
      p2: (savedForDay?.p2?.status as PeriodStatus) || 'UNCHECKED',
      p3: (savedForDay?.p3?.status as PeriodStatus) || 'UNCHECKED',
      p4: (savedForDay?.p4?.status as PeriodStatus) || 'UNCHECKED',
      remark: reg?.remarks,
    };
  };

  // Handler to toggle / set a period status (scoped strictly to active dayKey; clicking same active status toggles back to UNCHECKED)
  const handleSetPeriodStatus = (regId: string, period: 'p1' | 'p2' | 'p3' | 'p4', status: PeriodStatus) => {
    const baseSaved = getSavedDayRow(regId);
    setAttendanceStateByDay((prevByDay) => {
      const dayMap = prevByDay[dayKey] || {};
      const current = dayMap[regId] || baseSaved;
      const newStatus = current[period] === status ? 'UNCHECKED' : status;
      return {
        ...prevByDay,
        [dayKey]: {
          ...dayMap,
          [regId]: {
            ...current,
            [period]: newStatus,
          },
        },
      };
    });
  };

  // Handler to set remark (scoped strictly to active dayKey)
  const handleSetRemark = (regId: string, remark: string) => {
    const baseSaved = getSavedDayRow(regId);
    setAttendanceStateByDay((prevByDay) => {
      const dayMap = prevByDay[dayKey] || {};
      const current = dayMap[regId] || baseSaved;
      return {
        ...prevByDay,
        [dayKey]: {
          ...dayMap,
          [regId]: {
            ...current,
            remark,
          },
        },
      };
    });
  };

  // Mark all students present for a specific period (active dayKey only)
  const handleMarkAllPeriodPresent = (period: 'p1' | 'p2' | 'p3' | 'p4') => {
    setAttendanceStateByDay((prevByDay) => {
      const updatedDay: DayAttendanceMap = { ...(prevByDay[dayKey] || {}) };
      groupRegistrations.forEach((r) => {
        const current = updatedDay[r.id] || getSavedDayRow(r.id);
        updatedDay[r.id] = {
          ...current,
          [period]: 'PRESENT',
        };
      });
      return {
        ...prevByDay,
        [dayKey]: updatedDay,
      };
    });
  };

  // Mark all students present for all 4 periods on active dayKey only
  const handleMarkAllTodayPresent = () => {
    setAttendanceStateByDay((prevByDay) => {
      const updatedDay: DayAttendanceMap = { ...(prevByDay[dayKey] || {}) };
      groupRegistrations.forEach((r) => {
        const current = updatedDay[r.id] || getSavedDayRow(r.id);
        updatedDay[r.id] = {
          ...current,
          p1: 'PRESENT',
          p2: 'PRESENT',
          p3: 'PRESENT',
          p4: 'PRESENT',
        };
      });
      return {
        ...prevByDay,
        [dayKey]: updatedDay,
      };
    });
  };

  // Reset all students in group to UNCHECKED (รอเช็ค) on active dayKey only
  const handleResetAllTodayUnchecked = () => {
    setAttendanceStateByDay((prevByDay) => {
      const updatedDay: DayAttendanceMap = { ...(prevByDay[dayKey] || {}) };
      groupRegistrations.forEach((r) => {
        const current = updatedDay[r.id] || getSavedDayRow(r.id);
        updatedDay[r.id] = {
          ...current,
          p1: 'UNCHECKED',
          p2: 'UNCHECKED',
          p3: 'UNCHECKED',
          p4: 'UNCHECKED',
        };
      });
      return {
        ...prevByDay,
        [dayKey]: updatedDay,
      };
    });
  };

  // Live status summary counters for the current group
  const liveStatusCounts = useMemo(() => {
    let present = 0;
    let late = 0;
    let sick = 0;
    let absent = 0;
    let unchecked = 0;

    attendanceRows.forEach((r) => {
      [r.p1, r.p2, r.p3, r.p4].forEach((st) => {
        if (st === 'PRESENT') present++;
        else if (st === 'LATE') late++;
        else if (st === 'SICK') sick++;
        else if (st === 'ABSENT') absent++;
        else unchecked++;
      });
    });

    return { present, late, sick, absent, unchecked, total: attendanceRows.length * 4 };
  }, [attendanceRows]);

  // Handler to set individual period time (scoped strictly to active dayKey)
  const handleSetPeriodTime = (regId: string, period: 'p1' | 'p2' | 'p3' | 'p4', timeStr: string) => {
    setTimeStateByDay((prevByDay) => {
      const dayTimeMap = prevByDay[dayKey] || {};
      return {
        ...prevByDay,
        [dayKey]: {
          ...dayTimeMap,
          [regId]: {
            ...dayTimeMap[regId],
            [period]: timeStr,
          },
        },
      };
    });
  };

  // Auto-evaluate late status based on check-in times (active dayKey only)
  const handleAutoEvaluateLate = () => {
    setAttendanceStateByDay((prevByDay) => ({
      ...prevByDay,
      [dayKey]: evaluateLateAttendanceState({
        prev: prevByDay[dayKey] || {},
        attendanceRows,
        timeState: timeStateByDay[dayKey] || {},
        periods: { p1: p1Conf, p2: p2Conf, p3: p3Conf, p4: p4Conf },
        lateGraceMinutes,
      }),
    }));

    setSaveSuccessMsg(`ปรับสถานะ มา/สาย ให้ทุกคนตามเกณฑ์เวลาเกิน ${lateGraceMinutes} นาที เรียบร้อย`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Save attendance to server
  const handleSaveAttendance = async () => {
    setIsSaving(true);
    setSaveSuccessMsg(null);
    try {
      const records = attendanceRows.map((row) => ({
        registrationId: row.registrationId,
        p1: { status: row.p1, checkInTime: row.p1Time },
        p2: { status: row.p2, checkInTime: row.p2Time },
        p3: { status: row.p3, checkInTime: row.p3Time },
        p4: { status: row.p4, checkInTime: row.p4Time },
        remark: row.remark,
      }));

      let res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_vipassana_attendance',
          eventId: event.id,
          dayKey,
          records,
        }),
      });

      // Auto-recover session on mobile if 401/403
      if (res.status === 401 || res.status === 403) {
        const localUser = getAuthUser();
        if (localUser && (localUser.email || localUser.id)) {
          await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sync-session',
              email: localUser.email,
              gmail: localUser.gmail,
              id: localUser.id,
              rememberMe: true,
            }),
          });
          res = await fetch('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_vipassana_attendance',
              eventId: event.id,
              dayKey,
              records,
            }),
          });
        }
      }

      const data = await res.json();
      if (data.success) {
        // Reflect confirmed save for THIS dayKey only and clear this day's local draft
        // (never touches any other dayKey)
        const savedMap = new Map(records.map((rec) => [rec.registrationId, rec]));
        registrations.forEach((reg) => {
          const rec = savedMap.get(reg.id);
          if (!rec) return;
          if (!reg.dailyAttendance) reg.dailyAttendance = {};
          const existingDay = reg.dailyAttendance[dayKey] || {};
          reg.dailyAttendance[dayKey] = {
            p1: { ...existingDay.p1, ...rec.p1 },
            p2: { ...existingDay.p2, ...rec.p2 },
            p3: { ...existingDay.p3, ...rec.p3 },
            p4: { ...existingDay.p4, ...rec.p4 },
          };
          if (rec.remark !== undefined) reg.remarks = rec.remark;
        });
        setAttendanceStateByDay((prev) => {
          const next = { ...prev };
          delete next[dayKey];
          return next;
        });
        setTimeStateByDay((prev) => {
          const next = { ...prev };
          delete next[dayKey];
          return next;
        });

        setSaveSuccessMsg(`บันทึกเวลาปฏิบัติธรรมวันที่ ${selectedDayNumber} (${records.length} รูป/คน) สำเร็จเรียบร้อย`);
        setTimeout(() => setSaveSuccessMsg(null), 4000);
        if (onAttendanceSaved) onAttendanceSaved();
      } else {
        toast.error('เกิดข้อผิดพลาดในการบันทึก: ' + (data.error || 'Unknown error'));
      }
    } catch (e: unknown) {
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อ: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsSaving(false);
    }
  };

  // Calculate stats for current day
  const stats = useMemo(() => computeDailyAttendanceStats(attendanceRows), [attendanceRows]);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);

  const handlePrintA4 = () => {
    if (viewMode === 'SPECIAL_SESSIONS') {
      window.print();
      return;
    }
    if (viewMode !== 'PRINT_PREVIEW') {
      setViewMode('PRINT_PREVIEW');
      setTimeout(() => {
        window.print();
      }, 300);
    } else {
      window.print();
    }
  };

  const handleExportPdf = async () => {
    if (viewMode !== 'PRINT_PREVIEW') {
      setViewMode('PRINT_PREVIEW');
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    setIsExportingPdf(true);
    setExportProgress('กำลังเตรียมข้อมูลเอกสาร PDF...');

    try {
      const progName = activeProgram === 'ENGLISH' ? 'English' : 'Thai';
      const fileName = `vipassana_attendance_day_${selectedDayNumber || 1}_group_${selectedGroup}_${progName}.pdf`;
      await exportMultiPagePdf({
        elementId: 'official-a4-sheet',
        fileName,
        scale: 2,
        format: 'a4',
        orientation: 'portrait',
      });
    } catch (err) {
      console.error('Failed to export PDF:', err);
      toast.error('เกิดข้อผิดพลาดในการสร้างไฟล์ PDF กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  const [isFullScreen, setIsFullScreen] = useState<boolean>(true);

  if (!isOpen) return null;

  return (
    <div
      id="vipassana-attendance-root"
      className={
        isFullScreen
          ? 'fixed inset-0 z-50 flex flex-col bg-white overflow-hidden print:p-0 print:bg-white print:static print:block print:overflow-visible animate-in fade-in duration-150'
          : 'fixed inset-0 z-50 overflow-hidden sm:overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 print:p-0 print:bg-white print:static print:block print:overflow-visible'
      }
    >
      {/* Container Card / Full-Page Workspace */}
      <div
        className={`${
          isFullScreen
            ? 'bg-white w-full h-[100dvh] flex flex-col overflow-hidden'
            : 'bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-200 w-full max-w-6xl h-[100dvh] sm:h-auto sm:max-h-[94vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200'
        } ${
          isBadgesModalOpen ||
          isLiveScannerOpen ||
          isInterviewModalOpen ||
          isCombinedEvalModalOpen ||
          isGroupAssignmentModalOpen
            ? 'print:hidden'
            : 'print:shadow-none print:border-none print:max-h-none print:w-full print:p-0 print:static print:block print:overflow-visible print:h-auto'
        }`}
      >
        
        {/* MODAL HEADER (Hidden in Print) */}
        <VipassanaAttendanceSheetHeader
          event={event}
          activeProgram={activeProgram}
          viewMode={viewMode}
          setViewMode={setViewMode}
          isEditingPeriods={isEditingPeriods}
          setIsEditingPeriods={setIsEditingPeriods}
          isFullScreen={isFullScreen}
          onToggleFullScreen={() => setIsFullScreen((prev) => !prev)}
          onPrintA4={handlePrintA4}
          onOpenLiveScanner={() => {
            setScannerInitialSpecialSessionId(null);
            setIsLiveScannerOpen(true);
          }}
          onOpenBadgesModal={() => setIsBadgesModalOpen(true)}
          onOpenInterviewModal={() => setIsInterviewModalOpen(true)}
          onOpenCombinedEvalModal={() => setIsCombinedEvalModalOpen(true)}
          onOpenGroupAssignmentModal={() => setIsGroupAssignmentModalOpen(true)}
          onClose={onClose}
        />

        {/* CONTROLS TOOLBAR (Hidden in Print) */}
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col gap-1.5 sm:gap-2 text-xs shrink-0 print:hidden">
          {/* Primary Row: Compact single-row Group + Day on mobile, full controls on desktop */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap w-full sm:w-auto">
              {/* Group Selector */}
              <div className="flex items-center gap-1 bg-white px-2 sm:px-2.5 py-1 rounded-xl border border-slate-300 shadow-2xs flex-1 sm:flex-initial min-w-0">
                <Users className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span className="font-bold text-slate-700 hidden sm:inline">กลุ่ม:</span>
                <select
                  value={selectedGroup}
                  onChange={(e) => {
                    const val = e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10);
                    setSelectedGroup(val);
                  }}
                  className="bg-transparent font-bold text-purple-950 outline-none cursor-pointer w-full sm:w-auto truncate text-[11.5px] sm:text-xs"
                >
                  {availableGroups.map((g) => (
                    <option key={g} value={g}>
                      {formatGroupDisplay(g, registrations, event.meditationConfig?.groupAssignments?.[String(g)]?.groupName)}
                    </option>
                  ))}
                  <option value="ALL">ทุกกลุ่ม (All Groups)</option>
                </select>
              </div>

              {/* Day Selector (Only for 4-Period mode & 4-Period Print) */}
              {viewMode !== 'SPECIAL_SESSIONS' && viewMode !== 'SUMMARY' && (
                <div className="flex items-center gap-1 bg-white px-2 sm:px-2.5 py-1 rounded-xl border border-slate-300 shadow-2xs flex-1 sm:flex-initial min-w-0">
                  <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="font-bold text-slate-700 hidden sm:inline">วันที่:</span>
                  <select
                    value={showPrintDate ? String(selectedDayNumber) : 'BLANK'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'BLANK') {
                        setShowPrintDate(false);
                      } else {
                        setSelectedDayNumber(parseInt(val, 10));
                        setShowPrintDate(true);
                      }
                    }}
                    className="bg-transparent font-bold text-amber-950 outline-none cursor-pointer w-full sm:w-auto truncate text-[11.5px] sm:text-xs"
                  >
                    <option value="BLANK">....... (เว้นว่างให้กรอกวันที่เอง)</option>
                    {Array.from(
                      { length: computeEventTotalDays(event.startDate, event.endDate, 12) },
                      (_, i) => i + 1
                    ).map((d) => {
                      const info = computeEventDayDateInfo(
                        event.startDate,
                        d,
                        parseInt(eventYearCe, 10) || 2026
                      );
                      const dText = formatAttendanceNumeral(d, useThaiNumerals);
                      const domText = formatAttendanceNumeral(info.dayOfMonth, useThaiNumerals);
                      return (
                        <option key={d} value={String(d)}>
                          วันที่ {dText} ({domText} {info.monthShortTh})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Compact Mobile Options/Expand Trigger on the SAME row (only when not SPECIAL_SESSIONS / SUMMARY) */}
              {viewMode !== 'SPECIAL_SESSIONS' && viewMode !== 'SUMMARY' && (
                <button
                  type="button"
                  onClick={() => setIsToolbarCollapsed((v) => !v)}
                  className="sm:hidden px-2 py-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-[11px] flex items-center gap-0.5 transition cursor-pointer shadow-2xs shrink-0"
                  title={isToolbarCollapsed ? 'คลี่แถบค้นหาและปุ่มเครื่องมือออก' : 'หุบแถบเครื่องมือ'}
                >
                  <SlidersHorizontal className="w-3 h-3 text-purple-700" />
                  {isToolbarCollapsed ? (
                    <ChevronDown className="w-3.5 h-3.5 text-purple-700" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-purple-700" />
                  )}
                </button>
              )}

              {/* Thai / Arabic Numeral Toggle for Official Document (Shown on desktop, or mobile Print mode / expanded) */}
              <div
                className={`${
                  viewMode === 'PRINT_PREVIEW' ? 'flex' : 'hidden md:flex'
                } items-center gap-1 bg-white px-2 py-0.5 rounded-xl border border-slate-300 shadow-2xs`}
                title="เลือกรูปแบบตัวเลขบนเอกสารทางการ (เลขอารบิก 0-9 หรือ เลขไทย ๐-๙)"
              >
                <span className="font-bold text-slate-600 text-[11px] px-0.5">ตัวเลข:</span>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleSetUseThaiNumerals(false)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      !useThaiNumerals
                        ? 'bg-purple-700 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    123
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetUseThaiNumerals(true)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      useThaiNumerals
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    ๑๒๓ ไทย
                  </button>
                </div>
              </div>
            </div>

            {/* Right Controls (Desktop): Options & Collapse/Expand */}
            {viewMode !== 'SPECIAL_SESSIONS' && viewMode !== 'SUMMARY' && (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isToolbarCollapsed) {
                      setIsToolbarCollapsed(false);
                      setShowAdvancedControls(true);
                    } else {
                      setShowAdvancedControls((v) => !v);
                    }
                  }}
                  className={`px-2 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    showAdvancedControls && !isToolbarCollapsed
                      ? 'bg-purple-700 text-white border-purple-700 shadow-2xs'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                  title="แสดง/ซ่อนตัวเลือกเพิ่มเติม (แบบฟอร์ม, จัดการกลุ่ม, พิมพ์ A4/PDF)"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>ตัวเลือก</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsToolbarCollapsed((v) => !v)}
                  className="px-2 py-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-[11px] flex items-center gap-0.5 transition cursor-pointer shadow-2xs"
                  title={isToolbarCollapsed ? 'คลี่แถบค้นหาและปุ่มเครื่องมือออก' : 'หุบแถบเครื่องมือเพื่อขยายพื้นที่ดูรายชื่อผู้ปฏิบัติ'}
                >
                  {isToolbarCollapsed ? (
                    <>
                      <span>คลี่ออก</span>
                      <ChevronDown className="w-3.5 h-3.5 text-purple-700" />
                    </>
                  ) : (
                    <>
                      <span>หุบเข้า</span>
                      <ChevronUp className="w-3.5 h-3.5 text-purple-700" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Collapsible Section: Search & Quick Actions (Hidden in SPECIAL_SESSIONS and SUMMARY modes) */}
          {!isToolbarCollapsed && viewMode !== 'SPECIAL_SESSIONS' && viewMode !== 'SUMMARY' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1.5 border-t border-slate-200/70">
              {/* Search Box in interactive mode */}
              {viewMode === 'INTERACTIVE' && (
                <div className="relative flex-1 sm:flex-initial min-w-[160px]">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="ค้นหารหัส หรือชื่อนิสิต..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full sm:w-48 pl-8 pr-2.5 py-1 bg-white rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>
              )}

              {/* Red rectangle area: Quick Batch Actions & Live Status Badges */}
              {viewMode === 'INTERACTIVE' && (
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Status Badges */}
                  <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 rounded-xl text-[11px] font-bold text-slate-600 border border-slate-200">
                    <span className="text-emerald-700">🟢 มา: {liveStatusCounts.present}</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-amber-700">🟡 สาย: {liveStatusCounts.late}</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-blue-700">🔵 ป่วย: {liveStatusCounts.sick}</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-rose-700">🔴 ขาด: {liveStatusCounts.absent}</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-500">⚪ รอเช็ค: {liveStatusCounts.unchecked}</span>
                  </div>

                  {/* Batch Action Buttons */}
                  <button
                    type="button"
                    onClick={handleMarkAllTodayPresent}
                    className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs transition flex items-center gap-1 cursor-pointer shadow-2xs"
                    title="ทำเครื่องหมายว่านิสิตทั้งกลุ่มนี้ มาครบทุกรอบ"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>เช็คมาทั้งหมด</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetAllTodayUnchecked}
                    className="px-2.5 py-1 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs transition flex items-center gap-1 cursor-pointer shadow-2xs"
                    title="รีเซ็ตสถานะทุกคนในกลุ่มนี้กลับเป็น รอเช็ค ทั้งหมด"
                  >
                    <span>⚪ รีเซ็ตเป็นรอเช็ค</span>
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1.5 flex-wrap ml-auto">
                <button
                  type="button"
                  onClick={() => setIsLiveScannerOpen(true)}
                  className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-1 cursor-pointer shadow-xs"
                  title="เปิดจุดสแกนเช็คชื่ออัตโนมัติ (กล้องมือถือ/ปืนสแกนบาร์โค้ด)"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>จุดสแกนสด</span>
                </button>

                {viewMode === 'INTERACTIVE' && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveAttendance}
                    className="px-3 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition flex items-center gap-1 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'กำลังบันทึก...' : `บันทึก (วันที่ ${selectedDayNumber})`}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hidden by Default (Advanced Controls): Form Type, Manage Group, Periods, PDF/A4 */}
          {viewMode !== 'SPECIAL_SESSIONS' && !isToolbarCollapsed && showAdvancedControls && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 animate-in fade-in duration-150">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Language / Program Mode */}
                <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl border border-slate-300 text-xs">
                  <Globe className="w-3.5 h-3.5 text-blue-600" />
                  <span className="font-bold text-slate-700">แบบฟอร์ม:</span>
                  <select
                    value={programMode}
                    onChange={(e) => setProgramMode(e.target.value as 'AUTO' | 'THAI' | 'ENGLISH')}
                    className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="AUTO">อัตโนมัติตามกลุ่ม</option>
                    <option value="THAI">🇹🇭 ภาษาไทย (บรรพชิต/คฤหัสถ์)</option>
                    <option value="ENGLISH">🌐 English Program</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setIsGroupAssignmentModalOpen(true)}
                  className="px-2.5 py-1 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-indigo-600" />
                  <span>👥 จัดการผู้ดูแลประจำกลุ่ม</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditingPeriods((v) => !v)}
                  className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs ${
                    isEditingPeriods
                      ? 'bg-purple-700 text-white border-purple-700'
                      : 'border-purple-300 bg-white hover:bg-purple-50 text-purple-900'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 text-purple-600" />
                  <span>⚙️ แก้ไขช่วงเวลา 4 รอบ</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsBadgesModalOpen(true)}
                  className="px-2.5 py-1 rounded-xl border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span>พิมพ์ป้ายคล้องคอ</span>
                </button>

                {viewMode === 'INTERACTIVE' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      disabled={isExportingPdf}
                      className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
                      <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'บันทึก PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('PRINT_PREVIEW')}
                      className="px-2.5 py-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] transition flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-500" />
                      <span>แบบฟอร์มพิมพ์ A4</span>
                    </button>
                  </>
                ) : (
                  <>
                    <label className="flex items-center gap-1 text-[11px] text-slate-600 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={printBlankRows}
                        onChange={(e) => setPrintBlankRows(e.target.checked)}
                        className="rounded text-purple-600 focus:ring-purple-500"
                      />
                      <span>พิมพ์เปล่า</span>
                    </label>
                    {!printBlankRows && (
                      <label className="flex items-center gap-1 text-[11px] text-purple-950 font-bold bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hideCheckmarks}
                          onChange={(e) => setHideCheckmarks(e.target.checked)}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span>ซ่อน ✓</span>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      disabled={isExportingPdf}
                      className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
                      <span>บันทึก PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintA4}
                      className="px-3 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>สั่งพิมพ์ A4</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ACTIVE GROUP ASSIGNMENT INFO BANNER (Visible when expanded) */}
        {!isToolbarCollapsed && showAdvancedControls && selectedGroup !== 'ALL' && (
          <div className="px-4 py-2 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                ผู้รับผิดชอบ{formatGroupDisplay(selectedGroup, registrations, event.meditationConfig?.groupAssignments?.[String(selectedGroup)]?.groupName)}:
              </span>
              <div className="flex items-center gap-1.5 text-slate-700">
                <span className="font-semibold text-indigo-900">อาจารย์/ผู้ช่วย:</span>
                {currentGroupAssignment?.advisors && currentGroupAssignment.advisors.length > 0 ? (
                  <span className="font-medium text-slate-800 bg-white px-2 py-0.5 rounded-md border border-indigo-200">
                    {currentGroupAssignment.advisors.join('  /  ')}
                  </span>
                ) : (
                  <span className="italic text-slate-400">ยังไม่ได้ระบุ</span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-slate-700">
                <span className="font-semibold text-amber-900">พระวิปัสสนาจารย์:</span>
                {currentGroupAssignment?.vipassanaMasters && currentGroupAssignment.vipassanaMasters.length > 0 ? (
                  <span className="font-medium text-slate-800 bg-white px-2 py-0.5 rounded-md border border-amber-200">
                    {currentGroupAssignment.vipassanaMasters.join('  /  ')}
                  </span>
                ) : (
                  <span className="italic text-slate-400">ยังไม่ได้ระบุ</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsGroupAssignmentModalOpen(true)}
              className="text-xs font-bold text-indigo-700 hover:text-indigo-900 underline flex items-center gap-1 cursor-pointer"
            >
              แก้ไขการมอบหมายกลุ่มนี้ ✎
            </button>
          </div>
        )}

        {/* EXPORT PROGRESS NOTIFICATION */}
        {exportProgress && (
          <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white px-4 py-2.5 text-xs flex items-center justify-between shrink-0 shadow-inner animate-in fade-in print:hidden">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-amber-300" />
              <span className="font-bold">{exportProgress}</span>
            </div>
            <span className="text-[11px] text-purple-200 hidden sm:inline">
              ⚡ ระบบกำลังสร้างเอกสาร PDF คุณภาพสูง กรุณารอสักครู่...
            </span>
          </div>
        )}

        {/* SUCCESS NOTIFICATION */}
        {saveSuccessMsg && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2 print:hidden">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {/* MODAL BODY */}
        {viewMode === 'SPECIAL_SESSIONS' ? (
          <VipassanaSpecialSessionsPanel
            event={event}
            registrations={uniqueRegistrations}
            selectedGroup={selectedGroup}
            useThaiNumerals={useThaiNumerals}
            advisors={currentGroupAssignment?.advisors}
            onOpenScannerForSession={(sessionId) => {
              setScannerInitialSpecialSessionId(sessionId);
              setIsLiveScannerOpen(true);
            }}
            onDataUpdated={onAttendanceSaved}
            onPrintA4={() => window.print()}
          />
        ) : viewMode === 'SUMMARY' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 print:p-0 print:overflow-visible print:h-auto print:block">
            <VipassanaAttendanceSummaryPanel
              event={event}
              registrations={uniqueRegistrations}
              selectedGroup={selectedGroup}
              onSelectGroup={setSelectedGroup}
              localAttendanceByDay={attendanceStateByDay}
              useThaiNumerals={useThaiNumerals}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onDataUpdated={onAttendanceSaved}
              onPrintSummary={() => window.print()}
            />
          </div>
        ) : (
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 print:p-0 print:overflow-visible print:h-auto print:block">
          {viewMode === 'INTERACTIVE' ? (
            /* VIEW 1: INTERACTIVE ATTENDANCE TABLE */
            <>
              <div className="space-y-4 print:hidden">
              {/* PERIOD TIMES EDIT DRAWER */}
              {isEditingPeriods && (
                <VipassanaPeriodEditDrawer
                  periodSettings={periodSettings}
                  setPeriodSettings={setPeriodSettings}
                  isSavingPeriods={isSavingPeriods}
                  onSave={handleSavePeriodSettings}
                  onClose={() => setIsEditingPeriods(false)}
                />
              )}

              {/* Stat Summary Cards & Period Summary (Shown when options expanded so mobile table is immediately visible) */}
              {!isToolbarCollapsed && showAdvancedControls && (
                <VipassanaAttendanceStatsBar
                  p1Conf={p1Conf}
                  p2Conf={p2Conf}
                  p3Conf={p3Conf}
                  p4Conf={p4Conf}
                  stats={stats}
                  isEditingPeriods={isEditingPeriods}
                  setIsEditingPeriods={setIsEditingPeriods}
                  onMarkAllPeriodPresent={handleMarkAllPeriodPresent}
                />
              )}

              {/* Dynamic Late Evaluation Toolbar */}
              {!isToolbarCollapsed && showAdvancedControls && (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-purple-50/70 border border-purple-200/90 px-3.5 py-2.5 rounded-2xl text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Timer className="w-4 h-4 text-purple-700 shrink-0" />
                    <span className="font-extrabold text-purple-950">
                      ปรับสถานะสายอัตโนมัติจากเวลาที่บันทึกไว้:
                    </span>
                    <span className="text-slate-600">หากเวลาเข้าเกิน</span>
                    <select
                      value={lateGraceMinutes}
                      onChange={(e) => setLateGraceMinutes(parseInt(e.target.value, 10))}
                      className="px-2 py-1 bg-white rounded-lg border border-purple-300 font-extrabold text-purple-950 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                    >
                      <option value={10}>10 นาที</option>
                      <option value={15}>15 นาที (มาตรฐาน)</option>
                      <option value={20}>20 นาที</option>
                      <option value={30}>30 นาที (ผ่อนปรน)</option>
                      <option value={45}>45 นาที</option>
                    </select>
                    <span className="text-slate-600 font-medium">จากเวลาเริ่มรอบ ➔ ปรับเป็น "สาย"</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoEvaluateLate}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition cursor-pointer shadow-xs flex items-center gap-1.5"
                    title="คำนวณและปรับสถานะ มา/สาย ให้ทุกคนในกลุ่มตามเวลาที่บันทึกไว้ทันที"
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>คำนวณปรับสถานะสาย</span>
                  </button>
                </div>
              )}

              {/* Attendance Table */}
              <VipassanaAttendanceTable
                attendanceRows={attendanceRows}
                selectedGroup={selectedGroup}
                p1Conf={p1Conf}
                p2Conf={p2Conf}
                p3Conf={p3Conf}
                p4Conf={p4Conf}
                setIsEditingPeriods={setIsEditingPeriods}
                handleSetPeriodStatus={handleSetPeriodStatus}
                handleSetTime={handleSetPeriodTime}
                handleSetRemark={handleSetRemark}
              />

              {/* Rules Alert Box */}
              <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>เกณฑ์การประเมินการเข้าร่วมวิปัสสนากัมมัฏฐาน:</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-slate-700 text-[11px]">
                  <li>นิสิตจะต้องลงชื่อตามช่วงเวลาที่กำหนดให้ข้างต้นนี้ หากไม่ลงชื่อตามช่วงเวลาที่กำหนด ถือว่าขาดในช่วงระยะเวลานั้น ๆ</li>
                  <li><strong>หากขาด ๔ ช่วงเวลา เท่ากับว่าขาด ๑ วัน และถือว่าไม่ผ่านการปฏิบัติ</strong></li>
                  <li>In order to get one full-day credit, you must sign in for 4 periods which can be done in different days.</li>
                </ul>
              </div>
            </div>

            {/* Mounted in DOM for instant, reliable background print without switching views */}
            <div className="hidden print:block">
              <VipassanaAttendancePrintSheet
                activeProgram={activeProgram}
                selectedDayNumber={selectedDayNumber}
                selectedGroup={selectedGroup}
                p1Conf={p1Conf}
                p2Conf={p2Conf}
                p3Conf={p3Conf}
                p4Conf={p4Conf}
                printBlankRows={printBlankRows}
                hideCheckmarks={hideCheckmarks}
                attendanceRows={attendanceRows}
                advisors={currentGroupAssignment?.advisors}
                scannerStaff={scannerStaff}
                eventYearTh={eventYearTh}
                eventYearCe={eventYearCe}
                showPrintDate={showPrintDate}
                useThaiNumerals={useThaiNumerals}
                customLocation={customLocation}
                eventStartDate={event.startDate}
              />
            </div>
          </>
          ) : (
            /* VIEW 2: OFFICIAL PRINTABLE A4 FORM */
            <div className="flex flex-col items-center space-y-4 print:space-y-0 print:block print:w-full">
              {/* Print Header Controls (Hidden during physical print) */}
              <VipassanaAttendancePrintControls
                scannerStaff={scannerStaff}
                setScannerStaff={setScannerStaff}
                detectedScanners={detectedScanners}
                printBlankRows={printBlankRows}
                setPrintBlankRows={setPrintBlankRows}
                hideCheckmarks={hideCheckmarks}
                setHideCheckmarks={setHideCheckmarks}
                showPrintDate={showPrintDate}
                onToggleShowPrintDate={() => setShowPrintDate((v) => !v)}
                isExportingPdf={isExportingPdf}
                onExportPdf={handleExportPdf}
                onPrintA4={handlePrintA4}
                customLocation={customLocation}
                setCustomLocation={setCustomLocation}
                eventLocation={event.location}
              />

              <VipassanaAttendancePrintSheet
                activeProgram={activeProgram}
                selectedDayNumber={selectedDayNumber}
                selectedGroup={selectedGroup}
                p1Conf={p1Conf}
                p2Conf={p2Conf}
                p3Conf={p3Conf}
                p4Conf={p4Conf}
                printBlankRows={printBlankRows}
                hideCheckmarks={hideCheckmarks}
                attendanceRows={attendanceRows}
                advisors={currentGroupAssignment?.advisors}
                scannerStaff={scannerStaff}
                eventYearTh={eventYearTh}
                eventYearCe={eventYearCe}
                showPrintDate={showPrintDate}
                useThaiNumerals={useThaiNumerals}
                customLocation={customLocation}
                eventStartDate={event.startDate}
              />
            </div>
          )}
        </div>
        )}

        {/* MODAL FOOTER */}
        <div className="px-3 py-2 sm:p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs shrink-0 print:hidden">
          <div className="text-slate-500 min-w-0 truncate text-[11px] sm:text-xs">
            {viewMode === 'SPECIAL_SESSIONS' ? (
              <>
                <span className="sm:hidden">บันทึกอัตโนมัติทันทีเมื่อติ๊ก/สแกน</span>
                <span className="hidden sm:inline">
                  โหมดกิจกรรมพิเศษ (พิธีเปิด / รับบัตร / บรรยายพิเศษ) • บันทึกอัตโนมัติทันทีเมื่อกดติ๊กหรือสแกน
                </span>
              </>
            ) : (
              <>
                <span className="sm:hidden">
                  <strong>{attendanceRows.length}</strong> คน • วันที่ {selectedDayNumber}
                </span>
                <span className="hidden sm:inline">
                  แสดงนิสิตทั้งหมด <strong>{attendanceRows.length}</strong> รายการ • วันที่ {selectedDayNumber} ({dayKey})
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer transition whitespace-nowrap"
            >
              ปิด
            </button>
            {viewMode === 'INTERACTIVE' && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveAttendance}
                className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer transition shadow-sm disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึก'}</span>
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Badges Modal */}
      {isBadgesModalOpen && (
        <VipassanaBadgesModal
          isOpen={isBadgesModalOpen}
          onClose={() => setIsBadgesModalOpen(false)}
          event={event}
          registrations={registrations}
        />
      )}

      {/* Live Scanner Modal */}
      {isLiveScannerOpen && (
        <VipassanaLiveScannerModal
          isOpen={isLiveScannerOpen}
          onClose={() => {
            setIsLiveScannerOpen(false);
            setScannerInitialSpecialSessionId(null);
          }}
          event={event}
          registrations={registrations}
          initialSpecialSessionId={scannerInitialSpecialSessionId}
          onCheckInRecorded={() => {
            if (onAttendanceSaved) onAttendanceSaved();
          }}
        />
      )}

      {/* Vipassana Interview Sheet Modal (สติปัฏฐาน 4) */}
      {isInterviewModalOpen && (
        <VipassanaInterviewSheetModal
          isOpen={isInterviewModalOpen}
          onClose={() => setIsInterviewModalOpen(false)}
          event={event}
          registrations={registrations}
          onSaved={onAttendanceSaved}
        />
      )}

      {/* Vipassana Combined Evaluation Modal (ประเมินผล 2 มิติ & ออกวุฒิบัตร) */}
      {isCombinedEvalModalOpen && (
        <VipassanaCombinedEvaluationModal
          isOpen={isCombinedEvalModalOpen}
          onClose={() => setIsCombinedEvalModalOpen(false)}
          event={event}
          registrations={registrations}
          onRefresh={onAttendanceSaved}
        />
      )}

      {/* Vipassana Group Assignment Modal (มอบหมายอาจารย์และพระวิปัสสนาจารย์ประจำกลุ่ม) */}
      {isGroupAssignmentModalOpen && (
        <VipassanaGroupAssignmentModal
          isOpen={isGroupAssignmentModalOpen}
          onClose={() => setIsGroupAssignmentModalOpen(false)}
          event={event}
          registrations={registrations}
          onAssignmentsSaved={() => {
            if (onAttendanceSaved) onAttendanceSaved();
          }}
        />
      )}
    </div>
  );
}
