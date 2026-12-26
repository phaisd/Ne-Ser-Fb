'use client';

import React, { useEffect, useState } from 'react';
import { X, Clock, Phone, Loader2, ShieldCheck } from 'lucide-react';

interface AdvisorOfficeHoursModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialOfficeHours: string;
  initialContactNote: string;
  initialShowPhone: boolean;
  instructorId?: string;
  onSaved: (updated: {
    advisorOfficeHours: string;
    advisorContactNote: string;
    showPhoneToAdvisees: boolean;
  }) => void;
}

export function AdvisorOfficeHoursModal({
  isOpen,
  onClose,
  initialOfficeHours,
  initialContactNote,
  initialShowPhone,
  instructorId,
  onSaved,
}: AdvisorOfficeHoursModalProps) {
  const [officeHours, setOfficeHours] = useState(initialOfficeHours);
  const [contactNote, setContactNote] = useState(initialContactNote);
  const [showPhone, setShowPhone] = useState(initialShowPhone);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setOfficeHours(initialOfficeHours || '');
    setContactNote(initialContactNote || '');
    setShowPhone(Boolean(initialShowPhone));
  }, [isOpen, initialOfficeHours, initialContactNote, initialShowPhone]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/advisors/my-advisees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructorId,
          advisorOfficeHours: officeHours,
          advisorContactNote: contactNote,
          showPhoneToAdvisees: showPhone,
        }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        onSaved(data.data);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-600" />
              ตั้งค่าเวลาให้คำปรึกษาและช่องทางติดต่อ
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ข้อมูลนี้จะแสดงให้นิสิตในความดูแลเห็นในหน้าโปรไฟล์นิสิต (/students/profile)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              วัน-เวลาและสถานที่ที่สะดวกให้นิสิตเข้าพบ (Office Hours)
            </label>
            <input
              type="text"
              value={officeHours}
              onChange={(e) => setOfficeHours(e.target.value)}
              placeholder="เช่น อังคาร–พฤหัสบดี 13:00–15:30 น. ห้องพักอาจารย์คณะพุทธศาสตร์"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              ช่องทางติดต่อเสริม (เช่น ลิงก์กลุ่ม LINE รุ่น, ห้องพัก, นัดล่วงหน้าทางอีเมล)
            </label>
            <textarea
              rows={2}
              value={contactNote}
              onChange={(e) => setContactNote(e.target.value)}
              placeholder="เช่น แจ้งนัดหมายล่วงหน้าผ่านอีเมลหรือกลุ่ม LINE สาขา"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={showPhone}
              onChange={(e) => setShowPhone(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-orange-600"
            />
            <div>
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                อนุญาตให้แสดงเบอร์โทรศัพท์ส่วนตัวต่อนิสิตในความดูแล
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ค่าเริ่มต้นคือซ่อนเบอร์โทรไว้เพื่อความเป็นส่วนตัว (แสดงเฉพาะชื่อ อีเมล และ Office Hours)
              </div>
            </div>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึกการตั้งค่า
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
