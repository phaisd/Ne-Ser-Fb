'use client';

import React, { useState, useMemo } from 'react';
import {
  X,
  Award,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Sparkles,
  Users,
  Search,
  Filter,
  Download,
  Share2,
  FileText,
  Printer,
  ExternalLink,
  ShieldCheck,
  Check,
  ChevronDown,
  FileSpreadsheet,
  RotateCcw,
  Maximize2,
  Minimize2,
  ArrowLeft,
  Settings,
  Eye,
} from 'lucide-react';
import type { StudentEvent, EventRegistration, VipassanaEvaluationCriteria } from '@/types';
import { toast } from '@/lib/toast';
import { confirmDialog } from '@/lib/confirm';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { getEventTypeProfile } from '@/lib/events/eventTypeConfig';
import {
  VipassanaExecutiveReportModal,
  VipassanaEvaluationPrintModal,
  VipassanaCertificatePreviewModal,
  VipassanaCriteriaSettingsModal,
} from './vipassana';
import {
  computeStudentEvaluationRow,
  formatCriteriaShortSummary,
  resolveEvaluationCriteria,
} from './vipassana/evaluationCriteriaHelpers';
import {
  buildLineBroadcastText,
  exportEvaluationReport,
} from './vipassana/evaluationExportHelpers';
import {
  computeEvaluationStats,
  filterEvaluationRowsByGroups,
  formatGroupsToInput,
  formatSelectedGroupsLabel,
  parseGroupFilterInput,
  UNASSIGNED_GROUP_KEY,
} from './vipassana/groupPrintFilterHelpers';
import { VipassanaEvaluationTable } from './vipassana/VipassanaEvaluationTable';
import {
  StudentEvaluationRow,
  VipassanaBatchCertDialog,
} from './evaluation';

export type { StudentEvaluationRow };

interface VipassanaCombinedEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  onRefresh?: () => void;
}

