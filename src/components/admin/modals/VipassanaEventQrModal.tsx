'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Copy,
  CheckCircle2,
  Printer,
  Camera,
  Award,
  ExternalLink,
  Smartphone,
  Sparkles,
  Calendar,
  MapPin,
  ScanLine,
  Layers,
  FileText,
  Square,
  CheckSquare,
  Maximize2,
} from 'lucide-react';
import type { StudentEvent } from '@/types';
import { syncDynamicPrintStyle } from '@/lib/print/a4PrintStyles';
import {
  ALL_VIPASSANA_QR_KEYS,
  VIPASSANA_QR_PRINT_STYLE_ID,
  buildVipassanaQrPrintCss,
  getDefaultOrientationForLayout,
  getTotalPrintPages,
  resolveOnePerPageSheets,
  toggleOnePerPageSelection,
  type VipassanaQrCardKey,
  type VipassanaQrPageOrientation,
  type VipassanaQrPrintLayout,
} from './vipassanaQrPrintConfig';

interface VipassanaEventQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent | null;
}

interface QrCardVisualConfig {
  shortLabel: string;
  badgeText: string;
  badgeBg: string;
  badgeIcon: React.ReactNode;
  title: string;
  titleColor: string;
  description: string;
  borderColor: string;
  bgGradient: string;
  accentSoftBg: string;
  qrDataUrl: string;
  qrBorder: string;
  scanHint: string;
  hintColor: string;
  url: string;
  copyKey: VipassanaQrCardKey;
  copyLabel: string;
  btnBg: string;
  steps: [string, string, string];
}

