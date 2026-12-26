'use client';

import React, { useEffect, useState } from 'react';
import { X, Loader2, Lock, Eye, Shield, Users, AlertTriangle, MapPin, ImagePlus, Trash2 } from 'lucide-react';
import type {
  AdviseeOverviewItem,
  AdvisingCaseStatus,
  AdvisingCategory,
  AdvisingChannel,
  AdvisingLogEntry,
  AdvisingVisibility,
} from '@/types';
import { ADVISING_CATEGORY_LABELS } from './AdviseeDetailDrawer';

interface AdvisingLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingLog: AdvisingLogEntry | null;
  targetAdvisees: AdviseeOverviewItem[]; // 1 = individual, >1 = group advising
  allAdvisees: AdviseeOverviewItem[];
  onSaved: (message: string) => void;
}

export function AdvisingLogModal({
  isOpen,
  onClose,
  editingLog,
  targetAdvisees,
  allAdvisees,
  onSaved,
}: AdvisingLogModalProps) {
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [academicYear, setAcademicYear] = useState('2569');
  const [semester, setSemester] = useState(1);
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [channel, setChannel] = useState<AdvisingChannel>('IN_PERSON');
  const [category, setCategory] = useState<AdvisingCategory>('ACADEMIC');
  const [topic, setTopic] = useState('');
  const [summary, setSummary] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [status, setStatus] = useState<AdvisingCaseStatus>('RESOLVED');
  const [visibility, setVisibility] = useState<AdvisingVisibility>('SHARED_WITH_STUDENT');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);

    if (editingLog) {
      setSelectedCodes([editingLog.studentCode]);
      setAcademicYear(editingLog.academicYear || '2569');
      setSemester(editingLog.semester || 1);
      setSessionDate(editingLog.sessionDate || new Date().toISOString().slice(0, 10));
      setChannel(editingLog.channel || 'IN_PERSON');
      setCategory(editingLog.category || 'ACADEMIC');
      setTopic(editingLog.topic || '');
      setSummary(editingLog.summary || '');
      setActionPlan(editingLog.actionPlan || '');
      setNextFollowUpDate(editingLog.nextFollowUpDate || '');
      setStatus(editingLog.status || 'RESOLVED');
      setVisibility(editingLog.visibility || 'SHARED_WITH_STUDENT');
      setMeetingLocation(editingLog.meetingLocation || '');
      setPhotoUrls(editingLog.photoUrls || []);
    } else {
      const codes = targetAdvisees.map((a) => a.student.studentCode);
      setSelectedCodes(codes);
      setAcademicYear('2569');
      setSemester(1);
      setSessionDate(new Date().toISOString().slice(0, 10));
      setChannel(codes.length > 1 ? 'GROUP_MEETING' : 'IN_PERSON');
      const firstWarn = targetAdvisees[0]?.warnings[0];
      if (firstWarn?.code.startsWith('VISA') || firstWarn?.code.startsWith('PASSPORT')) {
        setCategory('VISA_DOCUMENT');
      } else {
        setCategory('ACADEMIC');
      }
      setTopic(
        codes.length > 1
          ? 'ประชุมพบปะอาจารย์ที่ปรึกษาประจำภาคการศึกษา'
          : firstWarn
          ? `ติดตามประเด็น: ${firstWarn.title}`
          : ''
      );
      setSummary('');
      setActionPlan('');
      setNextFollowUpDate('');
      setStatus(firstWarn ? 'FOLLOW_UP' : 'RESOLVED');
      setVisibility('SHARED_WITH_STUDENT');
      setMeetingLocation('');
      setPhotoUrls([]);
    }
  }, [isOpen, editingLog, targetAdvisees]);

  if (!isOpen) return null;

  const toggleStudentCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, Math.max(0, 4 - photoUrls.length))) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('scope', 'advising');
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (res.ok && data.success && data.url) {
          uploaded.push(data.url);
        } else {
          setError(data.error || 'อัปโหลดภาพถ่ายไม่สำเร็จ');
        }
      }
      if (uploaded.length > 0) {
        setPhotoUrls((prev) => [...prev, ...uploaded].slice(0, 4));
      }
    } catch {
      setError('ไม่สามารถอัปโหลดภาพถ่ายได้');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedCodes.length === 0) {
      setError('กรุณาเลือกนิสิตอย่างน้อย 1 รูป/คน');
      return;
    }
    if (!topic.trim() || !summary.trim()) {
      setError('กรุณากรอกหัวข้อและสรุปผลการให้คำปรึกษา');
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(editingLog?.id);
      const payload = isEdit
        ? {
            id: editingLog!.id,
            academicYear,
            semester,
            sessionDate,
            channel,
            category,
            topic: topic.trim(),
            summary: summary.trim(),
            actionPlan: actionPlan.trim() || undefined,
            nextFollowUpDate: nextFollowUpDate || undefined,
            status,
            visibility,
            meetingLocation: meetingLocation.trim() || undefined,
            photoUrls: photoUrls.length > 0 ? photoUrls : undefined,
          }
        : {
            studentCodes: selectedCodes,
            academicYear,
            semester,
            sessionDate,
            channel,
            category,
            topic: topic.trim(),
            summary: summary.trim(),
            actionPlan: actionPlan.trim() || undefined,
            nextFollowUpDate: nextFollowUpDate || undefined,
            status,
            visibility,
            meetingLocation: meetingLocation.trim() || undefined,
            photoUrls: photoUrls.length > 0 ? photoUrls : undefined,
            triggeredByWarning:
              selectedCodes.length === 1 && targetAdvisees[0]?.warnings.length
                ? targetAdvisees[0].warnings.map((w) => w.code)
                : undefined,
          };

      const res = await fetch('/api/advisors/logs', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'ไม่สามารถบันทึกข้อมูลได้');
        return;
      }
      onSaved(data.message || 'บันทึกการให้คำปรึกษาเรียบร้อยแล้ว');
      onClose();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              {editingLog
                ? 'แก้ไขบันทึกการให้คำปรึกษา'
                : selectedCodes.length > 1
                ? `บันทึกการให้คำปรึกษาแบบกลุ่ม (${selectedCodes.length} รูป/คน)`
                : 'บันทึกการให้คำปรึกษานิสิต'}
            </h3>
            <p className="text-xs text-slate-500">
              ข้อมูลนี้จะถูกนำไปสรุปในรายงานการปฏิบัติหน้าที่อาจารย์ที่ปรึกษาและประกันคุณภาพ (QA)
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Student Selection (when creating new) */}
          {!editingLog && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-orange-500" />
                  นิสิตที่เข้าพบ ({selectedCodes.length} / {allAdvisees.length} รูป/คน)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCodes(allAdvisees.map((a) => a.student.studentCode))}
                    className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
                  >
                    เลือกทั้งหมด (ประชุมกลุ่ม)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCodes([])}
                    className="text-[11px] font-semibold text-slate-500 hover:underline cursor-pointer"
                  >
                    ล้าง
                  </button>
                </div>
              </div>
              <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {allAdvisees.map((adv) => {
                  const code = adv.student.studentCode;
                  const checked = selectedCodes.includes(code);
                  const name =
                    adv.student.fullName || `${adv.student.firstName} ${adv.student.lastName}`;
                  return (
                    <label
                      key={code}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer ${
                        checked
                          ? 'bg-orange-50 border-orange-300 text-orange-950 font-bold'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudentCode(code)}
                        className="rounded border-slate-300 text-orange-600"
                      />
                      <span className="truncate">
                        <span className="font-mono text-[10px] mr-1">{code}</span>
                        {name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">ปีการศึกษา</label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ภาคเรียน</label>
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value={1}>ภาคเรียนที่ 1</option>
                <option value={2}>ภาคเรียนที่ 2</option>
                <option value={3}>ภาคฤดูร้อน</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">วันที่ให้คำปรึกษา</label>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ช่องทาง</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as AdvisingChannel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="IN_PERSON">เข้าพบโดยตรง</option>
                <option value="GROUP_MEETING">ประชุมกลุ่มที่ปรึกษา</option>
                <option value="ONLINE">ออนไลน์ (Zoom/Meet)</option>
                <option value="LINE">แชท LINE</option>
                <option value="PHONE">โทรศัพท์</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">ประเภทเรื่องที่ปรึกษา</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AdvisingCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                {Object.entries(ADVISING_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">สถานะการติดตาม</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdvisingCaseStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="RESOLVED">ดำเนินการเรียบร้อยแล้ว (ปิดเคส)</option>
                <option value="FOLLOW_UP">ต้องนัดติดตามผลต่อ</option>
                <option value="OPEN">เปิดเคสไว้</option>
                <option value="REFERRED">ส่งต่อคณะ / ฝ่ายกิจการนิสิต</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">หัวข้อการให้คำปรึกษา *</label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="เช่น วางแผนการลงทะเบียน, ติดตามการขาดเรียน, แนะนำการต่อวีซ่า"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              สรุปประเด็นและคำแนะนำที่ให้ *
            </label>
            <textarea
              rows={3}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="บันทึกรายละเอียดปัญหาและแนวทางที่อาจารย์ได้ให้คำปรึกษา..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">แนวทางแก้ไข / สิ่งที่ต้องทำต่อ</label>
              <input
                type="text"
                value={actionPlan}
                onChange={(e) => setActionPlan(e.target.value)}
                placeholder="เช่น ให้นิสิตยื่นคำร้องต่อวีซ่าภายในสัปดาห์นี้"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">วันนัดติดตามผลครั้งถัดไป</label>
              <input
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          {/* Location & Activity Photos (for Official A4 Group / Individual Report) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                สถานที่พบปะ / ห้องประชุม (แสดงในแบบฟอร์ม A4)
              </label>
              <input
                type="text"
                value={meetingLocation}
                onChange={(e) => setMeetingLocation(e.target.value)}
                placeholder="เช่น ห้องเรียน B204 อาคารเรียนรวม หรือ Zoom Meeting"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700 flex items-center gap-1">
                  <ImagePlus className="w-3.5 h-3.5 text-orange-600" />
                  แนบภาพถ่ายกิจกรรม / การให้คำปรึกษา (สูงสุด 4 รูป สำหรับเอกสาร A4 ประกันคุณภาพ)
                </label>
                {photoUrls.length < 4 && (
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-orange-700 font-bold text-[11px] hover:bg-orange-50 cursor-pointer">
                    {uploadingPhoto ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3 h-3" />
                    )}
                    <span>{uploadingPhoto ? 'กำลังอัปโหลด...' : 'เพิ่มรูปภาพ'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      disabled={uploadingPhoto}
                      onChange={handleUploadPhoto}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              {photoUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {photoUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white aspect-video"
                    >
                      <img
                        src={url}
                        alt={`ภาพกิจกรรม ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-1 rounded-full bg-rose-600/90 text-white opacity-90 hover:opacity-100 cursor-pointer"
                        title="ลบรูป"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* PDPA Visibility */}
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700">ระดับความเป็นส่วนตัวของบันทึก (PDPA)</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'SHARED_WITH_STUDENT' as const,
                    icon: Eye,
                    label: 'แชร์ให้นิสิตดูได้',
                    desc: 'นิสิตเห็นคำแนะนำในหน้าโปรไฟล์',
                  },
                  {
                    id: 'ADVISOR_ONLY' as const,
                    icon: Lock,
                    label: 'ลับเฉพาะอาจารย์',
                    desc: 'ซ่อนจากนิสิตและเจ้าหน้าที่ (เคสอ่อนไหว)',
                  },
                  {
                    id: 'FACULTY_ADMIN' as const,
                    icon: Shield,
                    label: 'ประสานงานคณะ',
                    desc: 'เจ้าหน้าที่/ผู้บริหารเห็นเพื่อช่วยประสานต่อ',
                  },
                ] as const
              ).map(({ id, icon: Icon, label, desc }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVisibility(id)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    visibility === id
                      ? 'border-orange-500 bg-orange-50/70'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-orange-600" />
                    {label}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึกข้อมูล
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
