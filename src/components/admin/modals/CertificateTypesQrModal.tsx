'use client';

import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Download,
  Printer,
  Copy,
  Check,
  ExternalLink,
  Globe,
  FileText,
  Layers,
  CheckSquare,
  Square,
  LayoutGrid,
} from 'lucide-react';
import type { CertDocumentLanguage, CertIssueLanguage } from '@/types';
import {
  CERT_ISSUE_LANGUAGE_META,
  buildCertificateQrUrl,
  buildPortalLanguageQrUrl,
  normalizeIssueLanguage,
  supportsCertLanguage,
} from '@/lib/certificates/certTemplateHelpers';
import { exportMultiPagePdf } from '@/lib/utils/pdf-export';

export interface QrCertTypeItem {
  id: string;
  code: string;
  name: string;
  nameEn?: string;
  targetAudience: string;
  issueLanguage?: CertIssueLanguage;
  badge?: string;
  category?: string;
  description?: string;
  descriptionEn?: string;
  templateType?: string;
  isActive?: boolean;
}

interface CertificateTypesQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  certTypes: QrCertTypeItem[];
  initialCert?: QrCertTypeItem | null;
  initialMode?: 'SINGLE' | 'BOARD';
}

async function generateQrCardPngDataUrl(params: {
  qrUrl: string;
  code: string;
  title: string;
  subtitle: string;
  lang: CertDocumentLanguage;
  audienceBadge: string;
}): Promise<string> {
  const accent = params.lang === 'EN' ? '#4338ca' : '#1d4ed8';
  const badgeBg = params.lang === 'EN' ? '#e0e7ff' : '#dbeafe';
  const qrDataUrl = await QRCode.toDataURL(params.qrUrl, {
    width: 520,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  if (typeof document === 'undefined') return qrDataUrl;

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Top Header Band
  ctx.fillStyle = accent;
  ctx.fillRect(20, 20, canvas.width - 40, 118);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    params.lang === 'EN'
      ? 'CERTIFICATE REQUEST FORM (ENGLISH)'
      : 'แบบฟอร์มขอหนังสือรับรอง (ภาษาไทย)',
    canvas.width / 2,
    74
  );
  ctx.font = '600 20px "Sarabun", sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    params.lang === 'EN'
      ? 'Faculty of Buddhism, MCU'
      : 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย',
    canvas.width / 2,
    112
  );

  // Code + Audience Pill
  ctx.fillStyle = badgeBg;
  ctx.fillRect(190, 162, 380, 44);
  ctx.fillStyle = accent;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`${params.code}  •  ${params.audienceBadge}`, canvas.width / 2, 192);

  // Wrapped Title
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "Sarabun", sans-serif';
  const words = params.title.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  for (const w of words) {
    const test = currentLine ? `${currentLine} ${w}` : w;
    if (ctx.measureText(test).width > 640 && currentLine) {
      lines.push(currentLine);
      currentLine = w;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) lines.push(currentLine);
  lines.slice(0, 3).forEach((ln, i) => {
    ctx.fillText(ln, canvas.width / 2, 248 + i * 36);
  });

  // Draw QR Image
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const qrSize = 460;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 365;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = qrDataUrl;
  });

  // Footer instructions
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 20px "Sarabun", sans-serif';
  ctx.fillText(
    params.lang === 'EN'
      ? 'Scan QR Code to open this certificate request form'
      : 'สแกน QR Code เพื่อเปิดแบบฟอร์มยื่นคำร้องนี้ทันที',
    canvas.width / 2,
    882
  );
  ctx.fillStyle = '#64748b';
  ctx.font = '15px monospace';
  const shortUrl = params.qrUrl.length > 68 ? `${params.qrUrl.slice(0, 65)}...` : params.qrUrl;
  ctx.fillText(shortUrl, canvas.width / 2, 920);

  return canvas.toDataURL('image/png');
}

