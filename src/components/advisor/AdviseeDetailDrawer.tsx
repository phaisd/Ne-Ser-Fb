'use client';

import React from 'react';
import {
  X,
  Phone,
  Mail,
  MapPin,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  Calendar,
  CreditCard,
  Plus,
  MessageSquare,
  Award,
  FileText,
  Lock,
  Eye,
  Shield,
  Printer,
} from 'lucide-react';
import type { AdviseeOverviewItem, AdvisingLogEntry } from '@/types';
import { ADVISOR_MODE_META, ADVISOR_ROLE_LABELS } from '@/lib/advisor';

export const ADVISING_CATEGORY_LABELS: Record<string, string> = {
  ACADEMIC: 'การเรียน / เกรด / เวลาเรียน',
  REGISTRATION: 'ลงทะเบียน / เพิ่ม-ถอน / เทียบโอน',
  VISA_DOCUMENT: 'วีซ่า / พาสปอร์ต / เอกสาร',
  ACTIVITY_VIPASSANA: 'กิจกรรม / วิปัสสนาภาวนา',
  THESIS: 'วิทยานิพนธ์ / สารนิพนธ์',
  PERSONAL_WELFARE: 'ส่วนตัว / สุขภาพ / ทุน / วัด-ที่พัก',
  OTHER: 'เรื่องอื่น ๆ',
};

