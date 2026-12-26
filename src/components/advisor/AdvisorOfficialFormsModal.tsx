'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Printer,
  FileText,
  Users,
  ClipboardList,
  Lock,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {
  AdviseeOverviewItem,
  AdvisingLogEntry,
  AdvisorAssignment,
  SystemSettings,
} from '@/types';
import {
  ADVISOR_MODE_META,
  ADVISOR_ROLE_LABELS,
  ADVISING_CHANNEL_LABELS,
  buildSemesterQaSummaryData,
  extractGroupMeetingBatches,
  formatThaiBuddhistDate,
} from '@/lib/advisor';
import { buildA4PrintCss, syncDynamicPrintStyle } from '@/lib/print';
import { ADVISING_CATEGORY_LABELS, ADVISING_STATUS_META } from './AdviseeDetailDrawer';

export type OfficialAdvisorFormType = 'INDIVIDUAL' | 'GROUP' | 'SEMESTER_QA';

interface AdvisorProfileLite {
  id: string;
  name: string;
  ecclesiasticalTitle?: string;
  department?: string;
  email?: string;
}

interface AdvisorOfficialFormsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFormType?: OfficialAdvisorFormType;
  initialStudentCode?: string;
  instructor: AdvisorProfileLite | null;
  assignments: AdvisorAssignment[];
  advisees: AdviseeOverviewItem[];
  logs: AdvisingLogEntry[];
  settings: SystemSettings | null;
}