export function CertificateTypesQrModal({
  isOpen,
  onClose,
  certTypes,
  initialCert = null,
  initialMode = 'BOARD',
}: CertificateTypesQrModalProps) {
  const [mode, setMode] = useState<'SINGLE' | 'BOARD'>(initialMode);
  const [selectedCertId, setSelectedCertId] = useState<string>('');
  const [boardLanguage, setBoardLanguage] = useState<CertDocumentLanguage>('TH');
  const [boardAudience, setBoardAudience] = useState<string>('ALL');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [gridCols, setGridCols] = useState<2 | 3 | 4>(3);
  const [includePortalQr, setIncludePortalQr] = useState<boolean>(false);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [originUrl, setOriginUrl] = useState<string>('');
  const [qrCache, setQrCache] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (initialCert) {
      setMode('SINGLE');
      setSelectedCertId(initialCert.id);
    } else {
      setMode(initialMode);
      if (!selectedCertId && certTypes.length > 0) {
        setSelectedCertId(certTypes[0].id);
      }
    }
    setExcludedIds(new Set());
  }, [isOpen, initialCert, initialMode, certTypes]);

  const activeCertTypes = useMemo(
    () => certTypes.filter((c) => c.isActive !== false),
    [certTypes]
  );

  const selectedCert = useMemo(() => {
    return certTypes.find((c) => c.id === selectedCertId) || certTypes[0] || null;
  }, [certTypes, selectedCertId]);

  const thaiSupportedTypes = useMemo(
    () => activeCertTypes.filter((c) => supportsCertLanguage(c, 'TH')),
    [activeCertTypes]
  );

  const englishSupportedTypes = useMemo(
    () => activeCertTypes.filter((c) => supportsCertLanguage(c, 'EN')),
    [activeCertTypes]
  );

  const boardFilteredTypes = useMemo(() => {
    const base = boardLanguage === 'TH' ? thaiSupportedTypes : englishSupportedTypes;
    if (boardAudience === 'ALL') return base;
    return base.filter((c) => c.targetAudience === boardAudience);
  }, [boardLanguage, boardAudience, thaiSupportedTypes, englishSupportedTypes]);

  const boardPrintableTypes = useMemo(
    () => boardFilteredTypes.filter((c) => !excludedIds.has(c.id)),
    [boardFilteredTypes, excludedIds]
  );

  // Generate QR data URLs on demand for all visible items + portal QR
  useEffect(() => {
    if (!isOpen || !originUrl) return;
    let cancelled = false;

    const pairs: Array<{ key: string; url: string; darkColor: string }> = [];

    if (selectedCert) {
      if (supportsCertLanguage(selectedCert, 'TH')) {
        pairs.push({
          key: `${selectedCert.id}:TH`,
          url: buildCertificateQrUrl(originUrl, selectedCert, 'TH'),
          darkColor: '#1e3a8a',
        });
      }
      if (supportsCertLanguage(selectedCert, 'EN')) {
        pairs.push({
          key: `${selectedCert.id}:EN`,
          url: buildCertificateQrUrl(originUrl, selectedCert, 'EN'),
          darkColor: '#312e81',
        });
      }
    }

    boardFilteredTypes.forEach((c) => {
      const key = `${c.id}:${boardLanguage}`;
      if (!pairs.some((p) => p.key === key)) {
        pairs.push({
          key,
          url: buildCertificateQrUrl(originUrl, c, boardLanguage),
          darkColor: boardLanguage === 'EN' ? '#312e81' : '#1e3a8a',
        });
      }
    });

    pairs.push({
      key: `PORTAL:TH:${boardAudience}`,
      url: buildPortalLanguageQrUrl(originUrl, 'TH', boardAudience),
      darkColor: '#1d4ed8',
    });
    pairs.push({
      key: `PORTAL:EN:${boardAudience}`,
      url: buildPortalLanguageQrUrl(originUrl, 'EN', boardAudience),
      darkColor: '#4338ca',
    });

    const missing = pairs.filter((p) => !qrCache[p.key]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (p) => {
        try {
          const dataUrl = await QRCode.toDataURL(p.url, {
            width: 360,
            margin: 1,
            color: { dark: p.darkColor, light: '#ffffff' },
          });
          return [p.key, dataUrl] as const;
        } catch {
          return [p.key, ''] as const;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setQrCache((prev) => {
        const next = { ...prev };
        results.forEach(([k, v]) => {
          if (v) next[k] = v;
        });
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, originUrl, selectedCert, boardFilteredTypes, boardLanguage, boardAudience]);

  if (!isOpen) return null;

  const handleCopy = (key: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadSinglePng = async (cert: QrCertTypeItem, lang: CertDocumentLanguage) => {
    const url = buildCertificateQrUrl(originUrl, cert, lang);
    const title = lang === 'EN' ? cert.nameEn || cert.name : cert.name;
    const subtitle = lang === 'EN' ? cert.descriptionEn || cert.description || '' : cert.description || '';
    const pngUrl = await generateQrCardPngDataUrl({
      qrUrl: url,
      code: cert.code || 'CERT',
      title,
      subtitle,
      lang,
      audienceBadge: cert.badge || cert.targetAudience,
    });

    const a = document.createElement('a');
    a.href = pngUrl;
    const safeCode = (cert.code || cert.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `QR_${safeCode}_${lang}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadBoardPdf = async () => {
    setIsExportingPdf(true);
    try {
      const langSuffix = boardLanguage === 'TH' ? 'THAI' : 'ENGLISH';
      await exportMultiPagePdf({
        elementId: 'cert-types-qr-print-area',
        filename: `QR_Certificate_Forms_${langSuffix}_${new Date().toISOString().slice(0, 10)}.pdf`,
        orientation,
        hideSelector: '.no-print',
      });
    } catch (err) {
      console.error('Export QR Board PDF error:', err);
      alert('ไม่สามารถส่งออก PDF ได้ กรุณาใช้ปุ่ม สั่งพิมพ์ A4 (Print to PDF)');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const toggleIncludeInBoard = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllInBoard = () => setExcludedIds(new Set());
  const clearAllInBoard = () => setExcludedIds(new Set(boardFilteredTypes.map((c) => c.id)));

  const renderSingleQrCard = (cert: QrCertTypeItem, lang: CertDocumentLanguage) => {
    const key = `${cert.id}:${lang}`;
    const url = buildCertificateQrUrl(originUrl, cert, lang);
    const qrSrc = qrCache[key];
    const isEn = lang === 'EN';
    const displayTitle = isEn ? cert.nameEn || cert.name : cert.name;
    const displayDesc = isEn ? cert.descriptionEn || cert.description : cert.description;

    return (
      <div
        key={key}
        className={`rounded-2xl border-2 p-5 flex flex-col justify-between space-y-4 ${
          isEn
            ? 'border-indigo-200 bg-gradient-to-b from-indigo-50/60 to-white'
            : 'border-blue-200 bg-gradient-to-b from-blue-50/60 to-white'
        }`}
      >
        <div className="space-y-2 text-center">
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                isEn ? 'bg-indigo-600 text-white' : 'bg-blue-600 text-white'
              }`}
            >
              {isEn ? '🌐 แบบฟอร์มภาษาอังกฤษ (EN)' : '🇹🇭 แบบฟอร์มภาษาไทย (TH)'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono font-bold text-[11px]">
              {cert.code}
            </span>
          </div>
          <h4 className="text-sm font-black text-slate-900 leading-snug">{displayTitle}</h4>
          {displayDesc && <p className="text-[11px] text-slate-500 line-clamp-2">{displayDesc}</p>}
        </div>

        <div className="flex flex-col items-center">
          <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm">
            {qrSrc ? (
              <img src={qrSrc} alt={`QR ${cert.code} ${lang}`} className="w-48 h-48 object-contain" />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                กำลังสร้าง QR...
              </div>
            )}
          </div>
          <p className="mt-2 text-[10px] font-mono text-slate-500 break-all text-center max-w-full px-2">
            {url}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 print:hidden">
          <button
            type="button"
            onClick={() => handleCopy(key, url)}
            className="px-2 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition"
          >
            {copiedKey === key ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">คัดลอกแล้ว</span>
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
            onClick={() => handleDownloadSinglePng(cert, lang)}
            className={`px-2 py-2 rounded-xl text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
              isEn ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>โหลด PNG</span>
          </button>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>ทดสอบเปิด</span>
          </a>
        </div>
      </div>
    );
  };

  const portalKey = `PORTAL:${boardLanguage}:${boardAudience}`;
  const portalUrl = buildPortalLanguageQrUrl(originUrl, boardLanguage, boardAudience);
  const selectedLangNormalized = selectedCert
    ? normalizeIssueLanguage(selectedCert.issueLanguage, selectedCert)
    : 'TH';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <style jsx global>{`
        @page {
          size: A4 ${orientation};
          margin: 10mm;
        }
        @media print {
          body * {
            visibility: hidden !important;
          }
          #cert-types-qr-print-area,
          #cert-types-qr-print-area * {
            visibility: visible !important;
          }
          #cert-types-qr-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-indigo-50 via-white to-blue-50 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                QR Code แบบฟอร์มหนังสือรับรอง (แยกภาษาไทย / ภาษาอังกฤษ)
              </h2>
              <p className="text-xs text-slate-500">
                สร้าง QR Code แยกรายเรื่องพร้อมลิงก์ตรงเข้าแบบฟอร์ม และพิมพ์บอร์ดรวม A4 แยกชุดภาษาไทย–อังกฤษ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher */}
            <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode('SINGLE')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                  mode === 'SINGLE'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR รายเรื่อง (ไทย/อังกฤษ)</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('BOARD')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                  mode === 'BOARD'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>บอร์ดรวม QR พิมพ์ A4</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* SINGLE MODE */}
        {mode === 'SINGLE' && selectedCert && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Certificate Selector */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
              <div className="flex-1">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เลือกประเภทหนังสือรับรองที่ต้องการสร้าง QR Code:
                </label>
                <select
                  value={selectedCert.id}
                  onChange={(e) => setSelectedCertId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {certTypes.map((c) => {
                    const lang = normalizeIssueLanguage(c.issueLanguage, c);
                    const langMeta = CERT_ISSUE_LANGUAGE_META[lang];
                    return (
                      <option key={c.id} value={c.id}>
                        [{c.code}] {c.name} — ({langMeta.shortLabel})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex items-center gap-2 self-end">
                <span
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${CERT_ISSUE_LANGUAGE_META[selectedLangNormalized].badgeClass}`}
                >
                  {CERT_ISSUE_LANGUAGE_META[selectedLangNormalized].labelTh}
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>สั่งพิมพ์หน้านี้</span>
                </button>
              </div>
            </div>

            {/* Printable Area for Single Cert */}
            <div id="cert-types-qr-print-area" className="bg-white rounded-2xl p-2 sm:p-4 space-y-4">
              <div
                className={`grid gap-5 ${
                  selectedLangNormalized === 'BOTH'
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 max-w-md mx-auto'
                }`}
              >
                {supportsCertLanguage(selectedCert, 'TH') && renderSingleQrCard(selectedCert, 'TH')}
                {supportsCertLanguage(selectedCert, 'EN') && renderSingleQrCard(selectedCert, 'EN')}
              </div>

              {selectedLangNormalized !== 'BOTH' && (
                <div className="text-center text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3 max-w-lg mx-auto print:hidden">
                  ประเภทหนังสือ <strong>{selectedCert.code}</strong> ถูกกำหนดไว้เป็น{' '}
                  <strong>{CERT_ISSUE_LANGUAGE_META[selectedLangNormalized].labelTh}</strong> หากต้องการออก QR Code เพิ่มอีกภาษา สามารถแก้ไขฟิลด์ &ldquo;ภาษาที่ออกได้&rdquo; เป็น &ldquo;ออกได้ทั้ง 2 ภาษา&rdquo; ในคลังประเภทหนังสือรับรองได้ครับ
                </div>
              )}
            </div>
          </div>
        )}

        {/* BOARD MODE (A4 Sheet separated by TH / EN) */}
        {mode === 'BOARD' && (
          <>
            {/* Board Controls */}
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/80 space-y-2.5 shrink-0 print:hidden text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Language Set Switcher */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-600">เลือกชุดภาษาที่จะพิมพ์:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardLanguage('TH');
                      setExcludedIds(new Set());
                    }}
                    className={`px-3.5 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      boardLanguage === 'TH'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-white border border-blue-200 text-blue-800 hover:bg-blue-50'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>🇹🇭 ชุดแบบฟอร์มภาษาไทย ({thaiSupportedTypes.length} เรื่อง)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardLanguage('EN');
                      setExcludedIds(new Set());
                    }}
                    className={`px-3.5 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      boardLanguage === 'EN'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-50'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>🌐 ชุดแบบฟอร์มภาษาอังกฤษ ({englishSupportedTypes.length} เรื่อง)</span>
                  </button>
                </div>

                {/* Print & PDF Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadBoardPdf}
                    disabled={isExportingPdf || boardPrintableTypes.length === 0}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={boardPrintableTypes.length === 0}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>สั่งพิมพ์บอร์ด A4</span>
                  </button>
                </div>
              </div>

              {/* Layout, Audience & Selection Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={boardAudience}
                    onChange={(e) => {
                      setBoardAudience(e.target.value);
                      setExcludedIds(new Set());
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
                  >
                    <option value="ALL">ทุกกลุ่มเป้าหมาย</option>
                    <option value="THAI">เฉพาะนิสิตไทย</option>
                    <option value="INTERNATIONAL">เฉพาะนิสิตต่างชาติ</option>
                    <option value="STAFF">เฉพาะอาจารย์/บุคลากร</option>
                    <option value="CANDIDATE">เฉพาะผู้ผ่านคัดเลือก</option>
                  </select>

                  <div className="flex items-center p-0.5 bg-white border border-slate-200 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setOrientation('portrait')}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        orientation === 'portrait'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      A4 แนวตั้ง
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrientation('landscape')}
                      className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        orientation === 'landscape'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      A4 แนวนอน
                    </button>
                  </div>

                  <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
                    <span className="text-slate-500">คอลัมน์:</span>
                    {([2, 3, 4] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGridCols(n)}
                        className={`w-6 h-5 rounded text-[11px] font-bold cursor-pointer ${
                          gridCols === n ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePortalQr}
                      onChange={(e) => setIncludePortalQr(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span className="font-semibold text-slate-700">แนบ QR หน้ารวมภาษานี้ด้วย</span>
                  </label>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-slate-500">
                    เลือกพิมพ์ <strong>{boardPrintableTypes.length}</strong> / {boardFilteredTypes.length} เรื่อง
                  </span>
                  <button
                    type="button"
                    onClick={selectAllInBoard}
                    className="text-indigo-700 font-bold hover:underline cursor-pointer"
                  >
                    เลือกทั้งหมด
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={clearAllInBoard}
                    className="text-slate-500 font-semibold hover:underline cursor-pointer"
                  >
                    ล้างที่เลือก
                  </button>
                </div>
              </div>
            </div>

            {/* Board Scroll Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/80">
              {/* Interactive Selector Strip (Screen Only) */}
              {boardFilteredTypes.length > 0 && (
                <div className="mb-4 p-3 bg-white rounded-2xl border border-slate-200 print:hidden">
                  <div className="text-[11px] font-bold text-slate-600 mb-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>คลิกเพื่อเลือก/ซ่อนรายการหนังสือบนบอร์ดพิมพ์ A4:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {boardFilteredTypes.map((c) => {
                      const included = !excludedIds.has(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleIncludeInBoard(c.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer transition ${
                            included
                              ? boardLanguage === 'EN'
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                                : 'bg-blue-50 border-blue-300 text-blue-900'
                              : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                          }`}
                        >
                          {included ? (
                            <CheckSquare className="w-3 h-3 shrink-0" />
                          ) : (
                            <Square className="w-3 h-3 shrink-0" />
                          )}
                          <span className="font-mono font-bold">{c.code}</span>
                          <span className="max-w-[160px] truncate">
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
                    {boardPrintableTypes.length} {boardLanguage === 'EN' ? 'Forms' : 'แบบฟอร์ม'}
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
                {boardPrintableTypes.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-sm">
                    ไม่พบประเภทหนังสือรับรองที่รองรับ{boardLanguage === 'EN' ? 'ภาษาอังกฤษ' : 'ภาษาไทย'}ตามเงื่อนไขที่เลือก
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
                    {boardPrintableTypes.map((cert) => {
                      const key = `${cert.id}:${boardLanguage}`;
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
                          className="p-3 rounded-2xl border border-slate-200 bg-white flex flex-col items-center text-center justify-between space-y-2 break-inside-avoid"
                        >
                          <div className="w-full space-y-1">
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
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9.5px] font-semibold">
                                {cert.badge || cert.targetAudience}
                              </span>
                            </div>
                            <div className="text-[11.5px] font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.2rem]">
                              {title}
                            </div>
                            {secondaryTitle && (
                              <div className="text-[9.5px] text-slate-400 line-clamp-1">
                                {secondaryTitle}
                              </div>
                            )}
                          </div>

                          <div className="p-1.5 bg-white rounded-xl border border-slate-200">
                            {qrSrc ? (
                              <img
                                src={qrSrc}
                                alt={`QR ${cert.code}`}
                                className="w-28 h-28 object-contain"
                              />
                            ) : (
                              <div className="w-28 h-28 flex items-center justify-center text-[10px] text-slate-400">
                                ...
                              </div>
                            )}
                          </div>

                          {/* Card quick actions (hidden on print) */}
                          <div className="no-print w-full flex items-center justify-center gap-1 pt-1 border-t border-slate-100 print:hidden">
                            <button
                              type="button"
                              onClick={() => handleCopy(key, url)}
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
                              onClick={() => handleDownloadSinglePng(cert, boardLanguage)}
                              className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title="ดาวน์โหลดภาพ PNG เฉพาะ QR เรื่องนี้"
                            >
                              <Download className="w-3 h-3" />
                              <span>PNG</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCertId(cert.id);
                                setMode('SINGLE');
                              }}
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
          </>
        )}
      </div>
    </div>
  );
}
