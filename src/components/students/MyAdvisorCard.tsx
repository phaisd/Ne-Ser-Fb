'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  UserCheck,
  Mail,
  Phone,
  Clock,
  MessageSquare,
  AlertTriangle,
  AlertCircle,
  Repeat,
  GraduationCap,
  FileText,
  CalendarPlus,
  Send,
  X,
  CheckCircle2,
  Loader2,
  MapPin,
} from 'lucide-react';
import type {
  AdvisingAppointmentRequest,
  AdvisingCategory,
  EarlyWarningFlag,
  StudentAdvisorSummary,
} from '@/types';
import { ADVISOR_MODE_META, ADVISOR_ROLE_LABELS, formatThaiBuddhistDate } from '@/lib/advisor';

interface SharedAdvisingLog {
  id: string;
  sessionDate: string;
  academicYear: string;
  semester: number;
  advisorNameSnapshot: string;
  category: string;
  topic: string;
  summary: string;
  actionPlan?: string;
  nextFollowUpDate?: string;
  status: string;
}

const APPT_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  PENDING: { label: 'รออาจารย์ยืนยัน', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  CONFIRMED: { label: 'ยืนยันนัดหมายแล้ว', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RESCHEDULED: { label: 'ขอเลื่อนวัน-เวลา', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  COMPLETED: { label: 'เข้าพบเรียบร้อยแล้ว', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  CANCELLED: { label: 'ยกเลิกแล้ว', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

interface MyAdvisorCardProps {
  studentCode?: string;
}

export function MyAdvisorCard({ studentCode }: MyAdvisorCardProps) {
  const [summary, setSummary] = useState<StudentAdvisorSummary | null>(null);
  const [sharedLogs, setSharedLogs] = useState<SharedAdvisingLog[]>([]);
  const [warnings, setWarnings] = useState<EarlyWarningFlag[]>([]);
  const [appointments, setAppointments] = useState<AdvisingAppointmentRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Appointment Request Form State
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [selectedAdvisorId, setSelectedAdvisorId] = useState('');
  const [preferredDate, setPreferredDate] = useState(new Date().toISOString().slice(0, 10));
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('13:00 - 14:00 น.');
  const [channel, setChannel] = useState<'IN_PERSON' | 'ONLINE'>('IN_PERSON');
  const [category, setCategory] = useState<AdvisingCategory>('ACADEMIC');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAdvisorInfo = useCallback(() => {
    if (!studentCode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      fetch(`/api/advisors/student-advisor?studentCode=${encodeURIComponent(studentCode)}`).then((r) => r.json()),
      fetch(`/api/advisors/appointments?studentCode=${encodeURIComponent(studentCode)}`).then((r) => r.json()).catch(() => null),
    ])
      .then(([advData, apptData]) => {
        if (advData?.success) {
          setSummary(advData.data || null);
          setSharedLogs(Array.isArray(advData.sharedLogs) ? advData.sharedLogs : []);
          setWarnings(Array.isArray(advData.warnings) ? advData.warnings : []);
          if (advData.data?.advisors?.[0]?.advisorId) {
            setSelectedAdvisorId((prev) => prev || advData.data.advisors[0].advisorId);
          }
        }
        if (apptData?.success && Array.isArray(apptData.data)) {
          setAppointments(apptData.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studentCode]);

  useEffect(() => {
    loadAdvisorInfo();
  }, [loadAdvisorInfo]);

  const handleSubmitAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingFeedback(null);
    if (!selectedAdvisorId || !preferredDate || !message.trim()) {
      setBookingFeedback({ type: 'err', text: 'กรุณากรอกข้อมูลวันที่และเรื่องที่ต้องการปรึกษาให้ครบถ้วน' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/advisors/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentCode,
          advisorId: selectedAdvisorId,
          preferredDate,
          preferredTimeSlot,
          channel,
          category,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBookingFeedback({ type: 'err', text: data.error || 'ไม่สามารถส่งคำขอนัดหมายได้' });
        return;
      }
      setBookingFeedback({ type: 'ok', text: data.message || 'ส่งคำขอนัดหมายเรียบร้อยแล้ว' });
      setMessage('');
      setShowBookingForm(false);
      loadAdvisorInfo();
    } catch {
      setBookingFeedback({ type: 'err', text: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAppointment = async (id: string) => {
    const res = await fetch('/api/advisors/appointments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'CANCELLED' }),
    });
    const data = await res.json();
    if (data.success) {
      loadAdvisorInfo();
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs text-xs text-slate-400">
        กำลังโหลดข้อมูลอาจารย์ที่ปรึกษา...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
          <UserCheck className="w-4 h-4 text-teal-600" />
          <span>อาจารย์ที่ปรึกษาของฉัน (My Academic Advisor)</span>
        </div>
        <div className="flex items-center gap-2">
          {summary?.isAssigned && (
            <button
              type="button"
              onClick={() => {
                setShowBookingForm((v) => !v);
                setBookingFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{showBookingForm ? 'ซ่อนแบบฟอร์ม' : 'ขอนัดเข้าพบอาจารย์'}</span>
            </button>
          )}
        </div>
      </div>

      {bookingFeedback && (
        <div
          className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-between border ${
            bookingFeedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {bookingFeedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            {bookingFeedback.text}
          </span>
          <button type="button" onClick={() => setBookingFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Personal early warning alerts for the student */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w, idx) => (
            <div
              key={`${w.code}-${idx}`}
              className={`p-3 rounded-2xl border text-xs flex items-start justify-between gap-3 ${
                w.severity === 'CRITICAL'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2">
                {w.severity === 'CRITICAL' ? (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">{w.title}</div>
                  <div className="text-[11px] opacity-90">{w.detail}</div>
                </div>
              </div>
              {(w.code.startsWith('VISA') || w.code.startsWith('PASSPORT')) && (
                <Link
                  href="/certificates"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold text-[11px] hover:bg-rose-50"
                >
                  <FileText className="w-3 h-3" /> ขอหนังสือรับรอง
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Appointment Request Form (Collapsible) */}
      {showBookingForm && summary?.isAssigned && (
        <form
          onSubmit={handleSubmitAppointment}
          className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-3 text-xs"
        >
          <div className="font-extrabold text-teal-900 flex items-center gap-1.5">
            <CalendarPlus className="w-4 h-4 text-teal-600" />
            ส่งคำขอนัดหมายเข้าพบอาจารย์ที่ปรึกษา
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">เลือกอาจารย์ที่ปรึกษา</label>
              <select
                value={selectedAdvisorId}
                onChange={(e) => setSelectedAdvisorId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                {summary.advisors.map((adv) => (
                  <option key={adv.advisorId} value={adv.advisorId}>
                    {adv.name} ({ADVISOR_ROLE_LABELS[adv.roleType]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ประเภทเรื่องที่ต้องการปรึกษา</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AdvisingCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="ACADEMIC">การเรียน / เกรด / เวลาเรียน</option>
                <option value="REGISTRATION">ลงทะเบียน / เพิ่ม-ถอน / เทียบโอน</option>
                <option value="VISA_DOCUMENT">วีซ่า / พาสปอร์ต / หนังสือรับรอง</option>
                <option value="ACTIVITY_VIPASSANA">กิจกรรม / วิปัสสนาภาวนา</option>
                <option value="THESIS">วิทยานิพนธ์ / สารนิพนธ์</option>
                <option value="PERSONAL_WELFARE">ส่วนตัว / สุขภาพ / ทุนการศึกษา</option>
                <option value="OTHER">เรื่องอื่น ๆ</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">วันที่ต้องการเข้าพบ</label>
              <input
                type="date"
                required
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ช่วงเวลาที่สะดวก</label>
              <input
                type="text"
                required
                value={preferredTimeSlot}
                onChange={(e) => setPreferredTimeSlot(e.target.value)}
                placeholder="เช่น 13:00 - 14:00 น."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'IN_PERSON' as const, label: 'เข้าพบโดยตรงที่คณะ' },
                { id: 'ONLINE' as const, label: 'ปรึกษาออนไลน์ (Zoom/Meet)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChannel(opt.id)}
                className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                  channel === opt.id
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">รายละเอียดเรื่องที่ต้องการปรึกษา *</label>
            <textarea
              rows={2}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="ระบุประเด็นสั้น ๆ เพื่อให้อาจารย์เตรียมข้อมูลและคำแนะนำไว้ล่วงหน้า..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBookingForm(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              ส่งคำขอนัดหมาย
            </button>
          </div>
        </form>
      )}

      {/* Advisor Contact Cards */}
      {summary?.isAssigned ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {summary.advisors.map((adv, idx) => {
            const modeMeta = ADVISOR_MODE_META[adv.mode];
            return (
              <div
                key={`${adv.advisorId}-${idx}`}
                className="p-4 rounded-2xl bg-gradient-to-br from-teal-50/70 to-slate-50 border border-teal-200/70 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-600 text-white">
                    {ADVISOR_ROLE_LABELS[adv.roleType]}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${modeMeta.badgeClass}`}
                  >
                    {adv.mode === 'FIXED_YEAR' ? (
                      <Repeat className="w-2.5 h-2.5" />
                    ) : adv.mode === 'COHORT_UNTIL_GRAD' ? (
                      <GraduationCap className="w-2.5 h-2.5" />
                    ) : (
                      <UserCheck className="w-2.5 h-2.5" />
                    )}
                    {modeMeta.shortLabel}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-extrabold text-slate-900">{adv.name}</div>
                  {adv.ecclesiasticalTitle && (
                    <div className="text-[11px] text-slate-500">{adv.ecclesiasticalTitle}</div>
                  )}
                  <div className="text-[11px] text-slate-500">
                    {adv.department || 'คณะพุทธศาสตร์'}
                  </div>
                </div>

                <div className="pt-2 border-t border-teal-200/50 space-y-1 text-[11px] text-slate-700">
                  {adv.email && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <a href={`mailto:${adv.email}`} className="hover:underline truncate">
                        {adv.email}
                      </a>
                    </div>
                  )}
                  {adv.phoneNumber && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>{adv.phoneNumber}</span>
                    </div>
                  )}
                  {adv.advisorOfficeHours && (
                    <div className="flex items-start gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>เวลาให้คำปรึกษา:</strong> {adv.advisorOfficeHours}
                      </span>
                    </div>
                  )}
                  {adv.advisorContactNote && (
                    <div className="text-slate-600 bg-white/80 p-2 rounded-xl border border-teal-100 mt-1">
                      {adv.advisorContactNote}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
          ยังไม่ได้รับการกำหนดอาจารย์ที่ปรึกษาในระบบ หากต้องการสอบถามกรุณาติดต่อสำนักงานคณบดีคณะพุทธศาสตร์
        </div>
      )}

      {/* Student's Appointment Requests Status */}
      {appointments.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <CalendarPlus className="w-3.5 h-3.5 text-teal-600" />
            สถานะคำขอนัดหมายของฉัน ({appointments.length})
          </div>
          <div className="space-y-2">
            {appointments.slice(0, 5).map((appt) => {
              const st = APPT_STATUS_META[appt.status] || APPT_STATUS_META.PENDING;
              return (
                <div
                  key={appt.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900">{appt.advisorName}</span>
                      <span className="text-slate-500">
                        • {formatThaiBuddhistDate(appt.preferredDate)} ({appt.preferredTimeSlot})
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.badgeClass}`}>
                        {st.label}
                      </span>
                    </div>
                    {appt.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => handleCancelAppointment(appt.id)}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        ยกเลิกนัด
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600">{appt.message}</p>
                  {(appt.meetingLocationOrLink || appt.advisorReply) && (
                    <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-2 text-[11px] text-emerald-900 space-y-0.5">
                      {appt.meetingLocationOrLink && (
                        <div className="flex items-center gap-1 font-bold">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>สถานที่/ลิงก์: {appt.meetingLocationOrLink}</span>
                        </div>
                      )}
                      {appt.advisorReply && <div>ข้อความจากอาจารย์: {appt.advisorReply}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Shared Advising History */}
      {sharedLogs.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-orange-600" />
            คำแนะนำและประวัติการเข้าพบอาจารย์ที่ปรึกษา ({sharedLogs.length} ครั้ง)
          </div>
          <div className="space-y-2">
            {sharedLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-bold text-slate-800">{log.topic}</span>
                  <span className="font-mono">{log.sessionDate}</span>
                </div>
                <p className="text-slate-600 whitespace-pre-line">{log.summary}</p>
                {log.actionPlan && (
                  <div className="text-[11px] text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg">
                    <strong>แนวทางปฏิบัติ:</strong> {log.actionPlan}
                    {log.nextFollowUpDate && ` (นัดพบครั้งถัดไป: ${log.nextFollowUpDate})`}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