export const VipassanaEventQrModal: React.FC<VipassanaEventQrModalProps> = ({
  isOpen,
  onClose,
  event,
}) => {
  const [smartQrDataUrl, setSmartQrDataUrl] = useState<string>('');
  const [scanQrDataUrl, setScanQrDataUrl] = useState<string>('');
  const [specialScanQrDataUrl, setSpecialScanQrDataUrl] = useState<string>('');
  const [interviewQrDataUrl, setInterviewQrDataUrl] = useState<string>('');
  const [seatInspectQrDataUrl, setSeatInspectQrDataUrl] = useState<string>('');
  const [seatScanQrDataUrl, setSeatScanQrDataUrl] = useState<string>('');
  const [seatingQrDataUrl, setSeatingQrDataUrl] = useState<string>('');
  const [copiedMode, setCopiedMode] = useState<string | null>(null);

  // Print Layout States
  const [printLayout, setPrintLayout] = useState<VipassanaQrPrintLayout>('TWO_PAGES');
  const [pageOrientation, setPageOrientation] =
    useState<VipassanaQrPageOrientation>('LANDSCAPE');
  const [selectedSingleSheets, setSelectedSingleSheets] = useState<VipassanaQrCardKey[]>([
    ...ALL_VIPASSANA_QR_KEYS,
  ]);
  const [singlePrintTarget, setSinglePrintTarget] = useState<VipassanaQrCardKey | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://ne-ser-fb.vercel.app';

  const smartUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=AUTO`
    : '';
  const scanUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=SCAN`
    : '';
  const specialScanUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=SPECIAL_SCAN`
    : '';
  const interviewUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=INTERVIEW&scan=1`
    : '';
  const seatInspectUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=SEAT_INSPECT`
    : '';
  const seatScanUrl = event
    ? `${origin}/admin?tab=EVENTS&eventId=${encodeURIComponent(event.id)}&action=SEAT_SCAN`
    : '';
  const seatingUrl = event
    ? `${origin}/events/seating?eventId=${encodeURIComponent(event.id)}`
    : '';

  // Sync dynamic A4 @page print stylesheet into document.head while modal is open
  useEffect(() => {
    if (!isOpen || !event) return;
    const css = buildVipassanaQrPrintCss(printLayout, pageOrientation);
    return syncDynamicPrintStyle(VIPASSANA_QR_PRINT_STYLE_ID, css);
  }, [isOpen, event, printLayout, pageOrientation]);

  // Trigger single-sheet print when user clicks "พิมพ์เฉพาะแผ่นนี้" on a 1:1 poster
  useEffect(() => {
    if (!singlePrintTarget) return;
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;

    const handleAfterPrint = () => {
      setSinglePrintTarget(null);
    };

    window.addEventListener('afterprint', handleAfterPrint);
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (!cancelled) {
          window.print();
        }
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [singlePrintTarget]);

  useEffect(() => {
    if (!isOpen || !event) return;
    let active = true;

    // Ultra-high resolution (width: 800) for razor-sharp printing including full-page 1:1 A4 posters
    Promise.all([
      QRCode.toDataURL(smartUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#1e1b4b', light: '#ffffff' },
      }),
      QRCode.toDataURL(scanUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#064e3b', light: '#ffffff' },
      }),
      QRCode.toDataURL(specialScanUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#7c2d12', light: '#ffffff' },
      }),
      QRCode.toDataURL(interviewUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#78350f', light: '#ffffff' },
      }),
      QRCode.toDataURL(seatInspectUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#312e81', light: '#ffffff' },
      }),
      QRCode.toDataURL(seatScanUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#047857', light: '#ffffff' },
      }),
      QRCode.toDataURL(seatingUrl, {
        width: 800,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0f172a', light: '#ffffff' },
      }),
    ])
      .then(([smart, scan, specialScan, interview, seatInspect, seatScan, seating]) => {
        if (!active) return;
        setSmartQrDataUrl(smart);
        setScanQrDataUrl(scan);
        setSpecialScanQrDataUrl(specialScan);
        setInterviewQrDataUrl(interview);
        setSeatInspectQrDataUrl(seatInspect);
        setSeatScanQrDataUrl(seatScan);
        setSeatingQrDataUrl(seating);
      })
      .catch((err) => console.error('QR generation failed:', err));

    return () => {
      active = false;
    };
  }, [isOpen, event, smartUrl, scanUrl, specialScanUrl, interviewUrl, seatInspectUrl, seatScanUrl, seatingUrl]);

  const sheetsToRender = useMemo(
    () => resolveOnePerPageSheets(selectedSingleSheets, singlePrintTarget),
    [selectedSingleSheets, singlePrintTarget]
  );

  const totalPrintPages = useMemo(
    () => getTotalPrintPages(printLayout, selectedSingleSheets.length),
    [printLayout, selectedSingleSheets.length]
  );

  if (!isOpen || !event) return null;

  const handleSelectLayout = (nextLayout: VipassanaQrPrintLayout) => {
    setSinglePrintTarget(null);
    setPrintLayout(nextLayout);
    setPageOrientation(getDefaultOrientationForLayout(nextLayout));
  };

  const handlePrintAll = () => {
    setSinglePrintTarget(null);
    window.print();
  };

  const handleCopyText = async (text: string, mode: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 2500);
    } catch {
      alert('ไม่สามารถคัดลอกได้ กรุณาคัดลอกจากลิงก์โดยตรง');
    }
  };

  const dateRange =
    event.startDate && event.endDate && event.startDate !== event.endDate
      ? `${new Date(event.startDate).toLocaleDateString('th-TH')} - ${new Date(event.endDate).toLocaleDateString('th-TH')}`
      : event.startDate
      ? new Date(event.startDate).toLocaleDateString('th-TH')
      : 'ตามกำหนดการโครงการ';

  const eventLocation = event.location || 'อาคารปฏิบัติธรรมโพธิญาณมหาวิชชาลัย จ.นครปฐม';

  const handleCopyLineSummary = () => {
    const message = [
      `☸️ แจ้งลิงก์เข้าระบบปฏิบัติงานบนมือถือ (ประจำโครงการ)`,
      `📌 โครงการ: ${event.title}`,
      `📅 วันที่: ${dateRange}`,
      `📍 สถานที่: ${event.location || 'อาคารโพธิญาณมหาวิชชาลัย จ.นครปฐม'}`,
      ``,
      `🔗 1) ลิงก์รวมอัจฉริยะ (พาเข้าหน้าตามบทบาทอัตโนมัติ):`,
      `${smartUrl}`,
      ``,
      `📷 2) สำหรับอาจารย์/เจ้าหน้าที่ผู้ดูแล (เปิดหน้าสแกนเช็คชื่อ 4 รอบ & เลือกกลุ่ม):`,
      `${scanUrl}`,
      ``,
      `🙏 3) สำหรับจุดลงทะเบียนวันแรก / พิธีเปิด & บรรยายพิเศษ (สแกนรับบัตร + เช็คเข้าพิธีเปิด/บรรยาย):`,
      `${specialScanUrl}`,
      ``,
      `🧘 4) สำหรับพระวิปัสสนาจารย์ (สแกนแล้วเปิดกล้องส่องป้ายนิสิตเข้าหน้าสอบอารมณ์สติปัฏฐาน 4 ทันที):`,
      `${interviewUrl}`,
      ``,
      `📅 5) สำหรับอาจารย์เดินตรวจที่นั่งรายวัน (เปิดผังตรวจวันนี้+รอบปัจจุบันทันที จับสแกนแล้วไม่อยู่):`,
      `${seatInspectUrl}`,
      ``,
      `🎫 6) สำหรับเจ้าหน้าที่จุดทางเข้าห้อง (เปิดจุดสแกนตรวจเช็คผู้เข้าที่นั่งบนมือถือ):`,
      `${seatScanUrl}`,
      ``,
      `🪑 7) สำหรับผู้เข้าร่วม (สแกนค้นหาที่นั่ง & ดูผังห้องจริงด้วยตนเอง ไม่ต้องล็อกอิน):`,
      `${seatingUrl}`,
      ``,
      `💡 วิธีใช้งานบนมือถือ: กดลิงก์หรือสแกน QR Code -> เข้าสู่ระบบ -> เปิดกล้องสแกนป้ายคล้องคอนิสิตหรือตรวจสอบที่นั่งได้ทันที`,
    ].join('\n');

    handleCopyText(message, 'LINE_ALL');
  };

  // -------------------------------------------------------------
  // Card Configurations
  // -------------------------------------------------------------
  const cardsConfig: Record<VipassanaQrCardKey, QrCardVisualConfig> = {
    SMART: {
      shortLabel: '1. อัตโนมัติตามสิทธิ์',
      badgeText: 'แนะนำ • QR เดียวใช้ได้ทุกบทบาท',
      badgeBg: 'bg-indigo-600 text-white',
      badgeIcon: <Sparkles className="w-3.5 h-3.5 text-amber-300" />,
      title: 'QR เข้าระบบอัตโนมัติตามสิทธิ์',
      titleColor: 'text-indigo-950',
      description:
        'สแกนแล้วระบบตรวจสอบสิทธิ์ให้อัตโนมัติ: พระวิปัสสนาจารย์ เข้าหน้าสอบอารมณ์ / อาจารย์และเจ้าหน้าที่ เข้าหน้าสแกนเช็คชื่อ',
      borderColor: 'border-2 border-indigo-400',
      bgGradient: 'bg-gradient-to-b from-indigo-50/70 via-white to-indigo-50/30',
      accentSoftBg: 'bg-indigo-50 border-indigo-200 text-indigo-950',
      qrDataUrl: smartQrDataUrl,
      qrBorder: 'border-indigo-300',
      scanHint: 'สแกนด้วยกล้องมือถือหรือแอป LINE',
      hintColor: 'text-indigo-800',
      url: smartUrl,
      copyKey: 'SMART',
      copyLabel: 'คัดลอกลิงก์รวมโครงการนี้',
      btnBg: 'bg-indigo-600 hover:bg-indigo-700',
      steps: [
        'เปิดกล้องมือถือหรือแอป LINE สแกน QR Code ด้านบน',
        'เข้าสู่ระบบด้วยบัญชีอาจารย์ เจ้าหน้าที่ หรือพระวิปัสสนาจารย์',
        'ระบบเปิดหน้าปฏิบัติงานตามสิทธิ์ของท่านให้อัตโนมัติทันที',
      ],
    },
    SCAN: {
      shortLabel: '2. สแกนเช็คชื่อ 4 รอบ',
      badgeText: 'สำหรับอาจารย์ & เจ้าหน้าที่ผู้ดูแล',
      badgeBg: 'bg-emerald-600 text-white',
      badgeIcon: <Camera className="w-3.5 h-3.5" />,
      title: 'หน้าสแกนตรวจเช็คชื่อ 4 รอบ',
      titleColor: 'text-emerald-950',
      description:
        'เปิดตรงไปหน้า จุดสแกนเช็คชื่อสด สามารถเลือกกลุ่มที่ท่านดูแล แล้วเปิดกล้องมือถือสแกนป้ายคล้องคอนิสิตหรือติ๊กเช็คชื่อรายกลุ่มทันที',
      borderColor: 'border-2 border-emerald-400',
      bgGradient: 'bg-gradient-to-b from-emerald-50/70 via-white to-emerald-50/30',
      accentSoftBg: 'bg-emerald-50 border-emerald-200 text-emerald-950',
      qrDataUrl: scanQrDataUrl,
      qrBorder: 'border-emerald-300',
      scanHint: 'เข้าหน้าสแกนเช็คชื่อ 4 รอบทันที',
      hintColor: 'text-emerald-800',
      url: scanUrl,
      copyKey: 'SCAN',
      copyLabel: 'คัดลอกลิงก์สแกนเช็คชื่อ',
      btnBg: 'bg-emerald-600 hover:bg-emerald-700',
      steps: [
        'สแกน QR Code เพื่อเปิดจุดสแกนเช็คชื่อ 4 รอบบนมือถือ',
        'เลือกรอบเวลาปฏิบัติธรรมและกลุ่มนิสิตที่ท่านรับผิดชอบ',
        'กดเปิดกล้องส่องป้ายคล้องคอนิสิตเพื่อบันทึกเวลาได้ทันที',
      ],
    },
    SPECIAL_SCAN: {
      shortLabel: '3. พิธีเปิด & บรรยายพิเศษ',
      badgeText: 'วันแรก / พิธีเปิด / บรรยายพิเศษ',
      badgeBg: 'bg-orange-600 text-white',
      badgeIcon: <Sparkles className="w-3.5 h-3.5 text-amber-200" />,
      title: 'สแกนพิธีเปิด รับบัตร & บรรยายพิเศษ',
      titleColor: 'text-orange-950',
      description:
        'เปิดตรงเข้าโหมดสแกนพิธีเปิดโครงการฯ รับบัตรคล้องคอวันแรก หรือบรรยายพิเศษจากผู้บริหารทันที (และยังกดสลับไปสแกน 4 รอบปกติได้ตลอด)',
      borderColor: 'border-2 border-orange-400',
      bgGradient: 'bg-gradient-to-b from-orange-50/70 via-white to-amber-50/30',
      accentSoftBg: 'bg-orange-50 border-orange-200 text-orange-950',
      qrDataUrl: specialScanQrDataUrl,
      qrBorder: 'border-orange-300',
      scanHint: 'เข้าจุดสแกนพิธีเปิด / รับบัตร / บรรยายพิเศษทันที',
      hintColor: 'text-orange-800',
      url: specialScanUrl,
      copyKey: 'SPECIAL_SCAN',
      copyLabel: 'คัดลอกลิงก์พิธีเปิด/บรรยาย',
      btnBg: 'bg-orange-600 hover:bg-orange-700',
      steps: [
        'สแกน QR Code เพื่อเปิดจุดสแกนโหมดพิธีเปิด/บรรยายพิเศษบนมือถือทันที',
        'เลือกหัวข้อกิจกรรม (พิธีเปิดรับบัตร หรือบรรยายพิเศษ) และโหมดบันทึก',
        'เปิดกล้องส่องป้ายคล้องคอเดิมของนิสิต (สลับกลับ 4 รอบปกติได้ด้านบน)',
      ],
    },
    INTERVIEW: {
      shortLabel: '4. สอบอารมณ์สติปัฏฐาน 4',
      badgeText: 'สำหรับพระวิปัสสนาจารย์',
      badgeBg: 'bg-amber-600 text-white',
      badgeIcon: <Award className="w-3.5 h-3.5" />,
      title: 'สแกนบัตรเข้าสอบอารมณ์สติปัฏฐาน 4',
      titleColor: 'text-amber-950',
      description:
        'สแกน QR ใบนี้แล้วเปิดกล้องสแกนป้ายคล้องคอนิสิตทันที เพื่อเด้งเข้าหน้าสอบอารมณ์ของนิสิตรูปนั้นพร้อมประวัติรอบก่อนหน้าและข้อมูลนิสิตครบถ้วน',
      borderColor: 'border-2 border-amber-400',
      bgGradient: 'bg-gradient-to-b from-amber-50/70 via-white to-amber-50/30',
      accentSoftBg: 'bg-amber-50 border-amber-200 text-amber-950',
      qrDataUrl: interviewQrDataUrl,
      qrBorder: 'border-amber-300',
      scanHint: 'เปิดกล้องสแกนบัตรนิสิตสอบอารมณ์ทันที',
      hintColor: 'text-amber-800',
      url: interviewUrl,
      copyKey: 'INTERVIEW',
      copyLabel: 'คัดลอกลิงก์สอบอารมณ์',
      btnBg: 'bg-amber-600 hover:bg-amber-700',
      steps: [
        'สแกน QR Code ด้านบน ระบบจะเปิดกล้องสแกนบัตรสอบอารมณ์บนมือถือให้ทันที',
        'นำกล้องส่องที่ QR บนป้ายคล้องคอนิสิต เพื่อเปิดประวัติรอบก่อนและฟอร์มของนิสิตรูปนั้น',
        'ติ๊กประเมินสติปัฏฐาน 4 และกด "บันทึก & สแกนรูปถัดไป" ได้ต่อเนื่องทันที',
      ],
    },
    SEAT_INSPECT: {
      shortLabel: '5. ตรวจที่นั่งรายวัน',
      badgeText: 'สำหรับอาจารย์เดินตรวจในห้อง',
      badgeBg: 'bg-violet-700 text-white',
      badgeIcon: <Calendar className="w-3.5 h-3.5 text-amber-300" />,
      title: 'ตรวจเช็คที่นั่งรายวัน (เปิดตรงทันที)',
      titleColor: 'text-violet-950',
      description:
        'สแกนแล้วเด้งเข้าหน้า "ตรวจรายวัน" พร้อมเลือกวันปัจจุบันและรอบเวลาปัจจุบันให้อัตโนมัติ สำหรับเดินตรวจจับเคสสแกนเข้าแล้วแต่ที่นั่งว่าง',
      borderColor: 'border-2 border-violet-400',
      bgGradient: 'bg-gradient-to-b from-violet-50/70 via-white to-indigo-50/30',
      accentSoftBg: 'bg-violet-50 border-violet-200 text-violet-950',
      qrDataUrl: seatInspectQrDataUrl,
      qrBorder: 'border-violet-300',
      scanHint: 'เข้าหน้าตรวจที่นั่งรายวันของวันนี้ทันที',
      hintColor: 'text-violet-800',
      url: seatInspectUrl,
      copyKey: 'SEAT_INSPECT',
      copyLabel: 'คัดลอกลิงก์ตรวจที่นั่งรายวัน',
      btnBg: 'bg-violet-700 hover:bg-violet-800',
      steps: [
        'สแกน QR Code ระบบจะเปิดผังตรวจรายวันของวันนี้ + รอบปัจจุบันให้ทันที',
        'กดปุ่ม "อยู่ครบ" แล้วเดินดูตามแถว แตะเฉพาะที่นั่งที่ว่างเพื่อมาร์กว่าไม่อยู่',
        'ดูสรุปรายชื่อผู้สแกนแต่ไม่นั่งได้ทันทีที่ปุ่มสีแดง "🚨 ว่าง"',
      ],
    },
    SEAT_SCAN: {
      shortLabel: '6. สแกนเข้าที่นั่ง',
      badgeText: 'สำหรับเจ้าหน้าที่จุดเข้าห้อง',
      badgeBg: 'bg-teal-700 text-white',
      badgeIcon: <ScanLine className="w-3.5 h-3.5 text-teal-200" />,
      title: 'สแกนตรวจเช็คผู้เข้าที่นั่ง',
      titleColor: 'text-teal-950',
      description:
        'เปิดตรงไปหน้า จุดสแกนเช็คชื่อเข้าที่นั่ง ส่องป้ายคล้องคอเพื่อตรวจเช็คอินและแจ้งเลขที่นั่ง/แถวทันที',
      borderColor: 'border-2 border-teal-400',
      bgGradient: 'bg-gradient-to-b from-teal-50/70 via-white to-teal-50/30',
      accentSoftBg: 'bg-teal-50 border-teal-200 text-teal-950',
      qrDataUrl: seatScanQrDataUrl,
      qrBorder: 'border-teal-300',
      scanHint: 'เข้าหน้าสแกนเช็คอินที่นั่งทันที',
      hintColor: 'text-teal-800',
      url: seatScanUrl,
      copyKey: 'SEAT_SCAN',
      copyLabel: 'คัดลอกลิงก์สแกนที่นั่ง',
      btnBg: 'bg-teal-700 hover:bg-teal-800',
      steps: [
        'สแกน QR Code เพื่อเปิดจุดสแกนตรวจเช็คผู้เข้าที่นั่งบนมือถือ',
        'เปิดกล้องส่องป้ายคล้องคอผู้เข้าร่วมบริเวณประตูทางเข้าห้อง',
        'ระบบแสดงเลขที่นั่ง แถว และยืนยันการเช็คอินเข้าห้องทันที',
      ],
    },
    SEATING: {
      shortLabel: '7. ค้นหาผังที่นั่งตนเอง',
      badgeText: 'สำหรับผู้เข้าร่วม • ไม่ต้องล็อกอิน',
      badgeBg: 'bg-slate-900 text-amber-300',
      badgeIcon: <MapPin className="w-3.5 h-3.5 text-amber-400" />,
      title: 'จุดค้นหาผังที่นั่งตนเอง',
      titleColor: 'text-slate-950',
      description:
        'ติดป้ายหน้าหอประชุม ให้ผู้เข้าร่วมสแกนเพื่อหาที่นั่งและดูผังห้องจริงด้วยตนเอง',
      borderColor: 'border-2 border-slate-400',
      bgGradient: 'bg-gradient-to-b from-slate-50/70 via-white to-slate-50/30',
      accentSoftBg: 'bg-slate-50 border-slate-200 text-slate-900',
      qrDataUrl: seatingQrDataUrl,
      qrBorder: 'border-slate-300',
      scanHint: 'สแกนเพื่อค้นหาที่นั่งตนเอง',
      hintColor: 'text-slate-700',
      url: seatingUrl,
      copyKey: 'SEATING',
      copyLabel: 'คัดลอกลิงก์ผังที่นั่ง',
      btnBg: 'bg-slate-900 hover:bg-slate-800',
      steps: [
        'เปิดกล้องมือถือหรือแอป LINE สแกน QR Code (ไม่ต้องเข้าสู่ระบบ)',
        'กรอกชื่อ-นามสกุล หรือรหัสนิสิตเพื่อค้นหาที่นั่งของตนเอง',
        'ดูเลขที่นั่ง แถว และตำแหน่งบนแผนผังหอประชุมได้ทันที',
      ],
    },
  };

  // Helper to render an individual QR Card (for 2-page & 1-page layouts)
  const renderCard = (
    type: VipassanaQrCardKey,
    variant: 'compact' | 'normal' | 'large' = 'normal'
  ) => {
    const cfg = cardsConfig[type];

    const paddingClass =
      variant === 'compact'
        ? 'p-2.5 print:p-2'
        : variant === 'large'
        ? 'p-5 print:p-4'
        : 'p-4 print:p-3';

    const spaceClass =
      variant === 'compact'
        ? 'space-y-1.5 print:space-y-1'
        : variant === 'large'
        ? 'space-y-3 print:space-y-2'
        : 'space-y-2.5 print:space-y-1.5';

    const qrSizeClass =
      variant === 'compact'
        ? 'w-28 h-28 print:w-26 print:h-26'
        : variant === 'large'
        ? 'w-52 h-52 print:w-44 print:h-44'
        : 'w-44 h-44 print:w-36 print:h-36';

    const titleSizeClass =
      variant === 'compact'
        ? 'text-xs font-black'
        : variant === 'large'
        ? 'text-base sm:text-lg font-black'
        : 'text-sm font-extrabold';

    const descSizeClass =
      variant === 'compact'
        ? 'text-[10px] leading-snug line-clamp-2'
        : variant === 'large'
        ? 'text-xs leading-relaxed text-slate-700'
        : 'text-[11px] text-slate-600 leading-relaxed';

    return (
      <div
        key={type}
        className={`rounded-2xl ${cfg.borderColor} ${cfg.bgGradient} ${paddingClass} flex flex-col justify-between ${spaceClass} shadow-xs print:shadow-none page-break-inside-avoid print:break-inside-avoid transition`}
      >
        <div className="space-y-1 text-center">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${cfg.badgeBg}`}
          >
            {cfg.badgeIcon}
            <span>{cfg.badgeText}</span>
          </span>
          <h4 className={`${titleSizeClass} ${cfg.titleColor}`}>{cfg.title}</h4>
          <p className={descSizeClass}>{cfg.description}</p>
        </div>

        <div className="flex flex-col items-center justify-center py-1">
          {cfg.qrDataUrl ? (
            <img
              src={cfg.qrDataUrl}
              alt={cfg.title}
              className={`${qrSizeClass} rounded-2xl border-2 ${cfg.qrBorder} bg-white p-2 shadow-xs object-contain`}
            />
          ) : (
            <div
              className={`${qrSizeClass} rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-400`}
            >
              กำลังสร้าง QR...
            </div>
          )}
          <span className={`text-[10px] font-bold ${cfg.hintColor} mt-1 text-center`}>
            {cfg.scanHint}
          </span>
        </div>

        <div className="space-y-1 print:hidden pt-1">
          <button
            type="button"
            onClick={() => handleCopyText(cfg.url, cfg.copyKey)}
            className={`w-full py-1.5 px-3 rounded-xl ${cfg.btnBg} text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs`}
          >
            {copiedMode === cfg.copyKey ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>คัดลอกลิงก์แล้ว!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{cfg.copyLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  // Helper to render a full-page 1:1 A4 poster sheet (1 QR per 1 A4 page)
  const renderSingleA4Poster = (
    type: VipassanaQrCardKey,
    index: number,
    total: number
  ) => {
    const cfg = cardsConfig[type];
    const isLandscape = pageOrientation === 'LANDSCAPE';
    const sheetNumber = index + 1;

    return (
      <div
        key={type}
        className={`qr-single-sheet bg-white rounded-3xl print:rounded-2xl ${cfg.borderColor} ${
          isLandscape
            ? 'max-w-[1040px] p-5 sm:p-6 print:p-5'
            : 'max-w-[760px] p-6 sm:p-8 print:p-6'
        } mx-auto w-full shadow-md print:shadow-none flex flex-col justify-between gap-4 print:gap-3`}
      >
        {/* Screen-only Sheet Utility Bar (hidden on print) */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dashed border-slate-200 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-extrabold text-[11px]">
              แผ่นที่ {sheetNumber} / {total}
            </span>
            <span className="text-slate-500 font-semibold text-[11px]">
              1:1 เต็มแผ่น A4 ({isLandscape ? 'แนวนอน 297 × 210 มม.' : 'แนวตั้ง 210 × 297 มม.'})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyText(cfg.url, cfg.copyKey)}
              className={`px-3 py-1.5 rounded-xl ${cfg.btnBg} text-white font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer shadow-2xs`}
            >
              {copiedMode === cfg.copyKey ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  <span>คัดลอกลิงก์แล้ว!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอกลิงก์</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSinglePrintTarget(type)}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
              title={`สั่งพิมพ์เฉพาะแผ่น "${cfg.title}" 1 แผ่น A4`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>พิมพ์เฉพาะแผ่นนี้</span>
            </button>
          </div>
        </div>

        {/* Printable Poster Body */}
        {isLandscape ? (
          <>
            {/* LANDSCAPE 1:1 HEADER */}
            <div className="flex items-start justify-between gap-4 border-b-2 border-slate-200 pb-3">
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                  <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                  <span>จุดสแกน QR Code ประจำโครงการ • คณะพุทธศาสตร์ มจร.</span>
                </div>
                <h2 className="text-lg sm:text-xl print:text-[19px] font-black text-slate-900 leading-snug">
                  {event.title}
                </h2>
              </div>
              <div className="text-right shrink-0 space-y-1 text-xs text-slate-600">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-extrabold text-[11px]">
                  แผ่นที่ {sheetNumber} / {total}
                </div>
                <div className="flex items-center justify-end gap-1 font-semibold">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>{dateRange}</span>
                </div>
                <div className="flex items-center justify-end gap-1 font-semibold">
                  <MapPin className="w-3.5 h-3.5 text-rose-500" />
                  <span>{eventLocation}</span>
                </div>
              </div>
            </div>

            {/* LANDSCAPE 1:1 HERO (2 Columns: Giant QR Left + Details Right) */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 print:grid-cols-12 gap-6 items-center py-2">
              <div className="md:col-span-5 print:col-span-5 flex flex-col items-center justify-center">
                {cfg.qrDataUrl ? (
                  <div
                    className={`p-3 rounded-3xl border-4 ${cfg.qrBorder} bg-white shadow-sm print:shadow-none`}
                  >
                    <img
                      src={cfg.qrDataUrl}
                      alt={cfg.title}
                      className="w-56 h-56 sm:w-64 sm:h-64 print:w-[90mm] print:h-[90mm] object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-56 h-56 sm:w-64 sm:h-64 print:w-[90mm] print:h-[90mm] rounded-3xl border-2 border-slate-200 bg-slate-50 flex items-center justify-center text-sm text-slate-400">
                    กำลังสร้าง QR...
                  </div>
                )}
                <div
                  className={`mt-2.5 text-sm print:text-[14px] font-black ${cfg.hintColor} text-center`}
                >
                  {cfg.scanHint}
                </div>
              </div>

              <div className="md:col-span-7 print:col-span-7 space-y-3.5 text-left">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs print:text-[12px] font-extrabold ${cfg.badgeBg}`}
                  >
                    {cfg.badgeIcon}
                    <span>{cfg.badgeText}</span>
                  </span>
                  <h3
                    className={`text-2xl sm:text-3xl print:text-[26px] font-black ${cfg.titleColor} mt-2 leading-tight`}
                  >
                    {cfg.title}
                  </h3>
                  <p className="text-sm print:text-[13px] text-slate-700 leading-relaxed mt-1.5">
                    {cfg.description}
                  </p>
                </div>

                <div className={`p-3.5 rounded-2xl border ${cfg.accentSoftBg} space-y-1.5`}>
                  <div className="text-xs font-black flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4" />
                    <span>ขั้นตอนการใช้งาน:</span>
                  </div>
                  <ol className="space-y-1 text-xs print:text-[11.5px] text-slate-700 list-decimal list-inside">
                    {cfg.steps.map((step, stepIdx) => (
                      <li key={stepIdx} className="leading-snug">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="pt-1">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">
                    Direct Mobile URL
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[10.5px] text-slate-700 break-all">
                    {cfg.url}
                  </div>
                </div>
              </div>
            </div>

            {/* LANDSCAPE 1:1 FOOTER */}
            <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-500">
              <span>💡 สแกนด้วยกล้องสมาร์ทโฟนหรือแอป LINE เพื่อเข้าใช้งานทันที</span>
              <span className="font-bold text-slate-700">
                ระบบบริการออนไลน์ คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
              </span>
            </div>
          </>
        ) : (
          <>
            {/* PORTRAIT 1:1 HEADER */}
            <div className="text-center space-y-2 border-b-2 border-slate-200 pb-4 print:pb-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-extrabold inline-flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                  <span>จุดสแกน QR Code ประจำโครงการ • คณะพุทธศาสตร์ มจร.</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-black">
                  แผ่นที่ {sheetNumber} / {total}
                </span>
              </div>

              <h2 className="text-lg sm:text-2xl print:text-[21px] font-black text-slate-900 leading-snug pt-0.5">
                {event.title}
              </h2>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-sm print:text-[12px] text-slate-600 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-600" />
                  <span>{dateRange}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-rose-500" />
                  <span>{eventLocation}</span>
                </span>
              </div>
            </div>

            {/* PORTRAIT 1:1 CENTER HERO */}
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 print:space-y-3.5 py-2">
              <div className="space-y-2 max-w-xl">
                <span
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm print:text-[13px] font-extrabold shadow-2xs ${cfg.badgeBg}`}
                >
                  {cfg.badgeIcon}
                  <span>{cfg.badgeText}</span>
                </span>
                <h3
                  className={`text-2xl sm:text-3xl print:text-[28px] font-black ${cfg.titleColor} leading-tight`}
                >
                  {cfg.title}
                </h3>
                <p className="text-xs sm:text-sm print:text-[13px] text-slate-700 leading-relaxed">
                  {cfg.description}
                </p>
              </div>

              <div className="flex flex-col items-center justify-center">
                {cfg.qrDataUrl ? (
                  <div
                    className={`p-3.5 sm:p-4 print:p-3.5 rounded-3xl border-4 ${cfg.qrBorder} bg-white shadow-sm print:shadow-none`}
                  >
                    <img
                      src={cfg.qrDataUrl}
                      alt={cfg.title}
                      className="w-64 h-64 sm:w-80 sm:h-80 print:w-[100mm] print:h-[100mm] object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-64 h-64 sm:w-80 sm:h-80 print:w-[100mm] print:h-[100mm] rounded-3xl border-2 border-slate-200 bg-slate-50 flex items-center justify-center text-sm text-slate-400">
                    กำลังสร้าง QR...
                  </div>
                )}
                <div
                  className={`mt-3 text-base sm:text-lg print:text-[16px] font-black ${cfg.hintColor}`}
                >
                  {cfg.scanHint}
                </div>
              </div>

              <div className="w-full max-w-xl">
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[10.5px] text-slate-600 break-all">
                  {cfg.url}
                </div>
              </div>
            </div>

            {/* PORTRAIT 1:1 FOOTER INSTRUCTIONS */}
            <div className="space-y-2.5">
              <div className={`p-3.5 rounded-2xl border ${cfg.accentSoftBg} space-y-2`}>
                <div className="font-extrabold text-xs flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" />
                  <span>ขั้นตอนการใช้งานบนมือถือ:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-2.5 text-[11px] text-slate-700">
                  {cfg.steps.map((step, stepIdx) => (
                    <div
                      key={stepIdx}
                      className="bg-white/90 rounded-xl border border-slate-200/80 p-2.5 text-left"
                    >
                      <span className="font-black text-slate-900 mr-1">{stepIdx + 1}.</span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-center text-[10px] text-slate-500 font-semibold">
                ระบบบริการออนไลน์ คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in print:p-0 print:bg-white print:static print:block print:overflow-visible qr-modal-overlay">
      <div className="bg-white rounded-3xl max-w-7xl w-full max-h-[95vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-h-none print:w-full print:static print:block print:overflow-visible print:h-auto qr-modal-dialog">
        {/* Header (Screen only) */}
        <div className="print:hidden px-4 sm:px-6 py-4 bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <QrCode className="w-6 h-6 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                  QR Code & ลิงก์ด่วนเข้าหน้าปฏิบัติงานบนมือถือ (แยกประจำโครงการ)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0">
                  Mobile Direct Access
                </span>
              </div>
              <p className="text-xs text-purple-200 truncate">{event.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLineSummary}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="คัดลอกข้อความพร้อมลิงก์ของโครงการนี้สำหรับส่งเข้ากลุ่ม LINE"
            >
              {copiedMode === 'LINE_ALL' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-slate-950" />
                  <span>คัดลอกข้อความ LINE แล้ว!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอกส่ง LINE</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrintAll}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer"
              title={`พิมพ์ใบ QR Code ประจำโครงการ (${totalPrintPages} แผ่น A4)`}
            >
              <Printer className="w-4 h-4 text-slate-950" />
              <span>สั่งพิมพ์ ({totalPrintPages} แผ่น A4)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Print Configuration Controls Bar (Screen Only) */}
        <div className="print:hidden px-4 sm:px-6 py-2.5 bg-indigo-50/90 border-b border-indigo-100 space-y-2.5 text-xs shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-indigo-950 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>จัดหน้ากระดาษ A4 สำหรับพิมพ์:</span>
              </span>
              <div className="inline-flex flex-wrap rounded-xl bg-white p-1 border border-indigo-200 shadow-2xs gap-1">
                <button
                  type="button"
                  onClick={() => handleSelectLayout('ONE_PER_PAGE')}
                  className={`px-3 py-1 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                    printLayout === 'ONE_PER_PAGE'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-indigo-900 hover:bg-slate-50'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>🖼️ 1:1 (1 QR ต่อ 1 แผ่น A4 เต็มแผ่น)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectLayout('TWO_PAGES')}
                  className={`px-3 py-1 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                    printLayout === 'TWO_PAGES'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-indigo-900 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>📑 แยก 2 แผ่น A4 (4+3)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectLayout('ONE_PAGE')}
                  className={`px-3 py-1 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                    printLayout === 'ONE_PAGE'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-indigo-900 hover:bg-slate-50'
                  }`}
                >
                  <span>📄 รวมใน 1 แผ่น A4 (7 QR กะทัดรัด)</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-500">แนวกระดาษ:</span>
              <div className="inline-flex rounded-xl bg-white p-1 border border-indigo-200 shadow-2xs text-[11px]">
                <button
                  type="button"
                  onClick={() => setPageOrientation('PORTRAIT')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    pageOrientation === 'PORTRAIT'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  ↕ แนวตั้ง
                </button>
                <button
                  type="button"
                  onClick={() => setPageOrientation('LANDSCAPE')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    pageOrientation === 'LANDSCAPE'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  ↔ แนวนอน
                </button>
              </div>
            </div>
          </div>

          {/* 1:1 Mode Sheet Selector Bar */}
          {printLayout === 'ONE_PER_PAGE' && (
            <div className="pt-2 border-t border-indigo-200/70 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-indigo-950 text-[11px] mr-1">
                  เลือก QR ที่ต้องการพิมพ์ (1:1):
                </span>
                {ALL_VIPASSANA_QR_KEYS.map((key) => {
                  const cfg = cardsConfig[key];
                  const isChecked = selectedSingleSheets.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setSelectedSingleSheets((prev) => toggleOnePerPageSelection(prev, key))
                      }
                      aria-pressed={isChecked}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                        isChecked
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-900'
                      }`}
                    >
                      {isChecked ? (
                        <CheckSquare className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span>{cfg.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedSingleSheets.length < ALL_VIPASSANA_QR_KEYS.length && (
                  <button
                    type="button"
                    onClick={() => setSelectedSingleSheets([...ALL_VIPASSANA_QR_KEYS])}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-[11px] transition cursor-pointer"
                  >
                    เลือกทั้งหมด ({ALL_VIPASSANA_QR_KEYS.length} แผ่น)
                  </button>
                )}
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 font-extrabold text-[11px]">
                  พร้อมพิมพ์ {selectedSingleSheets.length} แผ่น A4 (1 QR/แผ่น)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Body / Printable Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50/50 print:bg-white print:p-0 print:overflow-visible print:block print:h-auto print:max-h-none qr-modal-scrollable">
          {printLayout === 'ONE_PER_PAGE' ? (
            /* ============================================================= */
            /* OPTION 1:1: ONE QR PER FULL A4 SHEET (Poster Mode) */
            /* ============================================================= */
            <div className="space-y-8 print:space-y-0 print:block qr-pages-wrapper">
              {sheetsToRender.map((key, idx) =>
                renderSingleA4Poster(key, idx, sheetsToRender.length)
              )}
            </div>
          ) : printLayout === 'TWO_PAGES' ? (
            /* ============================================================= */
            /* OPTION A: 2-PAGE LAYOUT (3+2 Cards across 2 A4 sheets) */
            /* ============================================================= */
            <div className="space-y-8 print:space-y-0 print:block qr-pages-wrapper">
              {/* PAGE 1: STAFF & VIPASSANA MASTERS */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 print:p-0 print:border-none print:shadow-none space-y-4 qr-print-page qr-print-page-1">
                <div className="w-full max-w-5xl mx-auto space-y-3.5 print:space-y-2.5">
                  {/* Page 1 Header */}
                  <div className="text-center space-y-1.5 border-b border-slate-200 pb-3.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                        <span>จุดสแกนเข้าระบบปฏิบัติงานด้วยสมาร์ทโฟน</span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[11px] font-black border border-indigo-200">
                        📄 แผ่นที่ 1: สำหรับพระวิปัสสนาจารย์ และ อาจารย์/เจ้าหน้าที่ผู้ดูแล
                      </span>
                    </div>
                    <h2 className="text-base sm:text-xl font-black text-slate-900">{event.title}</h2>
                    <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>{dateRange}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>{eventLocation}</span>
                      </span>
                    </div>
                  </div>

                  {/* Page 1 Cards (4 Cards: Smart, Scan 4P, Special Session, Interview) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-3">
                    {renderCard('SMART', 'compact')}
                    {renderCard('SCAN', 'compact')}
                    {renderCard('SPECIAL_SCAN', 'compact')}
                    {renderCard('INTERVIEW', 'compact')}
                  </div>

                  {/* Page 1 Footer: Instructions */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                    <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                      <span>ขั้นตอนการปฏิบัติงาน:</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-slate-600 pt-0.5">
                      <div>1. สแกน QR ด้วยกล้องมือถือ/LINE เพื่อเข้าสู่ระบบ</div>
                      <div>2. เลือกรอบเวลาหรือกลุ่มที่ท่านรับผิดชอบ</div>
                      <div>3. กดเปิดกล้องสแกนป้ายคล้องคอของนิสิตเพื่อบันทึกทันที</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* PAGE 2: SEATING CHECK-IN & ATTENDEE LOOKUP (Centered & Sized for Landscape/Portrait) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 print:p-0 print:border-none print:shadow-none space-y-4 qr-print-page qr-print-page-2">
                <div className="w-full max-w-4xl mx-auto space-y-4 print:space-y-3">
                  {/* Page 2 Header */}
                  <div className="text-center space-y-1.5 border-b border-slate-200 pb-3.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold inline-flex items-center gap-1.5">
                        <ScanLine className="w-3.5 h-3.5 text-teal-600" />
                        <span>จุดตรวจเช็คที่นั่ง & ค้นหาผังห้องจริง</span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-900 text-[11px] font-black border border-teal-200">
                        📄 แผ่นที่ 2: สำหรับจุดทางเข้าห้องประชุม & ผู้เข้าร่วมโครงการ
                      </span>
                    </div>
                    <h2 className="text-base sm:text-xl font-black text-slate-900">{event.title}</h2>
                    <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>{dateRange}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>{eventLocation}</span>
                      </span>
                    </div>
                  </div>

                  {/* Page 2 Cards (3 Cards: Daily Seat Inspection + Seat Scan + Seating Lookup) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 print:grid-cols-3 gap-4 max-w-5xl mx-auto">
                    {renderCard('SEAT_INSPECT', 'normal')}
                    {renderCard('SEAT_SCAN', 'normal')}
                    {renderCard('SEATING', 'normal')}
                  </div>

                  {/* Page 2 Footer: Attendee Guidance */}
                  <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-950 space-y-1 max-w-4xl mx-auto">
                    <div className="font-extrabold flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-700" />
                      <span>คำแนะนำสำหรับนิสิตและผู้เข้าร่วมโครงการ:</span>
                    </div>
                    <p className="text-[11.5px] text-teal-800 leading-relaxed">
                      ส่องกล้องมือถือสแกนที่ป้าย <strong>&quot;จุดค้นหาผังที่นั่งตนเอง&quot;</strong>{' '}
                      เพื่อเปิดดูแผนผังหอประชุม รู้แถวและตำแหน่งที่นั่งของตนเองได้ทันทีโดยไม่ต้องเข้าสู่ระบบ
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================= */
            /* OPTION B: 1-PAGE COMPACT LAYOUT (All 5 Cards on single A4) */
            /* ============================================================= */
            <div className="bg-white rounded-2xl border border-slate-200 p-4 print:p-0 print:border-none print:shadow-none space-y-3">
              {/* Single Page Header */}
              <div className="text-center space-y-1 border-b border-slate-200 pb-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                  <Smartphone className="w-3 h-3 text-amber-600" />
                  <span>จุดสแกนเข้าระบบปฏิบัติงานด้วยสมาร์ทโฟน (แยกประจำโครงการ)</span>
                </div>
                <h2 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
                  {event.title}
                </h2>
                <div className="flex flex-wrap items-center justify-center gap-3 text-[10.5px] text-slate-600">
                  <span>📅 {dateRange}</span>
                  <span>📍 {eventLocation}</span>
                </div>
              </div>

              {/* All 7 Cards in Compact Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-2">
                {renderCard('SMART', 'compact')}
                {renderCard('SCAN', 'compact')}
                {renderCard('SPECIAL_SCAN', 'compact')}
                {renderCard('INTERVIEW', 'compact')}
                {renderCard('SEAT_INSPECT', 'compact')}
                {renderCard('SEAT_SCAN', 'compact')}
                {renderCard('SEATING', 'compact')}
              </div>

              {/* Single Page Footer note */}
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-[10px] text-slate-600 text-center">
                💡 สแกน QR ด้วยกล้องสมาร์ทโฟนหรือแอป LINE เพื่อเข้าสู่ระบบและเปิดกล้องสแกนป้ายคล้องคอได้ทันที
              </div>
            </div>
          )}
        </div>

        {/* Footer (Screen only) */}
        <div className="print:hidden px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs shrink-0">
          <a
            href={smartUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 font-bold underline"
          >
            <span>ทดสอบเปิดลิงก์ด่วนของโครงการนี้</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintAll}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>พิมพ์เอกสาร A4 ({totalPrintPages} แผ่น)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200/80 hover:bg-slate-300/80 text-slate-800 font-bold transition cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
