'use client';

import React, { useMemo, useState } from 'react';
import {
  X,
  Printer,
  Filter,
  Type,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import type { EventRegistration, StudentEvent, VipassanaEvaluationCriteria } from '@/types';
import type { StudentEvaluationRow } from '../evaluation';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { getEventTypeProfile } from '@/lib/events/eventTypeConfig';
import { formatCriteriaShortSummary, resolveEvaluationCriteria } from './evaluationCriteriaHelpers';
import {
  computeEvaluationStats,
  filterEvaluationRowsByGroups,
  formatGroupsToInput,
  formatSelectedGroupsLabel,
  parseGroupFilterInput,
  UNASSIGNED_GROUP_KEY,
} from './groupPrintFilterHelpers';
import {
  DEFAULT_OFFICIAL_FONT_FAMILY,
  OFFICIAL_FONT_SIZE_PRESETS,
  OFFICIAL_THAI_FONT_OPTIONS,
} from './officialPrintTypography';

interface VipassanaEvaluationPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  evaluationRows: StudentEvaluationRow[];
  criteria?: VipassanaEvaluationCriteria;
  initialSelectedGroups?: number[];
  initialStatusFilter?: 'ALL' | 'PASSED' | 'REVIEW' | 'FAILED' | 'CERT_ISSUED';
}

