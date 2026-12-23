'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  CheckCircle2,
  Save,
  Search,
  Users,
  Award,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Table as TableIcon,
  Camera,
  SlidersHorizontal,
  Lock,
  Unlock,
  BarChart3,
} from 'lucide-react';
import type { StudentEvent, EventRegistration, SatipatthanaChecklist } from '@/types/event';
import {
  VipassanaInterviewCardView,
  VipassanaInterviewTableView,
  VipassanaInterviewSummaryView,
  EditableInterviewRow,
  VipassanaGroupAssignmentModal,
  VipassanaRapidQrScannerModal,
  resolveInterviewMasterForGroup,
  findSavedMasterNameForGroup,
  filterInterviewRowsForSave,
  buildInterviewRowsForSession,
  buildInterviewSummaryData,
} from './vipassana';
import { getAuthUser } from '@/lib/auth-client';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { buildA4PrintCss, syncDynamicPrintStyle } from '@/lib/print';

interface VipassanaInterviewSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  initialOpenScanner?: boolean;
  onSaved?: () => void;
}

const CHECKLIST_FIELDS: Array<{
  key: keyof SatipatthanaChecklist;
  labelTh: string;
  labelEn: string;
  group: 'KAYA_MAIN' | 'KAYA_SUB' | 'VEDANA' | 'CITTA' | 'DHAMMA';
}> = [
  // กายานุปัสสนา - อิริยาบถหลัก
  { key: 'standing', labelTh: 'ขณะยืน', labelEn: 'Standing', group: 'KAYA_MAIN' },
  { key: 'walking', labelTh: 'ขณะเดิน', labelEn: 'Walking', group: 'KAYA_MAIN' },
  { key: 'sitting', labelTh: 'ขณะนั่ง', labelEn: 'Sitting', group: 'KAYA_MAIN' },
  { key: 'lying', labelTh: 'ขณะนอน', labelEn: 'Lying', group: 'KAYA_MAIN' },
  // กายานุปัสสนา - อิริยาบถย่อย
  { key: 'bathing', labelTh: 'สรงน้ำ', labelEn: 'Bath', group: 'KAYA_SUB' },
  { key: 'dressing', labelTh: 'นุ่งห่ม', labelEn: 'Dress', group: 'KAYA_SUB' },
  { key: 'eating', labelTh: 'ฉัน', labelEn: 'Eat', group: 'KAYA_SUB' },
  { key: 'toileting', labelTh: 'ขับถ่าย', labelEn: 'Toilet', group: 'KAYA_SUB' },
  { key: 'others', labelTh: 'อื่นๆ', labelEn: 'Others', group: 'KAYA_SUB' },
  // เวทนานุปัสสนา (ขณะยืน/นั่ง)
  { key: 'sukha', labelTh: 'สุข', labelEn: 'Happy', group: 'VEDANA' },
  { key: 'dukkha', labelTh: 'ทุกข์', labelEn: 'Suffer', group: 'VEDANA' },
  { key: 'upekkha', labelTh: 'เฉยๆ', labelEn: 'Neutral', group: 'VEDANA' },
  // จิตตานุปัสสนา (ขณะปฏิบัติ)
  { key: 'raga', labelTh: 'ราคะ', labelEn: 'Greed', group: 'CITTA' },
  { key: 'dosa', labelTh: 'โทสะ', labelEn: 'Hatred', group: 'CITTA' },
  { key: 'moha', labelTh: 'โมหะ', labelEn: 'Delusion', group: 'CITTA' },
  // ธัมมานุปัสสนา (ขณะปฏิบัติเกิด)
  { key: 'nivarana5', labelTh: 'นิวรณ์ 5', labelEn: '5 Hindrances', group: 'DHAMMA' },
  { key: 'ayatana6', labelTh: 'อายตนะ 6', labelEn: '6 Ayatanas', group: 'DHAMMA' },
];

