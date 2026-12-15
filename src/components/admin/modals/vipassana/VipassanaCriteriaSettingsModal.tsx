'use client';

import React, { useState, useMemo } from 'react';
import {
  X,
  Settings,
  Save,
  RotateCcw,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  Loader2,
  Info,
} from 'lucide-react';
import type {
  EventRegistration,
  StudentEvent,
  VipassanaEvaluationCriteria,
} from '@/types';
import {
  computeStudentEvaluationRow,
  formatPeriodsAsDaysText,
  getDefaultEvaluationCriteria,
  getDefaultEventTotalDays,
  LATE_POLICY_OPTIONS,
  sanitizeEvaluationCriteria,
  SICK_POLICY_OPTIONS,
} from './evaluationCriteriaHelpers';

interface VipassanaCriteriaSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  currentCriteria: VipassanaEvaluationCriteria;
  statusOverrides: Record<string, 'PASS' | 'NOT_PASS' | 'RESET'>;
  isSaving: boolean;
  onSave: (criteria: VipassanaEvaluationCriteria) => Promise<void>;
}

export const VipassanaCriteriaSettingsModal: React.FC<VipassanaCriteriaSettingsModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  currentCriteria,
  statusOverrides,
  isSaving,
  onSave,
}) => {
  const [draft, setDraft] = useState<VipassanaEvaluationCriteria>(currentCriteria);

  const sanitizedDraft = useMemo(
    () => sanitizeEvaluationCriteria(draft, event),
    [draft, event]
  );

  const totalPeriods = sanitizedDraft.totalDays * sanitizedDraft.periodsPerDay;
  const minPeriodsNeeded = Math.ceil((totalPeriods * sanitizedDraft.minAttendancePercent) / 100);
  const eventDefaultDays = getDefaultEventTotalDays(event);

  // Live preview of stats before vs after
  const previewImpact = useMemo(() => {
    const computeCounts = (criteria: VipassanaEvaluationCriteria) => {
      let passed = 0;
      let review = 0;
      let failed = 0;
      registrations.forEach((r) => {
        const row = computeStudentEvaluationRow(r, criteria, statusOverrides[r.id]);
        if (row.overallStatus === 'PASSED') passed += 1;
        else if (row.overallStatus === 'FAILED') failed += 1;
        else review += 1;
      });
      return { passed, review, failed };
    };

    const before = computeCounts(currentCriteria);
    const after = computeCounts(sanitizedDraft);
    return { before, after };
  }, [registrations, statusOverrides, currentCriteria, sanitizedDraft]);

  if (!isOpen) return null;

  const handleResetDefault = () => {
    setDraft(getDefaultEvaluationCriteria(event));
  };

  const applyPreset = (
    preset: Partial<VipassanaEvaluationCriteria>
  ) => {
    setDraft((prev) =>
      sanitizeEvaluationCriteria(
        {
          ...prev,
          ...preset,
        },
        event
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(sanitizedDraft);
  };

  const renderDelta = (before: number, after: number) => {
    const diff = after - before;
    if (diff === 0) return <span className="text-[10px] text-slate-400">(คงเดิม)</span>;
    return (
      <span
        className={`text-[10px] font-bold ${
          diff > 0 ? 'text-emerald-700' : 'text-rose-600'
        }`}
      >
        ({diff > 0 ? `+${diff}` : diff})
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in print:hidden">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[94vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-800 via-slate-900 to-emerald-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <Settings className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black tracking-tight text-white">
                ⚙️ ตั้งค่าเกณฑ์เวลาประเมินผลโครงการ
              </h3>
              <p className="text-[11px] text-indigo-200 truncate">
                {event.title} • บันทึกแยกเฉพาะโครงการลงฐานข้อมูล / Google Sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
            {/* Quick Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>ชุดเกณฑ์สำเร็จรูป (Quick Presets):</span>
                </span>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="text-[11px] font-bold text-slate-500 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>คืนค่าเริ่มต้น</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({
                      totalDays: eventDefaultDays,
                      periodsPerDay: 4,
                      minAttendancePercent: 80,
                      maxAbsentPeriodsForPass: 4,
                      maxAbsentPeriodsBeforeFail: 8,
                      sickPolicy: 'EXCLUDE_FROM_ATTENDED',
                      latePolicy: 'COUNT_AS_PRESENT',
                      allowPassByAbsentLimit: true,
                    })
                  }
                  className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-left transition cursor-pointer"
                >
                  <div className="font-extrabold text-emerald-900 text-[11px]">
                    มาตรฐาน มจร (80%)
                  </div>
                  <div className="text-[10px] text-emerald-700 mt-0.5">
                    {eventDefaultDays} วัน • 4 รอบ/วัน • ขาด ≤ 4 รอบ
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({
                      totalDays: eventDefaultDays,
                      periodsPerDay: 4,
                      minAttendancePercent: 80,
                      maxAbsentPeriodsForPass: 4,
                      maxAbsentPeriodsBeforeFail: 8,
                      sickPolicy: 'COUNT_AS_ATTENDED',
                      latePolicy: 'COUNT_AS_PRESENT',
                      allowPassByAbsentLimit: true,
                    })
                  }
                  className="p-2.5 rounded-xl border border-sky-200 bg-sky-50/70 hover:bg-sky-100/80 text-left transition cursor-pointer"
                >
                  <div className="font-extrabold text-sky-900 text-[11px]">
                    อนุโลมลาป่วย (80%)
                  </div>
                  <div className="text-[10px] text-sky-700 mt-0.5">
                    นับรอบ &quot;ป่วย&quot; เป็นเข้าเวลา • ขาด ≤ 4 รอบ
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({
                      totalDays: eventDefaultDays,
                      periodsPerDay: 4,
                      minAttendancePercent: 90,
                      maxAbsentPeriodsForPass: 2,
                      maxAbsentPeriodsBeforeFail: 4,
                      sickPolicy: 'EXCLUDE_FROM_TOTAL',
                      latePolicy: 'HALF_PERIOD',
                      allowPassByAbsentLimit: false,
                    })
                  }
                  className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100/80 text-left transition cursor-pointer"
                >
                  <div className="font-extrabold text-purple-900 text-[11px]">
                    เกณฑ์เข้มงวด (90%)
                  </div>
                  <div className="text-[10px] text-purple-700 mt-0.5">
                    ขาด ≤ 2 รอบ • สาย 0.5 • ป่วยหักตัวหาร
                  </div>
                </button>
              </div>
            </div>

            {/* Section 1: Base Schedule */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="font-extrabold text-slate-800 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <span>1. ฐานเวลาและจำนวนรอบปฏิบัติ</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-black text-[11px]">
                  รวมฐานคำนวณ: {totalPeriods} รอบ
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    จำนวนวันปฏิบัติที่ใช้คิดเกณฑ์ (วัน)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={draft.totalDays}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        totalDays: Math.max(1, Math.min(60, parseInt(e.target.value, 10) || 1)),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                  />
                  <p className="text-[10.5px] text-slate-500 mt-1">
                    ค่าเริ่มต้นของโครงการ: {eventDefaultDays} วัน (ปรับแยกเฉพาะการคิดเกณฑ์ได้โดยไม่กระทบตารางเช็คชื่อ)
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    จำนวนช่วงเวลา (รอบ) ต่อวัน
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, periodsPerDay: num }))
                        }
                        className={`py-2 rounded-xl font-black border transition cursor-pointer ${
                          draft.periodsPerDay === num
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {num} รอบ
                      </button>
                    ))}
                  </div>
                  <p className="text-[10.5px] text-slate-500 mt-1">
                    ค่ามาตรฐานวิปัสสนา: 4 รอบ/วัน (เช้ามืด, เช้า, บ่าย, ค่ำ)
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: Pass & Fail Thresholds */}
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
              <div className="font-extrabold text-amber-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>2. เกณฑ์ร้อยละเวลาและจำนวนรอบที่ขาดได้</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    เวลาเข้าขั้นต่ำ (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.minAttendancePercent}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          minAttendancePercent: Math.max(
                            0,
                            Math.min(100, parseInt(e.target.value, 10) || 0)
                          ),
                        }))
                      }
                      className="w-full px-3 py-2 pr-8 rounded-xl border border-amber-300 bg-white font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500/30 outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">
                      %
                    </span>
                  </div>
                  <p className="text-[10px] text-amber-800 mt-1">
                    ≈ เข้าอย่างน้อย <strong>{minPeriodsNeeded}</strong> / {totalPeriods} รอบ
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ขาดได้สูงสุดเพื่อผ่าน (รอบ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={totalPeriods}
                    value={draft.maxAbsentPeriodsForPass}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(totalPeriods, parseInt(e.target.value, 10) || 0)
                      );
                      setDraft((prev) => ({
                        ...prev,
                        maxAbsentPeriodsForPass: val,
                        maxAbsentPeriodsBeforeFail: Math.max(prev.maxAbsentPeriodsBeforeFail, val),
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500/30 outline-none"
                  />
                  <p className="text-[10px] text-amber-800 mt-1">
                    คิดเป็น{' '}
                    <strong>
                      {formatPeriodsAsDaysText(
                        sanitizedDraft.maxAbsentPeriodsForPass,
                        sanitizedDraft.periodsPerDay
                      )}
                    </strong>
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ขาดเกินกี่รอบ = ไม่ผ่าน (รอบ)
                  </label>
                  <input
                    type="number"
                    min={sanitizedDraft.maxAbsentPeriodsForPass}
                    max={totalPeriods}
                    value={draft.maxAbsentPeriodsBeforeFail}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(totalPeriods, parseInt(e.target.value, 10) || 0)
                      );
                      setDraft((prev) => ({
                        ...prev,
                        maxAbsentPeriodsBeforeFail: val,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white font-mono font-bold text-rose-900 focus:ring-2 focus:ring-rose-500/30 outline-none"
                  />
                  <p className="text-[10px] text-rose-700 mt-1">
                    ขาด &gt; {sanitizedDraft.maxAbsentPeriodsBeforeFail} รอบ (
                    {formatPeriodsAsDaysText(
                      sanitizedDraft.maxAbsentPeriodsBeforeFail,
                      sanitizedDraft.periodsPerDay
                    )}
                    ) ตกอัตโนมัติ
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(draft.allowPassByAbsentLimit)}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      allowPassByAbsentLimit: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-[11px] text-slate-700 leading-snug">
                  <strong>อนุโลมผ่านตามจำนวนรอบขาด</strong> — หากเข้าปฏิบัติอย่างน้อย{' '}
                  <span className="font-mono font-bold">
                    {Math.max(0, totalPeriods - sanitizedDraft.maxAbsentPeriodsForPass)}/{totalPeriods}
                  </span>{' '}
                  รอบ และขาดไม่เกิน {sanitizedDraft.maxAbsentPeriodsForPass} รอบ ให้ถือว่าผ่านเกณฑ์เวลาแม้เปอร์เซ็นต์ต่ำกว่า{' '}
                  {sanitizedDraft.minAttendancePercent}% (เหมาะกับโครงการระยะสั้น)
                </span>
              </label>
            </div>

            {/* Section 3: SICK & LATE Policies */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
                <label className="block font-extrabold text-slate-800">
                  3. นโยบายการนับสถานะ &quot;ป่วย (SICK)&quot;
                </label>
                <div className="space-y-1.5">
                  {SICK_POLICY_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2 p-2 rounded-xl border transition cursor-pointer ${
                        draft.sickPolicy === opt.value
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="sickPolicy"
                        value={opt.value}
                        checked={draft.sickPolicy === opt.value}
                        onChange={() =>
                          setDraft((prev) => ({ ...prev, sickPolicy: opt.value }))
                        }
                        className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <div className="font-bold text-[11px]">{opt.label}</div>
                        <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
                <label className="block font-extrabold text-slate-800">
                  4. นโยบายการนับสถานะ &quot;มาสาย (LATE)&quot;
                </label>
                <div className="space-y-1.5">
                  {LATE_POLICY_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2 p-2 rounded-xl border transition cursor-pointer ${
                        draft.latePolicy === opt.value
                          ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="latePolicy"
                        value={opt.value}
                        checked={draft.latePolicy === opt.value}
                        onChange={() =>
                          setDraft((prev) => ({ ...prev, latePolicy: opt.value }))
                        }
                        className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <div className="font-bold text-[11px]">{opt.label}</div>
                        <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 4: Live Impact Preview */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-emerald-950 text-white space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs flex items-center gap-1.5 text-emerald-300">
                  <Info className="w-4 h-4" />
                  <span>พรีวิวผลการคำนวณทันที (จากนิสิตทั้งหมด {registrations.length} รูป/คน)</span>
                </span>
                <span className="text-[10px] text-slate-300">
                  รวมผลมติดุลยพินิจที่บันทึกไว้แล้ว
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/10 rounded-xl p-2.5 border border-emerald-400/30">
                  <div className="text-[10px] text-emerald-200 font-semibold flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>ผ่านโครงการ</span>
                  </div>
                  <div className="text-base font-black text-white mt-0.5">
                    {previewImpact.before.passed} → {previewImpact.after.passed}
                  </div>
                  <div className="mt-0.5 bg-white/90 rounded-full px-1.5 py-0.2 inline-block">
                    {renderDelta(previewImpact.before.passed, previewImpact.after.passed)}
                  </div>
                </div>

                <div className="bg-white/10 rounded-xl p-2.5 border border-amber-400/30">
                  <div className="text-[10px] text-amber-200 font-semibold flex items-center justify-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    <span>รอพิจารณา/ดุลยพินิจ</span>
                  </div>
                  <div className="text-base font-black text-white mt-0.5">
                    {previewImpact.before.review} → {previewImpact.after.review}
                  </div>
                  <div className="mt-0.5 bg-white/90 rounded-full px-1.5 py-0.2 inline-block">
                    {renderDelta(previewImpact.before.review, previewImpact.after.review)}
                  </div>
                </div>

                <div className="bg-white/10 rounded-xl p-2.5 border border-rose-400/30">
                  <div className="text-[10px] text-rose-200 font-semibold flex items-center justify-center gap-1">
                    <XCircle className="w-3 h-3" />
                    <span>ไม่ผ่านเกณฑ์</span>
                  </div>
                  <div className="text-base font-black text-white mt-0.5">
                    {previewImpact.before.failed} → {previewImpact.after.failed}
                  </div>
                  <div className="mt-0.5 bg-white/90 rounded-full px-1.5 py-0.2 inline-block">
                    {renderDelta(previewImpact.before.failed, previewImpact.after.failed)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังบันทึกลง Google Sheets...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>บันทึกเกณฑ์เวลาและคำนวณผลใหม่</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
