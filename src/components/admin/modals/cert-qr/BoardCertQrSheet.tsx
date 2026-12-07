'use client';

import React from 'react';
import { Check, Copy, Download, Eye, EyeOff, Layers } from 'lucide-react';
import type { CertDocumentLanguage } from '@/types';
import { buildCertificateQrUrl } from '@/lib/certificates/certTemplateHelpers';
import type { QrCertTypeItem } from './qrCardCanvas';

interface BoardCertQrSheetProps {
  boardFilteredTypes: QrCertTypeItem[];
  boardVisibleTypes: QrCertTypeItem[];
  boardDisplayTypes: QrCertTypeItem[];
  boardLanguage: CertDocumentLanguage;
  orientation: 'portrait' | 'landscape';
  gridCols: 2 | 3 | 4;
  cardFontSize: number;
  showSecondaryTitle: boolean;
  includePortalQr: boolean;
  portalKey: string;
  portalUrl: string;
  originUrl: string;
  qrCache: Record<string, string>;
  copiedKey: string | null;
  isQrVisible: (certId: string, lang: CertDocumentLanguage) => boolean;
  onToggleQrVisibility: (certId: string, lang: CertDocumentLanguage) => void;
  onCopy: (key: string, url: string) => void;
  onDownloadSinglePng: (cert: QrCertTypeItem, lang: CertDocumentLanguage) => void;
  onExpandSingle: (certId: string) => void;
}