export function AdvisorOfficialFormsModal({
  isOpen,
  onClose,
  initialFormType = 'SEMESTER_QA',
  initialStudentCode,
  instructor,
  assignments,
  advisees,
  logs,
  settings,
}: AdvisorOfficialFormsModalProps) {
  const [formType, setFormType] = useState<OfficialAdvisorFormType>(initialFormType);
  const [selectedStudentCode, setSelectedStudentCode] = useState<string>(
    initialStudentCode || advisees[0]?.student.studentCode || ''
  );
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>('');
  const [selectedAssignmentForBlankGroup, setSelectedAssignmentForBlankGroup] = useState<string>('ALL');
  const [filterYear, setFilterYear] = useState<string>('2569');
  const [filterSemester, setFilterSemester] = useState<string>('ALL');
  const [maskConfidential, setMaskConfidential] = useState<boolean>(true);
  const [includeBlankRows, setIncludeBlankRows] = useState<boolean>(true);

  // Editable official report fields before printing
  const [recommendationsToFaculty, setRecommendationsToFaculty] = useState<string>('');
  const [deptHeadName, setDeptHeadName] = useState<string>('');
  const [deptHeadTitle, setDeptHeadTitle] = useState<string>('หัวหน้าภาควิชา / ประธานหลักสูตร');
  const [deanName, setDeanName] = useState<string>(settings?.signerNameTh || '');
  const [deanTitle, setDeanTitle] = useState<string>(settings?.signerTitleTh || 'คณบดีคณะพุทธศาสตร์');
  const [extraGroupPhotos, setExtraGroupPhotos] = useState<string[]>([]);
  const [uploadingExtraPhoto, setUploadingExtraPhoto] = useState(false);

  const groupSessions = useMemo(() => extractGroupMeetingBatches(logs), [logs]);

  const availableYears = useMemo(() => {
    const yrs = new Set<string>(['2569']);
    for (const l of logs) {
      if (l.academicYear) yrs.add(l.academicYear);
    }
    for (const a of assignments) {
      if (a.effectiveFromYear) yrs.add(a.effectiveFromYear);
    }
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [logs, assignments]);

  // Sync defaults when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setFormType(initialFormType);
    if (initialStudentCode) {
      setSelectedStudentCode(initialStudentCode);
    } else if (!selectedStudentCode && advisees[0]) {
      setSelectedStudentCode(advisees[0].student.studentCode);
    }
    if (groupSessions[0]) {
      setSelectedGroupKey(groupSessions[0].key);
    } else {
      setSelectedGroupKey('__BLANK_SIGNIN__');
    }
    if (settings?.signerNameTh) setDeanName(settings.signerNameTh);
    if (settings?.signerTitleTh) setDeanTitle(settings.signerTitleTh);
  }, [isOpen, initialFormType, initialStudentCode, advisees, groupSessions, settings, selectedStudentCode]);

  // Inject isolated A4 print stylesheet while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const css = buildA4PrintCss({
      orientation: 'portrait',
      margin: '12mm 14mm',
      isolateSelector: '#advisor-a4-print-root',
      extraPrintRules: `
        #advisor-a4-print-root {
          box-shadow: none !important;
          border: none !important;
          background: #ffffff !important;
          color: #000000 !important;
        }
        .a4-avoid-break {
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }
        .a4-page-break {
          break-before: page !important;
          page-break-before: always !important;
        }
      `,
    });
    return syncDynamicPrintStyle('advisor-official-a4-print-style', css);
  }, [isOpen]);

  const selectedAdvisee = useMemo(
    () =>
      advisees.find((a) => a.student.studentCode === selectedStudentCode) || advisees[0] || null,
    [advisees, selectedStudentCode]
  );

  const selectedAdviseeLogs = useMemo(() => {
    if (!selectedAdvisee) return [];
    const codeLower = selectedAdvisee.student.studentCode.toLowerCase();
    return logs
      .filter((l) => String(l.studentCode || '').trim().toLowerCase() === codeLower)
      .sort((a, b) => (a.sessionDate || '').localeCompare(b.sessionDate || ''));
  }, [selectedAdvisee, logs]);

  const activeGroupSession = useMemo(
    () => groupSessions.find((g) => g.key === selectedGroupKey) || null,
    [groupSessions, selectedGroupKey]
  );

  const blankGroupRoster = useMemo(() => {
    return advisees.filter(
      (a) =>
        selectedAssignmentForBlankGroup === 'ALL' ||
        a.assignmentId === selectedAssignmentForBlankGroup
    );
  }, [advisees, selectedAssignmentForBlankGroup]);

  const semesterQaData = useMemo(
    () =>
      buildSemesterQaSummaryData(advisees, logs, {
        academicYear: filterYear,
        semester: filterSemester,
      }),
    [advisees, logs, filterYear, filterSemester]
  );

  const handleUploadExtraPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingExtraPhoto(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('scope', 'advising');
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (res.ok && data.success && data.url) uploaded.push(data.url);
      }
      if (uploaded.length > 0) {
        setExtraGroupPhotos((prev) => [...prev, ...uploaded].slice(0, 4));
      }
    } finally {
      setUploadingExtraPhoto(false);
      e.target.value = '';
    }
  };

  if (!isOpen) return null;

  const universityNameTh = settings?.universityNameTh || 'มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย';
  const facultyNameTh = settings?.facultyNameTh || 'คณะพุทธศาสตร์';
  const logoUrl = settings?.logoUrl;
  const todayThai = formatThaiBuddhistDate(new Date().toISOString().slice(0, 10));

  const renderOfficialHeader = (formCode: string, formTitleTh: string, formTitleEn: string) => (
    <div className="border-b-2 border-slate-900 pb-3 mb-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Logo"
              className="w-14 h-14 object-contain shrink-0"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-14 h-14 rounded-full border-2 border-slate-800 flex items-center justify-center text-2xl shrink-0">
              {settings?.logoEmoji || '☸️'}
            </div>
          )}
          <div>
            <div className="text-[13px] font-bold text-slate-900">{universityNameTh}</div>
            <div className="text-[12px] font-bold text-slate-800">
              {facultyNameTh} • งานบริการวิชาการและกิจการนิสิต
            </div>
            <div className="text-[15px] font-extrabold text-slate-950 mt-0.5">{formTitleTh}</div>
            <div className="text-[10px] text-slate-600">{formTitleEn}</div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="inline-block px-2.5 py-1 border border-slate-900 text-[11px] font-extrabold text-slate-900">
            แบบฟอร์ม {formCode}
          </div>
          <div className="text-[10px] text-slate-600 mt-1">
            พิมพ์เมื่อ: {todayThai}
          </div>
        </div>
      </div>
    </div>
  );

  const combinedGroupPhotos = Array.from(
    new Set([...(activeGroupSession?.photoUrls || []), ...extraGroupPhotos])
  ).slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col">
      {/* Top Control Bar (hidden on print) */}
      <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 print:hidden shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-amber-300 uppercase tracking-wide mr-1">
            ชุดแบบฟอร์ม A4 มาตรฐาน
          </span>
          {(
            [
              { id: 'INDIVIDUAL' as const, label: 'บป.1 รายบุคคล', icon: FileText },
              { id: 'GROUP' as const, label: 'บป.2 ประชุมกลุ่ม + ภาพถ่าย', icon: Users },
              { id: 'SEMESTER_QA' as const, label: 'บป.3 สรุปรายภาคเรียน (QA)', icon: ClipboardList },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFormType(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                formType === id
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            สั่งพิมพ์ / บันทึก PDF (A4)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Area: Left Config Controls + Right A4 Live Preview */}
      <div className="flex-1 overflow-y-auto bg-slate-200/90 p-4 sm:p-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Settings Panel (hidden on print) */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4 text-xs print:hidden lg:sticky lg:top-0">
            <div className="font-extrabold text-slate-800 border-b border-slate-100 pb-2">
              ตั้งค่าก่อนพิมพ์เอกสาร A4
            </div>

            {formType === 'INDIVIDUAL' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">เลือกนิสิตในความดูแล</label>
                  <select
                    value={selectedStudentCode}
                    onChange={(e) => setSelectedStudentCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    {advisees.map((a) => (
                      <option key={a.student.studentCode} value={a.student.studentCode}>
                        {a.student.studentCode} —{' '}
                        {a.student.fullName || `${a.student.firstName} ${a.student.lastName}`}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={maskConfidential}
                    onChange={(e) => setMaskConfidential(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span className="text-[11px] text-amber-900">
                    <strong className="flex items-center gap-1">
                      <Lock className="w-3 h-3" /> ซ่อนข้อความบันทึกความลับ (PDPA)
                    </strong>
                    ไม่พิมพ์รายละเอียดเคสระดับ `ADVISOR_ONLY` ลงกระดาษ
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
                  <input
                    type="checkbox"
                    checked={includeBlankRows}
                    onChange={(e) => setIncludeBlankRows(e.target.checked)}
                    className="rounded"
                  />
                  เพิ่มช่องว่าง 2 แถวท้ายตารางสำหรับบันทึกด้วยลายมือ
                </label>
              </div>
            )}

            {formType === 'GROUP' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    เลือกครั้งการประชุมกลุ่มที่บันทึกไว้
                  </label>
                  <select
                    value={selectedGroupKey}
                    onChange={(e) => setSelectedGroupKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    {groupSessions.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.sessionDate} — {g.title} ({g.attendees.length} รูป/คน)
                      </option>
                    ))}
                    <option value="__BLANK_SIGNIN__">
                      📄 พิมพ์ใบลงลายมือชื่อเตรียมประชุมกลุ่ม (จากรายชื่อนิสิตปัจจุบัน)
                    </option>
                  </select>
                </div>

                {selectedGroupKey === '__BLANK_SIGNIN__' && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เลือกกลุ่มนิสิต</label>
                    <select
                      value={selectedAssignmentForBlankGroup}
                      onChange={(e) => setSelectedAssignmentForBlankGroup(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    >
                      <option value="ALL">นิสิตในความดูแลทั้งหมด ({advisees.length})</option>
                      {assignments.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">ภาพถ่ายกิจกรรมประกอบรายงาน</label>
                    <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-50 border border-orange-200 text-orange-700 font-bold text-[11px] cursor-pointer">
                      {uploadingExtraPhoto ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3 h-3" />
                      )}
                      แนบรูปเพิ่ม
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        disabled={uploadingExtraPhoto}
                        onChange={handleUploadExtraPhoto}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {extraGroupPhotos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {extraGroupPhotos.map((u, idx) => (
                        <button
                          key={`${u}-${idx}`}
                          type="button"
                          onClick={() =>
                            setExtraGroupPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] border border-rose-200 cursor-pointer"
                        >
                          รูปที่เพิ่ม #{idx + 1} <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ชื่อหัวหน้าภาควิชา / ประธานหลักสูตร (ช่องรับรอง)
                  </label>
                  <input
                    type="text"
                    value={deptHeadName}
                    onChange={(e) => setDeptHeadName(e.target.value)}
                    placeholder="เว้นว่างเพื่อให้พิมพ์เส้นประลงนาม"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
            )}

            {formType === 'SEMESTER_QA' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ปีการศึกษา</label>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="ALL">ทุกปีการศึกษา</option>
                      {availableYears.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ภาคเรียน</label>
                    <select
                      value={filterSemester}
                      onChange={(e) => setFilterSemester(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="ALL">ทุกภาคเรียน</option>
                      <option value="1">ภาคเรียนที่ 1</option>
                      <option value="2">ภาคเรียนที่ 2</option>
                      <option value="3">ภาคฤดูร้อน</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ข้อเสนอแนะถึงหลักสูตร / คณะ (ส่วนที่ 4 ของรายงาน QA)
                  </label>
                  <textarea
                    rows={3}
                    value={recommendationsToFaculty}
                    onChange={(e) => setRecommendationsToFaculty(e.target.value)}
                    placeholder="เช่น เสนอจัดอบรมทักษะภาษาอังกฤษ/การต่อวีซ่าแก่นิสิตนานาชาติต้นภาคเรียน..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="font-bold text-slate-700">ผู้ลงนามรับรอง (3 ระดับ)</div>
                  <input
                    type="text"
                    value={deptHeadName}
                    onChange={(e) => setDeptHeadName(e.target.value)}
                    placeholder="ชื่อประธานหลักสูตร / หัวหน้าภาควิชา"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    value={deptHeadTitle}
                    onChange={(e) => setDeptHeadTitle(e.target.value)}
                    placeholder="ตำแหน่งผู้รับรองระดับหลักสูตร/ภาควิชา"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    value={deanName}
                    onChange={(e) => setDeanName(e.target.value)}
                    placeholder="ชื่อคณบดี / ผู้บริหารคณะ"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    value={deanTitle}
                    onChange={(e) => setDeanTitle(e.target.value)}
                    placeholder="ตำแหน่งผู้บริหารคณะ"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right A4 Printable Sheet */}
          <div className="lg:col-span-8 flex justify-center">
            <div
              id="advisor-a4-print-root"
              className="bg-white text-slate-950 w-full max-w-[210mm] min-h-[297mm] p-8 sm:p-10 shadow-xl border border-slate-300 text-[12px] leading-relaxed"
            >
              {/* ==================== FORM 1: INDIVIDUAL ADVISING (บป.1) ==================== */}
              {formType === 'INDIVIDUAL' && (
                <div>
                  {renderOfficialHeader(
                    'บป.1',
                    'แบบบันทึกการให้คำปรึกษานิสิต (รายบุคคล)',
                    'Individual Academic Advising Record Form (IQA / AUN-QA Standard)'
                  )}

                  {!selectedAdvisee ? (
                    <div className="p-8 text-center text-slate-500 border border-dashed border-slate-300">
                      ยังไม่มีนิสิตในความดูแลสำหรับสร้างแบบฟอร์ม บป.1
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Student Profile Box */}
                      <div className="border border-slate-800 p-3 space-y-1.5">
                        <div className="font-bold text-[12px] border-b border-slate-300 pb-1">
                          ส่วนที่ 1 ข้อมูลนิสิตและอาจารย์ที่ปรึกษา
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11.5px]">
                          <div>
                            <strong>ชื่อ-ฉายา-นามสกุล:</strong>{' '}
                            {selectedAdvisee.student.fullName ||
                              `${selectedAdvisee.student.title || ''} ${selectedAdvisee.student.firstName} ${selectedAdvisee.student.lastName}`.trim()}
                          </div>
                          <div>
                            <strong>รหัสนิสิต:</strong>{' '}
                            <span className="font-mono font-bold">
                              {selectedAdvisee.student.studentCode}
                            </span>
                          </div>
                          <div>
                            <strong>ระดับ/หลักสูตร:</strong> {selectedAdvisee.student.degree || 'ปริญญาตรี'} (
                            {selectedAdvisee.student.programType === 'ENGLISH' ? 'ภาคอังกฤษ' : 'ภาคไทย'})
                          </div>
                          <div>
                            <strong>สาขาวิชา / ชั้นปี:</strong> {selectedAdvisee.student.major || '-'} • ชั้นปีที่{' '}
                            {selectedAdvisee.student.yearLevel || '-'}
                          </div>
                          <div>
                            <strong>เกรดเฉลี่ยสะสม (GPA):</strong> {selectedAdvisee.student.gpa || '-'} •{' '}
                            <strong>สถานภาพ:</strong> {selectedAdvisee.student.studyStatus || 'ปกติ'}
                          </div>
                          <div>
                            <strong>เบอร์โทร / อีเมล:</strong> {selectedAdvisee.student.phoneNumber || '-'} /{' '}
                            {selectedAdvisee.student.email || '-'}
                          </div>
                          <div className="col-span-2 pt-1 border-t border-slate-200">
                            <strong>อาจารย์ที่ปรึกษา:</strong> {instructor?.name || '-'} (
                            {ADVISOR_ROLE_LABELS[selectedAdvisee.roleType]} •{' '}
                            {ADVISOR_MODE_META[selectedAdvisee.assignmentMode]?.shortLabel})
                          </div>
                        </div>
                      </div>

                      {/* Academic Risk Snapshot if any */}
                      {selectedAdvisee.warnings.length > 0 && (
                        <div className="border border-slate-700 bg-slate-50 p-2.5 text-[11px] a4-avoid-break">
                          <div className="font-bold mb-1">
                            ประเด็นเฝ้าระวังจากระบบฐานข้อมูลวิชาการ (Early Warning):
                          </div>
                          <ul className="list-disc pl-5 space-y-0.5">
                            {selectedAdvisee.warnings.map((w, idx) => (
                              <li key={`${w.code}-${idx}`}>
                                <strong>{w.title}</strong> — {w.detail}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Advising Records Table */}
                      <div>
                        <div className="font-bold text-[12px] mb-1.5">
                          ส่วนที่ 2 บันทึกประวัติการเข้าพบและให้คำปรึกษา
                        </div>
                        <table className="w-full border-collapse border border-slate-900 text-[11px]">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-slate-900 px-2 py-1.5 w-10 text-center">ครั้งที่</th>
                              <th className="border border-slate-900 px-2 py-1.5 w-24 text-center">วัน/เดือน/ปี</th>
                              <th className="border border-slate-900 px-2 py-1.5 w-28 text-left">หมวด / ช่องทาง</th>
                              <th className="border border-slate-900 px-2 py-1.5 text-left">
                                ประเด็นปัญหา คำแนะนำ และแนวทางติดตาม
                              </th>
                              <th className="border border-slate-900 px-2 py-1.5 w-20 text-center">สถานะ</th>
                              <th className="border border-slate-900 px-2 py-1.5 w-24 text-center">ลายมือชื่อนิสิต</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedAdviseeLogs.map((log, idx) => {
                              const isRedacted = maskConfidential && log.visibility === 'ADVISOR_ONLY';
                              return (
                                <tr key={log.id} className="align-top a4-avoid-break">
                                  <td className="border border-slate-900 px-2 py-2 text-center font-bold">
                                    {idx + 1}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-2 text-center">
                                    <div>{formatThaiBuddhistDate(log.sessionDate)}</div>
                                    <div className="text-[10px] text-slate-600">
                                      ภาค {log.semester}/{log.academicYear}
                                    </div>
                                  </td>
                                  <td className="border border-slate-900 px-2 py-2">
                                    <div className="font-bold">
                                      {ADVISING_CATEGORY_LABELS[log.category] || log.category}
                                    </div>
                                    <div className="text-[10px] text-slate-600">
                                      ({ADVISING_CHANNEL_LABELS[log.channel] || log.channel})
                                    </div>
                                  </td>
                                  <td className="border border-slate-900 px-2 py-2">
                                    {isRedacted ? (
                                      <div className="italic text-slate-600">
                                        [สงวนรายละเอียดตามนโยบายความลับ PDPA — บันทึกเฉพาะอาจารย์ที่ปรึกษา]
                                      </div>
                                    ) : (
                                      <>
                                        <div className="font-bold">{log.topic}</div>
                                        <div className="whitespace-pre-line mt-0.5">{log.summary}</div>
                                        {log.actionPlan && (
                                          <div className="mt-1 text-[10.5px]">
                                            <strong>แนวทางติดตาม:</strong> {log.actionPlan}
                                            {log.nextFollowUpDate &&
                                              ` (นัดครั้งถัดไป: ${formatThaiBuddhistDate(log.nextFollowUpDate)})`}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-2 text-center">
                                    {ADVISING_STATUS_META[log.status]?.label || log.status}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-2 text-center" />
                                </tr>
                              );
                            })}
                            {selectedAdviseeLogs.length === 0 && !includeBlankRows && (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="border border-slate-900 px-3 py-5 text-center text-slate-500"
                                >
                                  ยังไม่มีประวัติการให้คำปรึกษาในระบบ
                                </td>
                              </tr>
                            )}
                            {includeBlankRows &&
                              Array.from({ length: selectedAdviseeLogs.length === 0 ? 4 : 2 }).map(
                                (_, i) => (
                                  <tr key={`blank-${i}`} className="h-14">
                                    <td className="border border-slate-900 px-2 py-2 text-center text-slate-400">
                                      {selectedAdviseeLogs.length + i + 1}
                                    </td>
                                    <td className="border border-slate-900 px-2 py-2" />
                                    <td className="border border-slate-900 px-2 py-2" />
                                    <td className="border border-slate-900 px-2 py-2" />
                                    <td className="border border-slate-900 px-2 py-2" />
                                    <td className="border border-slate-900 px-2 py-2" />
                                  </tr>
                                )
                              )}
                          </tbody>
                        </table>
                      </div>

                      {/* Signature Block */}
                      <div className="grid grid-cols-2 gap-8 pt-10 text-center text-[11.5px] a4-avoid-break">
                        <div className="space-y-1.5">
                          <div>ลงชื่อ .................................................................</div>
                          <div>
                            ( {selectedAdvisee.student.fullName || `${selectedAdvisee.student.firstName} ${selectedAdvisee.student.lastName}`} )
                          </div>
                          <div className="font-bold">นิสิตผู้รับคำปรึกษา</div>
                          <div>วันที่ ........ / ...................... / ............</div>
                        </div>
                        <div className="space-y-1.5">
                          <div>ลงชื่อ .................................................................</div>
                          <div>( {instructor?.name || '.....................................................'} )</div>
                          <div className="font-bold">อาจารย์ที่ปรึกษา</div>
                          <div>วันที่ ........ / ...................... / ............</div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== FORM 2: GROUP ADVISING & PHOTOS (บป.2) ==================== */}
              {formType === 'GROUP' && (
                <div className="space-y-4">
                  {renderOfficialHeader(
                    'บป.2',
                    'แบบรายงานการประชุมกลุ่มอาจารย์ที่ปรึกษา / ปฐมนิเทศนิสิต',
                    'Group Academic Advising & Orientation Meeting Report (with Attendance & Photo Evidence)'
                  )}

                  {/* Meeting Metadata */}
                  <div className="border border-slate-900 p-3 space-y-1.5 text-[11.5px]">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                      <div className="col-span-2">
                        <strong>หัวข้อการประชุม / กิจกรรม:</strong>{' '}
                        {activeGroupSession?.title ||
                          'ประชุมพบปะอาจารย์ที่ปรึกษาและปฐมนิเทศนิสิตในความดูแลประจำภาคการศึกษา'}
                      </div>
                      <div>
                        <strong>อาจารย์ที่ปรึกษาผู้ดำเนินการ:</strong> {instructor?.name || '-'}
                      </div>
                      <div>
                        <strong>ภาคการศึกษา / ปีการศึกษา:</strong>{' '}
                        {activeGroupSession
                          ? `ภาคเรียนที่ ${activeGroupSession.semester} / ${activeGroupSession.academicYear}`
                          : `ภาคเรียนที่ ...... / ${filterYear === 'ALL' ? '2569' : filterYear}`}
                      </div>
                      <div>
                        <strong>วัน / เดือน / ปี:</strong>{' '}
                        {activeGroupSession
                          ? formatThaiBuddhistDate(activeGroupSession.sessionDate)
                          : '........ / ............................ / ............'}
                      </div>
                      <div>
                        <strong>สถานที่ / ช่องทาง:</strong>{' '}
                        {activeGroupSession?.meetingLocation ||
                          (activeGroupSession
                            ? ADVISING_CHANNEL_LABELS[activeGroupSession.channel] || activeGroupSession.channel
                            : '..................................................................')}
                      </div>
                    </div>

                    {activeGroupSession && (
                      <div className="pt-2 mt-1 border-t border-slate-300 space-y-1">
                        <div>
                          <strong>สรุปสาระสำคัญและคำแนะนำที่มอบแก่นิสิต:</strong>
                          <div className="whitespace-pre-line mt-0.5 pl-2">
                            {activeGroupSession.summary}
                          </div>
                        </div>
                        {activeGroupSession.actionPlan && (
                          <div>
                            <strong>แนวทางติดตามผล:</strong> {activeGroupSession.actionPlan}
                            {activeGroupSession.nextFollowUpDate &&
                              ` (นัดติดตามครั้งถัดไป: ${formatThaiBuddhistDate(activeGroupSession.nextFollowUpDate)})`}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Attendance / Sign-in Roster Table */}
                  <div>
                    <div className="font-bold text-[12px] mb-1.5">
                      รายชื่อนิสิตผู้เข้าร่วมประชุมกลุ่ม (
                      {activeGroupSession
                        ? `${activeGroupSession.attendees.length} รูป/คน`
                        : `${blankGroupRoster.length} รูป/คน`}
                      )
                    </div>
                    <table className="w-full border-collapse border border-slate-900 text-[11px]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-900 px-2 py-1.5 w-10 text-center">ลำดับ</th>
                          <th className="border border-slate-900 px-2 py-1.5 w-28 text-center">รหัสนิสิต</th>
                          <th className="border border-slate-900 px-2 py-1.5 text-left">ชื่อ–ฉายา–นามสกุล</th>
                          <th className="border border-slate-900 px-2 py-1.5 w-32 text-left">สาขา / ชั้นปี</th>
                          <th className="border border-slate-900 px-2 py-1.5 w-32 text-center">
                            {activeGroupSession ? 'สถานะ / ลายมือชื่อ' : 'ลายมือชื่อผู้เข้าร่วม'}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeGroupSession
                          ? activeGroupSession.attendees.map((att, idx) => {
                              const stu = advisees.find(
                                (a) => a.student.studentCode === att.studentCode
                              )?.student;
                              return (
                                <tr key={att.studentCode} className="a4-avoid-break">
                                  <td className="border border-slate-900 px-2 py-1.5 text-center">
                                    {idx + 1}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-1.5 text-center font-mono">
                                    {att.studentCode}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-1.5">
                                    {att.studentName}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-1.5 text-[10.5px]">
                                    {stu ? `${stu.major || '-'} (ปี ${stu.yearLevel || '-'})` : '-'}
                                  </td>
                                  <td className="border border-slate-900 px-2 py-1.5 text-center text-[10.5px]">
                                    เข้าร่วมแล้ว
                                  </td>
                                </tr>
                              );
                            })
                          : blankGroupRoster.map((item, idx) => (
                              <tr key={item.student.studentCode} className="a4-avoid-break">
                                <td className="border border-slate-900 px-2 py-2 text-center">
                                  {idx + 1}
                                </td>
                                <td className="border border-slate-900 px-2 py-2 text-center font-mono">
                                  {item.student.studentCode}
                                </td>
                                <td className="border border-slate-900 px-2 py-2">
                                  {item.student.fullName ||
                                    `${item.student.title || ''} ${item.student.firstName} ${item.student.lastName}`.trim()}
                                </td>
                                <td className="border border-slate-900 px-2 py-2 text-[10.5px]">
                                  {item.student.major || '-'} (ปี {item.student.yearLevel || '-'})
                                </td>
                                <td className="border border-slate-900 px-2 py-2" />
                              </tr>
                            ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Photo Evidence Grid */}
                  {combinedGroupPhotos.length > 0 && (
                    <div className="a4-avoid-break pt-2">
                      <div className="font-bold text-[12px] mb-2">
                        ภาคผนวก: ภาพถ่ายประกอบกิจกรรมการประชุมกลุ่มอาจารย์ที่ปรึกษา
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {combinedGroupPhotos.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="border border-slate-400 p-1.5 bg-white text-center"
                          >
                            <img
                              src={url}
                              alt={`ภาพกิจกรรมที่ ${idx + 1}`}
                              className="w-full h-40 object-cover"
                            />
                            <div className="text-[10px] text-slate-600 mt-1">
                              ภาพที่ {idx + 1} กิจกรรมพบปะและให้คำปรึกษานิสิต
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Signature Block */}
                  <div className="grid grid-cols-2 gap-8 pt-8 text-center text-[11.5px] a4-avoid-break">
                    <div className="space-y-1.5">
                      <div>ลงชื่อ .................................................................</div>
                      <div>( {instructor?.name || '.....................................................'} )</div>
                      <div className="font-bold">อาจารย์ที่ปรึกษาผู้ดำเนินการ</div>
                      <div>วันที่ ........ / ...................... / ............</div>
                    </div>
                    <div className="space-y-1.5">
                      <div>ลงชื่อ .................................................................</div>
                      <div>( {deptHeadName || '.....................................................'} )</div>
                      <div className="font-bold">{deptHeadTitle}</div>
                      <div>วันที่ ........ / ...................... / ............</div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== FORM 3: SEMESTER QA SUMMARY (บป.3) ==================== */}
              {formType === 'SEMESTER_QA' && (
                <div className="space-y-4">
                  {renderOfficialHeader(
                    'บป.3',
                    'แบบรายงานสรุปผลการปฏิบัติหน้าที่อาจารย์ที่ปรึกษาประจำภาคเรียน',
                    'Semester Academic Advising Performance & QA Summary Report (IQA / AUN-QA)'
                  )}

                  {/* Section 1: Advisor & Groups */}
                  <div className="border border-slate-900 p-3 space-y-2 text-[11.5px] a4-avoid-break">
                    <div className="font-bold border-b border-slate-300 pb-1">
                      ส่วนที่ 1 ข้อมูลอาจารย์ที่ปรึกษาและกลุ่มนิสิตในความดูแล
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                      <div>
                        <strong>ชื่ออาจารย์ที่ปรึกษา:</strong> {instructor?.name || '-'}
                      </div>
                      <div>
                        <strong>สังกัด / ภาควิชา:</strong> {instructor?.department || facultyNameTh}
                      </div>
                      <div>
                        <strong>รอบรายงาน:</strong>{' '}
                        {filterSemester === 'ALL' ? 'ทุกภาคเรียน' : `ภาคเรียนที่ ${filterSemester}`} /{' '}
                        {filterYear === 'ALL' ? 'ทุกปีการศึกษา' : `ปีการศึกษา ${filterYear}`}
                      </div>
                      <div>
                        <strong>จำนวนนิสิตในความดูแลรวม:</strong> {semesterQaData.totalAdvisees} รูป/คน
                      </div>
                    </div>

                    {assignments.length > 0 && (
                      <table className="w-full border-collapse border border-slate-800 text-[10.5px] mt-1.5">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-800 px-2 py-1 text-left">กลุ่ม / คำสั่งแต่งตั้ง</th>
                            <th className="border border-slate-800 px-2 py-1 w-28 text-center">รูปแบบการดูแล</th>
                            <th className="border border-slate-800 px-2 py-1 w-28 text-center">เลขที่คำสั่ง</th>
                            <th className="border border-slate-800 px-2 py-1 w-20 text-center">จำนวนนิสิต</th>
                          </tr>
                        </thead>
                        <tbody>
                          {assignments.map((a) => {
                            const cnt = advisees.filter((x) => x.assignmentId === a.id).length;
                            return (
                              <tr key={a.id}>
                                <td className="border border-slate-800 px-2 py-1">{a.title}</td>
                                <td className="border border-slate-800 px-2 py-1 text-center">
                                  {ADVISOR_MODE_META[a.mode]?.shortLabel || a.mode}
                                </td>
                                <td className="border border-slate-800 px-2 py-1 text-center">
                                  {a.orderNumber || '-'}
                                </td>
                                <td className="border border-slate-800 px-2 py-1 text-center font-bold">
                                  {cnt}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Section 2: Quantitative QA Statistics */}
                  <div className="space-y-2 a4-avoid-break">
                    <div className="font-bold text-[12px]">
                      ส่วนที่ 2 สรุปสถิติผลการให้คำปรึกษา (ตัวชี้วัดประกันคุณภาพ IQA / AUN-QA)
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                      <div className="border border-slate-800 p-2">
                        <div>นิสิตได้รับคำปรึกษา</div>
                        <div className="text-[15px] font-extrabold mt-0.5">
                          {semesterQaData.advisedStudentsCount} / {semesterQaData.totalAdvisees}
                        </div>
                        <div className="text-[10px]">คิดเป็นร้อยละ {semesterQaData.coveragePercent}%</div>
                      </div>
                      <div className="border border-slate-800 p-2">
                        <div>จำนวนบันทึกทั้งหมด</div>
                        <div className="text-[15px] font-extrabold mt-0.5">
                          {semesterQaData.totalSessionsCount} ครั้ง
                        </div>
                        <div className="text-[10px]">
                          รายบุคคล {semesterQaData.individualSessionsCount} / กลุ่ม {semesterQaData.groupSessionsCount}
                        </div>
                      </div>
                      <div className="border border-slate-800 p-2">
                        <div>ดำเนินการแล้ว (ปิดเคส)</div>
                        <div className="text-[15px] font-extrabold mt-0.5">
                          {semesterQaData.resolvedCount} เคส
                        </div>
                        <div className="text-[10px]">ร้อยละ {semesterQaData.resolutionPercent}%</div>
                      </div>
                      <div className="border border-slate-800 p-2">
                        <div>อยู่ระหว่างติดตาม / ส่งต่อ</div>
                        <div className="text-[15px] font-extrabold mt-0.5">
                          {semesterQaData.followUpCount} / {semesterQaData.referredCount}
                        </div>
                        <div className="text-[10px]">ติดตาม / ส่งต่อคณะ</div>
                      </div>
                    </div>

                    <table className="w-full border-collapse border border-slate-900 text-[11px]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-900 px-2 py-1 w-10 text-center">ลำดับ</th>
                          <th className="border border-slate-900 px-2 py-1 text-left">ประเภทประเด็นการให้คำปรึกษา</th>
                          <th className="border border-slate-900 px-2 py-1 w-24 text-center">จำนวน (ครั้ง)</th>
                          <th className="border border-slate-900 px-2 py-1 w-24 text-center">ร้อยละ (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {semesterQaData.categoryBreakdown.map((row, idx) => (
                          <tr key={row.key}>
                            <td className="border border-slate-900 px-2 py-1 text-center">{idx + 1}</td>
                            <td className="border border-slate-900 px-2 py-1">{row.label}</td>
                            <td className="border border-slate-900 px-2 py-1 text-center font-bold">
                              {row.count}
                            </td>
                            <td className="border border-slate-900 px-2 py-1 text-center">
                              {row.percent}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Section 3: Early Warning Risk Summary */}
                  <div className="border border-slate-900 p-3 text-[11px] space-y-1 a4-avoid-break">
                    <div className="font-bold text-[11.5px]">
                      ส่วนที่ 3 สรุปการเฝ้าระวังนิสิตกลุ่มเสี่ยง (Early Warning System)
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div>
                        • ด้านเวลาเรียน / สิทธิ์สอบ: <strong>{semesterQaData.riskSummary.attendanceRiskCount}</strong> รูป/คน
                      </div>
                      <div>
                        • ด้านผลการเรียน / GPA: <strong>{semesterQaData.riskSummary.gradeOrGpaRiskCount}</strong> รูป/คน
                      </div>
                      <div>
                        • ด้านวีซ่า / Passport นานาชาติ:{' '}
                        <strong>{semesterQaData.riskSummary.visaOrPassportRiskCount}</strong> รูป/คน
                      </div>
                    </div>
                  </div>

                  {/* Section 4: Recommendations to Faculty */}
                  <div className="border border-slate-900 p-3 text-[11.5px] a4-avoid-break">
                    <div className="font-bold mb-1">
                      ส่วนที่ 4 สรุปปัญหา อุปสรรค และข้อเสนอแนะเพื่อพัฒนาหลักสูตร/คณะ
                    </div>
                    {recommendationsToFaculty.trim() ? (
                      <div className="whitespace-pre-line min-h-[48px]">{recommendationsToFaculty}</div>
                    ) : (
                      <div className="space-y-3 pt-2 text-slate-400">
                        <div className="border-b border-dotted border-slate-500 h-4" />
                        <div className="border-b border-dotted border-slate-500 h-4" />
                        <div className="border-b border-dotted border-slate-500 h-4" />
                      </div>
                    )}
                  </div>

                  {/* Section 5: 3-Tier Official Signature Block */}
                  <div className="pt-4 space-y-6 text-center text-[11px] a4-avoid-break">
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-1">
                        <div>ลงชื่อ ............................................................</div>
                        <div>( {instructor?.name || '..................................................'} )</div>
                        <div className="font-bold">อาจารย์ที่ปรึกษา</div>
                        <div>วันที่ ........ / .................... / ............</div>
                      </div>
                      <div className="space-y-1">
                        <div>ลงชื่อ ............................................................</div>
                        <div>( {deptHeadName || '..................................................'} )</div>
                        <div className="font-bold">{deptHeadTitle}</div>
                        <div>วันที่ ........ / .................... / ............</div>
                      </div>
                    </div>

                    <div className="max-w-sm mx-auto pt-2 border-t border-slate-300 space-y-1">
                      <div className="font-bold">ความเห็นของคณบดี / ผู้บริหารคณะ</div>
                      <div className="text-[10.5px]">[ &nbsp; ] ทราบ &nbsp;&nbsp;&nbsp; [ &nbsp; ] อนุมัติดำเนินการตามเสนอ &nbsp;&nbsp;&nbsp; [ &nbsp; ] มอบหมายฝ่ายวิชาการ/กิจการนิสิต</div>
                      <div className="pt-4">ลงชื่อ ............................................................</div>
                      <div>( {deanName || '..................................................'} )</div>
                      <div className="font-bold">{deanTitle}</div>
                      <div>วันที่ ........ / .................... / ............</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
