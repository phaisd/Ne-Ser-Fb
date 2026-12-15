'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Edit3,
  Camera,
  Printer,
  Search,
  CreditCard,
  CheckCircle2,
  Zap,
  Calendar,
  Clock,
  MapPin,
  Mic,
  RotateCcw,
  Users,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Barcode,
  Sparkles,
  Save,
  Type,
} from 'lucide-react';
import type {
  EventRegistration,
  SpecialSessionAttendanceEntry,
  SpecialSessionConfig,
  StudentEvent,
} from '@/types/event';
import { getAuthUser } from '@/lib/auth-client';
import { toast } from '@/lib/toast';
import { confirmDialog } from '@/lib/confirm';
import {
  SPECIAL_SESSION_TYPE_META,
  SPEAKER_LABEL_PRESETS,
  buildSuggestedOfficialSubtitle,
  computeSpecialSessionStats,
  createNewLectureTemplate,
  filterRegistrationsForSpecialSession,
  formatThaiDateDisplay,
  getEntryForSession,
  resolveEventSpecialSessions,
  type SpecialSessionFilterMode,
} from '../specialSessionsHelpers';
import { SpecialSessionConfigModal } from './SpecialSessionConfigModal';
import {
  SpecialSessionPrintSheet,
  type SpecialSessionPrintHeaderOverrides,
} from './SpecialSessionPrintSheet';

interface VipassanaSpecialSessionsPanelProps {
  event: StudentEvent;
  registrations: EventRegistration[];
  selectedGroup: number | 'ALL';
  useThaiNumerals: boolean;
  advisors?: string[];
  onOpenScannerForSession: (sessionId: string) => void;
  onDataUpdated?: () => void;
  onPrintA4: () => void;
}

async function fetchWithSessionRecovery(url: string, bodyPayload: Record<string, unknown>) {
  let res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyPayload),
  });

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
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
    }
  }
  return res;
}

