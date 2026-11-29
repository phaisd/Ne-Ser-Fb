'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Copy,
  CheckCircle2,
  ExternalLink,
  Smartphone,
  Calendar,
  BookOpen,
  FileSpreadsheet,
  CheckSquare,
  Award,
  Layers,
  Share2,
  Download,
  Printer,
  Search,
  Users,
  Sparkles,
  Info,
  Clock,
  MapPin,
  HelpCircle,
} from 'lucide-react';
import { TimetableItem, AuthUser } from '@/types';

export interface AcademicYearQuickAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  timetablesList: TimetableItem[];
  currentUser?: AuthUser | null;
  initialCourseCode?: string;
  initialSemester?: string;
  initialAcademicYear?: string;
}

export type AccessMode = 'ROLL_CALL' | 'GRADE_SHEET' | 'ELIGIBILITY' | 'QR_CODE';

export const AcademicYearQuickAccessModal: React.FC<AcademicYearQuickAccessModalProps> = ({
  isOpen,
  onClose,
  timetablesList = [],
  currentUser,
  initialCourseCode = '',
  initialSemester,
  initialAcademicYear,
}) => {
  // 1. Discover unique Academic Year & Semester combinations
  const academicOptions = useMemo(() => {
    const list: { key: string; academicYear: string; semester: number; label: string }[] = [];
    timetablesList.forEach((t) => {
      const y = String(t.academicYear || '2569').trim();
      const s = Number(t.semester || 2);
      const key = `${s}/${y}`;
      if (!list.some((item) => item.key === key)) {
        list.push({
          key,
          academicYear: y,
          semester: s,
          label: `ภาคการศึกษาที่ ${s}/${y}`,
        });
      }
    });

    if (list.length === 0) {
      list.push(
        { key: '2/2569', academicYear: '2569', semester: 2, label: 'ภาคการศึกษาที่ 2/2569' },
        { key: '1/2569', academicYear: '2569', semester: 1, label: 'ภาคการศึกษาที่ 1/2569' }
      );
    }

    // Sort descending by academic year then semester
    return list.sort((a, b) => {
      const yearDiff = b.academicYear.localeCompare(a.academicYear);
      if (yearDiff !== 0) return yearDiff;
      return b.semester - a.semester;
    });
  }, [timetablesList]);

  // Selected Academic Year Option
  const [selectedAcademicKey, setSelectedAcademicKey] = useState<string>(() => {
    if (initialSemester && initialAcademicYear) {
      return `${initialSemester}/${initialAcademicYear}`;
    }
    return academicOptions[0]?.key || '2/2569';
  });

  const currentAcademic = useMemo(() => {
    return academicOptions.find((a) => a.key === selectedAcademicKey) || academicOptions[0];
  }, [academicOptions, selectedAcademicKey]);

  // Destination mode
  const [targetMode, setTargetMode] = useState<AccessMode>('ROLL_CALL');

  // Course scope: '' = General Semester Portal, or specific courseCode
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>(initialCourseCode);

  // Search filter for course list
  const [courseSearch, setCourseSearch] = useState<string>('');

  // QR Code Data URL state
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'QR_VIEW' | 'ALL_COURSES_LIST'>('QR_VIEW');

  // Filter courses by selected academic year and semester
  const coursesInSemester = useMemo(() => {
    if (!currentAcademic) return [];
    return timetablesList.filter(
      (t) =>
        String(t.academicYear || '2569') === String(currentAcademic.academicYear) &&
        Number(t.semester || 2) === Number(currentAcademic.semester)
    );
  }, [timetablesList, currentAcademic]);

  // Filtered courses by search query
  const filteredCoursesInSemester = useMemo(() => {
    if (!courseSearch.trim()) return coursesInSemester;
    const q = courseSearch.toLowerCase();
    return coursesInSemester.filter(
      (c) =>
        (c.courseCode || '').toLowerCase().includes(q) ||
        (c.courseName || '').toLowerCase().includes(q) ||
        (c.instructor || '').toLowerCase().includes(q) ||
        (c.room || '').toLowerCase().includes(q)
    );
  }, [coursesInSemester, courseSearch]);

  // When initialCourseCode changes or modal opens
  useEffect(() => {
    if (initialCourseCode) {
      setSelectedCourseCode(initialCourseCode);
    }
  }, [initialCourseCode, isOpen]);

  // Generate target full URL
  const origin = useMemo(() => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'https://ne-ser-fb.vercel.app';
  }, []);

  const generatedUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (targetMode) params.set('mode', targetMode);
    if (currentAcademic) {
      params.set('semester', String(currentAcademic.semester));
      params.set('year', currentAcademic.academicYear);
    }
    if (selectedCourseCode) {
      params.set('course', selectedCourseCode);
    }
    return `${origin}/attendance?${params.toString()}`;
  }, [origin, targetMode, currentAcademic, selectedCourseCode]);

  // Active selected course item
  const selectedCourseItem = useMemo(() => {
    if (!selectedCourseCode) return null;
    return coursesInSemester.find((c) => c.courseCode === selectedCourseCode) || null;
  }, [coursesInSemester, selectedCourseCode]);

  // Regenerate QR Code whenever URL changes
  useEffect(() => {
    if (!isOpen || !generatedUrl) return;
    let active = true;

    QRCode.toDataURL(generatedUrl, {
      width: 480,
      margin: 1.5,
      color: {
        dark: targetMode === 'GRADE_SHEET' ? '#312e81' : '#042f2e',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Failed to generate QR Code:', err);
      });

    return () => {
      active = false;
    };
  }, [generatedUrl, isOpen, targetMode]);

  // Copy Link with toast
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopyFeedback('LINK_COPIED');
      setTimeout(() => setCopyFeedback(null), 2500);
    } catch {
      // Fallback
      prompt('คัดลอกลิงก์ด้านล่างนี้:', generatedUrl);
    }
  };

  // Copy LINE formatted text
  const handleCopyLineMessage = async () => {
    const modeLabel =
      targetMode === 'ROLL_CALL'
        ? '📱 ระบบบันทึกเวลาเรียน (Mobile Roll Call)'
        : targetMode === 'GRADE_SHEET'
        ? '📊 ระบบใบกรอกคะแนนวัดผล (Grade Sheet)'
        : targetMode === 'ELIGIBILITY'
        ? '🎯 ตรวจสอบสิทธิ์สอบ 80% (Eligibility)'
        : '🖥️ QR Code เช็คชื่อหน้าจอห้องเรียน';

    const courseDetails = selectedCourseItem
      ? `• วิชา: ${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}\n• อาจารย์ผู้สอน: ${selectedCourseItem.instructor || '-'}\n• เวลาเรียน: ${selectedCourseItem.startTime || ''} - ${selectedCourseItem.endTime || ''} น.`
      : `• รายวิชา: รายวิชาทั้งหมดในภาคการศึกษา (ระบบคัดกรองวิชาของอาจารย์ให้อัตโนมัติ)`;

    const lineText = `📌 ลิงก์ด่วนสำหรับอาจารย์ผู้สอน (Mobile Quick Link)\n` +
      `มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย (MCU)\n` +
      `• ภาคการศึกษา: ${currentAcademic?.label || ''}\n` +
      `• บริการ: ${modeLabel}\n` +
      `${courseDetails}\n\n` +
      `🔗 คลิกเข้าใช้งานได้ทันที:\n${generatedUrl}\n\n` +
      `💡 แนะนำให้อาจารย์กด 'เพิ่มไปยังหน้าจอโฮม' (Add to Home Screen) ในมือถือ เพื่อเปิดใช้งานสะดวกรวดเร็วได้ทุกวันครับ`;

    try {
      await navigator.clipboard.writeText(lineText);
      setCopyFeedback('LINE_COPIED');
      setTimeout(() => setCopyFeedback(null), 3000);
    } catch {
      prompt('คัดลอกข้อความสำหรับส่ง LINE:', lineText);
    }
  };

  // Share to LINE app via URL scheme
  const handleOpenLineShare = () => {
    const text = `📌 ลิงก์ด่วนระบบอาจารย์ ภาค ${currentAcademic?.key || ''}\n${selectedCourseItem ? `${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}\n` : ''}${generatedUrl}`;
    const lineUrl = `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
    window.open(lineUrl, '_blank');
  };

  // Download QR Code as PNG
  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    const fileCourse = selectedCourseCode ? `_${selectedCourseCode}` : '_portal';
    a.download = `QR_Attendance_${currentAcademic?.academicYear}_Sem${currentAcademic?.semester}${fileCourse}.png`;
    a.click();
  };

  // Print Card
  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-indigo-950 text-white p-4 sm:p-5 flex items-center justify-between border-b border-teal-500/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center border border-teal-400/30 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-1.5">
                  <span>QR Code & ลิงก์ด่วนเข้าใช้งานสำหรับอาจารย์</span>
                </h3>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-500/30 text-teal-200 border border-teal-400/30">
                  Mobile Optimized
                </span>
              </div>
              <p className="text-xs text-teal-200/80 mt-0.5">
                อำนวยความสะดวกให้อาจารย์ผู้สอนใช้มือถือสแกนเข้าสู่ระบบได้ทันที ไม่ต้องพิมพ์ URL หรือค้นหาเมนู
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Toast Notification Banner */}
          {copyFeedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center justify-between animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  {copyFeedback === 'LINK_COPIED'
                    ? 'คัดลอกลิงก์ด่วนสำเร็จ! พร้อมนำไปแชร์ให้อาจารย์'
                    : 'คัดลอกข้อความพร้อมแชร์เข้า LINE เรียบร้อยแล้ว!'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCopyFeedback(null)}
                className="text-emerald-700 hover:text-emerald-950 text-xs font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {/* Academic Year Selection Tabs */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                <span>เลือกปีการศึกษา & ภาคการศึกษา:</span>
              </span>
              <span className="text-[11px] font-normal text-slate-500">
                พบ {coursesInSemester.length} รายวิชาในภาคเรียนนี้
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-xl border border-slate-200">
              {academicOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setSelectedAcademicKey(opt.key);
                    setSelectedCourseCode(''); // reset course filter when year changes
                  }}
                  className={`px-3.5 py-2 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                    selectedAcademicKey === opt.key
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Target Mode Selector Tabs */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>เลือกระบบปลายทางที่ต้องการให้อาจารย์เข้าใช้งาน (Target Mode):</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setTargetMode('ROLL_CALL')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                  targetMode === 'ROLL_CALL'
                    ? 'bg-teal-50 border-teal-500 text-teal-900 ring-2 ring-teal-500/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <CheckSquare className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>บันทึกเวลาเรียน</span>
                </div>
                <p className="text-[10px] text-slate-500">อาจารย์เช็คชื่อรายคาบผ่านมือถือ</p>
              </button>

              <button
                type="button"
                onClick={() => setTargetMode('GRADE_SHEET')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                  targetMode === 'GRADE_SHEET'
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-900 ring-2 ring-indigo-500/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>ใบกรอกคะแนนวัดผล</span>
                </div>
                <p className="text-[10px] text-slate-500">กรอกคะแนน ตัดเกรด ส่งผลการเรียน</p>
              </button>

              <button
                type="button"
                onClick={() => setTargetMode('ELIGIBILITY')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                  targetMode === 'ELIGIBILITY'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>สรุปสิทธิ์สอบ 80%</span>
                </div>
                <p className="text-[10px] text-slate-500">ดูรายชื่อผู้มีสิทธิ์/หมดสิทธิ์สอบ</p>
              </button>

              <button
                type="button"
                onClick={() => setTargetMode('QR_CODE')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                  targetMode === 'QR_CODE'
                    ? 'bg-purple-50 border-purple-500 text-purple-900 ring-2 ring-purple-500/20'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <QrCode className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>จอ QR ในห้องเรียน</span>
                </div>
                <p className="text-[10px] text-slate-500">ฉายจอโปรเจกเตอร์ให้นิสิตสแกน</p>
              </button>
            </div>
          </div>

          {/* Scope Selector: General Portal vs Specific Course */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                <span>ระบุรายวิชาเฉพาะ หรือ หน้าหลักของอาจารย์:</span>
              </span>
              {selectedCourseCode && (
                <button
                  type="button"
                  onClick={() => setSelectedCourseCode('')}
                  className="text-[11px] font-bold text-teal-600 hover:text-teal-800 cursor-pointer"
                >
                  ↺ กลับเป็นหน้าหลักรวมทุกวิชา
                </button>
              )}
            </label>
            <div className="relative">
              <select
                value={selectedCourseCode}
                onChange={(e) => setSelectedCourseCode(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium"
              >
                <option value="">
                  🌐 [หน้าหลักรวม] อาจารย์สแกนแล้วเลือกรวมวิชาที่สอนของตนเองในภาค {currentAcademic?.key}
                </option>
                {coursesInSemester.map((c, idx) => (
                  <option key={`${c.courseCode}_${idx}`} value={c.courseCode}>
                    📘 {c.courseCode} - {c.courseName} (ผู้สอน: {c.instructor || 'ไม่ระบุ'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sub-view switcher: QR Code View vs All Courses Grid */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('QR_VIEW')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'QR_VIEW'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>สแกน & ดาวน์โหลด QR Code</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ALL_COURSES_LIST')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'ALL_COURSES_LIST'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>ตารางลิงก์ด่วนทุกวิชา ({coursesInSemester.length})</span>
              </button>
            </div>
          </div>

          {/* VIEW A: QR Code Presentation & Sharing */}
          {activeTab === 'QR_VIEW' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              {/* Left Column: QR Card */}
              <div className="md:col-span-5 flex flex-col items-center justify-center p-5 bg-gradient-to-b from-slate-50 to-slate-100 rounded-2xl border border-slate-200 text-center">
                <div className="bg-white p-3.5 rounded-2xl shadow-md border border-slate-200/80 mb-3 relative group">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Quick Access QR Code"
                      className="w-48 h-48 sm:w-56 sm:h-56 object-contain rounded-lg"
                    />
                  ) : (
                    <div className="w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center text-xs text-slate-400">
                      กำลังสร้าง QR Code...
                    </div>
                  )}
                  <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-center gap-1">
                    <Smartphone className="w-3 h-3 text-teal-600" />
                    <span>ใช้กล้องมือถือสแกนเข้าใช้งาน</span>
                  </div>
                </div>

                <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-800 border border-teal-200">
                  {currentAcademic?.label}
                </span>

                <h4 className="text-xs font-bold text-slate-800 mt-2 line-clamp-1">
                  {selectedCourseItem
                    ? `${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}`
                    : 'หน้าหลักระบบอาจารย์ (Portal)'}
                </h4>
                {selectedCourseItem && (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    ผู้สอน: {selectedCourseItem.instructor || 'อาจารย์ประจำวิชา'}
                  </p>
                )}
              </div>

              {/* Right Column: Sharing & Actions */}
              <div className="md:col-span-7 space-y-4">
                {/* URL Display Box */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <span>ลิงก์ด่วนโดยตรง (Direct Mobile URL):</span>
                  </label>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-700 break-all select-all flex items-center justify-between gap-2">
                    <span className="line-clamp-2">{generatedUrl}</span>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="shrink-0 p-2 bg-white hover:bg-teal-50 text-teal-700 border border-slate-200 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs"
                      title="คัดลอกลิงก์"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอก</span>
                    </button>
                  </div>
                </div>

                {/* Primary Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyLineMessage}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/25 transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>คัดลอกส่งเข้า LINE</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenLineShare}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#06C755] hover:bg-[#05b04c] text-white font-bold text-xs shadow-md shadow-[#06C755]/25 transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>เปิดแชร์ LINE ทันที</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer shadow-xs"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>บันทึกภาพ QR (.png)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4 shrink-0 text-slate-600" />
                    <span>พิมพ์การ์ดสแกน</span>
                  </button>
                </div>

                {/* Direct Open Button */}
                <div className="pt-1">
                  <a
                    href={generatedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl font-bold text-xs transition"
                  >
                    <span>ทดลองเปิดหน้านี้ในแท็บใหม่</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>

                {/* Helpful Instruction Tip for Mobile Users */}
                <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    <span className="font-bold">คำแนะนำสำหรับอาจารย์:</span> เมื่อเปิดลิงก์บน Safari (iPhone) ให้กดปุ่ม <strong>แชร์ ➔ &quot;เพิ่มไปยังหน้าจอโฮม&quot; (Add to Home Screen)</strong> หรือใน Chrome (Android) ให้กด <strong>จุดสามจุด ➔ &quot;เพิ่มลงในหน้าจอหลัก&quot;</strong> จะสามารถแตะเปิดใช้งานได้เหมือนแอปโดยไม่ต้องค้นหาลิงก์ใหม่อีกเลย
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW B: All Courses List with Quick Copy / Preview */}
          {activeTab === 'ALL_COURSES_LIST' && (
            <div className="space-y-3">
              {/* Search in Semester */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="ค้นหาด้วยรหัสวิชา, ชื่อวิชา, ชื่ออาจารย์ผู้สอน, ห้องเรียน..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              {/* Course Table / Cards */}
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3">รหัสวิชา & รายวิชา</th>
                      <th className="py-2.5 px-3">อาจารย์ผู้สอน</th>
                      <th className="py-2.5 px-3">วัน-เวลา / ห้อง</th>
                      <th className="py-2.5 px-3 text-right">ลิงก์ด่วน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCoursesInSemester.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          ไม่พบรายวิชาที่ตรงกับเงื่อนไขการค้นหา
                        </td>
                      </tr>
                    ) : (
                      filteredCoursesInSemester.map((c, idx) => {
                        const courseUrl = `${origin}/attendance?course=${encodeURIComponent(c.courseCode)}&mode=${targetMode}&semester=${currentAcademic?.semester}&year=${currentAcademic?.academicYear}`;
                        return (
                          <tr key={`${c.courseCode}_${idx}`} className="hover:bg-slate-50 transition">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900 font-mono text-[11px]">
                                {c.courseCode}
                              </div>
                              <div className="text-slate-600 line-clamp-1">{c.courseName}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 font-medium">
                              {c.instructor || '-'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                              <div>{c.startTime} - {c.endTime} น.</div>
                              <div>{c.room || 'ไม่ระบุห้อง'}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right space-x-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCourseCode(c.courseCode);
                                  setActiveTab('QR_VIEW');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-bold text-[11px] transition cursor-pointer"
                                title="ดู QR Code รายวิชานี้"
                              >
                                ดู QR
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(courseUrl);
                                    setCopyFeedback('LINK_COPIED');
                                    setTimeout(() => setCopyFeedback(null), 2000);
                                  } catch {
                                    prompt('คัดลอกลิงก์:', courseUrl);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[11px] transition cursor-pointer"
                                title="คัดลอกลิงก์รายวิชานี้"
                              >
                                คัดลอกลิงก์
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px]">
            <Info className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span>ระบบรองรับการเข้าใช้งานพร้อมกันทั้งบนสมาร์ตโฟน iOS, iPadOS และ Android</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
