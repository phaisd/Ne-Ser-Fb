'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Users,
  Repeat,
  GraduationCap,
  UserCheck,
  Search,
  Check,
  AlertTriangle,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AdvisorAssignment,
  AdvisorAssignmentMode,
  AdvisorOverridePolicy,
  AdvisorRoleType,
  CohortStrategy,
  DegreeCategory,
  InstructorAccount,
  Student,
} from '@/types';
import {
  ADVISOR_MODE_META,
  DEGREE_CATEGORY_OPTIONS,
  STANDARD_MAJOR_OPTIONS,
  extractCohortPrefix,
} from '@/lib/advisor';

interface PreviewData {
  directMatchedCount: number;
  effectiveMatchedCount: number;
  overriddenCount: number;
  inactiveMatchedCount: number;
  sampleStudents: Array<{
    studentCode: string;
    fullName: string;
    yearLevel?: number;
    major?: string;
    programType?: string;
    overriddenByTitle?: string;
  }>;
}

interface AdvisorAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAssignment: AdvisorAssignment | null;
  prefillStudentCode?: string;
  instructors: InstructorAccount[];
  students: Student[];
  onSaved: (message: string) => void;
}

export function AdvisorAssignmentModal({
  isOpen,
  onClose,
  editingAssignment,
  prefillStudentCode,
  instructors,
  students,
  onSaved,
}: AdvisorAssignmentModalProps) {
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<AdvisorAssignmentMode>('FIXED_YEAR');
  const [roleType, setRoleType] = useState<AdvisorRoleType>('PRIMARY');
  const [overridePolicy, setOverridePolicy] = useState<AdvisorOverridePolicy>('OVERRIDE');
  const [advisorIds, setAdvisorIds] = useState<string[]>([]);
  const [instructorSearch, setInstructorSearch] = useState('');

  // Criteria states
  const [degreeCategory, setDegreeCategory] = useState<DegreeCategory>('BACHELOR');
  const [majorKey, setMajorKey] = useState<string>('ALL');
  const [programType, setProgramType] = useState<'ALL' | 'THAI' | 'ENGLISH'>('ALL');
  const [yearLevel, setYearLevel] = useState<number>(1);
  const [cohortStrategy, setCohortStrategy] = useState<CohortStrategy>('CODE_PREFIX');
  const [cohortPrefixesInput, setCohortPrefixesInput] = useState<string>('68');
  const [pinnedCodes, setPinnedCodes] = useState<string[]>([]);
  const [individualStudentCode, setIndividualStudentCode] = useState<string>('');
  const [studentPickerQuery, setStudentPickerQuery] = useState('');

  // Metadata
  const [orderNumber, setOrderNumber] = useState('');
  const [effectiveFromYear, setEffectiveFromYear] = useState('2569');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Detect available cohort prefixes from real student dataset
  const availableCohortPrefixes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of students) {
      const prefix = extractCohortPrefix(s.studentCode);
      if (prefix) counts.set(prefix, (counts.get(prefix) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([prefix, count]) => ({ prefix, count }));
  }, [students]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setInstructorSearch('');
    setStudentPickerQuery('');

    if (editingAssignment) {
      setTitle(editingAssignment.title || '');
      setMode(editingAssignment.mode || 'FIXED_YEAR');
      setRoleType(editingAssignment.roleType || 'PRIMARY');
      setOverridePolicy(
        editingAssignment.overridePolicy ||
          (editingAssignment.roleType === 'PRIMARY' ? 'OVERRIDE' : 'SUPPLEMENT')
      );
      setAdvisorIds(editingAssignment.advisorIds || []);
      setDegreeCategory(editingAssignment.criteria?.degreeCategory || 'ALL');
      setMajorKey(editingAssignment.criteria?.majorKey || 'ALL');
      setProgramType(editingAssignment.criteria?.programType || 'ALL');
      setYearLevel(editingAssignment.criteria?.yearLevel ?? 1);
      setCohortStrategy(editingAssignment.criteria?.cohortStrategy || 'CODE_PREFIX');
      setCohortPrefixesInput((editingAssignment.criteria?.cohortCodePrefixes || []).join(', '));
      setPinnedCodes(editingAssignment.criteria?.pinnedStudentCodes || []);
      setIndividualStudentCode(editingAssignment.criteria?.studentCode || '');
      setOrderNumber(editingAssignment.orderNumber || '');
      setEffectiveFromYear(editingAssignment.effectiveFromYear || '2569');
      setNotes(editingAssignment.notes || '');
      setIsActive(editingAssignment.isActive !== false);
    } else if (prefillStudentCode) {
      const stu = students.find((s) => s.studentCode === prefillStudentCode);
      const stuName = stu
        ? stu.fullName || `${stu.title || ''} ${stu.firstName} ${stu.lastName}`.trim()
        : prefillStudentCode;
      setTitle(`ที่ปรึกษารายบุคคล — ${stuName}`);
      setMode('INDIVIDUAL');
      setRoleType('PRIMARY');
      setOverridePolicy('OVERRIDE');
      setAdvisorIds([]);
      setIndividualStudentCode(prefillStudentCode);
      setDegreeCategory('ALL');
      setMajorKey('ALL');
      setProgramType('ALL');
      setYearLevel(1);
      setCohortStrategy('CODE_PREFIX');
      setCohortPrefixesInput('');
      setPinnedCodes([]);
      setOrderNumber('');
      setEffectiveFromYear('2569');
      setNotes('');
      setIsActive(true);
    } else {
      setTitle('');
      setMode('FIXED_YEAR');
      setRoleType('PRIMARY');
      setOverridePolicy('OVERRIDE');
      setAdvisorIds([]);
      setDegreeCategory('BACHELOR');
      setMajorKey('ALL');
      setProgramType('ALL');
      setYearLevel(1);
      setCohortStrategy('CODE_PREFIX');
      setCohortPrefixesInput(availableCohortPrefixes[0]?.prefix || '68');
      setPinnedCodes([]);
      setIndividualStudentCode('');
      setOrderNumber('');
      setEffectiveFromYear('2569');
      setNotes('');
      setIsActive(true);
    }
  }, [isOpen, editingAssignment, prefillStudentCode, students, availableCohortPrefixes]);

  const parsedPrefixes = useMemo(
    () =>
      cohortPrefixesInput
        .split(/[,\s]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    [cohortPrefixesInput]
  );

  const candidatePayload = useMemo(() => {
    const majorOpt = STANDARD_MAJOR_OPTIONS.find((m) => m.key === majorKey);
    return {
      id: editingAssignment?.id || '__preview__',
      title: title.trim() || 'ตัวอย่างกลุ่ม',
      mode,
      roleType,
      overridePolicy: mode === 'INDIVIDUAL' ? overridePolicy : undefined,
      advisorIds,
      criteria:
        mode === 'INDIVIDUAL'
          ? { studentCode: individualStudentCode.trim() }
          : mode === 'COHORT_UNTIL_GRAD'
          ? {
              degreeCategory,
              majorKey,
              majorLabel: majorOpt?.label,
              programType,
              cohortStrategy,
              cohortCodePrefixes: parsedPrefixes,
              pinnedStudentCodes: pinnedCodes,
            }
          : {
              degreeCategory,
              majorKey,
              majorLabel: majorOpt?.label,
              programType,
              yearLevel,
            },
      orderNumber: orderNumber.trim() || undefined,
      effectiveFromYear: effectiveFromYear.trim() || undefined,
      notes: notes.trim() || undefined,
      isActive,
    };
  }, [
    editingAssignment?.id,
    title,
    mode,
    roleType,
    overridePolicy,
    advisorIds,
    individualStudentCode,
    degreeCategory,
    majorKey,
    programType,
    cohortStrategy,
    parsedPrefixes,
    pinnedCodes,
    yearLevel,
    orderNumber,
    effectiveFromYear,
    notes,
    isActive,
  ]);

  // Debounced live match preview
  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'INDIVIDUAL' && !individualStudentCode.trim()) {
      setPreview(null);
      return;
    }
    if (
      mode === 'COHORT_UNTIL_GRAD' &&
      parsedPrefixes.length === 0 &&
      pinnedCodes.length === 0
    ) {
      setPreview(null);
      return;
    }

    const timer = setTimeout(() => {
      setPreviewLoading(true);
      fetch('/api/advisors/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview', assignment: candidatePayload }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.success && d.preview) setPreview(d.preview);
        })
        .catch(() => {})
        .finally(() => setPreviewLoading(false));
    }, 250);

    return () => clearTimeout(timer);
  }, [isOpen, candidatePayload, mode, individualStudentCode, parsedPrefixes, pinnedCodes]);

  const filteredInstructors = useMemo(() => {
    const q = instructorSearch.trim().toLowerCase();
    return instructors
      .filter((i) => i.isActive !== false && !i.isSuspended)
      .filter((i) => {
        if (!q) return true;
        return (
          i.name?.toLowerCase().includes(q) ||
          i.email?.toLowerCase().includes(q) ||
          i.department?.toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [instructors, instructorSearch]);

  const filteredStudentSuggestions = useMemo(() => {
    const q = studentPickerQuery.trim().toLowerCase();
    if (!q) return students.slice(0, 12);
    return students
      .filter(
        (s) =>
          s.studentCode?.toLowerCase().includes(q) ||
          s.fullName?.toLowerCase().includes(q) ||
          s.firstName?.toLowerCase().includes(q) ||
          s.lastName?.toLowerCase().includes(q) ||
          s.major?.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [students, studentPickerQuery]);

  if (!isOpen) return null;

  const toggleAdvisor = (id: string) => {
    setAdvisorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const togglePinnedStudent = (code: string) => {
    setPinnedCodes((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]
    );
  };

  const autoGenerateTitle = () => {
    const degLabel =
      DEGREE_CATEGORY_OPTIONS.find((d) => d.value === degreeCategory)?.shortLabel || 'ทุกระดับ';
    const majLabel =
      majorKey === 'ALL'
        ? 'ทุกสาขา'
        : STANDARD_MAJOR_OPTIONS.find((m) => m.key === majorKey)?.label.split(' (')[0] || majorKey;
    const progSuffix =
      programType === 'ENGLISH' ? ' (ภาคอังกฤษ)' : programType === 'THAI' ? ' (ภาคไทย)' : '';

    if (mode === 'FIXED_YEAR') {
      setTitle(`${degLabel} ${majLabel} ชั้นปีที่ ${yearLevel}${progSuffix} [ประจำชั้นปี]`);
    } else if (mode === 'COHORT_UNTIL_GRAD') {
      const tag =
        parsedPrefixes.length > 0
          ? `รุ่น ${parsedPrefixes.join('/')}`
          : `กลุ่มกำหนดเอง (${pinnedCodes.length} รูป/คน)`;
      setTitle(`${degLabel} ${majLabel} ${tag}${progSuffix} [ดูแลจนจบ]`);
    } else if (individualStudentCode) {
      const stu = students.find((s) => s.studentCode === individualStudentCode);
      const stuName = stu?.fullName || individualStudentCode;
      const rolePrefix = roleType === 'THESIS_ADVISOR' ? 'ที่ปรึกษาวิทยานิพนธ์' : 'ที่ปรึกษารายบุคคล';
      setTitle(`${rolePrefix} — ${stuName}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalTitle = title.trim();
    if (!finalTitle) {
      setError('กรุณาระบุชื่อกลุ่ม/รายการแต่งตั้งอาจารย์ที่ปรึกษา');
      return;
    }
    if (advisorIds.length === 0) {
      setError('กรุณาเลือกอาจารย์ที่ปรึกษาอย่างน้อย 1 รูป/ท่าน');
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(editingAssignment?.id);
      const res = await fetch('/api/advisors/assignments', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEdit ? { ...candidatePayload, id: editingAssignment!.id, title: finalTitle } : { ...candidatePayload, title: finalTitle }
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        return;
      }
      onSaved(data.message || 'บันทึกการแต่งตั้งอาจารย์ที่ปรึกษาเรียบร้อยแล้ว');
      onClose();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingAssignment
                ? 'แก้ไขการแต่งตั้งอาจารย์ที่ปรึกษา'
                : 'เพิ่มการแต่งตั้งอาจารย์ที่ปรึกษาใหม่'}
            </h3>
            <p className="text-xs text-slate-500">
              รองรับทั้งแบบดูแลประจำชั้นปีทุกปี, ดูแลทั้งกลุ่ม/รุ่นจนจบหลักสูตร และรายบุคคล/วิทยานิพนธ์
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Choose Assignment Mode */}
          <div className="space-y-2.5">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wide block">
              1. เลือกรูปแบบการดูแลนิสิต (Assignment Mode)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(
                [
                  { id: 'FIXED_YEAR' as const, icon: Repeat, color: 'sky' },
                  { id: 'COHORT_UNTIL_GRAD' as const, icon: GraduationCap, color: 'emerald' },
                  { id: 'INDIVIDUAL' as const, icon: UserCheck, color: 'purple' },
                ] as const
              ).map(({ id, icon: Icon }) => {
                const meta = ADVISOR_MODE_META[id];
                const selected = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                      selected
                        ? 'border-orange-500 bg-orange-50/70 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                          selected ? 'text-orange-700' : 'text-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {meta.shortLabel}
                      </span>
                      {selected && <Check className="w-4 h-4 text-orange-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {meta.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Matching Criteria */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                2. กำหนดเงื่อนไขกลุ่มนิสิตในความดูแล
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={roleType}
                  onChange={(e) => {
                    const nextRole = e.target.value as AdvisorRoleType;
                    setRoleType(nextRole);
                    if (mode === 'INDIVIDUAL') {
                      setOverridePolicy(nextRole === 'PRIMARY' ? 'OVERRIDE' : 'SUPPLEMENT');
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  <option value="PRIMARY">บทบาท: อาจารย์ที่ปรึกษาหลัก</option>
                  <option value="CO_ADVISOR">บทบาท: อาจารย์ที่ปรึกษาร่วม</option>
                  <option value="THESIS_ADVISOR">บทบาท: อาจารย์ที่ปรึกษาวิทยานิพนธ์</option>
                </select>
              </div>
            </div>

            {mode !== 'INDIVIDUAL' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    ระดับการศึกษา
                  </label>
                  <select
                    value={degreeCategory}
                    onChange={(e) => setDegreeCategory(e.target.value as DegreeCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                  >
                    {DEGREE_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    สาขาวิชา (จับคู่อัตโนมัติทั้งไทย/อังกฤษ)
                  </label>
                  <select
                    value={majorKey}
                    onChange={(e) => setMajorKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                  >
                    {STANDARD_MAJOR_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    หลักสูตรภาษา
                  </label>
                  <select
                    value={programType}
                    onChange={(e) => setProgramType(e.target.value as 'ALL' | 'THAI' | 'ENGLISH')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                  >
                    <option value="ALL">ทุกหลักสูตร (ไทย + อังกฤษ)</option>
                    <option value="THAI">🇹🇭 ภาคภาษาไทย</option>
                    <option value="ENGLISH">🌐 ภาคภาษาอังกฤษ (English Program)</option>
                  </select>
                </div>
              </div>
            )}

            {/* Mode-specific fields */}
            {mode === 'FIXED_YEAR' && (
              <div className="pt-2 border-t border-slate-200/70">
                <label className="block text-[11px] font-bold text-slate-700 mb-2">
                  ชั้นปีที่รับผิดชอบประจำทุกปีการศึกษา
                </label>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setYearLevel(yr)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        yearLevel === yr
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      ชั้นปีที่ {yr}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-sky-700 mt-2">
                  💡 เมื่อนิสิตเลื่อนจากปี {yearLevel} ไปปี {yearLevel + 1} ระบบจะสลับให้นิสิตชั้นปีที่ {yearLevel} รุ่นใหม่เข้ามาอยู่ในความดูแลอัตโนมัติ
                </p>
              </div>
            )}

            {mode === 'COHORT_UNTIL_GRAD' && (
              <div className="pt-2 border-t border-slate-200/70 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'CODE_PREFIX', label: 'อิงรหัสรุ่นเข้าศึกษา (เช่น รหัส 68)' },
                      { id: 'PINNED_MEMBERS', label: 'เลือกตรึงรายชื่อนิสิตเข้ากลุ่มเอง' },
                      { id: 'BOTH', label: 'ใช้ทั้งรหัสรุ่น + เพิ่มรายชื่อเสริม' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCohortStrategy(opt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        cohortStrategy === opt.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {(cohortStrategy === 'CODE_PREFIX' || cohortStrategy === 'BOTH') && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-700">
                      รหัสขึ้นต้นของรุ่น (คั่นด้วยลูกน้ำได้ เช่น 68 หรือ 67, 68)
                    </label>
                    <input
                      type="text"
                      value={cohortPrefixesInput}
                      onChange={(e) => setCohortPrefixesInput(e.target.value)}
                      placeholder="เช่น 68"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {availableCohortPrefixes.slice(0, 10).map(({ prefix, count }) => {
                        const active = parsedPrefixes.includes(prefix);
                        return (
                          <button
                            key={prefix}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? parsedPrefixes.filter((p) => p !== prefix)
                                : [...parsedPrefixes, prefix];
                              setCohortPrefixesInput(next.join(', '));
                            }}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-mono border cursor-pointer ${
                              active
                                ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                            }`}
                          >
                            รุ่น {prefix} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(cohortStrategy === 'PINNED_MEMBERS' || cohortStrategy === 'BOTH') && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-700">
                      ค้นหาและเลือกนิสิตตรึงเข้ากลุ่ม ({pinnedCodes.length} รูป/คน)
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={studentPickerQuery}
                        onChange={(e) => setStudentPickerQuery(e.target.value)}
                        placeholder="ค้นหารหัสนิสิต ชื่อ หรือสาขา..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <div className="max-h-36 overflow-y-auto bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {filteredStudentSuggestions.map((stu) => {
                        const checked = pinnedCodes.includes(stu.studentCode);
                        return (
                          <button
                            key={stu.studentCode}
                            type="button"
                            onClick={() => togglePinnedStudent(stu.studentCode)}
                            className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                              checked ? 'bg-emerald-50/70' : ''
                            }`}
                          >
                            <span className="truncate">
                              <span className="font-mono font-bold text-orange-600 mr-2">
                                {stu.studentCode}
                              </span>
                              {stu.fullName || `${stu.firstName} ${stu.lastName}`}
                              <span className="text-[10px] text-slate-400 ml-1.5">
                                ({stu.major || '-'} • ปี {stu.yearLevel || '-'})
                              </span>
                            </span>
                            {checked ? (
                              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {pinnedCodes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {pinnedCodes.map((code) => (
                          <span
                            key={code}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-mono font-bold"
                          >
                            {code}
                            <button
                              type="button"
                              onClick={() => togglePinnedStudent(code)}
                              className="hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {mode === 'INDIVIDUAL' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    ค้นหาและเลือกนิสิต (รหัสนิสิต)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={individualStudentCode}
                      onChange={(e) => setIndividualStudentCode(e.target.value)}
                      placeholder="รหัสนิสิต เช่น 231001"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold"
                    />
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={studentPickerQuery}
                        onChange={(e) => setStudentPickerQuery(e.target.value)}
                        placeholder="ค้นหาชื่อนิสิตเพื่อคลิกเลือก..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                  {studentPickerQuery && (
                    <div className="mt-2 max-h-36 overflow-y-auto bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {filteredStudentSuggestions.map((stu) => (
                        <button
                          key={stu.studentCode}
                          type="button"
                          onClick={() => {
                            setIndividualStudentCode(stu.studentCode);
                            setStudentPickerQuery('');
                            if (!title.trim()) {
                              setTitle(
                                `${roleType === 'THESIS_ADVISOR' ? 'ที่ปรึกษาวิทยานิพนธ์' : 'ที่ปรึกษารายบุคคล'} — ${stu.fullName || stu.studentCode}`
                              );
                            }
                          }}
                          className="w-full px-3 py-1.5 text-left text-xs hover:bg-purple-50 flex items-center justify-between cursor-pointer"
                        >
                          <span>
                            <span className="font-mono font-bold text-purple-700 mr-2">
                              {stu.studentCode}
                            </span>
                            {stu.fullName || `${stu.firstName} ${stu.lastName}`}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {stu.degree} • {stu.major}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    ความสัมพันธ์กับอาจารย์ที่ปรึกษาประจำชั้นปี/รุ่น
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setOverridePolicy('OVERRIDE')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        overridePolicy === 'OVERRIDE'
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      แทนที่อาจารย์กลุ่ม/ชั้นปี (OVERRIDE)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverridePolicy('SUPPLEMENT')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        overridePolicy === 'SUPPLEMENT'
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      เสริมคู่กับอาจารย์หลัก (เช่น ที่ปรึกษาวิทยานิพนธ์)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Live Match Preview */}
            <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-orange-500" />
                  ผลการจำลองการจับคู่นิสิต (Live Preview)
                </span>
                {previewLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-500" />}
              </div>
              {preview ? (
                <div className="mt-2 space-y-2">
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                      มีผลดูแลจริง: {preview.effectiveMatchedCount} รูป/คน
                    </span>
                    {preview.overriddenCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                        ถูกกฎลำดับสูงกว่าทับไว้: {preview.overriddenCount} รูป/คน
                      </span>
                    )}
                    {preview.inactiveMatchedCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                        จบ/พ้นสภาพแล้ว: {preview.inactiveMatchedCount} รูป/คน
                      </span>
                    )}
                  </div>
                  {preview.sampleStudents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pt-1">
                      {preview.sampleStudents.map((s) => (
                        <span
                          key={s.studentCode}
                          className={`px-2 py-0.5 rounded-lg text-[10px] border ${
                            s.overriddenByTitle
                              ? 'bg-amber-50 text-amber-700 border-amber-200 line-through'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                          title={
                            s.overriddenByTitle
                              ? `ดูแลโดยกฎอื่น: ${s.overriddenByTitle}`
                              : `${s.major || ''} ปี ${s.yearLevel || ''}`
                          }
                        >
                          {s.studentCode} {s.fullName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 mt-1">
                  ระบุเงื่อนไขด้านบนเพื่อดูจำนวนนิสิตที่ระบบจะจับคู่ให้ทันที
                </p>
              )}
            </div>
          </div>

          {/* Step 3: Select Advisor(s) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                3. เลือกอาจารย์ที่ปรึกษา ({advisorIds.length} รูป/ท่าน)
              </label>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={instructorSearch}
                  onChange={(e) => setInstructorSearch(e.target.value)}
                  placeholder="ค้นหาชื่ออาจารย์..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2 rounded-2xl border border-slate-200 bg-slate-50/60">
              {filteredInstructors.map((inst) => {
                const selected = advisorIds.includes(inst.id);
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => toggleAdvisor(inst.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                      selected
                        ? 'bg-orange-50 border-orange-400 text-orange-950 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{inst.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {inst.department || inst.email}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        selected ? 'bg-orange-500 text-white' : 'border border-slate-300'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 4: Title & Order Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  ชื่อกลุ่ม / รายการแต่งตั้งอาจารย์ที่ปรึกษา *
                </label>
                <button
                  type="button"
                  onClick={autoGenerateTitle}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  ตั้งชื่ออัตโนมัติ
                </button>
              </div>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น ป.ตรี สาขาปรัชญา ชั้นปีที่ 1 [ประจำชั้นปี] หรือ ป.ตรี พุทธศาสตร์ รุ่น 68 [ดูแลจนจบ]"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เลขที่คำสั่งแต่งตั้ง (ถ้ามี)
              </label>
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="เช่น คำสั่งคณะพุทธศาสตร์ ที่ 45/2569"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ปีการศึกษาที่เริ่มมีผล
              </label>
              <input
                type="text"
                value={effectiveFromYear}
                onChange={(e) => setEffectiveFromYear(e.target.value)}
                placeholder="เช่น 2569"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                หมายเหตุเพิ่มเติม
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="รายละเอียดหรือเงื่อนไขเพิ่มเติม..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
              />
              เปิดใช้งานกฎนี้ทันที
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingAssignment ? 'บันทึกการแก้ไข' : 'บันทึกการแต่งตั้ง'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