export const ADVISING_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  OPEN: { label: 'เปิดเคส', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  FOLLOW_UP: { label: 'กำลังติดตามผล', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  RESOLVED: { label: 'ดำเนินการแล้ว', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REFERRED: { label: 'ส่งต่อหน่วยงาน/คณะ', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
};

interface AdviseeDetailDrawerProps {
  item: AdviseeOverviewItem | null;
  logs: AdvisingLogEntry[];
  onClose: () => void;
  onAddLog: (item: AdviseeOverviewItem) => void;
  onPrintIndividualForm?: (item: AdviseeOverviewItem) => void;
}

export function AdviseeDetailDrawer({
  item,
  logs,
  onClose,
  onAddLog,
  onPrintIndividualForm,
}: AdviseeDetailDrawerProps) {
  if (!item) return null;

  const { student, warnings, attendanceSummaries, gradeSummaries } = item;
  const fullName =
    student.fullName || `${student.title || ''} ${student.firstName} ${student.lastName}`.trim();
  const modeMeta = ADVISOR_MODE_META[item.assignmentMode];

  const studentLogs = logs.filter(
    (l) => String(l.studentCode || '').trim().toLowerCase() === String(student.studentCode || '').trim().toLowerCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="font-mono text-xs font-extrabold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                {student.studentCode}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${modeMeta.badgeClass}`}>
                {modeMeta.shortLabel}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                {ADVISOR_ROLE_LABELS[item.roleType]}
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 truncate">{fullName}</h3>
            <p className="text-xs text-slate-500">
              {student.degree || 'ปริญญาตรี'} • {student.major || '-'} • ชั้นปีที่ {student.yearLevel || '-'} ({student.programType === 'ENGLISH' ? 'ภาคอังกฤษ' : 'ภาคไทย'})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onPrintIndividualForm && (
              <button
                type="button"
                onClick={() => onPrintIndividualForm(item)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                title="พิมพ์แบบบันทึกการให้คำปรึกษารายบุคคล (บป.1 A4)"
              >
                <Printer className="w-3.5 h-3.5" />
                บป.1 (A4)
              </button>
            )}
            <button
              type="button"
              onClick={() => onAddLog(item)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              บันทึกคำปรึกษา
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 flex-1">
          {/* Early Warning Flags */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
              สัญญาณแจ้งเตือนและประเด็นที่ควรดูแล (Early Warning)
            </h4>
            {warnings.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ไม่พบสัญญาณเสี่ยงในด้านเวลาเรียน เกรด หรือเอกสารวีซ่าในขณะนี้
              </div>
            ) : (
              <div className="space-y-2">
                {warnings.map((w, idx) => (
                  <div
                    key={`${w.code}-${idx}`}
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                      w.severity === 'CRITICAL'
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : w.severity === 'WARNING'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-sky-50 border-sky-200 text-sky-900'
                    }`}
                  >
                    {w.severity === 'CRITICAL' ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-extrabold">{w.title}</div>
                      <div className="text-[11px] opacity-85 mt-0.5">{w.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Contact & Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="font-bold text-slate-700 mb-1">ข้อมูลติดต่อนิสิต</div>
              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{student.phoneNumber || 'ยังไม่มีเบอร์โทร'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{student.email || '-'}</span>
              </div>
              <div className="flex items-start gap-2 text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  {[student.address, student.subdistrict, student.district, student.province]
                    .filter(Boolean)
                    .join(' ') || '-'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="font-bold text-slate-700 mb-1">สรุปสถานะวิชาการและเอกสาร</div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">เกรดเฉลี่ยสะสม (GPA):</span>
                <span className="font-extrabold text-slate-900">{student.gpa || '-'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-500" /> กิจกรรม/วิปัสสนา:
                </span>
                <span className="font-bold text-slate-800">{item.eventsAttendedCount} รายการ</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-blue-500" /> ประวัติยื่นคำร้อง:
                </span>
                <span className="font-bold text-slate-800">{item.certificatesCount} รายการ</span>
              </div>
              {(student.visaExpireDate || student.passportExpireDate) && (
                <div className="pt-1.5 mt-1.5 border-t border-slate-200 text-[11px] space-y-0.5">
                  <div className="flex items-center justify-between text-purple-800">
                    <span className="flex items-center gap-1">
                      <CreditCard className="w-3 h-3" /> วีซ่าหมดอายุ:
                    </span>
                    <span className="font-mono font-bold">{student.visaExpireDate || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between text-purple-800">
                    <span>Passport หมดอายุ:</span>
                    <span className="font-mono font-bold">{student.passportExpireDate || '-'}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Attendance by Course */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-teal-600" />
              สถิติเวลาเรียนรายวิชา ({attendanceSummaries.length} วิชา)
            </h4>
            {attendanceSummaries.length === 0 ? (
              <p className="text-xs text-slate-400 bg-slate-50 p-3 rounded-xl">
                ยังไม่มีประวัติการเช็คชื่อเข้าเรียนในระบบ
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 text-[11px]">
                    <tr>
                      <th className="px-3 py-2 text-left">รหัสวิชา</th>
                      <th className="px-2 py-2 text-center">มา/สาย/ลา/ขาด</th>
                      <th className="px-2 py-2 text-center">% เข้าเรียน</th>
                      <th className="px-3 py-2 text-right">สถานะสิทธิ์สอบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceSummaries.map((att) => (
                      <tr key={att.courseCode}>
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">
                          {att.courseCode}
                        </td>
                        <td className="px-2 py-2 text-center font-mono text-[11px]">
                          {att.present}/{att.late}/{att.leave}/
                          <span className={att.absent > 0 ? 'text-rose-600 font-bold' : ''}>
                            {att.absent}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-center font-bold">{att.attendedPercent}%</td>
                        <td className="px-3 py-2 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              att.status === 'INELIGIBLE'
                                ? 'bg-rose-100 text-rose-700'
                                : att.status === 'WARNING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {att.status === 'INELIGIBLE'
                              ? 'หมดสิทธิ์สอบ'
                              : att.status === 'WARNING'
                              ? 'เฝ้าระวัง'
                              : 'มีสิทธิ์สอบ'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Grades by Course */}
          {gradeSummaries.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                คะแนนและผลการเรียนรายวิชา ({gradeSummaries.length} วิชา)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {gradeSummaries.map((g) => (
                  <div
                    key={g.courseCode}
                    className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-mono font-bold text-slate-800">{g.courseCode}</div>
                      {g.courseName && (
                        <div className="text-[10px] text-slate-500 truncate">{g.courseName}</div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="px-2 py-0.5 rounded-lg font-extrabold bg-indigo-50 text-indigo-700">
                        {g.grade || (g.totalScore !== undefined && g.totalScore !== null ? `${g.totalScore} คะแนน` : '-')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Advising Log Timeline */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-orange-600" />
                ประวัติการให้คำปรึกษา ({studentLogs.length} ครั้ง)
              </h4>
            </div>
            {studentLogs.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
                ยังไม่มีบันทึกการให้คำปรึกษาสำหรับนิสิตรายนี้
              </div>
            ) : (
              <div className="space-y-2.5">
                {studentLogs.map((log) => {
                  const st = ADVISING_STATUS_META[log.status] || ADVISING_STATUS_META.RESOLVED;
                  return (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-slate-500">
                            {log.sessionDate}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {ADVISING_CATEGORY_LABELS[log.category] || log.category}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.badgeClass}`}>
                            {st.label}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                          {log.visibility === 'ADVISOR_ONLY' ? (
                            <>
                              <Lock className="w-3 h-3 text-rose-500" /> ลับเฉพาะอาจารย์
                            </>
                          ) : log.visibility === 'FACULTY_ADMIN' ? (
                            <>
                              <Shield className="w-3 h-3 text-purple-500" /> ส่งต่อคณะ/เจ้าหน้าที่
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3 text-emerald-500" /> นิสิตดูได้
                            </>
                          )}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900">{log.topic}</div>
                      <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                        {log.summary}
                      </p>
                      {log.actionPlan && (
                        <div className="text-[11px] text-indigo-700 bg-indigo-50/70 px-2.5 py-1.5 rounded-lg">
                          <strong>แนวทางติดตาม:</strong> {log.actionPlan}
                          {log.nextFollowUpDate && ` (นัดอีกครั้ง: ${log.nextFollowUpDate})`}
                        </div>
                      )}
                      {log.photoUrls && log.photoUrls.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                          {log.photoUrls.map((url, pIdx) => (
                            <img
                              key={`${url}-${pIdx}`}
                              src={url}
                              alt={`ภาพประกอบ ${pIdx + 1}`}
                              className="w-full h-16 object-cover rounded-lg border border-slate-200"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