export const BoardCertQrSheet: React.FC<BoardCertQrSheetProps> = ({
  boardFilteredTypes,
  boardVisibleTypes,
  boardDisplayTypes,
  boardLanguage,
  orientation,
  gridCols,
  cardFontSize,
  showSecondaryTitle,
  includePortalQr,
  portalKey,
  portalUrl,
  originUrl,
  qrCache,
  copiedKey,
  isQrVisible,
  onToggleQrVisibility,
  onCopy,
  onDownloadSinglePng,
  onExpandSingle,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/80">
      {/* Interactive Quick Toggle Strip (Screen Only) */}
      {boardFilteredTypes.length > 0 && (
        <div className="mb-4 p-3 bg-white rounded-2xl border border-slate-200 print:hidden">
          <div className="text-[11px] font-bold text-slate-600 mb-2 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              ปุ่มเปิด/ปิดการแสดงผล QR แต่ละเรื่อง (กดได้ที่แถบนี้
              หรือกดสวิตช์บนการ์ดแต่ละใบได้ทันที — รายการที่ปิดจะไม่ถูกพิมพ์/ส่งออก PDF):
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {boardFilteredTypes.map((c) => {
              const visible = isQrVisible(c.id, boardLanguage);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onToggleQrVisibility(c.id, boardLanguage)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer transition ${
                    visible
                      ? boardLanguage === 'EN'
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                        : 'bg-blue-50 border-blue-300 text-blue-900'
                      : 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                  }`}
                  title={
                    visible ? 'กำลังเปิดแสดงผล (คลิกเพื่อปิด)' : 'กำลังปิดแสดงผล (คลิกเพื่อเปิด)'
                  }
                >
                  {visible ? (
                    <Eye className="w-3 h-3 text-emerald-600 shrink-0" />
                  ) : (
                    <EyeOff className="w-3 h-3 text-slate-400 shrink-0" />
                  )}
                  <span className="font-mono font-bold">{c.code}</span>
                  <span className="max-w-[150px] truncate">
                    {boardLanguage === 'EN' ? c.nameEn || c.name : c.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Printable A4 Sheet */}
      <div
        id="cert-types-qr-print-area"
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 mx-auto space-y-5"
        style={{ maxWidth: orientation === 'landscape' ? '1080px' : '820px' }}
      >
        {/* Sheet Banner */}
        <div
          className={`rounded-2xl p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            boardLanguage === 'EN'
              ? 'bg-gradient-to-r from-indigo-700 to-purple-700'
              : 'bg-gradient-to-r from-blue-700 to-indigo-700'
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-85">
              {boardLanguage === 'EN'
                ? 'Faculty of Buddhism, Mahachulalongkornrajavidyalaya University'
                : 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
            </div>
            <h3 className="text-lg sm:text-xl font-black mt-0.5">
              {boardLanguage === 'EN'
                ? '🌐 QR Code Directory: English Certificate Forms'
                : '🇹🇭 รวม QR Code แบบฟอร์มขอหนังสือรับรอง (ฉบับภาษาไทย)'}
            </h3>
            <p className="text-xs opacity-90 mt-0.5">
              {boardLanguage === 'EN'
                ? 'Scan the QR code for the exact certificate type you wish to request.'
                : 'สแกน QR Code ประจำหนังสือรับรองแต่ละเรื่อง เพื่อเข้ากรอกแบบฟอร์มได้ทันที'}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-xs font-bold text-center shrink-0">
            {boardVisibleTypes.length} {boardLanguage === 'EN' ? 'Forms' : 'แบบฟอร์ม'}
          </div>
        </div>

        {/* Optional Portal Summary QR */}
        {includePortalQr && (
          <div className="p-3.5 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 flex items-center gap-4">
            {qrCache[portalKey] && (
              <img
                src={qrCache[portalKey]}
                alt="Portal QR"
                className="w-24 h-24 rounded-xl bg-white p-1 border border-slate-200 shrink-0"
              />
            )}
            <div className="space-y-1 min-w-0">
              <span className="inline-block px-2 py-0.5 rounded bg-slate-800 text-white text-[10px] font-bold">
                {boardLanguage === 'EN'
                  ? 'ALL ENGLISH FORMS PORTAL'
                  : 'QR หน้ารวมแบบฟอร์มภาษาไทยทั้งหมด'}
              </span>
              <div className="text-sm font-black text-slate-900">
                {boardLanguage === 'EN'
                  ? 'Open All English Certificate Forms'
                  : 'เปิดหน้ารวมแบบฟอร์มหนังสือรับรองภาษาไทยทั้งหมด'}
              </div>
              <div className="text-[10px] font-mono text-slate-500 break-all">{portalUrl}</div>
            </div>
          </div>
        )}

        {/* Per-Certificate QR Grid */}
        {boardDisplayTypes.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">
            {boardFilteredTypes.length > 0
              ? 'รายการ QR Code ทั้งหมดถูกปิดแสดงผลอยู่ กด "เปิดแสดงทั้งหมด" ด้านบนเพื่อแสดงผล'
              : `ไม่พบประเภทหนังสือรับรองที่รองรับ${boardLanguage === 'EN' ? 'ภาษาอังกฤษ' : 'ภาษาไทย'}ตามเงื่อนไขที่เลือก`}
          </div>
        ) : (
          <div
            className={`grid gap-3.5 ${
              gridCols === 2
                ? 'grid-cols-2'
                : gridCols === 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-2 sm:grid-cols-3'
            }`}
          >
            {boardDisplayTypes.map((cert) => {
              const key = `${cert.id}:${boardLanguage}`;
              const visible = isQrVisible(cert.id, boardLanguage);
              const url = buildCertificateQrUrl(originUrl, cert, boardLanguage);
              const qrSrc = qrCache[key];
              const title = boardLanguage === 'EN' ? cert.nameEn || cert.name : cert.name;
              const secondaryTitle =
                boardLanguage === 'EN' && cert.nameEn && cert.nameEn !== cert.name
                  ? cert.name
                  : boardLanguage === 'TH' && cert.nameEn
                  ? cert.nameEn
                  : '';

              return (
                <div
                  key={key}
                  className={`${
                    gridCols === 4 ? 'p-2.5' : 'p-3'
                  } rounded-2xl border flex flex-col items-center text-center justify-between gap-2 break-inside-avoid transition-all ${
                    visible
                      ? 'border-slate-200 bg-white'
                      : 'no-print border-dashed border-slate-300 bg-slate-100/80 opacity-60 print:hidden'
                  }`}
                >
                  {/* Per-Card On/Off Visibility Switch (screen only) */}
                  <div className="no-print w-full flex items-center justify-between gap-1 pb-1.5 border-b border-slate-100 print:hidden">
                    <span
                      className={`text-[10px] font-bold flex items-center gap-1 ${
                        visible ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{visible ? 'แสดงผล' : 'ปิดอยู่'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleQrVisibility(cert.id, boardLanguage)}
                      role="switch"
                      aria-checked={visible}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                        visible
                          ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                      title={
                        visible
                          ? 'คลิกเพื่อปิดการแสดงผล QR เรื่องนี้ (จะไม่พิมพ์/ส่งออก)'
                          : 'คลิกเพื่อเปิดการแสดงผล QR เรื่องนี้'
                      }
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          visible ? 'bg-white' : 'bg-slate-400'
                        }`}
                      />
                      <span>{visible ? 'เปิด' : 'ปิด'}</span>
                    </button>
                  </div>

                  <div className="w-full space-y-1 flex-1 flex flex-col justify-start">
                    <div className="flex items-center justify-center gap-1 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-extrabold text-[10px] ${
                          boardLanguage === 'EN'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {cert.code}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-semibold leading-tight">
                        {cert.badge || cert.targetAudience}
                      </span>
                    </div>
                    <div
                      className="font-bold text-slate-900 break-words px-0.5 pt-0.5"
                      style={{
                        fontSize: `${cardFontSize}px`,
                        lineHeight: 1.45,
                      }}
                    >
                      {title}
                    </div>
                    {showSecondaryTitle && secondaryTitle && (
                      <div
                        className="text-slate-400 break-words px-0.5"
                        style={{
                          fontSize: `${Math.max(8, Number((cardFontSize - 1.5).toFixed(1)))}px`,
                          lineHeight: 1.35,
                        }}
                      >
                        {secondaryTitle}
                      </div>
                    )}
                  </div>

                  <div className="relative p-1.5 bg-white rounded-xl border border-slate-200 shrink-0">
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt={`QR ${cert.code}`}
                        className={`${
                          gridCols === 4 ? 'w-24 h-24' : gridCols === 2 ? 'w-36 h-36' : 'w-28 h-28'
                        } object-contain transition ${!visible ? 'grayscale opacity-35' : ''}`}
                      />
                    ) : (
                      <div
                        className={`${
                          gridCols === 4 ? 'w-24 h-24' : gridCols === 2 ? 'w-36 h-36' : 'w-28 h-28'
                        } flex items-center justify-center text-[10px] text-slate-400`}
                      >
                        ...
                      </div>
                    )}
                    {!visible && (
                      <div className="no-print absolute inset-0 flex items-center justify-center p-1">
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-900/85 text-white text-[9.5px] font-bold shadow">
                          ปิดแสดงผล
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card quick actions (hidden on print) */}
                  <div className="no-print w-full flex items-center justify-center gap-1 pt-1 border-t border-slate-100 print:hidden">
                    <button
                      type="button"
                      onClick={() => onCopy(key, url)}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      title="คัดลอกลิงก์แบบฟอร์มนี้"
                    >
                      {copiedKey === key ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>ลิงก์</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadSinglePng(cert, boardLanguage)}
                      className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      title="ดาวน์โหลดภาพ PNG เฉพาะ QR เรื่องนี้"
                    >
                      <Download className="w-3 h-3" />
                      <span>PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onExpandSingle(cert.id)}
                      className="px-2 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold cursor-pointer"
                      title="ดูแบบขยาย"
                    >
                      ขยาย
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
