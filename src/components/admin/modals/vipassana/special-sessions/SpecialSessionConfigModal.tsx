'use client';

import React, { useState, useEffect } from 'react';
import { X, Save, Calendar, Clock, MapPin, Mic, CreditCard, Trash2, Sparkles } from 'lucide-react';
import type { SpecialSessionConfig, SpecialSessionType } from '@/types/event';
import { SPECIAL_SESSION_TYPE_META, SPEAKER_LABEL_PRESETS } from '../specialSessionsHelpers';

interface SpecialSessionConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSession: SpecialSessionConfig | null;
  isNew: boolean;
  canDelete: boolean;
  isSaving: boolean;
  onSave: (session: SpecialSessionConfig) => void;
  onDelete?: (sessionId: string) => void;
}

export const SpecialSessionConfigModal: React.FC<SpecialSessionConfigModalProps> = ({
  isOpen,
  onClose,
  initialSession,
  isNew,
  canDelete,
  isSaving,
  onSave,
  onDelete,
}) => {
  const [form, setForm] = useState<SpecialSessionConfig | null>(initialSession);

  useEffect(() => {
    if (isOpen && initialSession) {
      setForm({ ...initialSession });
    }
  }, [isOpen, initialSession]);

  if (!isOpen || !form) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSave({
      ...form,
      title: form.title.trim(),
      speaker: (form.speaker || '').trim(),
      speakerLabel: (form.speakerLabel || '').trim(),
      printHeading: (form.printHeading || '').trim(),
      printSubtitle: (form.printSubtitle || '').trim(),
      timeRange: (form.timeRange || '').trim(),
      location: (form.location || '').trim(),
      notes: (form.notes || '').trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl border border-white/15">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                {isNew ? 'เพิ่มกิจกรรมพิเศษ / บรรยายพิเศษ' : 'แก้ไขข้อมูลกิจกรรมพิเศษ'}
              </h3>
              <p className="text-[11px] text-purple-200/90">
                ปรับเปลี่ยนชื่อหัวข้อ วิทยากร วันที่ เวลา และสถานที่ได้ตลอดเวลา
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* Type selector */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 block">ประเภทกิจกรรม:</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(SPECIAL_SESSION_TYPE_META) as SpecialSessionType[]).map((t) => {
                const meta = SPECIAL_SESSION_TYPE_META[t];
                const isSelected = form.type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              type: t,
                              trackBadgePickup: t === 'OPENING' ? true : prev.trackBadgePickup,
                            }
                          : prev
                      )
                    }
                    className={`px-3 py-2 rounded-xl border text-left font-bold transition cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-purple-50 border-purple-500 text-purple-950 ring-2 ring-purple-200'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-base">{meta.icon}</span>
                    <span className="truncate">{meta.labelTh}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              ชื่อกิจกรรม / หัวข้อการบรรยายพิเศษ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="เช่น การบรรยายพิเศษโดยอธิการบดี / พิธีเปิดโครงการปฏิบัติวิปัสสนากัมมัฏฐาน"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
            />
          </div>

          {/* Speaker / Executive */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-indigo-600" />
              <span>ผู้บริหาร / วิทยากร / ประธานในพิธี (ไม่บังคับ):</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={form.speakerLabel || ''}
                onChange={(e) => setForm({ ...form, speakerLabel: e.target.value })}
                placeholder="คำนำหน้า เช่น ประธานในพิธี"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
              />
              <input
                type="text"
                value={form.speaker || ''}
                onChange={(e) => setForm({ ...form, speaker: e.target.value })}
                placeholder="เช่น พระพรหมวัชรธีราจารย์ อธิการบดี มจร"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
              />
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {SPEAKER_LABEL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setForm({ ...form, speakerLabel: preset })}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border transition cursor-pointer ${
                    (form.speakerLabel || 'วิทยากร / ผู้บริหาร') === preset
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-slate-50 hover:bg-purple-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Official A4 Project Subtitle */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              ข้อความชื่อโครงการบนหัวเอกสาร A4 (ไม่บังคับ — กด Enter เพื่อตัดบรรทัดแบบราชการได้):
            </label>
            <textarea
              rows={2}
              value={form.printSubtitle || ''}
              onChange={(e) => setForm({ ...form, printSubtitle: e.target.value })}
              placeholder="เว้นว่างไว้เพื่อใช้ชื่อโครงการอัตโนมัติ (ระบบจัดตัดบรรทัดแบบราชการให้อัตโนมัติ) หรือพิมพ์/กด Enter เพื่อกำหนดบรรทัดเอง"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 leading-relaxed focus:ring-2 focus:ring-purple-500 outline-none resize-y"
            />
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>วันที่จัดกิจกรรม <span className="text-rose-500">*</span></span>
              </label>
              <input
                type="date"
                required
                value={form.date || ''}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-purple-600" />
                <span>ช่วงเวลา:</span>
              </label>
              <input
                type="text"
                value={form.timeRange || ''}
                onChange={(e) => setForm({ ...form, timeRange: e.target.value })}
                placeholder="เช่น 08.00 - 11.00 น. หรือ 13.30 - 15.30 น."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
              />
            </div>
          </div>

          {/* Location */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-500" />
              <span>สถานที่จัดกิจกรรม:</span>
            </label>
            <input
              type="text"
              value={form.location || ''}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="เช่น หอประชุม มวก. ๔๘ พรรษา หรือ อาคารวิปัสสนาธุระ มจร"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
            />
          </div>

          {/* Track badge pickup toggle */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.trackBadgePickup)}
              onChange={(e) => setForm({ ...form, trackBadgePickup: e.target.checked })}
              className="mt-0.5 w-4 h-4 rounded accent-amber-600 cursor-pointer"
            />
            <div className="space-y-0.5">
              <div className="font-bold text-amber-950 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-amber-700" />
                <span>เปิดช่องตรวจเช็ค &quot;รับบัตรคล้องคอ / รายงานตัว&quot; ด้วย</span>
              </div>
              <p className="text-[11px] text-amber-800/90">
                เหมาะสำหรับวันแรก (พิธีเปิดโครงการฯ) เพื่อแยกตรวจว่านิสิตมารับป้ายชื่อแล้วหรือยัง พร้อมช่องลงชื่อรับบัตรในแบบฟอร์ม A4
              </p>
            </div>
          </label>

          {/* Notes */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">หมายเหตุ (ไม่บังคับ):</label>
            <input
              type="text"
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="รายละเอียดเพิ่มเติมสำหรับเจ้าหน้าที่หน้างาน..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 focus:ring-2 focus:ring-purple-500 outline-none"
            />
          </div>

          {/* Footer actions inside form */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            <div>
              {!isNew && canDelete && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(form.id)}
                  disabled={isSaving}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบกิจกรรมนี้</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving || !form.title.trim()}
                className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:bg-slate-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกกิจกรรมพิเศษ'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
