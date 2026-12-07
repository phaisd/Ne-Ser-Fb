'use client';

import React from 'react';
import { Check, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { CertIssueLanguage } from '@/types';
import { CERT_BODY_PLACEHOLDERS } from '@/lib/certificates/certTemplateHelpers';
import { AVAILABLE_ICONS, type CertificateType } from './certRepoConstants';

interface CertTypeFormDrawerProps {
  editingId: string | null;
  formData: Partial<CertificateType>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<CertificateType>>>;
  showBodyTemplates: boolean;
  setShowBodyTemplates: (v: boolean) => void;
  isSubmitting: boolean;
  onAudienceChange: (audience: CertificateType['targetAudience']) => void;
  onAppendPlaceholder: (field: 'bodyTemplateTh' | 'bodyTemplateEn', token: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const CertTypeFormDrawer: React.FC<CertTypeFormDrawerProps> = ({
  editingId,
  formData,
  setFormData,
  showBodyTemplates,
  setShowBodyTemplates,
  isSubmitting,
  onAudienceChange,
  onAppendPlaceholder,
  onSubmit,
  onCancel,
}) => {
  return (
    <form
      onSubmit={onSubmit}
      className="p-5 border-b border-purple-200 bg-purple-50/40 shrink-0 space-y-4 max-h-[54vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between border-b border-purple-100 pb-2">
        <h3 className="text-sm font-bold text-purple-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-600" />
          {editingId ? 'แก้ไขข้อมูลประเภทหนังสือรับรอง' : 'เพิ่มประเภทหนังสือรับรองใหม่'}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded-lg hover:bg-slate-200/50 cursor-pointer"
        >
          ยกเลิก
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            รหัสเอกสาร (Code) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="เช่น TH-05, INT-04"
            value={formData.code || ''}
            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono font-bold"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            กลุ่มเป้าหมาย (Audience)
          </label>
          <select
            value={formData.targetAudience || 'THAI'}
            onChange={(e) =>
              onAudienceChange(e.target.value as CertificateType['targetAudience'])
            }
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
          >
            <option value="THAI">นิสิตไทย (THAI)</option>
            <option value="INTERNATIONAL">นิสิตต่างชาติ (INTERNATIONAL)</option>
            <option value="STAFF">อาจารย์/บุคลากร (STAFF)</option>
            <option value="CANDIDATE">ผู้ผ่านคัดเลือก (CANDIDATE)</option>
            <option value="ALL">ทุกคน (ALL)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            ภาษาของหนังสือที่ออกได้ <span className="text-red-500">*</span>
          </label>
          <select
            value={formData.issueLanguage || 'TH'}
            onChange={(e) =>
              setFormData({ ...formData, issueLanguage: e.target.value as CertIssueLanguage })
            }
            className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-indigo-50/40 font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="TH">🇹🇭 เฉพาะภาษาไทย (TH)</option>
            <option value="EN">🌐 เฉพาะภาษาอังกฤษ (EN)</option>
            <option value="BOTH">🇹🇭🌐 ออกได้ทั้ง 2 ภาษา (BOTH)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">หมวดหมู่ (Category)</label>
          <input
            type="text"
            placeholder="ACADEMIC, VISA, BANK, DORM"
            value={formData.category || ''}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">
            ชื่อหนังสือรับรอง ภาษาไทย (Name TH) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="เช่น หนังสือรับรองสถานภาพความเป็นนิสิต"
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">
            ชื่อหนังสือรับรอง ภาษาอังกฤษ (Name EN)
          </label>
          <input
            type="text"
            placeholder="e.g., Student Status Certificate (Bonafide)"
            value={formData.nameEn || ''}
            onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">ป้ายกำกับ (Badge)</label>
          <input
            type="text"
            placeholder="เช่น นิสิตไทย, International"
            value={formData.badge || ''}
            onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">ไอคอน (Icon)</label>
          <select
            value={formData.iconName || 'FileText'}
            onChange={(e) => setFormData({ ...formData, iconName: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          >
            {AVAILABLE_ICONS.map((ic) => (
              <option key={ic.name} value={ic.name}>
                {ic.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            แบบฟอร์มพิมพ์ภาษาไทย (Template TH)
          </label>
          <select
            value={formData.templateTypeTh || 'THAI_STANDARD'}
            onChange={(e) => setFormData({ ...formData, templateTypeTh: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          >
            <option value="THAI_STANDARD">หนังสือรับรองมาตรฐานไทย (THAI_STANDARD)</option>
            <option value="BANK_LETTER">หนังสือขอความอนุเคราะห์ธนาคาร (BANK_LETTER)</option>
            <option value="INTERNAL_MEMO">บันทึกข้อความราชการ (INTERNAL_MEMO)</option>
            <option value="STAFF_CERT">หนังสือรับรองบุคลากร (STAFF_CERT)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            แบบฟอร์มพิมพ์ภาษาอังกฤษ (Template EN)
          </label>
          <select
            value={formData.templateTypeEn || 'ENG_CERT'}
            onChange={(e) => setFormData({ ...formData, templateTypeEn: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          >
            <option value="ENG_CERT">TO WHOM IT MAY CONCERN (ENG_CERT)</option>
            <option value="STAFF_CERT">Staff Certificate (STAFF_CERT)</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">
            คำอธิบายภาษาไทย (Description TH)
          </label>
          <textarea
            rows={2}
            placeholder="คำอธิบายสั้นๆ สำหรับแสดงบนการ์ด..."
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">
            คำอธิบายภาษาอังกฤษ (Description EN)
          </label>
          <textarea
            rows={2}
            placeholder="Short English description shown on cards and English QR..."
            value={formData.descriptionEn || ''}
            onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        {/* Advanced: Custom Letter Body Templates (TH / EN) */}
        <div className="md:col-span-4">
          <button
            type="button"
            onClick={() => setShowBodyTemplates(!showBodyTemplates)}
            className="w-full px-3 py-2 rounded-xl border border-purple-200 bg-white hover:bg-purple-50/70 text-purple-900 font-bold flex items-center justify-between cursor-pointer transition"
          >
            <span>
              📝 ข้อความเนื้อหาจดหมายต้นฉบับ (bodyTemplateTh / bodyTemplateEn — ไม่บังคับ, แก้ไขผ่าน
              CSV ได้)
            </span>
            {showBodyTemplates ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showBodyTemplates && (
            <div className="mt-2 p-3.5 rounded-2xl border border-purple-200 bg-white space-y-3">
              <div className="text-[11px] text-slate-500">
                ตัวแปรที่ระบบแทนค่าให้อัตโนมัติตอนพิมพ์ (คลิกเพื่อแทรกในช่องภาษาไทย
                หรือคัดลอกไปใช้ใน CSV):
              </div>
              <div className="flex flex-wrap gap-1">
                {CERT_BODY_PLACEHOLDERS.map((ph) => (
                  <button
                    key={ph.key}
                    type="button"
                    onClick={() => onAppendPlaceholder('bodyTemplateTh', ph.key)}
                    className="px-2 py-0.5 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-mono text-[10px] cursor-pointer"
                    title={`แทรก ${ph.label}`}
                  >
                    {ph.key}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-blue-900 mb-1">
                    🇹🇭 ข้อความเนื้อหาต้นฉบับ (ภาษาไทย)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="เว้นว่างไว้เพื่อใช้ข้อความมาตรฐานของระบบ หรือพิมพ์ข้อความกำหนดเอง เช่น โดยหนังสือนี้ขอรับรองว่า {{fullName}} รหัสนิสิต {{studentCode}} ..."
                    value={formData.bodyTemplateTh || ''}
                    onChange={(e) => setFormData({ ...formData, bodyTemplateTh: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-bold text-indigo-900 mb-1">
                    🌐 ข้อความเนื้อหาต้นฉบับ (ภาษาอังกฤษ)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Leave blank to use default English template, or enter custom text e.g. This is to certify that {{fullName}}, Passport No. {{passportNo}}..."
                    value={formData.bodyTemplateEn || ''}
                    onChange={(e) => setFormData({ ...formData, bodyTemplateEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">
            รหัสเทมเพลตอ้างอิง (Template Code)
          </label>
          <input
            type="text"
            placeholder="THAI_BONAFIDE, INT_VISA_EXT"
            value={formData.templateType || ''}
            onChange={(e) => setFormData({ ...formData, templateType: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono"
          />
        </div>

        <div className="md:col-span-2 flex flex-col justify-end">
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition">
            <input
              type="checkbox"
              checked={formData.isActive !== false}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
            />
            <span className="font-semibold text-slate-800">
              เปิดให้นิสิต/บุคลากรยื่นคำร้องประเภทนี้
            </span>
          </label>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-purple-100">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium transition cursor-pointer text-xs"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition cursor-pointer text-xs flex items-center gap-1.5 shadow-sm disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>{isSubmitting ? 'กำลังบันทึก...' : 'บันทึกประเภทหนังสือรับรอง'}</span>
        </button>
      </div>
    </form>
  );
};
