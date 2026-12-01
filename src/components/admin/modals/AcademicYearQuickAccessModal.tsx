'use client';

import React, { useState, useEffect, useMemo } from 'react';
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
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { TimetableItem, AuthUser } from '@/types';
import {
  PrintOrientation,
  getQuickAccessPrintLayout,
  buildQuickAccessPrintCss,
} from './quickAccessPrintConfig';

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

export interface AccessModeConfig {
  id: AccessMode;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  textColor: string;
  bgGradient: string;
  borderColor: string;
  qrColor: string;
  chipColor: string;
}

export const ACCESS_MODES: AccessModeConfig[] = [
  {
    id: 'ROLL_CALL',
    label: 'บันทึกเวลาเรียน',
    shortLabel: 'เช็คชื่อรายคาบ',
    description: 'อาจารย์เช็คชื่อรายคาบผ่านมือถือ สแกนเข้าห้องเรียนทันที',
    icon: CheckSquare,
    color: 'teal',
    textColor: 'text-teal-900',
    bgGradient: 'from-teal-50 to-emerald-50',
    borderColor: 'border-teal-400',
    qrColor: '#0f766e',
    chipColor: 'bg-teal-100 text-teal-800 border-teal-300',
  },
  {
    id: 'GRADE_SHEET',
    label: 'ใบกรอกคะแนนวัดผล',
    shortLabel: 'กรอกคะแนน/ตัดเกรด',
    description: 'กรอกคะแนน ตัดเกรด และส่งผลการเรียนผ่านมือถือหรือคอมพิวเตอร์',
    icon: FileSpreadsheet,
    color: 'indigo',
    textColor: 'text-indigo-900',
    bgGradient: 'from-indigo-50 to-blue-50',
    borderColor: 'border-indigo-400',
    qrColor: '#3730a3',
    chipColor: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  },
  {
    id: 'ELIGIBILITY',
    label: 'สรุปสิทธิ์สอบ 80%',
    shortLabel: 'ตรวจสอบสิทธิ์สอบ',
    description: 'ดูรายชื่อผู้มีสิทธิ์สอบและหมดสิทธิ์สอบตามเกณฑ์เวลาเรียน',
    icon: Award,
    color: 'amber',
    textColor: 'text-amber-900',
    bgGradient: 'from-amber-50 to-orange-50',
    borderColor: 'border-amber-400',
    qrColor: '#92400e',
    chipColor: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  {
    id: 'QR_CODE',
    label: 'จอ QR ในห้องเรียน',
    shortLabel: 'ฉายจอเช็คชื่อ',
    description: 'ฉายหน้าจอโปรเจกเตอร์เพื่อให้นิสิตสแกนเช็คชื่อด้วยสมาร์ตโฟน',
    icon: QrCode,
    color: 'purple',
    textColor: 'text-purple-900',
    bgGradient: 'from-purple-50 to-pink-50',
    borderColor: 'border-purple-400',
    qrColor: '#6b21a8',
    chipColor: 'bg-purple-100 text-purple-800 border-purple-300',
  },
];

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

  // Destination modes (Checkbox Multi-selection)
  const [selectedModes, setSelectedModes] = useState<AccessMode[]>(['ROLL_CALL']);

  // Course scope: '' = General Semester Portal, or specific courseCode
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>(initialCourseCode);

  // Search filter for course list
  const [courseSearch, setCourseSearch] = useState<string>('');

  // QR Code Data URLs dictionary
  const [qrMap, setQrMap] = useState<Record<AccessMode, string>>({} as any);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'QR_VIEW' | 'ALL_COURSES_LIST'>('QR_VIEW');

  // A4 Print / PDF Orientation & Preview State
  const [printOrientation, setPrintOrientation] = useState<PrintOrientation>('PORTRAIT');
  const [showPrintPreview, setShowPrintPreview] = useState<boolean>(false);

  const printLayout = useMemo(
    () => getQuickAccessPrintLayout(printOrientation, selectedModes.length),
    [printOrientation, selectedModes.length]
  );

  // Sync dynamic @page print CSS at the end of document.head so it reliably overrides
  // background tab @page rules (e.g., GradeSheetPrintView) and Dark Mode styles.
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const styleId = 'quick-access-print-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    } else {
      // Ensure it stays last in document.head for cascade precedence
      document.head.appendChild(styleEl);
    }
    styleEl.setAttribute('data-orientation', printOrientation);
    styleEl.textContent = buildQuickAccessPrintCss(printOrientation);

    return () => {
      const existing = document.getElementById(styleId);
      if (existing) existing.remove();
    };
  }, [isOpen, printOrientation]);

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

  const getUrlForMode = (mode: AccessMode) => {
    const params = new URLSearchParams();
    params.set('mode', mode);
    if (currentAcademic) {
      params.set('semester', String(currentAcademic.semester));
      params.set('year', currentAcademic.academicYear);
    }
    if (selectedCourseCode) {
      params.set('course', selectedCourseCode);
    }
    return `${origin}/attendance?${params.toString()}`;
  };

  // Active selected course item
  const selectedCourseItem = useMemo(() => {
    if (!selectedCourseCode) return null;
    return coursesInSemester.find((c) => c.courseCode === selectedCourseCode) || null;
  }, [coursesInSemester, selectedCourseCode]);

  // Regenerate QR Codes for all modes whenever URL params change
  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const generateAll = async () => {
      const nextMap: Partial<Record<AccessMode, string>> = {};
      for (const modeCfg of ACCESS_MODES) {
        const url = getUrlForMode(modeCfg.id);
        try {
          const dataUrl = await QRCode.toDataURL(url, {
            width: 480,
            margin: 1.5,
            color: {
              dark: modeCfg.qrColor,
              light: '#ffffff',
            },
          });
          nextMap[modeCfg.id] = dataUrl;
        } catch (err) {
          console.error('Failed to generate QR Code:', err);
        }
      }
      if (active) {
        setQrMap(nextMap as Record<AccessMode, string>);
      }
    };

    generateAll();

    return () => {
      active = false;
    };
  }, [isOpen, selectedCourseCode, currentAcademic, origin]);

  // Handle Mode Toggle (Checkbox behavior)
  const handleToggleMode = (modeId: AccessMode) => {
    setSelectedModes((prev) => {
      if (prev.includes(modeId)) {
        if (prev.length === 1) return prev; // Keep at least one selected
        return prev.filter((m) => m !== modeId);
      } else {
        return [...prev, modeId];
      }
    });
  };

  // Select all or reset to default
  const handleSelectAllModes = () => {
    if (selectedModes.length === ACCESS_MODES.length) {
      setSelectedModes(['ROLL_CALL']);
    } else {
      setSelectedModes(ACCESS_MODES.map((m) => m.id));
    }
  };

  // Copy Single Link
  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFeedback('LINK_COPIED');
      setTimeout(() => setCopyFeedback(null), 2500);
    } catch {
      prompt('คัดลอกลิงก์ด้านล่างนี้:', url);
    }
  };

  // Copy Combined LINE formatted text for all selected modes
  const handleCopyLineMessage = async () => {
    const lines = [
      `📌 ลิงก์ด่วนสำหรับอาจารย์ผู้สอน (Mobile Quick Link)`,
      `มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย (MCU) • คณะพุทธศาสตร์`,
      `• ภาคการศึกษา: ${currentAcademic?.label || ''}`,
    ];

    if (selectedCourseItem) {
      lines.push(
        `• วิชา: ${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}`,
        `• อาจารย์ผู้สอน: ${selectedCourseItem.instructor || '-'}`,
        `• เวลาเรียน: ${selectedCourseItem.startTime || ''} - ${selectedCourseItem.endTime || ''} น. ห้อง ${selectedCourseItem.room || '-'}`
      );
    } else {
      lines.push(`• รายวิชา: หน้าหลักรวมทุกรายวิชา (ระบบคัดกรองวิชาของอาจารย์ให้อัตโนมัติ)`);
    }

    lines.push('\n🔗 เลือกระบบที่ต้องการเข้าใช้งาน:');

    selectedModes.forEach((mId, idx) => {
      const cfg = ACCESS_MODES.find((m) => m.id === mId);
      if (!cfg) return;
      lines.push(
        `\n${idx + 1}. ${cfg.label} (${cfg.shortLabel})`,
        `👉 ${getUrlForMode(mId)}`
      );
    });

    lines.push(
      `\n💡 แนะนำให้อาจารย์กด 'เพิ่มไปยังหน้าจอโฮม' (Add to Home Screen) ในมือถือ เพื่อเปิดใช้งานสะดวกรวดเร็วได้ทุกวันครับ`
    );

    const fullText = lines.join('\n');
    try {
      await navigator.clipboard.writeText(fullText);
      setCopyFeedback('LINE_COPIED');
      setTimeout(() => setCopyFeedback(null), 3000);
    } catch {
      prompt('คัดลอกข้อความสำหรับส่ง LINE:', fullText);
    }
  };

  // Share to LINE app via URL scheme
  const handleOpenLineShare = () => {
    const summary = selectedModes
      .map((mId) => {
        const cfg = ACCESS_MODES.find((m) => m.id === mId);
        return `• ${cfg?.label}: ${getUrlForMode(mId)}`;
      })
      .join('\n');
    const text = `📌 ลิงก์ด่วนระบบอาจารย์ ภาค ${currentAcademic?.key || ''}\n${selectedCourseItem ? `${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}\n` : ''}${summary}`;
    const lineUrl = `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
    window.open(lineUrl, '_blank');
  };

  // Download QR Code as PNG
  const handleDownloadQr = (modeId: AccessMode) => {
    const url = qrMap[modeId];
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    const fileCourse = selectedCourseCode ? `_${selectedCourseCode}` : '_portal';
    a.download = `QR_${modeId}_${currentAcademic?.academicYear}_Sem${currentAcademic?.semester}${fileCourse}.png`;
    a.click();
  };

  // Print Card (A4 Formatted in selected Portrait or Landscape orientation)
  const handlePrint = () => {
    if (typeof document !== 'undefined') {
      const styleId = 'quick-access-print-style';
      let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
      }
      styleEl.setAttribute('data-orientation', printOrientation);
      styleEl.textContent = buildQuickAccessPrintCss(printOrientation);
      document.head.appendChild(styleEl);
    }
    window.print();
  };

  // Segmented control for A4 Portrait / Landscape selection
  const renderOrientationToggle = () => (
    <div
      className="inline-flex items-center rounded-xl bg-white p-1 border border-indigo-200 shadow-2xs"
      role="group"
      aria-label="เลือกแนวกระดาษ A4"
    >
      <button
        type="button"
        onClick={() => setPrintOrientation('PORTRAIT')}
        aria-pressed={printOrientation === 'PORTRAIT'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
          printOrientation === 'PORTRAIT'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-indigo-900 hover:bg-indigo-50/70'
        }`}
        title="พิมพ์กระดาษ A4 แนวตั้ง (210 × 297 มม.)"
      >
        <span
          className={`inline-block w-2.5 h-3.5 rounded-[2px] border-[1.5px] shrink-0 ${
            printOrientation === 'PORTRAIT' ? 'border-white bg-white/20' : 'border-current'
          }`}
          aria-hidden="true"
        />
        <span>แนวตั้ง</span>
      </button>
      <button
        type="button"
        onClick={() => setPrintOrientation('LANDSCAPE')}
        aria-pressed={printOrientation === 'LANDSCAPE'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
          printOrientation === 'LANDSCAPE'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-indigo-900 hover:bg-indigo-50/70'
        }`}
        title="พิมพ์กระดาษ A4 แนวนอน (297 × 210 มม.)"
      >
        <span
          className={`inline-block w-3.5 h-2.5 rounded-[2px] border-[1.5px] shrink-0 ${
            printOrientation === 'LANDSCAPE' ? 'border-white bg-white/20' : 'border-current'
          }`}
          aria-hidden="true"
        />
        <span>แนวนอน</span>
        {selectedModes.length >= 3 && (
          <span
            className={`px-1.5 py-0.2 rounded-full text-[9px] font-black leading-tight ${
              printOrientation === 'LANDSCAPE'
                ? 'bg-amber-300 text-slate-950'
                : 'bg-amber-100 text-amber-800 border border-amber-300'
            }`}
          >
            แนะนำ
          </span>
        )}
      </button>
    </div>
  );

  // Shared A4 Printable Sheet Renderer (used for both actual printing and on-screen A4 preview)
  const renderPrintableSheet = () => {
    const isLandscape = printOrientation === 'LANDSCAPE';

    return (
      <>
        {/* Sheet Header */}
        <div className={`text-center border-b-2 border-slate-800 ${isLandscape ? 'pb-2.5' : 'pb-3'}`}>
          <div className="text-xs font-black text-slate-900 tracking-wide uppercase">
            มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย • คณะพุทธศาสตร์
          </div>
          <h2 className={`${isLandscape ? 'text-base' : 'text-lg'} font-black text-teal-900 mt-0.5`}>
            เอกสาร QR Code & ลิงก์ด่วนเข้าใช้งานระบบสำหรับอาจารย์ผู้สอน
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-700">
            <span className="px-2.5 py-0.5 bg-teal-100 text-teal-900 rounded-md font-bold">
              {currentAcademic?.label}
            </span>
            <span>•</span>
            <span className="font-bold text-slate-900">
              {selectedCourseItem
                ? `รายวิชา: ${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}`
                : 'หน้าหลักรวมทุกรายวิชา (Portal อาจารย์)'}
            </span>
            {selectedCourseItem?.instructor && (
              <>
                <span>•</span>
                <span>ผู้สอน: {selectedCourseItem.instructor}</span>
              </>
            )}
          </div>
        </div>

        {/* Sheet Body: Orientation-aware QR Cards */}
        <div className={`my-auto ${isLandscape ? 'py-3' : 'py-4'}`}>
          {printLayout.isSingleHorizontalCard ? (
            (() => {
              const mId = selectedModes[0];
              const cfg = ACCESS_MODES.find((m) => m.id === mId);
              if (!cfg) return null;
              const qr = qrMap[mId];
              const url = getUrlForMode(mId);

              return (
                <div
                  className={`${printLayout.gridClass} ${printLayout.cardPaddingClass} rounded-2xl border-2 ${cfg.borderColor} bg-white quick-access-print-card shadow-xs page-break-inside-avoid grid grid-cols-12 gap-6 items-center`}
                >
                  {/* Left: Large QR */}
                  <div className="col-span-5 flex flex-col items-center justify-center">
                    <div className="p-2.5 bg-white rounded-2xl border-2 border-slate-200 shadow-2xs">
                      {qr ? (
                        <img
                          src={qr}
                          alt={cfg.label}
                          className={`${printLayout.qrSizeClass} object-contain`}
                        />
                      ) : (
                        <div className={`${printLayout.qrSizeClass} flex items-center justify-center text-xs text-slate-400`}>
                          กำลังสร้าง QR...
                        </div>
                      )}
                    </div>
                    <div className="mt-2 text-[11px] font-bold text-slate-600 flex items-center gap-1">
                      <Smartphone className="w-3.5 h-3.5 text-teal-700" />
                      <span>ใช้กล้องมือถือหรือแอป LINE สแกน</span>
                    </div>
                  </div>

                  {/* Right: Details & Direct URL */}
                  <div className="col-span-7 text-left space-y-3">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border bg-slate-50 border-slate-200 text-slate-800">
                      <cfg.icon className="w-4 h-4 text-slate-800" />
                      <span>{cfg.shortLabel}</span>
                    </div>

                    <div>
                      <h3 className={`${printLayout.titleSizeClass} font-black text-slate-900`}>
                        {cfg.label}
                      </h3>
                      <p className={`${printLayout.descSizeClass} text-slate-600 mt-1 leading-relaxed`}>
                        {cfg.description}
                      </p>
                    </div>

                    {selectedCourseItem && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-0.5">
                        <div className="font-bold text-slate-900">
                          {selectedCourseItem.courseCode} • {selectedCourseItem.courseName}
                        </div>
                        <div>
                          เวลาเรียน: {selectedCourseItem.startTime || '-'} - {selectedCourseItem.endTime || '-'} น. • ห้อง {selectedCourseItem.room || '-'}
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200">
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-0.5">
                        Direct Mobile Link
                      </div>
                      <div className={`${printLayout.urlSizeClass} font-mono text-slate-700 break-all bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200`}>
                        {url}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className={printLayout.gridClass}>
              {selectedModes.map((mId) => {
                const cfg = ACCESS_MODES.find((m) => m.id === mId);
                if (!cfg) return null;
                const qr = qrMap[mId];
                const url = getUrlForMode(mId);

                return (
                  <div
                    key={mId}
                    className={`${printLayout.cardWidthClass} ${printLayout.cardPaddingClass} rounded-2xl border-2 ${cfg.borderColor} bg-white quick-access-print-card flex flex-col items-center justify-between text-center shadow-xs page-break-inside-avoid`}
                  >
                    <div className="w-full pb-1.5 mb-2 border-b border-slate-100 flex items-center justify-center gap-1.5">
                      <cfg.icon className="w-4 h-4 text-slate-800 shrink-0" />
                      <span className={`font-black ${printLayout.titleSizeClass} text-slate-900 leading-tight`}>
                        {cfg.label}
                      </span>
                    </div>

                    <div className="p-2 bg-white rounded-xl border border-slate-200 shadow-2xs my-1">
                      {qr ? (
                        <img
                          src={qr}
                          alt={cfg.label}
                          className={`${printLayout.qrSizeClass} object-contain`}
                        />
                      ) : (
                        <div className={`${printLayout.qrSizeClass} flex items-center justify-center text-[10px] text-slate-400`}>
                          กำลังสร้าง QR...
                        </div>
                      )}
                    </div>

                    <div className={`${printLayout.descSizeClass} text-slate-600 mt-1 leading-snug line-clamp-2 max-w-[240px]`}>
                      {cfg.description}
                    </div>

                    <div className={`mt-1.5 pt-1.5 border-t border-slate-100 w-full ${printLayout.urlSizeClass} font-mono text-slate-500 break-all line-clamp-2`}>
                      {url}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sheet Footer */}
        <div className="pt-2.5 border-t border-slate-200 text-slate-600 flex items-center justify-between gap-3 text-[10px]">
          <div className="space-y-0.5 text-left">
            <div>
              <strong>คำแนะนำ:</strong> 1. ใช้กล้องมือถือหรือแอป LINE สแกนเพื่อเข้าใช้งานทันที
            </div>
            <div>
              2. กด &quot;เพิ่มไปยังหน้าจอโฮม&quot; (Add to Home Screen) ในมือถือ เพื่อเปิดใช้งานสะดวกรวดเร็ว
            </div>
          </div>
          <div className="text-right text-purple-800 font-bold shrink-0">
            <div>Dev. By สำนักงานคณบดีคณะพุทธศาสตร์ พ.ศ. 2569</div>
            <div className="text-[9px] text-slate-500 font-medium mt-0.5">
              รูปแบบกระดาษ: {printLayout.labelTh}
            </div>
          </div>
        </div>
      </>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200 quick-access-modal-overlay">
      {/* ─────────────────────────────────────────────────────────────
          PRINTABLE SHEET CONTAINER (VISIBLE ONLY DURING PRINT)
         ───────────────────────────────────────────────────────────── */}
      <div
        className="hidden print:flex print:flex-col print:justify-between quick-access-print-container"
        data-print-orientation={printOrientation}
      >
        {renderPrintableSheet()}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SCREEN MODAL DIALOG (HIDDEN DURING PRINT)
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col quick-access-screen-only quick-access-modal-dialog">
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
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 quick-access-scrollable">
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

          {/* Target Mode Selector Tabs with Checkbox Selection */}
          <div className="space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>เลือกระบบปลายทางที่ต้องการให้อาจารย์เข้าใช้งาน (เลือกได้หลายข้อ หรือเลือกทั้งหมด):</span>
              </label>
              <button
                type="button"
                onClick={handleSelectAllModes}
                className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-0.5 rounded-lg border border-indigo-200 self-start sm:self-auto cursor-pointer transition flex items-center gap-1"
              >
                <span>
                  {selectedModes.length === ACCESS_MODES.length
                    ? '☑️ เลือกทั้งหมดแล้ว (4/4)'
                    : `☐ เลือกทั้งหมด (ปัจจุบันเลือก ${selectedModes.length}/4)`}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ACCESS_MODES.map((cfg) => {
                const isSelected = selectedModes.includes(cfg.id);
                return (
                  <button
                    key={cfg.id}
                    type="button"
                    onClick={() => handleToggleMode(cfg.id)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 relative ${
                      isSelected
                        ? `${cfg.borderColor} bg-white ring-2 ring-indigo-500/25 shadow-xs`
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                        <cfg.icon className={`w-3.5 h-3.5 text-${cfg.color}-600 shrink-0`} />
                        <span>{cfg.label}</span>
                      </div>
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition ${
                          isSelected
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'border-slate-300 bg-slate-50'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-snug">{cfg.description}</p>
                  </button>
                );
              })}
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
                <span>สแกน & ดาวน์โหลด QR Code ({selectedModes.length} ระบบที่เลือก)</span>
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
            <div className="space-y-4">
              {/* If Single Mode Selected: Original Focused 2-Column Layout */}
              {selectedModes.length === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  {/* Left Column: QR Card */}
                  <div className="md:col-span-5 flex flex-col items-center justify-center p-5 bg-gradient-to-b from-slate-50 to-slate-100 rounded-2xl border border-slate-200 text-center">
                    <div className="bg-white p-3.5 rounded-2xl shadow-md border border-slate-200/80 mb-3 relative group">
                      {qrMap[selectedModes[0]] ? (
                        <img
                          src={qrMap[selectedModes[0]]}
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
                        <span className="line-clamp-2">{getUrlForMode(selectedModes[0])}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(getUrlForMode(selectedModes[0]))}
                          className="shrink-0 p-2 bg-white hover:bg-teal-50 text-teal-700 border border-slate-200 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs"
                          title="คัดลอกลิงก์"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอก</span>
                        </button>
                      </div>
                    </div>

                    {/* Primary Sharing & QR Download Buttons */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={handleCopyLineMessage}
                        className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/25 transition cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                        <span>คัดลอกส่ง LINE</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenLineShare}
                        className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#06C755] hover:bg-[#05b04c] text-white font-bold text-xs shadow-md shadow-[#06C755]/25 transition cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                        <span>แชร์ LINE ทันที</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadQr(selectedModes[0])}
                        className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>บันทึก QR (.png)</span>
                      </button>
                    </div>

                    {/* A4 Print / Save PDF Box with Portrait & Landscape Selector */}
                    <div className="p-3 bg-indigo-50/80 border border-indigo-200 rounded-xl space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                          <Printer className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>พิมพ์ออก A4 / บันทึก PDF</span>
                        </div>
                        {renderOrientationToggle()}
                      </div>

                      <div className="text-[11px] text-indigo-900/80 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          {printLayout.dimensionsLabel} • {printLayout.layoutHintTh}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePrint}
                          className="flex-1 min-w-[180px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/25 transition cursor-pointer"
                          title={`พิมพ์ออกกระดาษ ${printLayout.labelTh} หรือบันทึกเป็น PDF`}
                        >
                          <Printer className="w-4 h-4 shrink-0" />
                          <span>พิมพ์ออก A4 ({printLayout.shortLabelTh}) / บันทึก PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowPrintPreview((prev) => !prev)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border font-bold text-xs transition cursor-pointer ${
                            showPrintPreview
                              ? 'bg-indigo-100 border-indigo-300 text-indigo-900'
                              : 'bg-white hover:bg-indigo-50 border-indigo-200 text-indigo-700'
                          }`}
                          title="ดูตัวอย่างการจัดหน้ากระดาษ A4 ก่อนสั่งพิมพ์"
                        >
                          {showPrintPreview ? (
                            <EyeOff className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{showPrintPreview ? 'ซ่อนตัวอย่าง' : 'ตัวอย่าง A4'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Direct Open Button */}
                    <div className="pt-0.5">
                      <a
                        href={getUrlForMode(selectedModes[0])}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl font-bold text-xs transition"
                      >
                        <span>ทดลองเปิดหน้านี้ในแท็บใหม่</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* If Multiple Modes Selected (> 1): Multi-QR Cards Grid & Combined Actions */}
              {selectedModes.length > 1 && (
                <div className="space-y-4">
                  {/* Action Banner for Multi-Selection */}
                  <div className="p-3.5 bg-gradient-to-r from-indigo-50 via-teal-50 to-purple-50 border border-indigo-200 rounded-2xl space-y-3 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <div className="font-extrabold text-xs text-indigo-950 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-indigo-600" />
                          <span>รวม QR Code & ลิงก์ด่วนทั้ง {selectedModes.length} ระบบในแผ่นเดียว</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          เลือกแนวกระดาษ A4 (แนวตั้ง/แนวนอน) สำหรับพิมพ์หรือบันทึก PDF หรือกดส่งเข้า LINE ให้อาจารย์ได้ในครั้งเดียว
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyLineMessage}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/25 transition cursor-pointer"
                          title="คัดลอกข้อความรวมทุกลิงก์ส่งเข้า LINE"
                        >
                          <Share2 className="w-4 h-4" />
                          <span>คัดลอกส่ง LINE รวม</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleOpenLineShare}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#06C755] hover:bg-[#05b04c] text-white font-bold text-xs shadow-md shadow-[#06C755]/25 transition cursor-pointer"
                          title="แชร์เข้า LINE ทันที"
                        >
                          <span>แชร์ LINE</span>
                        </button>
                      </div>
                    </div>

                    {/* A4 Orientation & Print Control Bar */}
                    <div className="pt-2.5 border-t border-indigo-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-indigo-950">แนวกระดาษ A4:</span>
                        {renderOrientationToggle()}
                        <span className="text-[11px] text-slate-600">
                          {printLayout.layoutHintTh}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowPrintPreview((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-bold text-xs transition cursor-pointer ${
                            showPrintPreview
                              ? 'bg-indigo-100 border-indigo-300 text-indigo-900'
                              : 'bg-white hover:bg-indigo-50 border-indigo-200 text-indigo-700'
                          }`}
                          title="ดูตัวอย่างการจัดหน้ากระดาษ A4 ก่อนสั่งพิมพ์"
                        >
                          {showPrintPreview ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>{showPrintPreview ? 'ซ่อนตัวอย่าง' : 'ตัวอย่าง A4'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePrint}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/25 transition cursor-pointer"
                          title={`พิมพ์เอกสาร ${printLayout.labelTh} รวมทุกระบบที่เลือก หรือบันทึก PDF`}
                        >
                          <Printer className="w-4 h-4" />
                          <span>พิมพ์ออก A4 ({printLayout.shortLabelTh}) / บันทึก PDF</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Multi-QR Responsive Grid */}
                  <div
                    className={`grid gap-3.5 ${
                      selectedModes.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : selectedModes.length === 3
                        ? 'grid-cols-1 sm:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                    }`}
                  >
                    {selectedModes.map((mId) => {
                      const cfg = ACCESS_MODES.find((m) => m.id === mId);
                      if (!cfg) return null;
                      const qr = qrMap[mId];
                      const url = getUrlForMode(mId);

                      return (
                        <div
                          key={mId}
                          className={`p-3.5 bg-white rounded-2xl border-2 ${cfg.borderColor} shadow-xs flex flex-col justify-between text-center relative group hover:shadow-md transition`}
                        >
                          <div>
                            <div className="flex items-center justify-center gap-1.5 font-bold text-xs text-slate-900 pb-2 border-b border-slate-100">
                              <cfg.icon className="w-4 h-4 text-slate-800 shrink-0" />
                              <span>{cfg.label}</span>
                            </div>

                            <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80 my-2.5 flex items-center justify-center">
                              {qr ? (
                                <img
                                  src={qr}
                                  alt={cfg.label}
                                  className="w-32 h-32 sm:w-36 sm:h-36 object-contain rounded-lg"
                                />
                              ) : (
                                <div className="w-32 h-32 flex items-center justify-center text-[10px] text-slate-400">
                                  กำลังสร้าง QR...
                                </div>
                              )}
                            </div>

                            <p className="text-[10.5px] text-slate-500 line-clamp-2 px-1">
                              {cfg.description}
                            </p>
                          </div>

                          <div className="pt-2.5 mt-2 border-t border-slate-100 space-y-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyLink(url)}
                              className="w-full py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-lg transition flex items-center justify-center gap-1 cursor-pointer"
                              title="คัดลอกลิงก์เฉพาะระบบนี้"
                            >
                              <Copy className="w-3 h-3" />
                              <span>คัดลอกลิงก์</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadQr(mId)}
                              className="w-full py-1.5 px-2 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-medium text-[10.5px] rounded-lg transition flex items-center justify-center gap-1 cursor-pointer"
                              title="บันทึกภาพ QR นี้เป็นไฟล์ .png"
                            >
                              <Download className="w-3 h-3" />
                              <span>บันทึกภาพ QR</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live A4 Print Preview Panel (Portrait / Landscape) */}
              {showPrintPreview && (
                <div className="rounded-2xl border-2 border-indigo-200 bg-slate-100/90 overflow-hidden shadow-inner animate-in fade-in slide-in-from-top-1">
                  <div className="px-4 py-2.5 bg-indigo-950 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-indigo-300 shrink-0" />
                      <span className="font-bold">
                        ตัวอย่างหน้าพิมพ์ {printLayout.labelTh}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-indigo-100">
                        {printLayout.dimensionsLabel}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {renderOrientationToggle()}
                      <button
                        type="button"
                        onClick={handlePrint}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-[11px] transition cursor-pointer shadow-xs"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>สั่งพิมพ์ / บันทึก PDF</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 overflow-x-auto">
                    <div
                      className={`mx-auto bg-white text-slate-900 rounded-lg shadow-lg border border-slate-300 p-5 sm:p-6 flex flex-col justify-between transition-all duration-200 ${
                        printOrientation === 'LANDSCAPE'
                          ? 'min-w-[680px] max-w-[820px] min-h-[480px]'
                          : 'max-w-[580px] min-h-[720px]'
                      }`}
                    >
                      {renderPrintableSheet()}
                    </div>
                  </div>
                </div>
              )}

              {/* Helpful Instruction Tip for Mobile Users */}
              <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">คำแนะนำสำหรับอาจารย์:</span> เมื่อเปิดลิงก์บน Safari (iPhone) ให้กดปุ่ม <strong>แชร์ ➔ &quot;เพิ่มไปยังหน้าจอโฮม&quot; (Add to Home Screen)</strong> หรือใน Chrome (Android) ให้กด <strong>จุดสามจุด ➔ &quot;เพิ่มลงในหน้าจอหลัก&quot;</strong> จะสามารถแตะเปิดใช้งานได้เหมือนแอปโดยไม่ต้องค้นหาลิงก์ใหม่อีกเลย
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
                        const targetM = selectedModes[0] || 'ROLL_CALL';
                        const courseUrl = `${origin}/attendance?course=${encodeURIComponent(c.courseCode)}&mode=${targetM}&semester=${currentAcademic?.semester}&year=${currentAcademic?.academicYear}`;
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