export const VipassanaInterviewSheetModal: React.FC<VipassanaInterviewSheetModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  initialOpenScanner = false,
  onSaved,
}) => {
  const [programMode, setProgramMode] = useState<'AUTO' | 'THAI' | 'ENGLISH'>('AUTO');
  const [selectedGroup, setSelectedGroup] = useState<number | 'ALL'>('ALL');

  const isEnglishProgram = useMemo(() => {
    if (programMode === 'ENGLISH') return true;
    if (programMode === 'THAI') return false;
    return (
      event.targetProgram === 'ENGLISH' ||
      event.title.toLowerCase().includes('inter')
    );
  }, [programMode, event]);

  const [selectedSession, setSelectedSession] = useState<number>(1);
  const [activeView, setActiveView] = useState<'SESSION' | 'SUMMARY'>('SESSION');
  const [searchQuery, setSearchQuery] = useState('');
  const [meditationMaster, setMeditationMaster] = useState('');
  const [sessionDate, setSessionDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  // Responsive View Mode: CARD (Mobile-first touch) vs TABLE (Wide desktop grid)
  const [layoutMode, setLayoutMode] = useState<'CARD' | 'TABLE'>('CARD');
  // Collapsible Toolbar & Extra Controls (Hidden by default on mobile to maximize practitioner list area)
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState<boolean>(false);
  const [showAdvancedControls, setShowAdvancedControls] = useState<boolean>(false);
  // Lock Screen / Kiosk Mode (Enabled by default to prevent accidental exit when placing phone down)
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(true);

  const [rowsState, setRowsState] = useState<{
    sessionNumber: number;
    data: Record<string, EditableInterviewRow>;
  }>({ sessionNumber: 1, data: {} });
  // Cache recently saved entries per session until parent registrations prop refreshes
  const [recentlySavedBySession, setRecentlySavedBySession] = useState<
    Record<number, Record<string, EditableInterviewRow>>
  >({});
  const prevRegistrationsRef = useRef(registrations);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isGroupAssignmentModalOpen, setIsGroupAssignmentModalOpen] = useState(false);
  const [showRapidQrScanner, setShowRapidQrScanner] = useState(Boolean(initialOpenScanner));
  const hasRapidSavedRef = useRef(false);

  // Auto-open rapid QR scanner when launched via mobile QR deep link (action=INTERVIEW&scan=1 or AUTO)
  useEffect(() => {
    if (isOpen && initialOpenScanner) {
      setShowRapidQrScanner(true);
    }
  }, [isOpen, initialOpenScanner]);

  // Inject dedicated A4 Landscape print stylesheet and isolate portal on print so:
  // 1) Background admin page never bleeds into the print preview
  // 2) Multi-page tables repeat <thead> cleanly on every page
  // 3) Student rows and signature footer never split in half across page breaks
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    document.body.classList.add('vipassana-interview-print-open');

    const cleanupStyle = syncDynamicPrintStyle(
      'vipassana-interview-print-style',
      buildA4PrintCss({
        orientation: 'landscape',
        margin: '7mm 6mm 8mm 6mm',
        preserveColors: true,
        extraPrintRules: `
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          body.vipassana-interview-print-open > *:not(#vipassana-interview-print-portal) {
            display: none !important;
          }
          #vipassana-interview-print-portal {
            position: static !important;
            inset: auto !important;
            display: block !important;
            width: 100% !important;
            height: auto !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: none !important;
            animation: none !important;
            transform: none !important;
          }
          #vipassana-interview-print-portal .interview-print-surface {
            position: static !important;
            display: block !important;
            width: 100% !important;
            max-width: none !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #000000 !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            animation: none !important;
            transform: none !important;
          }
          #vipassana-interview-print-portal .interview-print-body {
            display: block !important;
            overflow: visible !important;
            height: auto !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          #vipassana-interview-print-portal .interview-print-table-wrap {
            display: block !important;
            overflow: visible !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
          #vipassana-interview-print-portal table.interview-print-table,
          #vipassana-interview-print-portal table.interview-print-summary-table {
            width: 100% !important;
            border-collapse: collapse !important;
            background: #ffffff !important;
            color: #000000 !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          #vipassana-interview-print-portal table.interview-print-table {
            table-layout: fixed !important;
          }
          #vipassana-interview-print-portal table.interview-print-table thead,
          #vipassana-interview-print-portal table.interview-print-summary-table thead {
            display: table-header-group !important;
          }
          #vipassana-interview-print-portal table.interview-print-table tfoot,
          #vipassana-interview-print-portal table.interview-print-summary-table tfoot {
            display: table-footer-group !important;
          }
          #vipassana-interview-print-portal table.interview-print-table tr,
          #vipassana-interview-print-portal table.interview-print-summary-table tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            background: #ffffff !important;
          }
          #vipassana-interview-print-portal table.interview-print-table th,
          #vipassana-interview-print-portal table.interview-print-table td,
          #vipassana-interview-print-portal table.interview-print-summary-table th,
          #vipassana-interview-print-portal table.interview-print-summary-table td {
            border: 1px solid #000000 !important;
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            word-wrap: break-word !important;
            overflow-wrap: break-word !important;
          }
          #vipassana-interview-print-portal table.interview-print-table thead th,
          #vipassana-interview-print-portal table.interview-print-summary-table thead th {
            background: #f8fafc !important;
            font-weight: 700 !important;
          }
          #vipassana-interview-print-portal table.interview-print-table thead tr.interview-print-context-row th,
          #vipassana-interview-print-portal table.interview-print-summary-table thead tr.interview-print-context-row th {
            background: #ffffff !important;
            border-top: none !important;
            border-left: none !important;
            border-right: none !important;
            border-bottom: 1.5px solid #000000 !important;
            padding: 0 2px 4px 2px !important;
          }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-no { width: 4.5% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-name { width: 16.5% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-age { width: 2.6% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-vasa { width: 2.9% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-group { width: 2.5% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-year { width: 3.4% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-kaya-main { width: 2.8% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-kaya-sub { width: 2.7% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-vedana { width: 2.6% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-citta { width: 2.6% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-dhamma { width: 3.4% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-result { width: 3.2% !important; }
          #vipassana-interview-print-portal table.interview-print-table col.print-col-remarks { width: 14.1% !important; }
          #vipassana-interview-print-portal .interview-print-footer {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            color: #000000 !important;
          }
        `,
      })
    );

    return () => {
      document.body.classList.remove('vipassana-interview-print-open');
      cleanupStyle();
    };
  }, [isOpen]);

  // Group Vipassana Masters from MeditationConfig
  const currentGroupMasters = useMemo(() => {
    if (selectedGroup === 'ALL') return [];
    const gKey = String(selectedGroup);
    return event.meditationConfig?.groupAssignments?.[gKey]?.vipassanaMasters || [];
  }, [selectedGroup, event.meditationConfig?.groupAssignments]);

  const currentGroupMastersKey = currentGroupMasters.join('|');

  // Auto-sync examiner (พระวิปัสสนาจารย์ผู้สอบอารมณ์) whenever selected group, group config, or session changes.
  // Users can still freely edit the input afterward (e.g., if a substitute master examines that day).
  useEffect(() => {
    if (!isOpen) return;
    const currentUser = typeof window !== 'undefined' ? getAuthUser() : null;
    const groupSavedMaster = findSavedMasterNameForGroup(
      registrations,
      selectedGroup,
      selectedSession
    );
    const resolvedMaster = resolveInterviewMasterForGroup({
      selectedGroup,
      groupMasters: currentGroupMasters,
      loggedInUserName: currentUser?.name,
      groupSavedMasterName: groupSavedMaster,
    });
    setMeditationMaster(resolvedMaster);
    // Intentionally excludes `meditationMaster` and `registrations` reference noise so manual typing is preserved
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedGroup, currentGroupMastersKey, selectedSession]);

  // Available groups
  const availableGroups = useMemo(() => {
    const setG = new Set<number>();
    registrations.forEach((r) => {
      const gNum = r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : 0);
      if (gNum && gNum > 0) setG.add(gNum);
    });
    return Array.from(setG).sort((a, b) => a - b);
  }, [registrations]);

  // Set default group to logged-in master's assigned group (or first group if available)
  useEffect(() => {
    if (availableGroups.length > 0 && selectedGroup === 'ALL') {
      const currentUser = typeof window !== 'undefined' ? getAuthUser() : null;
      const cleanUserName = String(currentUser?.name || '')
        .replace(/\s*\(.*?\)\s*$/, '')
        .trim();
      const assignments = event.meditationConfig?.groupAssignments || {};
      let matchedGroup: number | null = null;

      if (cleanUserName) {
        for (const g of availableGroups) {
          const gConf = assignments[String(g)];
          const masters = gConf?.vipassanaMasters || [];
          const advisors = gConf?.advisors || [];
          if (
            masters.some((m) => m.includes(cleanUserName) || cleanUserName.includes(m)) ||
            advisors.some((a) => a.includes(cleanUserName) || cleanUserName.includes(a))
          ) {
            matchedGroup = g;
            break;
          }
        }
      }

      setSelectedGroup(matchedGroup || availableGroups[0]);
    }
  }, [availableGroups, selectedGroup, event.meditationConfig?.groupAssignments]);

  // Clear local save cache once parent refreshes registrations from server
  useEffect(() => {
    if (prevRegistrationsRef.current !== registrations) {
      prevRegistrationsRef.current = registrations;
      setRecentlySavedBySession({});
    }
  }, [registrations]);

  // Initialize row data strictly for the active session (s1 / s2 / s3).
  // Switching to another session NEVER carries over results/checklist/remarks from the previous session.
  useEffect(() => {
    setRowsState((prev) => ({
      sessionNumber: selectedSession,
      data: buildInterviewRowsForSession({
        registrations,
        sessionNumber: selectedSession,
        previousRows: prev.data,
        previousSessionNumber: prev.sessionNumber,
        recentlySavedForSession: recentlySavedBySession[selectedSession],
      }),
    }));
  }, [registrations, selectedSession, recentlySavedBySession]);

  // Keep sessionDate scoped to the active session & group (never leak Session 1's date into Session 2/3)
  useEffect(() => {
    const sessionKey = `s${selectedSession}`;
    let matchedDate: string | undefined;

    for (const r of registrations) {
      const gNum =
        r.groupNumber ||
        (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : undefined);
      if (selectedGroup !== 'ALL' && gNum !== selectedGroup) continue;
      const savedDate = r.vipassanaInterviews?.[sessionKey]?.date;
      if (savedDate) {
        matchedDate = savedDate;
        break;
      }
    }

    if (!matchedDate) {
      for (const r of registrations) {
        const savedDate = r.vipassanaInterviews?.[sessionKey]?.date;
        if (savedDate) {
          matchedDate = savedDate;
          break;
        }
      }
    }

    setSessionDate(matchedDate || new Date().toISOString().split('T')[0]);
  }, [registrations, selectedSession, selectedGroup]);

  // Always expose rows synchronously matching selectedSession so even the first render frame
  // after clicking Session 2/3 never leaks Session 1's rows to child views, summary, or QR scanner.
  const activeRows = useMemo(() => {
    if (rowsState.sessionNumber === selectedSession) {
      return rowsState.data;
    }
    return buildInterviewRowsForSession({
      registrations,
      sessionNumber: selectedSession,
      recentlySavedForSession: recentlySavedBySession[selectedSession],
    });
  }, [rowsState, selectedSession, registrations, recentlySavedBySession]);

  // Filtered rows by group and search query
  const filteredRows = useMemo(() => {
    const list = Object.values(activeRows);
    return list.filter((r) => {
      const matchGroup = selectedGroup === 'ALL' || r.groupNumber === selectedGroup;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        r.studentCode.toLowerCase().includes(q) ||
        (r.groupSpecificCode && r.groupSpecificCode.toLowerCase().includes(q)) ||
        r.studentName.toLowerCase().includes(q);

      return matchGroup && matchQuery;
    });
  }, [activeRows, selectedGroup, searchQuery]);

  // Statistics (current session)
  const stats = useMemo(() => {
    const total = filteredRows.length;
    const passed = filteredRows.filter((r) => r.result === 'PASS').length;
    const notPassed = filteredRows.filter((r) => r.result === 'NOT_PASS').length;
    const pending = total - passed - notPassed;
    return { total, passed, notPassed, pending };
  }, [filteredRows]);

  // Cross-session Practice Summary (1/1, 1/2, 2/2, 1/3, 2/3, 3/3 pass rule per group)
  const interviewSummaryData = useMemo(
    () =>
      buildInterviewSummaryData({
        registrations,
        event,
        activeSession: selectedSession,
        localRows: activeRows,
        recentlySavedBySession,
      }),
    [registrations, event, selectedSession, activeRows, recentlySavedBySession]
  );

  const summaryBarStats = useMemo(() => {
    const scoped = interviewSummaryData.studentSummaries.filter(
      (r) => selectedGroup === 'ALL' || r.groupNumber === selectedGroup
    );
    const total = scoped.length;
    const passed = scoped.filter((r) => r.finalStatus === 'PASS').length;
    const notPassed = scoped.filter((r) => r.finalStatus === 'NOT_PASS').length;
    const noSystemData = scoped.filter((r) => r.finalStatus === 'NO_SYSTEM_DATA').length;
    const absent = scoped.filter(
      (r) => r.finalStatus === 'NOT_PASS' && r.failReason === 'ABSENT_NO_EXAM'
    ).length;
    const evaluatedTotal = total - noSystemData;
    const percent = evaluatedTotal > 0 ? Math.round((passed / evaluatedTotal) * 100) : 0;
    return { total, passed, notPassed, noSystemData, absent, percent };
  }, [interviewSummaryData.studentSummaries, selectedGroup]);

  if (!isOpen) return null;

  const updateSessionRows = (
    updater: (
      prev: Record<string, EditableInterviewRow>
    ) => Record<string, EditableInterviewRow>
  ) => {
    setRowsState((prev) => {
      const base =
        prev.sessionNumber === selectedSession
          ? prev.data
          : buildInterviewRowsForSession({
              registrations,
              sessionNumber: selectedSession,
              recentlySavedForSession: recentlySavedBySession[selectedSession],
            });
      return {
        sessionNumber: selectedSession,
        data: updater(base),
      };
    });
  };

  // Toggle checklist value: null/undefined -> true (/) -> false (X) -> undefined
  const handleToggleCheck = (regId: string, field: keyof SatipatthanaChecklist) => {
    updateSessionRows((prev) => {
      const current = prev[regId];
      if (!current) return prev;
      const currentVal = current.checklist[field];
      let nextVal: boolean | undefined;

      if (currentVal === true) {
        nextVal = false; // X
      } else if (currentVal === false) {
        nextVal = undefined; // blank
      } else {
        nextVal = true; // /
      }

      return {
        ...prev,
        [regId]: {
          ...current,
          checklist: {
            ...current.checklist,
            [field]: nextVal,
          },
        },
      };
    });
  };

  const handleSetResult = (regId: string, result: 'PASS' | 'NOT_PASS' | 'PENDING') => {
    updateSessionRows((prev) => {
      const current = prev[regId];
      if (!current) return prev;
      return {
        ...prev,
        [regId]: {
          ...current,
          result,
        },
      };
    });
  };

  const handleUpdateRemarks = (regId: string, remarks: string) => {
    updateSessionRows((prev) => {
      const current = prev[regId];
      if (!current) return prev;
      return {
        ...prev,
        [regId]: {
          ...current,
          remarks,
        },
      };
    });
  };

  // Quick action: Pass all main Kaya for a specific practitioner
  const handleQuickPassKaya = (regId: string) => {
    updateSessionRows((prev) => {
      const current = prev[regId];
      if (!current) return prev;
      return {
        ...prev,
        [regId]: {
          ...current,
          result: current.result === 'PENDING' ? 'PASS' : current.result,
          checklist: {
            ...current.checklist,
            standing: true,
            walking: true,
            sitting: true,
            lying: true,
          },
        },
      };
    });
  };

  // Bulk actions: Set all filtered to PASS
  const handleBulkPass = () => {
    updateSessionRows((prev) => {
      const next = { ...prev };
      filteredRows.forEach((r) => {
        if (next[r.regId]) {
          next[r.regId] = {
            ...next[r.regId],
            result: 'PASS',
          };
        }
      });
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    setSaveSuccess(false);

    try {
      // Save only the currently selected group's rows so one group's examiner name never overwrites other groups
      const targetRows = filterInterviewRowsForSave(Object.values(activeRows), selectedGroup);
      const entries = targetRows.map((r) => ({
        registrationId: r.regId,
        checklist: r.checklist,
        result: r.result,
        remarks: r.remarks,
      }));

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_vipassana_interview',
          eventId: event.id,
          sessionNumber: selectedSession,
          sessionDate,
          meditationMasterName: meditationMaster,
          entries,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถบันทึกข้อมูลได้');
      }

      // Cache saved rows strictly under this session so switching to another session & back
      // or opening Summary immediately reflects saved results even before parent re-fetch finishes.
      setRecentlySavedBySession((prev) => {
        const nextForSession = { ...(prev[selectedSession] || {}) };
        targetRows.forEach((r) => {
          nextForSession[r.regId] = {
            ...r,
            checklist: { ...r.checklist },
          };
        });
        return {
          ...prev,
          [selectedSession]: nextForSession,
        };
      });

      setSaveSuccess(true);
      if (onSaved) onSaved();
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const modalContent = (
    <div
      id="vipassana-interview-print-portal"
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in print:p-0 print:bg-white print:static print:block print:overflow-visible"
    >
      <div className="interview-print-surface bg-white rounded-2xl sm:rounded-3xl w-full max-w-[98vw] 2xl:max-w-7xl h-[98vh] sm:max-h-[96vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-h-none print:h-auto print:w-full print:p-0 print:static print:block print:overflow-visible">
        {/* Header - Screen only */}
        <div className="print:hidden px-4 sm:px-6 py-3 sm:py-4 bg-gradient-to-r from-amber-700 via-amber-800 to-amber-950 text-white flex items-center justify-between shadow-md shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <Award className="w-5 h-5 sm:w-6 sm:h-6 text-amber-200" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h3 className="text-sm sm:text-lg font-black tracking-tight text-amber-50 truncate">
                  แบบสอบอารมณ์สติปัฏฐาน 4
                </h3>
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-amber-400 text-amber-950 shrink-0">
                  {isEnglishProgram ? 'Inter' : 'ไทย / บรรพชิต'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-amber-200/90 truncate max-w-sm sm:max-w-xl">
                {event.title} • อาคารโพธิญาณมหาวิชชาลัย
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowRapidQrScanner(true)}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center gap-1.5 transition border border-emerald-400/40 cursor-pointer shadow-md shadow-emerald-950/30"
              title="เปิดกล้องสแกน QR Code บนป้ายคล้องคอของนิสิตเพื่อเปิดฟอร์มสอบอารมณ์ด่วนทันที"
            >
              <Camera className="w-4 h-4 text-emerald-100" />
              <span className="hidden sm:inline">สแกน QR สอบอารมณ์ด่วน</span>
              <span className="sm:hidden">สแกน QR</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:flex px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs items-center gap-1 transition border border-white/20 cursor-pointer shadow-xs"
              title="พิมพ์เอกสาร A4 แนวนอน"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>พิมพ์ A4 แนวนอน</span>
            </button>

            {/* Screen Lock / Prevent Accidental Exit Toggle */}
            <button
              type="button"
              onClick={() => setIsScreenLocked((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1 text-xs font-bold border ${
                isScreenLocked
                  ? 'bg-amber-300 text-amber-950 border-amber-200 shadow-xs'
                  : 'bg-white/15 text-amber-100 border-white/20 hover:bg-white/25'
              }`}
              title={
                isScreenLocked
                  ? 'กำลังล็อกหน้าจอป้องกันมือไปโดนปุ่มออก (คลิกเพื่อปลดล็อกเมื่อต้องการปิดหน้าต่าง)'
                  : 'คลิกเพื่อล็อกหน้าจอป้องกันการเผลอกดออก'
              }
            >
              {isScreenLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{isScreenLocked ? 'ล็อกจอ' : 'ปลดล็อก'}</span>
            </button>

            {!isScreenLocked && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 sm:p-2 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
                title="ปิดหน้าต่างสอบอารมณ์"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Controls Toolbar - Screen only */}
        <div className="print:hidden px-3 sm:px-6 py-2 sm:py-2.5 bg-amber-50/70 border-b border-amber-200/60 flex flex-col gap-2 text-xs shrink-0">
          {/* Primary Always-Visible Row: Session, Group, Collapse/Expand & Advanced Options Toggle */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Session & Practice Summary selector */}
              <div className="flex items-center bg-white p-0.5 rounded-xl border border-amber-300/80 shadow-xs flex-wrap">
                {[1, 2, 3].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setActiveView('SESSION');
                      setSelectedSession(num);
                    }}
                    className={`px-2 sm:px-3 py-1 rounded-lg font-black text-[11px] sm:text-xs transition cursor-pointer ${
                      activeView === 'SESSION' && selectedSession === num
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-amber-900 hover:bg-amber-50'
                    }`}
                  >
                    ครั้งที่ {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveView('SUMMARY')}
                  className={`px-2 sm:px-3 py-1 rounded-lg font-black text-[11px] sm:text-xs transition cursor-pointer flex items-center gap-1 ${
                    activeView === 'SUMMARY'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-emerald-900 hover:bg-emerald-50'
                  }`}
                  title="สรุปผลการปฏิบัติแต่ละกลุ่ม (ผ่านอย่างน้อย 1 ครั้ง = สอบผ่าน / ไม่ผ่านทุกครั้งหรือขาดสอบ = สอบไม่ผ่าน)"
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>สรุปผลปฏิบัติ</span>
                </button>
              </div>

              {/* Group selector */}
              <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-amber-300/80 shadow-xs text-xs">
                <Users className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="font-bold text-amber-900">กลุ่ม:</span>
                <select
                  value={selectedGroup}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSelectedGroup(v === 'ALL' ? 'ALL' : parseInt(v, 10));
                  }}
                  className="bg-transparent font-bold text-amber-900 outline-none cursor-pointer"
                >
                  <option value="ALL">ทุกกลุ่ม (All Groups)</option>
                  {availableGroups.map((g) => (
                    <option key={g} value={g}>
                      {formatGroupDisplay(g, registrations, event.meditationConfig?.groupAssignments?.[String(g)]?.groupName)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right Controls: Toggle Advanced Options & Collapse/Expand Header */}
            <div className="flex items-center gap-1.5">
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
                    ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                    : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-100/70'
                }`}
                title="แสดง/ซ่อนตัวเลือกเพิ่มเติม (แบบฟอร์ม, จัดการพระประจำกลุ่ม, โหมดมุมมอง)"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>ตัวเลือก</span>
              </button>

              <button
                type="button"
                onClick={() => setIsToolbarCollapsed((v) => !v)}
                className="px-2 py-1 rounded-xl bg-white hover:bg-amber-100/80 border border-amber-300 text-amber-950 font-bold text-[11px] flex items-center gap-0.5 transition cursor-pointer shadow-2xs"
                title={isToolbarCollapsed ? 'คลี่แถบค้นหาและชื่อพระวิปัสสนาจารย์ออก' : 'หุบแถบเครื่องมือเพื่อขยายพื้นที่ดูรายชื่อผู้ปฏิบัติ'}
              >
                {isToolbarCollapsed ? (
                  <>
                    <span>คลี่ออก</span>
                    <ChevronDown className="w-3.5 h-3.5 text-amber-700" />
                  </>
                ) : (
                  <>
                    <span>หุบเข้า</span>
                    <ChevronUp className="w-3.5 h-3.5 text-amber-700" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Section: Search, Master Selection & Bulk Pass */}
          {!isToolbarCollapsed && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pt-1 border-t border-amber-200/50">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Search input */}
                <div className="relative flex-1 sm:flex-initial min-w-[140px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="ค้นหารหัส / ชื่อ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1 rounded-xl border border-slate-300 bg-white text-xs w-full sm:w-44 outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                {/* Examiner / Vipassana Master Name (auto-synced per group, editable for substitute master) */}
                <div
                  className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-300 text-xs shadow-2xs flex-1 sm:flex-initial"
                  title="ชื่อพระวิปัสสนาจารย์ผู้สอบอารมณ์ของกลุ่มนี้ (ดึงอัตโนมัติตามกลุ่มที่เลือก และพิมพ์แก้ได้หากมีพระสอบแทน ใช้บันทึกผลและพิมพ์หัวกระดาษ A4)"
                >
                  <span className="font-semibold text-slate-600 text-[10.5px] shrink-0">
                    ผู้สอบอารมณ์:
                  </span>
                  <input
                    type="text"
                    placeholder="ระบุชื่อพระวิปัสสนาจารย์ผู้สอบ..."
                    value={meditationMaster}
                    onChange={(e) => setMeditationMaster(e.target.value)}
                    className="text-xs font-bold text-amber-950 outline-none w-full sm:w-56 lg:w-64 bg-transparent"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-between md:justify-end">
                {/* Group Assigned Master Indicator / Quick Switcher */}
                {currentGroupMasters.length === 1 ? (
                  meditationMaster.trim() === currentGroupMasters[0].trim() ? (
                    <span
                      className="px-2 py-0.5 rounded-lg bg-amber-100/90 border border-amber-300/80 text-amber-900 text-[10.5px] font-bold flex items-center gap-1"
                      title={`ตรงกับพระวิปัสสนาจารย์ประจำกลุ่มที่ ${selectedGroup}: ${currentGroupMasters[0]}`}
                    >
                      <CheckCircle2 className="w-3 h-3 text-amber-700 shrink-0" />
                      <span>ตรงตามพระประจำกลุ่ม</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMeditationMaster(currentGroupMasters[0])}
                      className="px-2 py-0.5 rounded-lg text-[10.5px] font-semibold transition cursor-pointer flex items-center gap-1 bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
                      title={`คลิกเพื่อใช้ชื่อพระประจำกลุ่ม (${currentGroupMasters[0]})`}
                    >
                      <span>🧘</span>
                      <span className="truncate max-w-[180px]">
                        ใช้พระประจำกลุ่ม: {currentGroupMasters[0]}
                      </span>
                    </button>
                  )
                ) : currentGroupMasters.length > 1 ? (
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[10.5px] text-slate-500 font-medium hidden lg:inline">
                      พระประจำกลุ่ม:
                    </span>
                    {currentGroupMasters.map((mName, mIdx) => {
                      const isSelected = meditationMaster.trim() === mName.trim();
                      return (
                        <button
                          key={mIdx}
                          type="button"
                          onClick={() => setMeditationMaster(mName)}
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold transition cursor-pointer flex items-center gap-1 ${
                            isSelected
                              ? 'bg-amber-600 text-white shadow-2xs font-bold'
                              : 'bg-white border border-amber-200 text-amber-900 hover:bg-amber-100'
                          }`}
                          title={`คลิกเลือก "${mName}" เป็นผู้สอบอารมณ์`}
                        >
                          <span>🧘</span>
                          <span className="truncate max-w-[160px]">{mName}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* Bulk pass button (Only in session editing mode) */}
                {activeView === 'SESSION' && (
                  <button
                    type="button"
                    onClick={handleBulkPass}
                    className="px-2.5 py-1 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer shrink-0"
                    title="ตั้งผลการปฏิบัติผ่านทุกคนในกลุ่มที่แสดงอยู่"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>ผ่านกลุ่มนี้ทั้งหมด</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hidden by Default (Red-circled items): Form Type, Manage Group Masters, Layout Switcher */}
          {!isToolbarCollapsed && showAdvancedControls && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/70 animate-in fade-in duration-150">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Language / Program Mode */}
                <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl border border-amber-300/80 shadow-xs text-xs">
                  <span className="font-bold text-amber-900">แบบฟอร์ม:</span>
                  <select
                    value={programMode}
                    onChange={(e) => setProgramMode(e.target.value as any)}
                    className="bg-transparent font-bold text-amber-900 outline-none cursor-pointer"
                  >
                    <option value="AUTO">อัตโนมัติ ({isEnglishProgram ? 'Inter' : 'ไทย'})</option>
                    <option value="THAI">🇹🇭 ภาษาไทย (บรรพชิต)</option>
                    <option value="ENGLISH">🌐 English (Inter)</option>
                  </select>
                </div>

                {/* Manage Group Masters Button */}
                <button
                  type="button"
                  onClick={() => setIsGroupAssignmentModalOpen(true)}
                  className="px-2.5 py-1 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                  title="เปิดหน้าต่างมอบหมายอาจารย์และพระวิปัสสนาจารย์ประจำกลุ่ม"
                >
                  <Users className="w-3.5 h-3.5 text-indigo-600" />
                  <span>👥 จัดการพระประจำกลุ่ม</span>
                </button>
              </div>

              {/* Mobile-Friendly Mode Switcher */}
              <div className="flex items-center gap-1 bg-slate-200/90 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setLayoutMode('CARD')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    layoutMode === 'CARD'
                      ? 'bg-white text-amber-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="โหมดการ์ดประเมินรายรูป: เหมาะสำหรับสมาร์ทโฟน/แท็บเล็ต แตะง่ายไม่เลื่อนจอไปมา"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-amber-600" />
                  <span>📱 การ์ดรายรูป (มือถือ)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('TABLE')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    layoutMode === 'TABLE'
                      ? 'bg-white text-amber-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="โหมดตารางรวม 24 ช่อง: เหมาะสำหรับจอคอมพิวเตอร์และเทียบกับใบกระดาษ A4"
                >
                  <TableIcon className="w-3.5 h-3.5 text-slate-600" />
                  <span>📋 ตาราง 24 ช่อง (Desktop)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Stats Bar - Screen only */}
        <div className="print:hidden px-3 sm:px-6 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
          {activeView === 'SUMMARY' ? (
            <div className="flex items-center gap-2 sm:gap-3 font-semibold text-[10.5px] sm:text-xs flex-wrap">
              <span>
                รวม: <strong className="font-bold text-slate-900">{summaryBarStats.total}</strong> รูป/คน
              </span>
              <span className="text-emerald-700">
                สรุปสอบผ่าน: <strong>{summaryBarStats.passed}</strong> ({summaryBarStats.percent}%)
              </span>
              <span className="text-red-700">
                สรุปสอบไม่ผ่าน: <strong>{summaryBarStats.notPassed}</strong>
              </span>
              {summaryBarStats.absent > 0 && (
                <span className="text-amber-700">
                  ขาดสอบ: <strong>{summaryBarStats.absent}</strong>
                </span>
              )}
              {summaryBarStats.noSystemData > 0 && (
                <span className="text-indigo-700">
                  ไม่ได้ใช้ระบบ (สมุดบัญชีฯ): <strong>{summaryBarStats.noSystemData}</strong>
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3 font-semibold text-[10.5px] sm:text-xs">
              <span>
                รวม: <strong className="font-bold text-slate-900">{stats.total}</strong> รูป/คน
              </span>
              <span className="text-emerald-700">
                ผ่าน: <strong>{stats.passed}</strong>
              </span>
              <span className="text-red-700">
                ไม่ผ่าน: <strong>{stats.notPassed}</strong>
              </span>
              <span className="text-amber-700">
                รอประเมิน: <strong>{stats.pending}</strong>
              </span>
            </div>
          )}
          {isToolbarCollapsed && meditationMaster && (
            <span className="text-[10.5px] font-bold text-amber-900 truncate max-w-[160px] sm:max-w-xs">
              🧘 {meditationMaster}
            </span>
          )}
        </div>

        {/* Scrollable Main Assessment Area */}
        <div className="interview-print-body flex-1 overflow-auto p-3 sm:p-6 print:p-0 print:overflow-visible print:h-auto print:block bg-slate-50/30">
          {/* Printable Document Header (Visible ONLY when printed, Page 1 top) */}
          {isEnglishProgram ? (
            <div className="hidden print:block mb-2 text-center">
              <h2 className="text-[13px] font-extrabold text-black uppercase leading-snug">
                {activeView === 'SUMMARY'
                  ? 'Vipassana Practice & Interview Summary — Faculty of Buddhism (Inter)'
                  : (
                    <>
                      The Name List for the 1<sup>ST</sup> - 4<sup>th</sup> students of the faculty of Buddhism. (Inter)
                    </>
                  )}
              </h2>
              <h3 className="text-[11.5px] font-bold text-black mt-0.5">
                The Insight Meditation Practice, {new Date().getFullYear()} • AT Bodhiyanmahavijjalai, Nakhon Pathom
              </h3>
            </div>
          ) : (
            <div className="hidden print:block mb-2 text-center">
              <h2 className="text-[13.5px] font-extrabold text-black leading-snug">
                {activeView === 'SUMMARY'
                  ? 'แบบสรุปผลการปฏิบัติ / สอบอารมณ์สติปัฏฐาน 4 ของนิสิตคณะพุทธศาสตร์ (บรรพชิต)'
                  : 'แบบสอบอารมณ์สติปัฏฐาน 4 ของนิสิตคณะพุทธศาสตร์ (บรรพชิต)'}
              </h2>
              <h3 className="text-[11.5px] font-bold text-black mt-0.5">
                โครงการปฏิบัติวิปัสสนากัมมัฏฐาน{' '}
                {event.startDate && event.endDate
                  ? `วันที่ ${event.startDate} - ${event.endDate}`
                  : 'ประจำปี'}{' '}
                ณ อาคารปฏิบัติธรรมโพธิญาณมหาวิชชาลัย ต.ศาลายา อ.พุทธมณฑล จ.นครปฐม
              </h3>
              <div className="text-[11px] font-semibold mt-0.5 text-black">
                {activeView === 'SUMMARY' ? 'สรุปผล ณ วันที่ ' : 'สอบอารมณ์วันที่ '}
                {sessionDate
                  ? new Date(sessionDate).toLocaleDateString('th-TH', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : '......... เดือน ................... พ.ศ. ...........'}
              </div>
            </div>
          )}

          {activeView === 'SUMMARY' ? (
            <VipassanaInterviewSummaryView
              studentSummaries={interviewSummaryData.studentSummaries}
              groupSummaries={interviewSummaryData.groupSummaries}
              selectedGroup={selectedGroup}
              onSelectGroup={setSelectedGroup}
              meditationMaster={meditationMaster}
              sessionDate={sessionDate}
              isEnglishProgram={isEnglishProgram}
              searchQuery={searchQuery}
            />
          ) : (
            <>
              {/* VIEW 1: MOBILE CARD VIEW (Active when layoutMode === 'CARD', hidden on print) */}
              {layoutMode === 'CARD' && (
                <div className="print:hidden">
                  <VipassanaInterviewCardView
                    rows={filteredRows}
                    isEnglishProgram={isEnglishProgram}
                    onToggleCheck={handleToggleCheck}
                    onSetResult={handleSetResult}
                    onUpdateRemarks={handleUpdateRemarks}
                    onQuickPassKaya={handleQuickPassKaya}
                  />
                </div>
              )}

              {/* VIEW 2: 26-COLUMN TABLE VIEW (Active when layoutMode === 'TABLE' OR when printing) */}
              <VipassanaInterviewTableView
                rows={filteredRows}
                selectedSession={selectedSession}
                selectedGroup={selectedGroup}
                meditationMaster={meditationMaster}
                sessionDate={sessionDate}
                isEnglishProgram={isEnglishProgram}
                checklistFields={CHECKLIST_FIELDS}
                layoutMode={layoutMode}
                onToggleCheck={handleToggleCheck}
                onSetResult={handleSetResult}
                onUpdateRemarks={handleUpdateRemarks}
              />
            </>
          )}

          {/* Printable Document Footer (Signatures & Rules — never splits across page breaks) */}
          {isEnglishProgram ? (
            <div className="interview-print-footer hidden print:block mt-3 text-[10px] leading-relaxed border-t border-black pt-2">
              <div className="flex items-start justify-between">
                <div className="space-y-1 max-w-xl text-[10px]">
                  <p className="font-bold">หมายเหตุ (Remarks):</p>
                  <p>
                    กรุณาใส่หมายเลข / และ x ในช่องที่สภาวธรรมที่ปรากฎจริง เช่น ช่อง &quot;ขณะยืน&quot; นิสิตกำหนดได้ใส่ / แต่ถ้านิสิตกำหนดไม่ได้ใส่เลข x ในช่องนั้นๆ
                  </p>
                  <p>
                    แต่ละครั้งที่สอบอารมณ์ ในการสอบอารมณ์ให้ขึ้นอยู่ที่ดุลยพินิจของพระวิปัสสนาจารย์
                  </p>
                  <p className="font-bold">
                    ✓ = กำหนด , ผ่าน (Pass) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; x = ไม่กำหนด , ไม่ผ่าน (Not pass)
                  </p>
                  <p className="italic text-[9.5px] pt-1">
                    **หลังจากสรุปผลการสอบอารมณ์เสร็จเรียบร้อย กรุณาส่งบัญชีเล่มนี้คืนที่สำนักงานคณบดีคณะพุทธศาสตร์
                  </p>
                  <p className="italic text-[9.5px]">
                    แต่ละครั้งที่สอบอารมณ์ ในการสอบอารมณ์ให้ขึ้นอยู่ที่ดุลยพินิจของพระวิปัสสนาจารย์ (ผลการปฏิบัติ ผ่าน หรือไม่ผ่าน)
                  </p>
                </div>

                <div className="text-center pt-2 min-w-[220px]">
                  <p className="mb-6">
                    ( {meditationMaster || (currentGroupMasters.length > 0 ? currentGroupMasters.join('  /  ') : '..................................................................')} )
                  </p>
                  <p className="font-bold">Meditation Master</p>
                  <p className="text-[10px] text-slate-600">{sessionDate || '......../............/...........'}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="interview-print-footer hidden print:block mt-3 text-[10px] leading-relaxed border-t border-black pt-2">
              <div className="flex items-start justify-between">
                <div className="space-y-1 text-[10px] max-w-xl">
                  <p>
                    กรุณาใส่หมายเลข / และ X ในช่องที่สภาวธรรมที่ปรากฏจริง เช่น ช่อง &quot;ขณะยืน&quot; นิสิตกำหนดได้ ใส่ เครื่องหมาย / (ถูก) แต่ถ้านิสิตกำหนดไม่ได้ ใส่ X ในช่องนั้นๆ
                  </p>
                  <p>
                    * แต่ละครั้งที่สอบอารมณ์ ให้ขึ้นอยู่กับดุลยพินิจของพระวิปัสสนาจารย์ (ผลการปฏิบัติ ผ่าน หรือ ไม่ผ่าน)
                  </p>
                  <p className="font-semibold text-[9.5px] pt-1">
                    **พ-พระพุทธศาสนา, ศ-ศาสนา, ป-ปรัชญา, บ-บาลีสันสกฤต, ว-วิปัสสนาภาวนา เช่น 2ว = ปี2 สาขาวิชาวิปัสสนาภาวนา
                  </p>
                </div>

                <div className="text-center pt-2 min-w-[250px]">
                  <p className="mb-6">
                    รับรองตามนี้ {meditationMaster || (currentGroupMasters.length > 0 ? currentGroupMasters.join('  /  ') : '..........................................................................')}
                  </p>
                  <p className="font-bold">พระวิปัสสนาจารย์</p>
                  <p className="text-[10px] text-slate-600">วันที่ {sessionDate || '......../............/...........'}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer - Screen only */}
        <div className="print:hidden px-3 sm:px-6 py-2.5 sm:py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3 shrink-0">
          {(errorMsg || saveSuccess) && (
            <div className="flex items-center gap-2 text-xs w-full sm:w-auto">
              {errorMsg && <span className="font-bold text-red-600">• {errorMsg}</span>}
              {saveSuccess && (
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  บันทึกผลสอบอารมณ์เรียบร้อยแล้ว!
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end ml-auto">
            {!isScreenLocked ? (
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer flex-1 sm:flex-initial"
              >
                ปิดหน้าต่าง
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1 mr-auto sm:mr-2">
                <Lock className="w-3 h-3 text-amber-600" />
                <span>ล็อกหน้าจอป้องกันกดออก (ปลดล็อกที่มุมขวาบน)</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 sm:px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white shadow-md flex items-center justify-center gap-1.5 transition cursor-pointer flex-1 sm:flex-initial whitespace-nowrap"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{isSaving ? 'กำลังบันทึก...' : `บันทึกผลสอบ (ครั้งที่ ${selectedSession})`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Vipassana Group Assignment Modal */}
      {isGroupAssignmentModalOpen && (
        <VipassanaGroupAssignmentModal
          isOpen={isGroupAssignmentModalOpen}
          onClose={() => setIsGroupAssignmentModalOpen(false)}
          event={event}
          registrations={registrations}
          onAssignmentsSaved={() => {
            if (onSaved) onSaved();
          }}
        />
      )}

      {/* Vipassana Rapid QR Interview Scanner Modal */}
      {showRapidQrScanner && (
        <VipassanaRapidQrScannerModal
          isOpen={showRapidQrScanner}
          onClose={() => {
            setShowRapidQrScanner(false);
            if (hasRapidSavedRef.current) {
              hasRapidSavedRef.current = false;
              if (onSaved) onSaved();
            }
          }}
          event={event}
          registrations={registrations}
          rows={activeRows}
          rowsSession={selectedSession}
          selectedSession={selectedSession}
          onChangeSession={setSelectedSession}
          sessionDate={sessionDate}
          meditationMaster={meditationMaster}
          onInterviewSaved={(regId, updatedRow, savedSessionNumber) => {
            const targetSession = savedSessionNumber || selectedSession;
            setRecentlySavedBySession((prev) => ({
              ...prev,
              [targetSession]: {
                ...(prev[targetSession] || {}),
                [regId]: {
                  ...updatedRow,
                  checklist: { ...updatedRow.checklist },
                },
              },
            }));
            if (targetSession === selectedSession) {
              updateSessionRows((prev) => ({
                ...prev,
                [regId]: updatedRow,
              }));
            }
            hasRapidSavedRef.current = true;
          }}
          onSelectStudentInMainView={(regId) => {
            const found = registrations.find((r) => r.id === regId);
            if (found) {
              setSearchQuery(found.groupSpecificCode || found.studentCode);
            }
          }}
        />
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