export const VipassanaSpecialSessionsPanel: React.FC<VipassanaSpecialSessionsPanelProps> = ({
  event,
  registrations,
  selectedGroup,
  useThaiNumerals,
  advisors,
  onOpenScannerForSession,
  onDataUpdated,
  onPrintA4,
}) => {
  const [sessions, setSessions] = useState<SpecialSessionConfig[]>(() =>
    resolveEventSpecialSessions(event)
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const list = resolveEventSpecialSessions(event);
    return list[0]?.id || 'opening_day1';
  });

  // Sync if event prop updates externally
  useEffect(() => {
    const resolved = resolveEventSpecialSessions(event);
    setSessions(resolved);
    setActiveSessionId((prev) =>
      resolved.some((s) => s.id === prev) ? prev : resolved[0]?.id || 'opening_day1'
    );
  }, [event]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  // Local optimistic overrides keyed by `${sessionId}::${regId}`
  const [entryOverridesBySession, setEntryOverridesBySession] = useState<
    Record<string, Record<string, SpecialSessionAttendanceEntry>>
  >({});

  const currentOverrides = useMemo(
    () => entryOverridesBySession[activeSession?.id || ''] || {},
    [entryOverridesBySession, activeSession?.id]
  );

  const [filterMode, setFilterMode] = useState<SpecialSessionFilterMode>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickCodeInput, setQuickCodeInput] = useState('');
  const [isMobileDetailsOpen, setIsMobileDetailsOpen] = useState(false);
  const [savingRowIds, setSavingRowIds] = useState<Set<string>>(new Set());
  const [isBatchSaving, setIsBatchSaving] = useState(false);

  // Print preview sub-mode inside Special Sessions
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [hideCheckmarks, setHideCheckmarks] = useState(false);
  const [showPrintDate, setShowPrintDate] = useState(true);
  const [printBlankRows, setPrintBlankRows] = useState(false);

  // Inline A4 official header editor state (live preview + persistable)
  const [isEditingPrintHeader, setIsEditingPrintHeader] = useState(false);
  const [draftHeader, setDraftHeader] = useState<SpecialSessionPrintHeaderOverrides | null>(null);
  const [applySubtitleToAll, setApplySubtitleToAll] = useState(false);

  useEffect(() => {
    setDraftHeader(null);
    setIsEditingPrintHeader(false);
    setApplySubtitleToAll(false);
  }, [activeSession?.id]);

  const openPrintHeaderEditor = () => {
    if (!activeSession) return;
    if (isEditingPrintHeader) {
      setIsEditingPrintHeader(false);
      return;
    }
    const defaultHeading = `บัญชีลงชื่อเข้าร่วมกิจกรรม${
      activeSession.trackBadgePickup ? ' และรับป้ายชื่อประจำตัว' : ''
    }`;
    setDraftHeader((prev) =>
      prev || {
        printHeading: activeSession.printHeading || defaultHeading,
        title: activeSession.title || '',
        printSubtitle:
          activeSession.printSubtitle || buildSuggestedOfficialSubtitle(event.title),
        speakerLabel: activeSession.speakerLabel || 'วิทยากร / ผู้บริหาร',
        speaker: activeSession.speaker || '',
      }
    );
    setIsEditingPrintHeader(true);
  };

  const handleSavePrintHeader = async () => {
    if (!activeSession || !draftHeader) return;
    const cleanHeading = (draftHeader.printHeading || '').trim();
    const cleanTitle = (draftHeader.title || '').trim() || activeSession.title;
    const cleanSubtitle = (draftHeader.printSubtitle || '').trim();
    const cleanSpeakerLabel = (draftHeader.speakerLabel || '').trim();
    const cleanSpeaker = (draftHeader.speaker || '').trim();

    const nextList = sessions.map((s) => {
      if (s.id === activeSession.id) {
        return {
          ...s,
          title: cleanTitle,
          printHeading: cleanHeading,
          printSubtitle: cleanSubtitle,
          speakerLabel: cleanSpeakerLabel,
          speaker: cleanSpeaker,
        };
      }
      if (applySubtitleToAll) {
        return {
          ...s,
          printSubtitle: cleanSubtitle,
        };
      }
      return s;
    });

    await persistSpecialSessionsConfig(nextList, activeSession.id);
    setDraftHeader(null);
    setIsEditingPrintHeader(false);
    setApplySubtitleToAll(false);
  };

  // Config modal state
  const [configModalSession, setConfigModalSession] = useState<SpecialSessionConfig | null>(null);
  const [isNewSessionModal, setIsNewSessionModal] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  // Filter registrations by selectedGroup
  const groupRegistrations = useMemo(() => {
    return registrations.filter((r) => {
      if (selectedGroup === 'ALL') return true;
      const gNum =
        r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : 0);
      return gNum === selectedGroup;
    });
  }, [registrations, selectedGroup]);

  const stats = useMemo(
    () => computeSpecialSessionStats(groupRegistrations, activeSession?.id || '', currentOverrides),
    [groupRegistrations, activeSession?.id, currentOverrides]
  );

  const visibleRegistrations = useMemo(
    () =>
      filterRegistrationsForSpecialSession(
        groupRegistrations,
        activeSession?.id || '',
        filterMode,
        searchQuery,
        currentOverrides
      ),
    [groupRegistrations, activeSession?.id, filterMode, searchQuery, currentOverrides]
  );

  const persistSpecialSessionsConfig = async (
    nextSessions: SpecialSessionConfig[],
    nextActiveId?: string
  ) => {
    setIsSavingConfig(true);
    try {
      const updatedMeditationConfig = {
        ...(event.meditationConfig || {}),
        specialSessions: nextSessions,
      };
      const res = await fetchWithSessionRecovery('/api/events', {
        action: 'update_event',
        id: event.id,
        updates: {
          meditationConfig: updatedMeditationConfig,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถบันทึกข้อมูลกิจกรรมพิเศษได้');
      }
      event.meditationConfig = updatedMeditationConfig;
      setSessions(nextSessions);
      if (nextActiveId) setActiveSessionId(nextActiveId);
      setConfigModalSession(null);
      toast.success('บันทึกข้อมูลกิจกรรมพิเศษเรียบร้อยแล้ว');
      if (onDataUpdated) onDataUpdated();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveSessionConfig = (saved: SpecialSessionConfig) => {
    const exists = sessions.some((s) => s.id === saved.id);
    const nextList = exists
      ? sessions.map((s) => (s.id === saved.id ? saved : s))
      : [...sessions, saved];
    persistSpecialSessionsConfig(nextList, saved.id);
  };

  const handleDeleteSessionConfig = async (sessionId: string) => {
    if (sessions.length <= 1) {
      toast.warning('ต้องมีกิจกรรมพิเศษอย่างน้อย 1 รายการ');
      return;
    }
    const target = sessions.find((s) => s.id === sessionId);
    const ok = await confirmDialog({
      title: 'ลบกิจกรรมพิเศษนี้?',
      message: `ต้องการลบ "${target?.title || ''}" ออกจากรายการกิจกรรมพิเศษหรือไม่? (ข้อมูลการเช็คชื่อ 4 รอบปกติจะไม่ได้รับผลกระทบ)`,
      confirmLabel: 'ลบกิจกรรม',
      cancelLabel: 'ยกเลิก',
      variant: 'danger',
    });
    if (!ok) return;
    const nextList = sessions.filter((s) => s.id !== sessionId);
    persistSpecialSessionsConfig(nextList, nextList[0]?.id);
  };

  const persistRecords = async (
    records: Array<{
      registrationId: string;
      checkedIn?: boolean;
      badgeReceived?: boolean;
      remark?: string;
    }>,
    successToast?: string
  ) => {
    if (!activeSession || records.length === 0) return;
    const sessionId = activeSession.id;
    const now = new Date();
    const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const currentUser = getAuthUser();
    const recordedBy = currentUser?.name || currentUser?.email || 'STAFF';

    // Optimistic update
    setEntryOverridesBySession((prev) => {
      const nextSessionMap = { ...(prev[sessionId] || {}) };
      for (const rec of records) {
        const reg = registrations.find((r) => r.id === rec.registrationId);
        const base =
          nextSessionMap[rec.registrationId] || reg?.specialSessions?.[sessionId] || {};
        const nextEntry: SpecialSessionAttendanceEntry = { ...base };
        if (rec.checkedIn !== undefined) {
          nextEntry.checkedIn = rec.checkedIn;
          if (rec.checkedIn) {
            nextEntry.checkedInAt = base.checkedInAt || nowTime;
            nextEntry.checkedInBy = recordedBy;
            nextEntry.status = 'PRESENT';
          } else {
            delete nextEntry.checkedInAt;
            delete nextEntry.checkedInBy;
            delete nextEntry.status;
          }
        }
        if (rec.badgeReceived !== undefined) {
          nextEntry.badgeReceived = rec.badgeReceived;
          if (rec.badgeReceived) {
            nextEntry.badgeReceivedAt = base.badgeReceivedAt || nowTime;
            nextEntry.badgeReceivedBy = recordedBy;
          } else {
            delete nextEntry.badgeReceivedAt;
            delete nextEntry.badgeReceivedBy;
          }
        }
        if (rec.remark !== undefined) {
          nextEntry.remark = rec.remark;
        }
        nextSessionMap[rec.registrationId] = nextEntry;

        // Also mutate in-memory registration so parent modal stays aligned
        if (reg) {
          if (!reg.specialSessions) reg.specialSessions = {};
          reg.specialSessions[sessionId] = nextEntry;
        }
      }
      return { ...prev, [sessionId]: nextSessionMap };
    });

    const isBatch = records.length > 1;
    if (isBatch) {
      setIsBatchSaving(true);
    } else {
      setSavingRowIds((prev) => new Set(prev).add(records[0].registrationId));
    }

    try {
      const res = await fetchWithSessionRecovery('/api/events', {
        action: 'save_special_session_attendance',
        eventId: event.id,
        sessionId,
        recordedBy,
        records,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      }
      if (successToast) toast.success(successToast);
      if (onDataUpdated) onDataUpdated();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      if (isBatch) {
        setIsBatchSaving(false);
      } else {
        setSavingRowIds((prev) => {
          const next = new Set(prev);
          next.delete(records[0].registrationId);
          return next;
        });
      }
    }
  };

  const handleBatchAction = async (mode: 'CHECKIN' | 'BOTH' | 'RESET') => {
    if (!activeSession || visibleRegistrations.length === 0) return;

    if (mode === 'RESET') {
      const ok = await confirmDialog({
        title: 'รีเซ็ตสถานะกิจกรรมพิเศษนี้?',
        message: `ต้องการล้างสถานะการเช็คชื่อ${activeSession.trackBadgePickup ? 'และรับบัตร' : ''}ของรายชื่อที่แสดงอยู่ (${visibleRegistrations.length} คน) ใน "${activeSession.title}" หรือไม่?`,
        confirmLabel: 'รีเซ็ต',
        cancelLabel: 'ยกเลิก',
        variant: 'warning',
      });
      if (!ok) return;
    }

    const records = visibleRegistrations.map((r) => {
      if (mode === 'RESET') {
        return {
          registrationId: r.id,
          checkedIn: false,
          ...(activeSession.trackBadgePickup ? { badgeReceived: false } : {}),
        };
      }
      if (mode === 'BOTH') {
        return {
          registrationId: r.id,
          checkedIn: true,
          badgeReceived: true,
        };
      }
      return {
        registrationId: r.id,
        checkedIn: true,
      };
    });

    const msg =
      mode === 'RESET'
        ? `รีเซ็ตสถานะแล้ว ${records.length} รายการ`
        : mode === 'BOTH'
        ? `บันทึกรับบัตร + เข้าร่วมทั้งหมด ${records.length} รายการเรียบร้อย`
        : `เช็คเข้าร่วมทั้งหมด ${records.length} รายการเรียบร้อย`;
    await persistRecords(records, msg);
  };

  // Direct inline check-in by typing studentCode / groupSpecificCode / seatNumber
  const handleQuickCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    const raw = quickCodeInput.trim();
    if (!raw) return;

    const cleanLower = raw.toLowerCase();
    const matched = registrations.find(
      (r) =>
        (r.groupSpecificCode && r.groupSpecificCode.trim().toLowerCase() === cleanLower) ||
        (r.studentCode && r.studentCode.trim().toLowerCase() === cleanLower) ||
        (r.seatNumber && r.seatNumber.trim().toLowerCase() === cleanLower) ||
        (r.id && r.id.trim().toLowerCase() === cleanLower)
    );

    if (!matched) {
      toast.error(`ไม่พบนิสิตรหัส "${raw}" ในโครงการนี้`);
      return;
    }

    setQuickCodeInput('');
    await persistRecords(
      [
        {
          registrationId: matched.id,
          checkedIn: true,
          ...(activeSession.trackBadgePickup ? { badgeReceived: true } : {}),
        },
      ],
      `✓ เช็ค${activeSession.trackBadgePickup ? 'รับบัตร+เข้าร่วม' : 'เข้าร่วม'}สำเร็จ: ${matched.studentName} (${matched.groupSpecificCode || matched.studentCode})`
    );
  };

  if (!activeSession) return null;

  const activeMeta = SPECIAL_SESSION_TYPE_META[activeSession.type] || SPECIAL_SESSION_TYPE_META.CUSTOM;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden bg-slate-50/70 print:overflow-visible print:h-auto print:block print:bg-white">
      {/* Top Session Selector & Metadata Strip (Scrolls naturally on mobile so student list is NEVER blocked) */}
      <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-white border-b border-slate-200 space-y-2 md:shrink-0 print:hidden">
        {/* Row 1: Session Selector + Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap">
            {sessions.map((s) => {
              const meta = SPECIAL_SESSION_TYPE_META[s.type] || SPECIAL_SESSION_TYPE_META.CUSTOM;
              const isSelected = s.id === activeSession.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSessionId(s.id);
                    setFilterMode('ALL');
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border shrink-0 ${
                    isSelected
                      ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                      : 'bg-slate-50 hover:bg-indigo-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <span>{meta.icon}</span>
                  <span className="max-w-[155px] sm:max-w-[260px] truncate">{s.title}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded whitespace-nowrap ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {formatThaiDateDisplay(s.date, { shortMonth: true, useThaiNumerals })}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setIsNewSessionModal(true);
                setConfigModalSession(createNewLectureTemplate(event, 'SPECIAL_LECTURE'));
              }}
              className="px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition flex items-center gap-1 cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              title="เพิ่มกิจกรรมบรรยายพิเศษโดยผู้บริหาร หรือกิจกรรมพิเศษวันอื่น ๆ"
            >
              <Plus className="w-3.5 h-3.5 text-amber-700" />
              <span className="sm:hidden">เพิ่มรอบ</span>
              <span className="hidden sm:inline">เพิ่มบรรยายพิเศษ</span>
            </button>
          </div>

          {/* Right: Scanner, Edit, Print (Always fits mobile width) */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenScannerForSession(activeSession.id)}
              className="flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
              title="เปิดกล้องสแกน QR ป้ายชื่อหรือพิมพ์รหัสสำหรับกิจกรรมพิเศษนี้โดยตรง"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>สแกน QR รอบนี้</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsNewSessionModal(false);
                setConfigModalSession(activeSession);
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 transition flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap"
              title="แก้ไขชื่อหัวข้อ วิทยากร วันที่ เวลา หรือสถานที่ของกิจกรรมนี้"
            >
              <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">แก้ชื่อ/วันที่/สถานที่</span>
              <span className="sm:hidden">แก้ไข</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isPrintMode) {
                  onPrintA4();
                } else {
                  setIsPrintMode(true);
                }
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs whitespace-nowrap ${
                isPrintMode
                  ? 'bg-purple-700 hover:bg-purple-800 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
              title="เปิดใบเซ็นชื่อ A4 ของกิจกรรมนี้เพื่อสั่งพิมพ์"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isPrintMode ? 'พิมพ์ A4 ทันที' : 'ใบเซ็นชื่อ A4'}</span>
              <span className="sm:hidden">{isPrintMode ? 'พิมพ์' : 'ใบ A4'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Compact Live Summary on Mobile (expandable) + Full Details Banner on Desktop */}
        <div className="rounded-xl bg-gradient-to-r from-indigo-50/90 via-purple-50/70 to-amber-50/60 border border-indigo-200/80 text-xs">
          {/* Mobile Slim Summary Toggle Strip */}
          <div className="flex md:hidden items-center justify-between gap-2 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-950">
                ✓ เข้า {stats.checkedInCount}/{stats.total}
              </span>
              {activeSession.trackBadgePickup && (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-950">
                  🪪 บัตร {stats.badgeReceivedCount}/{stats.total}
                </span>
              )}
              <span className="text-slate-600 font-medium">
                {formatThaiDateDisplay(activeSession.date, { shortMonth: true, useThaiNumerals })}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileDetailsOpen((v) => !v)}
              className="px-2 py-0.5 rounded-lg bg-white/80 border border-indigo-200 text-indigo-800 font-bold text-[10.5px] flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <span>{isMobileDetailsOpen ? 'ซ่อน' : 'รายละเอียด'}</span>
              {isMobileDetailsOpen ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          </div>

          {/* Full Banner: Always shown on desktop (md+), collapsible on mobile */}
          <div
            className={`${
              isMobileDetailsOpen ? 'flex border-t border-indigo-200/60' : 'hidden'
            } md:flex p-2.5 sm:p-3 flex-wrap items-center justify-between gap-2`}
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold border ${activeMeta.badgeClass}`}
                >
                  {activeMeta.icon} {activeMeta.labelTh}
                </span>
                <h4 className="font-black text-slate-900 text-xs sm:text-sm truncate">
                  {activeSession.title}
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                {activeSession.speaker && (
                  <span className="flex items-center gap-1 font-bold text-indigo-900">
                    <Mic className="w-3 h-3 text-indigo-600" />
                    <span>{activeSession.speaker}</span>
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-600" />
                  <span>{formatThaiDateDisplay(activeSession.date, { useThaiNumerals })}</span>
                </span>
                {activeSession.timeRange && (
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3 text-purple-600" />
                    <span>{activeSession.timeRange}</span>
                  </span>
                )}
                {activeSession.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-rose-500" />
                    <span>{activeSession.location}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Live Counters (Desktop) */}
            <div className="hidden md:flex items-center gap-1.5 flex-wrap text-[11px] font-bold shrink-0">
              <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>ทั้งหมด {stats.total}</span>
              </span>
              {activeSession.trackBadgePickup && (
                <>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-950">
                    🪪 รับบัตร {stats.badgeReceivedCount}/{stats.total}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                    รอรับบัตร {stats.badgePendingCount}
                  </span>
                </>
              )}
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-950">
                ✓ เข้าร่วม {stats.checkedInCount}/{stats.total} (
                {stats.total > 0 ? Math.round((stats.checkedInCount / stats.total) * 100) : 0}%)
              </span>
            </div>
          </div>
        </div>

        {/* Row 3: Quick Code Check-In + Filters OR Print Preview Controls */}
        {isPrintMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsPrintMode(false)}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>กลับหน้าตรวจเช็ค</span>
              </button>

              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={hideCheckmarks}
                  onChange={(e) => setHideCheckmarks(e.target.checked)}
                  className="accent-purple-600"
                />
                <span>ซ่อนเครื่องหมาย ✓ (พิมพ์ช่องว่างให้เซ็นมือ)</span>
              </label>

              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={showPrintDate}
                  onChange={(e) => setShowPrintDate(e.target.checked)}
                  className="accent-purple-600"
                />
                <span>แสดงวันที่บนหัวเอกสาร</span>
              </label>

              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={printBlankRows}
                  onChange={(e) => setPrintBlankRows(e.target.checked)}
                  className="accent-purple-600"
                />
                <span>เติมบรรทัดว่างครบ 20 แถว</span>
              </label>

              <button
                type="button"
                onClick={openPrintHeaderEditor}
                className={`px-2.5 py-1 rounded-lg border font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  isEditingPrintHeader
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300'
                }`}
                title="แก้ไขข้อความหัวเอกสาร ชื่อโครงการ ตัดบรรทัดแบบราชการ และคำนำหน้าประธาน/วิทยากร"
              >
                <Type className="w-3.5 h-3.5" />
                <span>{isEditingPrintHeader ? 'ปิดแผงแก้หัวเอกสาร' : 'แก้ไขข้อความ / ตัดบรรทัดหัวเอกสาร'}</span>
              </button>
            </div>

            {/* Collapsible Inline Official A4 Header Editor */}
            {isEditingPrintHeader && draftHeader && (
              <div className="w-full mt-1 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>ปรับแต่งข้อความหัวเอกสารทางการ A4 (กด Enter เพื่อตัดบรรทัดได้เอง — เห็นผลทันทีในตัวอย่างด้านล่าง)</span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftHeader((prev) =>
                          prev
                            ? {
                                ...prev,
                                printSubtitle: buildSuggestedOfficialSubtitle(
                                  prev.printSubtitle?.replace(/\s*\n\s*/g, ' ') || event.title
                                ),
                              }
                            : prev
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      title="จัดแบ่งบรรทัดให้อัตโนมัติโดยรักษาพระนามาภิไธยและคำสำคัญไม่ให้ขาดกลางคำ"
                    >
                      <Sparkles className="w-3 h-3 text-amber-600" />
                      <span>จัดตัดบรรทัดแบบราชการอัตโนมัติ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftHeader((prev) =>
                          prev
                            ? {
                                ...prev,
                                printSubtitle: buildSuggestedOfficialSubtitle(event.title),
                              }
                            : prev
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-[11px] cursor-pointer"
                    >
                      ใช้ชื่อโครงการเดิม
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      บรรทัดที่ 1 — หัวเอกสารบนสุด:
                    </label>
                    <input
                      type="text"
                      value={draftHeader.printHeading || ''}
                      onChange={(e) =>
                        setDraftHeader((prev) => (prev ? { ...prev, printHeading: e.target.value } : prev))
                      }
                      placeholder="เช่น บัญชีลงชื่อเข้าร่วมกิจกรรม"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      บรรทัดที่ 2 — ชื่อกิจกรรม / พิธีการ (กด Enter ขึ้นบรรทัดใหม่ได้):
                    </label>
                    <textarea
                      rows={2}
                      value={draftHeader.title || ''}
                      onChange={(e) =>
                        setDraftHeader((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                      }
                      placeholder="เช่น พิธีปิดโครงการปฏิบัติวิปัสสนากัมมัฏฐาน ประจำปีการศึกษา ๒๕๖๙"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-y"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    บรรทัดที่ 3 — ชื่อโครงการ / ข้อความแบบราชการ (กด Enter ตรงจุดที่ต้องการตัดบรรทัด):
                  </label>
                  <textarea
                    rows={3}
                    value={draftHeader.printSubtitle || ''}
                    onChange={(e) =>
                      setDraftHeader((prev) => (prev ? { ...prev, printSubtitle: e.target.value } : prev))
                    }
                    placeholder="พิมพ์ชื่อโครงการหรือกด Enter เพื่อตัดบรรทัดให้เหมาะสมตามแบบราชการ..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 bg-white text-slate-900 font-medium leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      คำนำหน้าประธาน / วิทยากร:
                    </label>
                    <input
                      type="text"
                      value={draftHeader.speakerLabel || ''}
                      onChange={(e) =>
                        setDraftHeader((prev) => (prev ? { ...prev, speakerLabel: e.target.value } : prev))
                      }
                      placeholder="เช่น ประธานในพิธี หรือ วิทยากร / ผู้บริหาร"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      {SPEAKER_LABEL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setDraftHeader((prev) => (prev ? { ...prev, speakerLabel: preset } : prev))
                          }
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border transition cursor-pointer ${
                            draftHeader.speakerLabel === preset
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white hover:bg-indigo-50 text-slate-700 border-slate-300'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      ชื่อประธานในพิธี / วิทยากร / ผู้บริหาร (เว้นว่างได้หากไม่ต้องการแสดง):
                    </label>
                    <input
                      type="text"
                      value={draftHeader.speaker || ''}
                      onChange={(e) =>
                        setDraftHeader((prev) => (prev ? { ...prev, speaker: e.target.value } : prev))
                      }
                      placeholder="เช่น พระพรหมวัชรธีราจารย์, ศ.ดร. อธิการบดี มจร"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-200/80">
                  {sessions.length > 1 ? (
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applySubtitleToAll}
                        onChange={(e) => setApplySubtitleToAll(e.target.checked)}
                        className="accent-indigo-600"
                      />
                      <span>ใช้ข้อความบรรทัดที่ 3 (ชื่อโครงการ) นี้กับทุกกิจกรรมพิเศษในโครงการ ({sessions.length} รายการ)</span>
                    </label>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftHeader(null);
                        setIsEditingPrintHeader(false);
                      }}
                      disabled={isSavingConfig}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[11px] cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePrintHeader}
                      disabled={isSavingConfig}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingConfig ? 'กำลังบันทึก...' : 'บันทึกข้อความหัวเอกสาร'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2 pt-0.5 text-xs">
            {/* Inline Quick Code Check-In + Search Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
              <form
                onSubmit={handleQuickCodeSubmit}
                className="flex items-center gap-1.5 flex-1 sm:max-w-sm"
              >
                <div className="relative flex-1 min-w-0">
                  <Barcode className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-600" />
                  <input
                    type="text"
                    value={quickCodeInput}
                    onChange={(e) => setQuickCodeInput(e.target.value)}
                    placeholder="พิมพ์รหัสเช็คเข้าทันที (เช่น B03T04, 6801...)"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50/40 text-xs font-mono font-bold text-slate-900 placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!quickCodeInput.trim() || isBatchSaving}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-bold text-xs cursor-pointer shrink-0 transition shadow-2xs"
                >
                  เช็คเข้า
                </button>
              </form>

              <div className="relative sm:w-48">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="กรองชื่อ / รหัส / ที่นั่ง..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              {/* Batch actions */}
              <div className="flex items-center gap-1.5 sm:ml-auto">
                {activeSession.trackBadgePickup ? (
                  <button
                    type="button"
                    disabled={isBatchSaving || visibleRegistrations.length === 0}
                    onClick={() => handleBatchAction('BOTH')}
                    className="flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1 transition cursor-pointer shadow-2xs whitespace-nowrap"
                  >
                    <Zap className="w-3 h-3 shrink-0" />
                    <span>รับบัตร+เข้าทั้งหมด ({visibleRegistrations.length})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBatchSaving || visibleRegistrations.length === 0}
                    onClick={() => handleBatchAction('CHECKIN')}
                    className="flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1 transition cursor-pointer shadow-2xs whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>เช็คเข้าร่วมทั้งหมด ({visibleRegistrations.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isBatchSaving || visibleRegistrations.length === 0}
                  onClick={() => handleBatchAction('RESET')}
                  className="px-2 py-1.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-600 border border-slate-300 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer shrink-0"
                  title="ล้างสถานะของรายชื่อที่แสดงอยู่"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>รีเซ็ต</span>
                </button>
              </div>
            </div>

            {/* Single-row horizontal scrollable filter pills */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  filterMode === 'ALL'
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                ทั้งหมด ({stats.total})
              </button>
              {activeSession.trackBadgePickup && (
                <>
                  <button
                    type="button"
                    onClick={() => setFilterMode('PENDING_BADGE')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      filterMode === 'PENDING_BADGE'
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                    }`}
                  >
                    ยังไม่รับบัตร ({stats.badgePendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('RECEIVED_BADGE')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      filterMode === 'RECEIVED_BADGE'
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                    }`}
                  >
                    รับบัตรแล้ว ({stats.badgeReceivedCount})
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setFilterMode('NOT_CHECKED_IN')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  filterMode === 'NOT_CHECKED_IN'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                ยังไม่เช็ค ({stats.notCheckedInCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('CHECKED_IN')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  filterMode === 'CHECKED_IN'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                }`}
              >
                เช็คแล้ว ({stats.checkedInCount})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content: Either Interactive Mobile Cards + Desktop Table OR A4 Print Sheet */}
      <div className="md:flex-1 md:overflow-y-auto p-2.5 sm:p-4 print:p-0 print:overflow-visible print:h-auto print:block">
        {isPrintMode ? (
          <SpecialSessionPrintSheet
            event={event}
            session={activeSession}
            selectedGroup={selectedGroup}
            registrations={groupRegistrations}
            entryOverrides={currentOverrides}
            headerOverrides={draftHeader || undefined}
            hideCheckmarks={hideCheckmarks}
            showPrintDate={showPrintDate}
            printBlankRows={printBlankRows}
            useThaiNumerals={useThaiNumerals}
            advisors={advisors}
          />
        ) : (
          <>
            <div className="print:hidden">
              {visibleRegistrations.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-xs">
                  ไม่พบรายชื่อผู้เข้าร่วมที่ตรงกับเงื่อนไขการค้นหาหรือตัวกรองนี้
                </div>
              ) : (
                <>
                  {/* MOBILE CARD VIEW (< md): Full readability & easy thumb tapping, zero horizontal scrolling */}
                  <div className="md:hidden space-y-2 pb-4">
              {visibleRegistrations.map((reg, idx) => {
                const entry = getEntryForSession(reg, activeSession.id, currentOverrides);
                const isRowSaving = savingRowIds.has(reg.id) || isBatchSaving;
                const isBadge = Boolean(entry.badgeReceived);
                const isChecked = Boolean(entry.checkedIn);
                const isBoth = isBadge && isChecked;

                return (
                  <div
                    key={reg.id}
                    className={`rounded-2xl border p-3 shadow-2xs space-y-2.5 transition ${
                      isChecked && (!activeSession.trackBadgePickup || isBadge)
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                          <span className="font-mono font-bold text-slate-400">#{idx + 1}</span>
                          {reg.groupSpecificCode && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-mono font-black text-[10.5px]">
                              {reg.groupSpecificCode}
                            </span>
                          )}
                          <span className="font-mono font-bold text-slate-700">
                            {reg.studentCode}
                          </span>
                          <span className="text-slate-500">• กลุ่ม {reg.groupNumber || '-'}</span>
                        </div>
                        <div className="font-extrabold text-slate-900 text-sm leading-snug mt-0.5">
                          {reg.studentName}
                        </div>
                        {(reg.major || reg.vasa) && (
                          <div className="text-[11px] text-slate-500 truncate">
                            {reg.major || '-'}
                            {reg.vasa ? ` • ${reg.vasa} พรรษา` : ''}
                          </div>
                        )}
                      </div>

                      {reg.seatNumber && (
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono font-black text-xs shrink-0">
                          {reg.seatNumber}
                        </span>
                      )}
                    </div>

                    {/* Action Buttons Row */}
                    <div
                      className={`grid gap-1.5 ${
                        activeSession.trackBadgePickup ? 'grid-cols-3' : 'grid-cols-1'
                      }`}
                    >
                      {activeSession.trackBadgePickup && (
                        <button
                          type="button"
                          disabled={isRowSaving}
                          onClick={() =>
                            persistRecords([
                              { registrationId: reg.id, badgeReceived: !isBadge },
                            ])
                          }
                          className={`py-2 px-2 rounded-xl font-bold text-[11px] transition cursor-pointer flex flex-col items-center justify-center border ${
                            isBadge
                              ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-2xs'
                              : 'bg-slate-50 hover:bg-amber-50 text-slate-700 border-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span>{isBadge ? 'รับบัตรแล้ว' : 'รับบัตร'}</span>
                          </span>
                          {isBadge && entry.badgeReceivedAt && (
                            <span className="text-[9.5px] opacity-90 font-mono">
                              {entry.badgeReceivedAt.substring(0, 5)} น.
                            </span>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isRowSaving}
                        onClick={() =>
                          persistRecords([
                            { registrationId: reg.id, checkedIn: !isChecked },
                          ])
                        }
                        className={`py-2 px-2 rounded-xl font-bold text-[11px] transition cursor-pointer flex flex-col items-center justify-center border ${
                          isChecked
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                            : 'bg-slate-50 hover:bg-emerald-50 text-slate-700 border-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{isChecked ? 'เข้าร่วมแล้ว' : 'เช็คเข้าร่วม'}</span>
                        </span>
                        {isChecked && entry.checkedInAt && (
                          <span className="text-[9.5px] opacity-90 font-mono">
                            {entry.checkedInAt.substring(0, 5)} น.
                          </span>
                        )}
                      </button>

                      {activeSession.trackBadgePickup && (
                        <button
                          type="button"
                          disabled={isRowSaving || isBoth}
                          onClick={() =>
                            persistRecords([
                              {
                                registrationId: reg.id,
                                badgeReceived: true,
                                checkedIn: true,
                              },
                            ])
                          }
                          className={`py-2 px-2 rounded-xl font-bold text-[11px] transition cursor-pointer flex items-center justify-center gap-1 ${
                            isBoth
                              ? 'bg-emerald-100 text-emerald-700 border border-emerald-300 cursor-default'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5 shrink-0" />
                          <span>{isBoth ? 'ครบแล้ว' : 'ทั้งคู่'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP TABLE VIEW (md+) */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-2.5 py-2.5 text-center w-10">#</th>
                    <th className="px-2.5 py-2.5 w-28">รหัส / กลุ่ม</th>
                    <th className="px-2.5 py-2.5">ชื่อ - นามสกุล</th>
                    <th className="px-2.5 py-2.5 text-center w-20">ที่นั่ง</th>
                    {activeSession.trackBadgePickup && (
                      <th className="px-2.5 py-2.5 text-center w-36">🪪 รับบัตรคล้องคอ</th>
                    )}
                    <th className="px-2.5 py-2.5 text-center w-36">
                      {activeSession.type === 'OPENING' ? '🙏 พิธีเปิดโครงการฯ' : '✓ เข้าร่วมกิจกรรม'}
                    </th>
                    {activeSession.trackBadgePickup && (
                      <th className="px-2.5 py-2.5 text-center w-28">เช็คด่วน</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRegistrations.map((reg, idx) => {
                    const entry = getEntryForSession(reg, activeSession.id, currentOverrides);
                    const isRowSaving = savingRowIds.has(reg.id) || isBatchSaving;
                    const isBadge = Boolean(entry.badgeReceived);
                    const isChecked = Boolean(entry.checkedIn);
                    const isBoth = isBadge && isChecked;

                    return (
                      <tr
                        key={reg.id}
                        className={`transition ${
                          isChecked && (!activeSession.trackBadgePickup || isBadge)
                            ? 'bg-emerald-50/40'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-2.5 py-2 text-center font-mono text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-2.5 py-2">
                          <div className="font-mono font-bold text-slate-800">{reg.studentCode}</div>
                          <div className="text-[10.5px] text-slate-500 flex items-center gap-1">
                            <span>กลุ่ม {reg.groupNumber || '-'}</span>
                            {reg.groupSpecificCode && (
                              <span className="font-mono text-purple-700 font-bold">
                                ({reg.groupSpecificCode})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2">
                          <div className="font-bold text-slate-900">{reg.studentName}</div>
                          <div className="text-[10.5px] text-slate-500">
                            {reg.major || '-'}
                            {reg.vasa ? ` • ${reg.vasa} พรรษา` : ''}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-center">
                          {reg.seatNumber ? (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono font-bold text-[11px]">
                              {reg.seatNumber}
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>

                        {activeSession.trackBadgePickup && (
                          <td className="px-2.5 py-2 text-center">
                            <button
                              type="button"
                              disabled={isRowSaving}
                              onClick={() =>
                                persistRecords([
                                  { registrationId: reg.id, badgeReceived: !isBadge },
                                ])
                              }
                              className={`w-full px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition cursor-pointer flex flex-col items-center justify-center border ${
                                isBadge
                                  ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-2xs'
                                  : 'bg-white hover:bg-amber-50 text-slate-600 border-slate-300'
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                <CreditCard className="w-3 h-3" />
                                <span>{isBadge ? 'รับบัตรแล้ว' : 'ยังไม่รับบัตร'}</span>
                              </span>
                              {isBadge && entry.badgeReceivedAt && (
                                <span className="text-[9.5px] opacity-90 font-mono">
                                  {entry.badgeReceivedAt.substring(0, 5)} น.
                                </span>
                              )}
                            </button>
                          </td>
                        )}

                        <td className="px-2.5 py-2 text-center">
                          <button
                            type="button"
                            disabled={isRowSaving}
                            onClick={() =>
                              persistRecords([
                                { registrationId: reg.id, checkedIn: !isChecked },
                              ])
                            }
                            className={`w-full px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition cursor-pointer flex flex-col items-center justify-center border ${
                              isChecked
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                                : 'bg-white hover:bg-emerald-50 text-slate-600 border-slate-300'
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isChecked ? 'เข้าร่วมแล้ว' : 'รอเช็คชื่อ'}</span>
                            </span>
                            {isChecked && entry.checkedInAt && (
                              <span className="text-[9.5px] opacity-90 font-mono">
                                {entry.checkedInAt.substring(0, 5)} น.
                              </span>
                            )}
                          </button>
                        </td>

                        {activeSession.trackBadgePickup && (
                          <td className="px-2.5 py-2 text-center">
                            <button
                              type="button"
                              disabled={isRowSaving || isBoth}
                              onClick={() =>
                                persistRecords([
                                  {
                                    registrationId: reg.id,
                                    badgeReceived: true,
                                    checkedIn: true,
                                  },
                                ])
                              }
                              className={`px-2 py-1.5 rounded-xl font-bold text-[11px] transition cursor-pointer inline-flex items-center gap-1 ${
                                isBoth
                                  ? 'bg-emerald-100 text-emerald-700 cursor-default'
                                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs'
                              }`}
                              title="ติ๊กรับบัตรและเช็คเข้าร่วมพร้อมกันใน 1 คลิก"
                            >
                              <Zap className="w-3 h-3" />
                              <span>{isBoth ? 'ครบแล้ว' : 'ทั้งคู่'}</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
                </>
              )}
            </div>

            {/* Mounted in DOM for direct Ctrl+P printing from Special Sessions view */}
            <div className="hidden print:block">
              <SpecialSessionPrintSheet
                event={event}
                session={activeSession}
                selectedGroup={selectedGroup}
                registrations={groupRegistrations}
                entryOverrides={currentOverrides}
                hideCheckmarks={hideCheckmarks}
                showPrintDate={showPrintDate}
                printBlankRows={printBlankRows}
                useThaiNumerals={useThaiNumerals}
                advisors={advisors}
              />
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Special Session Modal */}
      <SpecialSessionConfigModal
        isOpen={Boolean(configModalSession)}
        onClose={() => setConfigModalSession(null)}
        initialSession={configModalSession}
        isNew={isNewSessionModal}
        canDelete={sessions.length > 1}
        isSaving={isSavingConfig}
        onSave={handleSaveSessionConfig}
        onDelete={handleDeleteSessionConfig}
      />
    </div>
  );
};