export const VipassanaEvaluationPrintModal: React.FC<VipassanaEvaluationPrintModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  evaluationRows,
  criteria,
  initialSelectedGroups = [],
  initialStatusFilter = 'ALL',
}) => {
  const activeCriteria = useMemo(
    () => criteria || resolveEvaluationCriteria(event),
    [criteria, event]
  );

  // Available groups (including unassigned if present)
  const { availableGroups, hasUnassigned } = useMemo(() => {
    const s = new Set<number>();
    let unassigned = false;
    evaluationRows.forEach((r) => {
      if (r.groupNumber && r.groupNumber > 0) s.add(r.groupNumber);
      else unassigned = true;
    });
    return {
      availableGroups: Array.from(s).sort((a, b) => a - b),
      hasUnassigned: unassigned,
    };
  }, [evaluationRows]);

  const [selectedGroups, setSelectedGroups] = useState<number[]>(initialSelectedGroups);
  const [groupInputText, setGroupInputText] = useState<string>(
    formatGroupsToInput(initialSelectedGroups)
  );
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PASSED' | 'REVIEW' | 'FAILED' | 'CERT_ISSUED'
  >(initialStatusFilter);
  const [pageBreakByGroup, setPageBreakByGroup] = useState<boolean>(false);

  // Official typography controls
  const [fontFamily, setFontFamily] = useState<string>(DEFAULT_OFFICIAL_FONT_FAMILY);
  const [bodyFontSizePt, setBodyFontSizePt] = useState<number>(14);

  const typeProfile = useMemo(() => getEventTypeProfile(event), [event]);
  const isMeditation = typeProfile.isMeditation;

  // Editable header / signature text
  const [docTitle, setDocTitle] = useState<string>(
    isMeditation
      ? 'บัญชีรายชื่อและผลการประเมินผ่านโครงการปฏิบัติวิปัสสนากัมมัฏฐาน'
      : `บัญชีรายชื่อและผลการเข้าร่วม${typeProfile.labelTh}`
  );
  const [customGroupHeader, setCustomGroupHeader] = useState<string>('');
  const [signerLeftName, setSignerLeftName] = useState<string>('พระมหาไพศาล ดิษฐพันธ์');
  const [signerLeftTitle, setSignerLeftTitle] = useState<string>(
    typeProfile.leftSignerDefaultTitle
  );
  const [signerRightName, setSignerRightName] = useState<string>(
    event.coordinatorName || 'พระมหาสุรพงษ์ อาจารวํโส'
  );
  const [signerRightTitle, setSignerRightTitle] = useState<string>(
    event.coordinatorTitle || 'ผู้รับผิดชอบโครงการ'
  );

  const handleGroupInputChange = (raw: string) => {
    setGroupInputText(raw);
    const parsed = parseGroupFilterInput(raw, availableGroups);
    setSelectedGroups(parsed.mode === 'ALL' ? [] : parsed.groups);
  };

  const toggleGroup = (g: number) => {
    setSelectedGroups((prev) => {
      const exists = prev.includes(g);
      const next = exists ? prev.filter((item) => item !== g) : [...prev, g].sort((a, b) => a - b);
      setGroupInputText(formatGroupsToInput(next));
      return next;
    });
  };

  const handleSelectAllGroups = () => {
    setSelectedGroups([]);
    setGroupInputText('');
  };

  const filteredRows = useMemo(() => {
    const byGroup = filterEvaluationRowsByGroups(evaluationRows, selectedGroups);
    return byGroup.filter((r) => {
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'CERT_ISSUED') return r.certificateIssued;
      return r.overallStatus === statusFilter;
    });
  }, [evaluationRows, selectedGroups, statusFilter]);

  const groupedSections = useMemo(() => {
    if (!pageBreakByGroup) {
      return [
        {
          groupKey: -1,
          label:
            customGroupHeader.trim() ||
            formatSelectedGroupsLabel(selectedGroups, registrations, event),
          rows: filteredRows,
        },
      ];
    }

    const map = new Map<number, StudentEvaluationRow[]>();
    filteredRows.forEach((r) => {
      const key = r.groupNumber && r.groupNumber > 0 ? r.groupNumber : UNASSIGNED_GROUP_KEY;
      const list = map.get(key) || [];
      list.push(r);
      map.set(key, list);
    });

    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([groupKey, rows]) => ({
        groupKey,
        label:
          groupKey === UNASSIGNED_GROUP_KEY
            ? 'ยังไม่ระบุกลุ่ม'
            : formatGroupDisplay(
                groupKey,
                registrations,
                event.meditationConfig?.groupAssignments?.[String(groupKey)]?.groupName
              ),
        rows,
      }));
  }, [pageBreakByGroup, filteredRows, customGroupHeader, selectedGroups, registrations, event]);

  if (!isOpen) return null;

  const statusLabel =
    statusFilter === 'ALL'
      ? 'ทุกสถานะ'
      : statusFilter === 'PASSED'
      ? 'เฉพาะผู้ผ่านเกณฑ์'
      : statusFilter === 'REVIEW'
      ? 'เฉพาะผู้รอพิจารณา/ดุลยพินิจ'
      : statusFilter === 'FAILED'
      ? 'เฉพาะผู้ไม่ผ่านเกณฑ์'
      : 'เฉพาะผู้ออกวุฒิบัตรแล้ว';

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in print:p-0 print:bg-white print:static print:block print:overflow-visible">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 12mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .eval-print-page-break {
            page-break-before: always;
            break-before: page;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl w-full max-w-6xl max-h-[96vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-h-none print:h-auto print:w-full print:p-0 print:static print:block print:overflow-visible">
        {/* Top Control Bar */}
        <div className="print:hidden px-5 py-3.5 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <Printer className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                พิมพ์บัญชีรายชื่อและผลการประเมินผ่านโครงการ (กรองตามกลุ่ม)
              </h3>
              <p className="text-[11px] text-emerald-200/90 truncate">
                {event.title} • พบ {filteredRows.length} รายการ ({statusLabel})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Printer className="w-4 h-4" />
              <span>สั่งพิมพ์เอกสาร (PDF / A4)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Print Filter & Typography Toolbar */}
        <div className="print:hidden px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 text-xs shrink-0">
          {/* Row 1: Group Filter Input + Quick Pills + Status */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-emerald-300 shadow-2xs">
              <Filter className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="font-bold text-emerald-950 whitespace-nowrap">
                กรอก/กรองกลุ่มพิมพ์:
              </span>
              <input
                type="text"
                value={groupInputText}
                onChange={(e) => handleGroupInputChange(e.target.value)}
                placeholder="เช่น 1, 3 หรือ 1-4 (ว่าง = ทุกกลุ่ม)"
                className="w-48 sm:w-56 bg-transparent outline-none font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400"
              />
              {selectedGroups.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllGroups}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="ล้างตัวกรองกลุ่ม (แสดงทุกกลุ่ม)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-600">สถานะ:</span>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'ALL' | 'PASSED' | 'REVIEW' | 'FAILED' | 'CERT_ISSUED'
                  )
                }
                className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer"
              >
                <option value="ALL">ทุกสถานะผลการประเมิน</option>
                <option value="PASSED">ผ่านทั้ง 2 เกณฑ์</option>
                <option value="REVIEW">รอพิจารณา/ดุลยพินิจ</option>
                <option value="FAILED">ไม่ผ่านเกณฑ์</option>
                <option value="CERT_ISSUED">ออกวุฒิบัตรแล้ว</option>
              </select>
            </div>

            <label className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={pageBreakByGroup}
                onChange={(e) => setPageBreakByGroup(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>ขึ้นหน้าใหม่แยกทีละกลุ่ม</span>
            </label>
          </div>

          {/* Row 2: Clickable Group Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-slate-500 text-[11px] mr-1">เลือกคลิกกลุ่ม:</span>
            <button
              type="button"
              onClick={handleSelectAllGroups}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                selectedGroups.length === 0
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              ทุกกลุ่ม ({evaluationRows.length})
            </button>
            {availableGroups.map((g) => {
              const active = selectedGroups.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGroup(g)}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  {formatGroupDisplay(
                    g,
                    registrations,
                    event.meditationConfig?.groupAssignments?.[String(g)]?.groupName
                  )}
                </button>
              );
            })}
            {hasUnassigned && (
              <button
                type="button"
                onClick={() => toggleGroup(UNASSIGNED_GROUP_KEY)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                  selectedGroups.includes(UNASSIGNED_GROUP_KEY)
                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                    : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                }`}
              >
                ยังไม่ระบุกลุ่ม
              </button>
            )}
          </div>

          {/* Row 3: Official Font & Font Size + Editable Group Label */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
              <Type className="w-3.5 h-3.5 text-indigo-600" />
              <span className="font-bold text-slate-600">ฟอนต์ราชการ:</span>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer"
              >
                {OFFICIAL_THAI_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-600 mr-1">ขนาดอักษร:</span>
              <button
                type="button"
                onClick={() => setBodyFontSizePt((s) => Math.max(10, s - 1))}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-800 cursor-pointer"
              >
                -
              </button>
              <span className="w-11 text-center font-black text-indigo-900">
                {bodyFontSizePt}pt
              </span>
              <button
                type="button"
                onClick={() => setBodyFontSizePt((s) => Math.min(22, s + 1))}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-800 cursor-pointer"
              >
                +
              </button>
              <div className="hidden sm:flex items-center gap-1 ml-1 pl-1.5 border-l border-slate-200">
                {OFFICIAL_FONT_SIZE_PRESETS.map((p) => (
                  <button
                    key={p.pt}
                    type="button"
                    onClick={() => setBodyFontSizePt(p.pt)}
                    className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold cursor-pointer ${
                      bodyFontSizePt === p.pt
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {p.pt}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 flex-1 min-w-[220px]">
              <span className="font-bold text-slate-600 whitespace-nowrap">หัวข้อกลุ่มพิมพ์:</span>
              <input
                type="text"
                value={customGroupHeader}
                onChange={(e) => setCustomGroupHeader(e.target.value)}
                placeholder={formatSelectedGroupsLabel(selectedGroups, registrations, event)}
                className="bg-transparent outline-none font-semibold text-slate-800 w-full placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>

        {/* Printable A4 Canvas */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-100 print:bg-white print:p-0 print:overflow-visible">
          {groupedSections.map((section, sectionIdx) => {
            const sectionStats = computeEvaluationStats(section.rows);
            return (
              <div
                key={`${section.groupKey}-${sectionIdx}`}
                style={{
                  fontFamily,
                  fontSize: `${bodyFontSizePt}pt`,
                  lineHeight: 1.4,
                }}
                className={`max-w-[210mm] mx-auto bg-white p-6 sm:p-10 rounded-2xl shadow-lg border border-slate-200 mb-6 print:mb-0 print:border-none print:shadow-none print:rounded-none print:p-2 text-slate-900 ${
                  sectionIdx > 0 ? 'eval-print-page-break' : ''
                }`}
              >
                {/* Header */}
                <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    style={{ fontSize: '1.25em' }}
                    className="w-full text-center font-bold text-slate-900 bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-amber-500 print:border-none"
                  />
                  <div className="font-semibold text-slate-800 mt-1" style={{ fontSize: '1em' }}>
                    {event.title}
                  </div>
                  <div
                    className="text-slate-700 mt-0.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5"
                    style={{ fontSize: '0.9em' }}
                  >
                    <span>
                      <strong>กลุ่มเป้าหมาย:</strong> {section.label}
                    </span>
                    <span>•</span>
                    <span>
                      <strong>สถานะ:</strong> {statusLabel}
                    </span>
                    <span>•</span>
                    <span>
                      <strong>เกณฑ์เวลา:</strong> {formatCriteriaShortSummary(activeCriteria)}
                    </span>
                  </div>
                </div>

                {/* Summary Stats Bar */}
                <div
                  className="grid grid-cols-4 gap-2 mb-3 text-center"
                  style={{ fontSize: '0.9em' }}
                >
                  <div className="border border-slate-300 print:border-black rounded-lg py-1.5 px-2">
                    <div className="text-slate-600 flex items-center justify-center gap-1">
                      <Users className="w-3.5 h-3.5 print:hidden" />
                      <span>ทั้งหมด</span>
                    </div>
                    <div className="font-bold text-slate-900" style={{ fontSize: '1.15em' }}>
                      {sectionStats.total} รูป/คน
                    </div>
                  </div>
                  <div className="border border-emerald-300 print:border-black rounded-lg py-1.5 px-2 bg-emerald-50/40 print:bg-white">
                    <div className="text-emerald-800 print:text-black flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 print:hidden" />
                      <span>ผ่านเกณฑ์</span>
                    </div>
                    <div className="font-bold text-emerald-900 print:text-black" style={{ fontSize: '1.15em' }}>
                      {sectionStats.passed} รูป/คน
                    </div>
                  </div>
                  <div className="border border-amber-300 print:border-black rounded-lg py-1.5 px-2 bg-amber-50/40 print:bg-white">
                    <div className="text-amber-800 print:text-black flex items-center justify-center gap-1">
                      <Clock className="w-3.5 h-3.5 print:hidden" />
                      <span>รอพิจารณา</span>
                    </div>
                    <div className="font-bold text-amber-900 print:text-black" style={{ fontSize: '1.15em' }}>
                      {sectionStats.review} รูป/คน
                    </div>
                  </div>
                  <div className="border border-rose-300 print:border-black rounded-lg py-1.5 px-2 bg-rose-50/40 print:bg-white">
                    <div className="text-rose-800 print:text-black flex items-center justify-center gap-1">
                      <XCircle className="w-3.5 h-3.5 print:hidden" />
                      <span>ไม่ผ่านเกณฑ์</span>
                    </div>
                    <div className="font-bold text-rose-900 print:text-black" style={{ fontSize: '1.15em' }}>
                      {sectionStats.failed} รูป/คน
                    </div>
                  </div>
                </div>

                {/* Roster Table */}
                <table
                  className="w-full border-collapse border border-slate-400 print:border-black"
                  style={{ fontSize: '0.88em' }}
                >
                  <thead>
                    <tr className="bg-slate-100 print:bg-slate-100 font-bold text-slate-900">
                      <th className="border border-slate-400 print:border-black py-1.5 px-1.5 text-center w-10">
                        ลำดับ
                      </th>
                      <th className="border border-slate-400 print:border-black py-1.5 px-1.5 text-center w-12">
                        กลุ่ม
                      </th>
                      <th className="border border-slate-400 print:border-black py-1.5 px-2 text-left w-28">
                        รหัส
                      </th>
                      <th className="border border-slate-400 print:border-black py-1.5 px-2 text-left">
                        ชื่อ-ฉายา / นามสกุล
                      </th>
                      <th className="border border-slate-400 print:border-black py-1.5 px-1.5 text-center w-24">
                        เวลา (รอบ/%)
                      </th>
                      <th className="border border-slate-400 print:border-black py-1.5 px-1.5 text-center w-20">
                        {isMeditation ? 'สอบอารมณ์' : 'เช็คชื่อ'}
                      </th>
                      <th className="border border-slate-400 print:border-black py-1.5 px-1.5 text-center w-24">
                        ผลประเมิน
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {section.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="border border-slate-400 print:border-black py-6 text-center text-slate-500"
                        >
                          ไม่พบข้อมูลนิสิตตามเงื่อนไขกลุ่มที่เลือก
                        </td>
                      </tr>
                    ) : (
                      section.rows.map((row, idx) => (
                        <tr key={row.id} className="break-inside-avoid">
                          <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center font-semibold">
                            {row.groupNumber || '-'}
                          </td>
                          <td className="border border-slate-300 print:border-black py-1 px-2">
                            {row.groupSpecificCode || row.studentCode}
                          </td>
                          <td className="border border-slate-300 print:border-black py-1 px-2 font-semibold">
                            {row.studentName}
                          </td>
                          <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center">
                            {row.attendedPeriods}/{row.effectiveTotalPeriods ?? row.totalPeriodsRequired}{' '}
                            ({row.attendancePercent}%)
                          </td>
                          <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center">
                            {isMeditation
                              ? row.interviewsPassed
                                ? 'ผ่านครบ'
                                : 'รอประเมิน'
                              : row.registration.status === 'ATTENDED' || row.attendancePassed
                              ? 'เข้าร่วมแล้ว'
                              : 'ลงทะเบียน'}
                          </td>
                          <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center font-bold">
                            {row.overallStatus === 'PASSED'
                              ? 'ผ่านโครงการ'
                              : row.overallStatus === 'FAILED'
                              ? 'ไม่ผ่าน'
                              : 'รอพิจารณา'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Editable Signature Footer */}
                <div
                  className="grid grid-cols-2 gap-8 text-center pt-8 mt-6 break-inside-avoid"
                  style={{ fontSize: '0.92em' }}
                >
                  <div className="space-y-1">
                    <div className="text-slate-500 print:text-black">
                      ลงชื่อ .......................................................
                    </div>
                    <div className="flex items-center justify-center gap-1 font-bold text-slate-900">
                      <span>(</span>
                      <input
                        type="text"
                        value={signerLeftName}
                        onChange={(e) => setSignerLeftName(e.target.value)}
                        className="text-center font-bold bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-amber-500 print:border-none w-52"
                      />
                      <span>)</span>
                    </div>
                    <input
                      type="text"
                      value={signerLeftTitle}
                      onChange={(e) => setSignerLeftTitle(e.target.value)}
                      className="w-full text-center text-slate-700 print:text-black bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-amber-500 print:border-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="text-slate-500 print:text-black">
                      ลงชื่อ .......................................................
                    </div>
                    <div className="flex items-center justify-center gap-1 font-bold text-slate-900">
                      <span>(</span>
                      <input
                        type="text"
                        value={signerRightName}
                        onChange={(e) => setSignerRightName(e.target.value)}
                        className="text-center font-bold bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-amber-500 print:border-none w-52"
                      />
                      <span>)</span>
                    </div>
                    <input
                      type="text"
                      value={signerRightTitle}
                      onChange={(e) => setSignerRightTitle(e.target.value)}
                      className="w-full text-center text-slate-700 print:text-black bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-amber-500 print:border-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
