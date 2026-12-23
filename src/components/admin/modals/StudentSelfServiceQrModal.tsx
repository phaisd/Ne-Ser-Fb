'use client';

import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Download,
  Printer,
  Copy,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Lock,
  Sparkles,
  Info,
} from 'lucide-react';
import { SystemSettings } from '@/types';

interface StudentSelfServiceQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings?: Partial<SystemSettings>;
}

export const StudentSelfServiceQrModal: React.FC<StudentSelfServiceQrModalProps> = ({
  isOpen,
  onClose,
  settings,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [originUrl, setOriginUrl] = useState('');

  const targetPath = '/login?redirect=/students/profile';
  const fullUrl = `${originUrl}${targetPath}`;

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      setOriginUrl(origin);

      const url = `${origin}${targetPath}`;
      QRCode.toDataURL(url, {
        width: 480,
        margin: 2,
        color: {
          dark: '#c2410c', // Orange-700
          light: '#ffffff',
        },
      })
        .then((data) => setQrDataUrl(data))
        .catch((err) => console.error('Failed to generate student profile QR code:', err));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `student_profile_update_qrcode_${new Date().toISOString().slice(0, 10)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      {/* Print-specific style */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #student-qr-print-poster, #student-qr-print-poster * {
            visibility: visible;
          }
          #student-qr-print-poster {
            position: fixed;
            left: 0;
            top: 0;
            width: 100%;
            height: 100%;
            margin: 0;
            padding: 30px;
            background: white !important;
            color: black !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            z-index: 999999;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5 my-auto max-h-[95vh] overflow-y-auto no-print">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                ระบบบริการตนเองของนิสิต (Self-Service)
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-1">
                QR Code ประชาสัมพันธ์ให้นิสิตแก้ไขประวัติ
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* QR Code Presentation Box */}
        <div className="bg-gradient-to-b from-orange-50/60 to-slate-50 p-6 rounded-3xl border border-orange-100 text-center space-y-4">
          <div className="inline-block p-4 bg-white rounded-2xl shadow-md border border-orange-200/60">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Student Profile QR Code"
                className="w-56 h-56 sm:w-64 sm:h-64 object-contain mx-auto"
              />
            ) : (
              <div className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center bg-slate-100 rounded-xl">
                <span className="text-xs text-slate-400">กำลังสร้าง QR Code...</span>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center justify-center gap-1.5">
              <Smartphone className="w-4 h-4 text-orange-600" />
              <span>สแกนด้วยโทรศัพท์มือถือ เพื่อเข้าสู่ระบบและอัปเดตประวัติ</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
            </p>
          </div>

          {/* URL Pill & Copy */}
          <div className="flex items-center gap-2 max-w-md mx-auto bg-white p-1.5 pl-3 rounded-2xl border border-slate-200 shadow-xs text-xs">
            <span className="truncate text-slate-600 font-mono text-[11px] select-all flex-1 text-left">
              {fullUrl}
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer shrink-0 ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Security and Anti-Impersonation Notice */}
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-2">
          <div className="font-bold flex items-center gap-1.5 text-amber-800">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
            <span>นโยบายความปลอดภัยและป้องกันการสวมรอย (Security Rules):</span>
          </div>
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-900/90 leading-relaxed">
            <li>
              <strong>ข้อมูลที่นิสิตแก้ไขได้:</strong> เบอร์โทรศัพท์มือถือ, อีเมลติดต่อ, ที่อยู่ปัจจุบัน/วัดที่จำพรรษา, ตำบล, อำเภอ, จังหวัด และรหัสไปรษณีย์
            </li>
            <li>
              <strong>ข้อมูลที่ระบบล็อกไว้ (นิสิตแก้ไขไม่ได้เด็ดขาด):</strong> รหัสนิสิต, คำนำหน้า, ชื่อ-สกุล (ไทย), 
              <strong className="underline text-amber-950 font-bold"> ชื่อ-ฉายาภาษาอังกฤษ</strong>, สาขาวิชา, ชั้นปี, หลักสูตรภาษา และสถานะการศึกษา (เพื่อป้องกันการสวมรอยเป็นบุคคลอื่น)
            </li>
          </ul>
        </div>

        {/* Instructions for Students */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-xs text-slate-700 space-y-2">
          <div className="font-bold text-slate-800 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>ขั้นตอนการใช้งานสำหรับนิสิต:</span>
          </div>
          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-600 leading-relaxed">
            <li>ใช้กล้องโทรศัพท์มือถือ หรือแอป Line สแกน QR Code นี้</li>
            <li>เข้าสู่ระบบด้วย <strong>รหัสนิสิต</strong> (เช่น 6701501001) และรหัสผ่านประจำตัว</li>
            <li>ระบบจะเปิดหน้า <strong>"ข้อมูลประวัตินิสิตของฉัน"</strong> ให้นิสิตตรวจสอบและแก้ไขเบอร์โทร/ที่อยู่ แล้วกดบันทึกข้อมูล</li>
          </ol>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          <a
            href={targetPath}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition flex items-center gap-1.5 cursor-pointer"
          >
            <span>ทดสอบเปิดหน้านิสิต</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
              title="ดาวน์โหลดไฟล์รูปภาพ QR Code สำหรับนำไปใช้ในกราฟิก สไลด์ หรือกลุ่มไลน์"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>ดาวน์โหลด PNG</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white shadow-md shadow-orange-600/20 transition cursor-pointer"
              title="พิมพ์ใบประกาศ A4 สำหรับติดบอร์ดประชาสัมพันธ์"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>พิมพ์ใบประกาศ A4</span>
            </button>
          </div>
        </div>
      </div>

      {/* PRINT-ONLY A4 POSTER COMPONENT */}
      <div id="student-qr-print-poster" className="hidden font-sans text-center max-w-[750px] mx-auto p-10 border border-slate-300 rounded-3xl bg-white">
        <div className="text-center space-y-2 mb-6 border-b pb-6">
          <div className="text-xl font-bold text-slate-900 tracking-wide">
            คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
          </div>
          <div className="text-base font-bold text-orange-600">
            ประกาศ: ให้นิสิตเข้าสู่ระบบเพื่อตรวจสอบและอัปเดตข้อมูลประวัติติดต่อ
          </div>
          <div className="text-xs text-slate-500">
            (Student Profile & Contact Self-Service Portal)
          </div>
        </div>

        <div className="my-6 p-6 border-2 border-dashed border-orange-300 rounded-3xl inline-block bg-orange-50/30">
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt="QR Code"
              className="w-72 h-72 object-contain mx-auto"
            />
          )}
        </div>

        <div className="text-sm font-bold text-slate-800 mb-6">
          สแกน QR Code ด้วยกล้องโทรศัพท์มือถือ หรือแอปพลิเคชัน LINE
        </div>

        <div className="max-w-md mx-auto text-left bg-slate-50 p-5 rounded-2xl border border-slate-200 text-xs space-y-2.5 mb-6">
          <div className="font-bold text-slate-800 text-sm border-b pb-1.5">
            ขั้นตอนสำหรับนิสิต:
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-slate-700 text-xs leading-relaxed">
            <li>เปิดกล้องมือถือสแกน QR Code ด้านบน หรือเข้าสู่ระบบที่ <span className="font-mono">{fullUrl}</span></li>
            <li>เข้าสู่ระบบด้วย <strong>รหัสนิสิต</strong> และรหัสผ่านประจำตัว</li>
            <li>ตรวจสอบข้อมูลประวัติ และอัปเดต <strong>เบอร์โทรศัพท์มือถือ, อีเมล และที่อยู่</strong> ให้ครบถ้วน แล้วกด "บันทึกข้อมูล"</li>
          </ol>
        </div>

        <div className="max-w-md mx-auto text-left bg-amber-50 p-4 rounded-xl border border-amber-200 text-[11px] text-amber-900 mb-6">
          <strong>🔒 หมายเหตุความปลอดภัย:</strong> เพื่อป้องกันการสวมรอย รหัสนิสิต ชื่อ-สกุล ชื่อภาษาอังกฤษ สาขาวิชา และสถานะการศึกษา ถูกล็อกไว้ หากต้องการแก้ไขโปรดติดต่อเจ้าหน้าที่ทะเบียน คณะพุทธศาสตร์
        </div>

        <div className="text-xs text-slate-500 pt-6 border-t mt-6">
          ฝ่ายทะเบียนและวัดผล คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
        </div>
      </div>
    </div>
  );
};