export const VipassanaCombinedEvaluationModal: React.FC<VipassanaCombinedEvaluationModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  onRefresh,
}) => {
  const typeProfile = useMemo(() => getEventTypeProfile(event), [event]);
  const isMeditation = typeProfile.isMeditation;
  const certLabel = typeProfile.certTitleTh;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroups, setSelectedGroups] = useState<number[]>([]);
  const [groupInputText, setGroupInputText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASSED' | 'REVIEW' | 'FAILED' | 'CERT_ISSUED'>('ALL');
  const [selectedRegIds, setSelectedRegIds] = useState<Set<string>>(new Set());

  // Manual Committee Decision Overrides (ดุลยพินิจ ผลรวมโครงการ: ผ่าน / ไม่ผ่าน / คืนค่า)
  const [statusOverrides, setStatusOverrides] = useState<Record<string, 'PASS' | 'NOT_PASS' | 'RESET'>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Export & Print Modal State
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showExecutiveReport, setShowExecutiveReport] = useState(false);
  const [showEvaluationPrint, setShowEvaluationPrint] = useState(false);
  const [showCertPreview, setShowCertPreview] = useState(false);
  const [certPreviewFocusRowId, setCertPreviewFocusRowId] = useState<string | null>(null);

  // Evaluation Time Criteria Settings State
  const [savedCriteriaOverride, setSavedCriteriaOverride] = useState<{
    eventId: string;
    criteria: VipassanaEvaluationCriteria;
  } | null>(null);
  const [showCriteriaModal, setShowCriteriaModal] = useState(false);
  const [isSavingCriteria, setIsSavingCriteria] = useState(false);

  const activeCriteria = useMemo<VipassanaEvaluationCriteria>(() => {
    if (savedCriteriaOverride && savedCriteriaOverride.eventId === event.id) {
      return savedCriteriaOverride.criteria;
    }
    return resolveEvaluationCriteria(event);
  }, [savedCriteriaOverride, event]);

  // Batch Certificate Issuance Form State
  const [showCertDialog, setShowCertDialog] = useState(false);
  const [isIssuingCerts, setIsIssuingCerts] = useState(false);
  const [docNoPrefix, setDocNoPrefix] = useState('8002');
  const [issueDateTh, setIssueDateTh] = useState('22 ธันวาคม 2568');
  const [issueDateEn, setIssueDateEn] = useState('December 22, 2025');
  const [signerNameTh, setSignerNameTh] = useState('พระธรรมวชิราจารย์, ศ.ดร.');
  const [signerTitleTh, setSignerTitleTh] = useState('คณบดีคณะพุทธศาสตร์');

  // LINE Notification Summary State
  const [copiedLineMsg, setCopiedLineMsg] = useState(false);

  // Full-Page Workspace Mode by default (fills full desktop monitor cleanly like a dedicated page)
  const [isFullScreen, setIsFullScreen] = useState<boolean>(true);

  const totalPeriodsRequired = activeCriteria.totalDays * activeCriteria.periodsPerDay;

  // Process rows using active evaluation criteria
  const evaluationRows: StudentEvaluationRow[] = useMemo(() => {
    return registrations.map((r) =>
      computeStudentEvaluationRow(r, activeCriteria, statusOverrides[r.id], {
        requireInterview: isMeditation,
      })
    );
  }, [registrations, activeCriteria, statusOverrides, isMeditation]);

  // Available groups (plus unassigned detection)
  const { availableGroups, hasUnassignedGroup } = useMemo(() => {
    const s = new Set<number>();
    let unassigned = false;
    evaluationRows.forEach((r) => {
      if (r.groupNumber && r.groupNumber > 0) s.add(r.groupNumber);
      else unassigned = true;
    });
    return {
      availableGroups: Array.from(s).sort((a, b) => a - b),
      hasUnassignedGroup: unassigned,
    };
  }, [evaluationRows]);

  const dropdownGroupValue = useMemo(() => {
    if (selectedGroups.length === 0) return 'ALL';
    if (selectedGroups.length === 1) return String(selectedGroups[0]);
    return 'CUSTOM';
  }, [selectedGroups]);

  const handleDropdownGroupChange = (value: string) => {
    if (value === 'ALL') {
      setSelectedGroups([]);
      setGroupInputText('');
      return;
    }
    if (value === 'CUSTOM') return;
    const parsed = parseInt(value, 10);
    if (Number.isFinite(parsed)) {
      setSelectedGroups([parsed]);
      setGroupInputText(formatGroupsToInput([parsed]));
    }
  };

  const handleGroupInputChange = (raw: string) => {
    setGroupInputText(raw);
    const parsed = parseGroupFilterInput(raw, availableGroups);
    setSelectedGroups(parsed.mode === 'ALL' ? [] : parsed.groups);
  };

  const activeGroupScopeLabel = useMemo(
    () =>
      selectedGroups.length > 0
        ? formatSelectedGroupsLabel(selectedGroups, registrations, event)
        : undefined,
    [selectedGroups, registrations, event]
  );

  // Group-filtered rows (used for scoped stats, export, and table)
  const groupFilteredRows = useMemo(
    () => filterEvaluationRowsByGroups(evaluationRows, selectedGroups),
    [evaluationRows, selectedGroups]
  );

  // Filtered rows
  const filteredRows = useMemo(() => {
    return groupFilteredRows.filter((r) => {
      const matchStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'CERT_ISSUED'
          ? r.certificateIssued
          : r.overallStatus === statusFilter;

      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        r.studentCode.toLowerCase().includes(q) ||
        (r.groupSpecificCode && r.groupSpecificCode.toLowerCase().includes(q)) ||
        r.studentName.toLowerCase().includes(q);

      return matchStatus && matchQuery;
    });
  }, [groupFilteredRows, statusFilter, searchQuery]);

  // Statistics (reflects active group filter when selected)
  const stats = useMemo(() => computeEvaluationStats(groupFilteredRows), [groupFilteredRows]);

  const filteredPassedCount = useMemo(
    () => filteredRows.filter((r) => r.overallStatus === 'PASSED').length,
    [filteredRows]
  );
  const filteredReviewCount = useMemo(
    () => filteredRows.filter((r) => r.overallStatus === 'REVIEW').length,
    [filteredRows]
  );

  if (!isOpen) return null;

  // Toggle selection
  const handleToggleSelect = (id: string) => {
    setSelectedRegIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Select all filtered
  const handleSelectAllFiltered = () => {
    if (selectedRegIds.size === filteredRows.length) {
      setSelectedRegIds(new Set());
    } else {
      setSelectedRegIds(new Set(filteredRows.map((r) => r.id)));
    }
  };

  // Select only passed
  const handleSelectPassed = () => {
    const passedIds = filteredRows.filter((r) => r.overallStatus === 'PASSED').map((r) => r.id);
    setSelectedRegIds(new Set(passedIds));
  };

  // Select only review
  const handleSelectReview = () => {
    const reviewIds = filteredRows.filter((r) => r.overallStatus === 'REVIEW').map((r) => r.id);
    setSelectedRegIds(new Set(reviewIds));
  };

  // Update single evaluation status (ดุลยพินิจ ผลรวมโครงการ: ผ่าน / ไม่ผ่าน / คืนค่า)
  const handleUpdateEvaluationStatus = async (
    regId: string,
    decision: 'PASS' | 'NOT_PASS' | 'RESET'
  ) => {
    setUpdatingId(regId);
    setStatusOverrides((prev) => ({ ...prev, [regId]: decision }));
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_vipassana_evaluation_status',
          eventId: event.id,
          registrationId: regId,
          decision,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        toast.error('ไม่สามารถปรับผลการประเมินได้: ' + (data.error || ''));
        setStatusOverrides((prev) => {
          const next = { ...prev };
          delete next[regId];
          return next;
        });
      } else if (onRefresh) {
        onRefresh();
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
      setStatusOverrides((prev) => {
        const next = { ...prev };
        delete next[regId];
        return next;
      });
    } finally {
      setUpdatingId(null);
    }
  };

  // Batch update evaluation status for all selected rows
  const handleBatchUpdateStatus = async (decision: 'PASS' | 'NOT_PASS') => {
    if (selectedRegIds.size === 0) return;
    const targetIds = Array.from(selectedRegIds);
    const actionLabel = decision === 'PASS' ? 'ผ่านโครงการ' : 'ไม่ผ่าน';
    const confirmed = await confirmDialog({
      title: 'ยืนยันการปรับผลรวมโครงการเป็นชุด',
      message: `ยืนยันการปรับผลรวมโครงการของนิสิตที่เลือกจำนวน ${targetIds.length} รายการ เป็น "${actionLabel}" หรือไม่?`,
      variant: decision === 'NOT_PASS' ? 'danger' : 'warning',
    });
    if (!confirmed) {
      return;
    }

    setUpdatingId('BATCH');
    const newOverrides = { ...statusOverrides };
    targetIds.forEach((id) => {
      newOverrides[id] = decision;
    });
    setStatusOverrides(newOverrides);

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_vipassana_evaluation_status',
          eventId: event.id,
          registrationIds: targetIds,
          decision,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        toast.error('ไม่สามารถปรับผลการประเมินเป็นชุดได้: ' + (data.error || ''));
      } else {
        toast.success(`ปรับผลรวมโครงการเป็น "${actionLabel}" สำเร็จ ${targetIds.length} รายการ!`);
        if (onRefresh) onRefresh();
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setUpdatingId(null);
    }
  };

  // Batch Issue Certificates
  const handleConfirmIssueCertificates = async () => {
    if (selectedRegIds.size === 0) {
      toast.warning('กรุณาเลือกนิสิตที่ต้องการออกวุฒิบัตร');
      return;
    }

    setIsIssuingCerts(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch_approve_and_issue_certificates',
          eventId: event.id,
          registrationIds: Array.from(selectedRegIds),
          docNoPrefix,
          issueDateTh,
          issueDateEn,
          signerNameTh,
          signerTitleTh,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success(
          `ออกวุฒิบัตรและอนุมัติผ่านสำเร็จ ${data.data?.issuedCount || selectedRegIds.size} รายการ!`
        );
        setShowCertDialog(false);
        setSelectedRegIds(new Set());
        if (onRefresh) onRefresh();
      } else {
        toast.error('ออกวุฒิบัตรไม่สำเร็จ: ' + data.error);
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsIssuingCerts(false);
    }
  };

  // Save Evaluation Time Criteria to Database / Google Sheets
  const handleSaveCriteria = async (nextCriteria: VipassanaEvaluationCriteria) => {
    setIsSavingCriteria(true);
    try {
      const payloadCriteria: VipassanaEvaluationCriteria = {
        ...nextCriteria,
        updatedAt: new Date().toISOString(),
      };
      const updatedMeditationConfig = {
        ...(event.meditationConfig || {}),
        evaluationCriteria: payloadCriteria,
      };

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_event',
          id: event.id,
          updates: {
            meditationConfig: updatedMeditationConfig,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        event.meditationConfig = updatedMeditationConfig;
        setSavedCriteriaOverride({ eventId: event.id, criteria: payloadCriteria });
        setShowCriteriaModal(false);
        toast.success('บันทึกเกณฑ์เวลาลงฐานข้อมูล / Google Sheets และคำนวณผลใหม่เรียบร้อยแล้ว');
        if (onRefresh) onRefresh();
      } else {
        toast.error('ไม่สามารถบันทึกเกณฑ์เวลาได้: ' + (data.error || 'Unknown error'));
      }
    } catch (err: unknown) {
      toast.error(
        'เกิดข้อผิดพลาดในการบันทึกเกณฑ์เวลา: ' +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSavingCriteria(false);
    }
  };

  // Export Combined XLSX / CSV (All, Passed Only, Failed Only, Review Only) respecting active group filter
  const exportData = (
    mode: 'ALL' | 'PASSED' | 'FAILED' | 'REVIEW',
    format: 'XLSX' | 'CSV'
  ) => {
    const result = exportEvaluationReport({
      event,
      evaluationRows: groupFilteredRows,
      statusOverrides,
      mode,
      format,
      criteria: activeCriteria,
      groupScopeLabel: activeGroupScopeLabel,
    });
    if (!result.exported) {
      toast.warning(`ไม่พบข้อมูลนิสิตในกลุ่ม "${result.emptyLabel}" สำหรับการส่งออก`);
      return;
    }
    setShowExportMenu(false);
  };

  // Copy LINE Broadcast Message
  const handleCopyLineBroadcast = () => {
    const text = buildLineBroadcastText(event.title, stats, activeCriteria, {
      isMeditation,
      certTitleTh: certLabel,
    });
    navigator.clipboard.writeText(text);
    setCopiedLineMsg(true);
    setTimeout(() => setCopiedLineMsg(false), 3000);
  };

  return (
    <div
      className={
        isFullScreen
          ? 'fixed inset-0 z-50 flex flex-col bg-white overflow-hidden animate-in fade-in duration-150 print:p-0 print:bg-white print:static print:block print:overflow-visible'
          : 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in print:p-0 print:bg-white print:static print:block print:overflow-visible'
      }
    >
      <div
        className={
          isFullScreen
            ? 'bg-white w-full h-[100dvh] flex flex-col overflow-hidden print:shadow-none print:border-none print:max-h-none print:h-auto print:w-full print:p-0 print:static print:block print:overflow-visible'
            : 'bg-white rounded-3xl w-full max-w-7xl max-h-[96vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-h-none print:h-auto print:w-full print:p-0 print:static print:block print:overflow-visible'
        }
      >
        <div
          className={
            showExecutiveReport || showEvaluationPrint || showCertPreview
              ? 'print:hidden flex flex-col flex-1 min-h-0'
              : 'flex flex-col flex-1 min-h-0'
          }
        >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <Award className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-lg font-black tracking-tight text-white truncate">
                  {isMeditation
                    ? 'ระบบประมวลผลผ่านโครงการ (Combined Evaluation)'
                    : `ระบบประมวลผลผู้เข้าร่วมโครงการและออก${certLabel}`}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-bold bg-emerald-400 text-emerald-950 whitespace-nowrap">
                  {isMeditation
                    ? 'เกณฑ์พิจารณาร่วม 2 มิติ'
                    : `${typeProfile.emoji} ${typeProfile.shortLabelTh}`}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-emerald-200/90 truncate max-w-3xl">
                {isMeditation
                  ? `${event.title} • บูรณาการเวลาปฏิบัติ ${activeCriteria.periodsPerDay} รอบ/วัน (${activeCriteria.totalDays} วัน = ${totalPeriodsRequired} รอบ) ร่วมกับผลสอบอารมณ์สติปัฏฐาน 4`
                  : `${event.title} • ประมวลผลการเช็คชื่อเข้าร่วมโครงการ บันทึกข้อความเสนอผู้บริหาร และออก${certLabel}ดิจิทัล`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 hover:text-white border border-white/15 text-xs font-bold transition cursor-pointer"
              title={isFullScreen ? 'ย่อเป็นหน้าต่างการ์ด' : 'ขยายเต็มหน้าจอ (Page)'}
            >
              {isFullScreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">ย่อการ์ด</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">เต็มจอ</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold transition cursor-pointer"
              title="กลับหน้าจัดการกิจกรรม"
            >
              {isFullScreen ? (
                <>
                  <ArrowLeft className="w-4 h-4" />
                  <span>กลับ</span>
                </>
              ) : (
                <X className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* KPI Stats Ribbon */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs shrink-0">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 font-bold">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-black text-slate-900">{stats.total}</div>
              <div className="text-[10.5px] text-slate-500">นิสิตทั้งหมด</div>
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-xs flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-black text-emerald-700">{stats.passed}</div>
              <div className="text-[10.5px] text-slate-500">
                {isMeditation ? 'ผ่านทั้ง 2 เกณฑ์' : 'ผ่านเกณฑ์เข้าร่วม'}
              </div>
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-amber-200 shadow-xs flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 font-bold">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-black text-amber-700">{stats.review}</div>
              <div className="text-[10.5px] text-slate-500">ดุลยพินิจ/รอพิจารณา</div>
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-rose-200 shadow-xs flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center text-rose-700 font-bold">
              <XCircle className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-black text-rose-700">{stats.failed}</div>
              <div className="text-[10.5px] text-slate-500">ไม่ผ่านเกณฑ์</div>
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-purple-200 shadow-xs flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center text-purple-700 font-bold">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-black text-purple-700">{stats.certIssued}</div>
              <div className="text-[10.5px] text-slate-500">ออก{certLabel}แล้ว</div>
            </div>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ค้นหารหัส / ชื่อ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs w-36 sm:w-48 outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Group Filter Dropdown + Editable Group Input */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-600">กลุ่ม:</span>
              <select
                value={dropdownGroupValue}
                onChange={(e) => handleDropdownGroupChange(e.target.value)}
                className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer"
              >
                <option value="ALL">ทุกกลุ่ม (All Groups)</option>
                {dropdownGroupValue === 'CUSTOM' && (
                  <option value="CUSTOM">เลือกหลายกลุ่ม ({groupInputText})</option>
                )}
                {availableGroups.map((g) => (
                  <option key={g} value={String(g)}>
                    {formatGroupDisplay(
                      g,
                      registrations,
                      event.meditationConfig?.groupAssignments?.[String(g)]?.groupName
                    )}
                  </option>
                ))}
                {hasUnassignedGroup && (
                  <option value={String(UNASSIGNED_GROUP_KEY)}>ยังไม่ระบุกลุ่ม</option>
                )}
              </select>
            </div>

            {/* Direct Group Filter Input (supports e.g. 1, 3 or 1-4 for viewing/printing) */}
            <div className="flex items-center gap-1.5 bg-emerald-50/60 px-2.5 py-1.5 rounded-xl border border-emerald-200">
              <Filter className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <input
                type="text"
                value={groupInputText}
                onChange={(e) => handleGroupInputChange(e.target.value)}
                placeholder="กรอกกลุ่ม เช่น 1,3 หรือ 1-4"
                title="พิมพ์หมายเลขกลุ่มที่ต้องการกรองหรือพิมพ์ (รองรับเลขไทย/อารบิก เช่น 1, 2 หรือ 1-5)"
                className="bg-transparent text-xs font-bold text-emerald-950 w-36 sm:w-44 outline-none placeholder:font-normal placeholder:text-slate-400"
              />
              {selectedGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleDropdownGroupChange('ALL')}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="ล้างตัวกรองกลุ่ม"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-600">สถานะ:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer"
              >
                <option value="ALL">ทุกสถานะผลการประเมิน</option>
                <option value="PASSED">🟢 ผ่านทั้ง 2 เกณฑ์</option>
                <option value="REVIEW">🟡 รอพิจารณา/สอบซ่อม</option>
                <option value="FAILED">🔴 ไม่ผ่าน</option>
                <option value="CERT_ISSUED">🎓 ออกวุฒิบัตรแล้ว</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap relative">
            <button
              type="button"
              onClick={() => setShowCriteriaModal(true)}
              className="px-3 py-1.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              title="กำหนดเกณฑ์เวลาปฏิบัติ จำนวนวัน รอบ/วัน เปอร์เซ็นต์ผ่าน รอบที่ขาดได้ และนโยบายป่วย/สาย"
            >
              <Settings className="w-3.5 h-3.5 text-indigo-700" />
              <span>ตั้งค่าเกณฑ์เวลา</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEvaluationPrint(true)}
              className="px-3 py-1.5 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-900 font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              title="พิมพ์บัญชีรายชื่อและผลการประเมินแยกตามกลุ่ม (PDF / A4) พร้อมเลือกฟอนต์ราชการและปรับขนาดอักษร"
            >
              <Printer className="w-3.5 h-3.5 text-teal-700" />
              <span>พิมพ์รายชื่อกลุ่ม (A4)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExecutiveReport(true)}
              className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              title="พิมพ์หรือส่งออกบันทึกข้อความสรุปผลโครงการวิปัสสนาเสนอผู้บริหาร (Excel / PDF / A4)"
            >
              <FileText className="w-3.5 h-3.5 text-amber-700" />
              <span>บันทึกข้อความเสนอผู้บริหาร (PDF / Excel)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLineBroadcast}
              className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              title="คัดลอกข้อความสรุปผลโครงการสำหรับส่งเข้ากลุ่ม LINE นิสิต"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>{copiedLineMsg ? '✓ คัดลอกสำเร็จ!' : 'สรุปข้อความส่ง LINE'}</span>
            </button>

            {/* Export Dropdown with Separate File Options */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" />
                <span>ส่งออก Excel / CSV</span>
                <ChevronDown className={`w-3 h-3 text-blue-600 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
              </button>

              {showExportMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowExportMenu(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 text-xs animate-in fade-in space-y-1">
                    <div className="px-3 py-1 text-[10.5px] font-extrabold text-slate-400 uppercase tracking-wider">
                      เลือกกลุ่มข้อมูลและรูปแบบที่ต้องการส่งออก
                      {activeGroupScopeLabel && (
                        <div className="mt-0.5 text-emerald-700 normal-case font-bold">
                          ขอบเขตที่กรอง: {activeGroupScopeLabel}
                        </div>
                      )}
                    </div>

                    {/* Section 1: All Participants */}
                    <div className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100/80 transition">
                      <div className="font-extrabold text-slate-800 text-[11px]">
                        📊 รายชื่อทั้งหมด ({stats.total} รูป/คน)
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => exportData('ALL', 'XLSX')}
                          className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                        >
                          <FileSpreadsheet className="w-3 h-3" />
                          <span>Excel (.xlsx)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportData('ALL', 'CSV')}
                          className="flex-1 py-1 px-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </div>

                    {/* Section 2: Passed Only */}
                    <div className="p-2 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/60 transition border border-emerald-100">
                      <div className="font-extrabold text-emerald-900 text-[11px] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>เฉพาะผู้ผ่านโครงการ ({stats.passed} รูป/คน)</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => exportData('PASSED', 'XLSX')}
                          className="flex-1 py-1 px-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                        >
                          <FileSpreadsheet className="w-3 h-3" />
                          <span>Excel (.xlsx)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportData('PASSED', 'CSV')}
                          className="flex-1 py-1 px-2 rounded-lg bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </div>

                    {/* Section 3: Failed Only */}
                    <div className="p-2 rounded-xl bg-rose-50/70 hover:bg-rose-100/60 transition border border-rose-100">
                      <div className="font-extrabold text-rose-900 text-[11px] flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        <span>เฉพาะผู้ไม่ผ่านโครงการ ({stats.failed} รูป/คน)</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => exportData('FAILED', 'XLSX')}
                          className="flex-1 py-1 px-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                        >
                          <FileSpreadsheet className="w-3 h-3" />
                          <span>Excel (.xlsx)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportData('FAILED', 'CSV')}
                          className="flex-1 py-1 px-2 rounded-lg bg-rose-200/80 hover:bg-rose-300 text-rose-900 font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </div>

                    {/* Section 4: Review / Discretion Only */}
                    <div className="p-2 rounded-xl bg-amber-50/70 hover:bg-amber-100/60 transition border border-amber-100">
                      <div className="font-extrabold text-amber-900 text-[11px] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>เฉพาะผู้รอผล / ดุลยพินิจ ({stats.review} รูป/คน)</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => exportData('REVIEW', 'XLSX')}
                          className="flex-1 py-1 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                        >
                          <FileSpreadsheet className="w-3 h-3" />
                          <span>Excel (.xlsx)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportData('REVIEW', 'CSV')}
                          className="flex-1 py-1 px-2 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-amber-900 font-bold text-[10.5px] flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setCertPreviewFocusRowId(null);
                setShowCertPreview(true);
              }}
              className="px-3.5 py-1.5 rounded-xl border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              title={`ดูแบบฟอร์มตัวอย่าง หรือพิมพ์หน้า${certLabel}ดิจิทัลจริง (A4 แนวนอน • รองรับพิมพ์เดี่ยวและพิมพ์ชุด)`}
            >
              <Eye className="w-3.5 h-3.5 text-purple-700" />
              <span>ดูตัวอย่าง / พิมพ์{certLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCertDialog(true)}
              disabled={selectedRegIds.size === 0}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold flex items-center gap-1.5 transition cursor-pointer shadow-md disabled:opacity-50"
            >
              <Award className="w-4 h-4 text-emerald-200" />
              <span>อนุมัติ & ออก{certLabel} ({selectedRegIds.size})</span>
            </button>
          </div>
        </div>

        {/* Selection Quick Bar */}
        <div className="px-6 py-2 bg-slate-100/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="font-bold text-emerald-800 hover:underline cursor-pointer"
            >
              {selectedRegIds.size === filteredRows.length ? 'ยกเลิกเลือกทั้งหมด' : 'เลือกทั้งหมดในหน้านี้'}
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={handleSelectPassed}
              className="font-bold text-emerald-800 hover:underline cursor-pointer"
            >
              เลือกเฉพาะผู้ผ่านเกณฑ์ ({filteredPassedCount})
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={handleSelectReview}
              className="font-bold text-amber-800 hover:underline cursor-pointer"
            >
              เลือกเฉพาะผู้รอผล/ดุลยพินิจ ({filteredReviewCount})
            </button>

            {selectedRegIds.size > 0 && (
              <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-slate-300">
                <span className="font-bold text-slate-700">ดุลยพินิจเป็นชุด:</span>
                <button
                  type="button"
                  disabled={updatingId === 'BATCH'}
                  onClick={() => handleBatchUpdateStatus('PASS')}
                  className="px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs cursor-pointer disabled:opacity-50"
                >
                  ✓ มติผ่าน ({selectedRegIds.size})
                </button>
                <button
                  type="button"
                  disabled={updatingId === 'BATCH'}
                  onClick={() => handleBatchUpdateStatus('NOT_PASS')}
                  className="px-2.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] shadow-xs cursor-pointer disabled:opacity-50"
                >
                  ✕ มติไม่ผ่าน ({selectedRegIds.size})
                </button>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-500">
            เลือกแล้ว <strong className="text-slate-900">{selectedRegIds.size}</strong> รายการ จากที่แสดง{' '}
            <strong className="text-slate-900">{filteredRows.length}</strong> รายการ
          </div>
        </div>

        {/* Main Combined Table */}
        <VipassanaEvaluationTable
          filteredRows={filteredRows}
          selectedRegIds={selectedRegIds}
          statusOverrides={statusOverrides}
          updatingId={updatingId}
          onSelectAllFiltered={handleSelectAllFiltered}
          onToggleSelect={handleToggleSelect}
          onUpdateEvaluationStatus={handleUpdateEvaluationStatus}
          isMeditation={isMeditation}
          certTitleTh={certLabel}
          onPreviewCertificate={(regId) => {
            setCertPreviewFocusRowId(regId);
            setShowCertPreview(true);
          }}
        />

        {/* Footer */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 print:hidden">
          <div className="text-slate-500 flex flex-wrap items-center gap-1.5">
            <span>แสดง {filteredRows.length} รายการ</span>
            <span>•</span>
            <span>
              เกณฑ์เวลา: <strong className="text-slate-700">{formatCriteriaShortSummary(activeCriteria)}</strong> และสอบอารมณ์ผ่าน
            </span>
            <button
              type="button"
              onClick={() => setShowCriteriaModal(true)}
              className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] border border-indigo-200 transition cursor-pointer"
            >
              <Settings className="w-3 h-3" />
              <span>แก้ไขเกณฑ์</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
        </div>

        {/* Time Criteria Settings Modal */}
        {showCriteriaModal && (
          <VipassanaCriteriaSettingsModal
            isOpen={showCriteriaModal}
            onClose={() => setShowCriteriaModal(false)}
            event={event}
            registrations={registrations}
            currentCriteria={activeCriteria}
            statusOverrides={statusOverrides}
            isSaving={isSavingCriteria}
            onSave={handleSaveCriteria}
          />
        )}

        {/* Batch Certificate Issuance Dialog */}
        <VipassanaBatchCertDialog
          isOpen={showCertDialog}
          onClose={() => setShowCertDialog(false)}
          selectedCount={selectedRegIds.size}
          docNoPrefix={docNoPrefix}
          setDocNoPrefix={setDocNoPrefix}
          issueDateTh={issueDateTh}
          setIssueDateTh={setIssueDateTh}
          issueDateEn={issueDateEn}
          setIssueDateEn={setIssueDateEn}
          signerNameTh={signerNameTh}
          setSignerNameTh={setSignerNameTh}
          signerTitleTh={signerTitleTh}
          setSignerTitleTh={setSignerTitleTh}
          isIssuingCerts={isIssuingCerts}
          onConfirm={handleConfirmIssueCertificates}
          certTitleTh={certLabel}
          certDocCode={typeProfile.certDocCode}
          academicYear={event.academicYear || '2569'}
          onOpenPreview={() => {
            setShowCertDialog(false);
            setCertPreviewFocusRowId(null);
            setShowCertPreview(true);
          }}
        />

        {/* Digital Certificate Preview & Print Modal (A4 Landscape) */}
        {showCertPreview && (
          <VipassanaCertificatePreviewModal
            isOpen={showCertPreview}
            onClose={() => {
              setShowCertPreview(false);
              setCertPreviewFocusRowId(null);
            }}
            event={event}
            evaluationRows={groupFilteredRows}
            selectedRegIds={selectedRegIds}
            initialFocusRowId={certPreviewFocusRowId}
            docNoPrefix={docNoPrefix}
            issueDateTh={issueDateTh}
            issueDateEn={issueDateEn}
            signerNameTh={signerNameTh}
            signerTitleTh={signerTitleTh}
          />
        )}

        {/* Printable Evaluation Roster Modal (Filterable by Group) */}
        {showEvaluationPrint && (
          <VipassanaEvaluationPrintModal
            isOpen={showEvaluationPrint}
            onClose={() => setShowEvaluationPrint(false)}
            event={event}
            registrations={registrations}
            evaluationRows={evaluationRows}
            criteria={activeCriteria}
            initialSelectedGroups={selectedGroups}
            initialStatusFilter={statusFilter}
          />
        )}

        {/* Executive Summary Memo Modal for Executives */}
        {showExecutiveReport && (
          <VipassanaExecutiveReportModal
            isOpen={showExecutiveReport}
            onClose={() => setShowExecutiveReport(false)}
            event={event}
            registrations={registrations}
            evaluationRows={evaluationRows}
            criteria={activeCriteria}
            stats={stats}
            initialSelectedGroups={selectedGroups}
          />
        )}
      </div>
    </div>
  );
};
