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
  LayoutGrid,
  Eye,
  EyeOff,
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

const HIDDEN_QR_STORAGE_KEY = 'mcu_cert_qr_hidden_keys';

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

  // Wrapped Title (supports Thai word wrapping without spaces + auto-shrink font to fit cleanly)
  const wrapTextLines = (
    context: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] => {
    const tokens: string[] = [];
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter('th', { granularity: 'word' });
      for (const part of seg.segment(text)) {
        tokens.push(part.segment);
      }
    } else {
      tokens.push(...text.split(/(\s+)/));
    }

    const wrapped: string[] = [];
    let current = '';
    for (const token of tokens) {
      const test = current + token;
      if (context.measureText(test).width > maxWidth && current.trim()) {
        wrapped.push(current.trim());
        current = token.trimStart();
      } else {
        current = test;
      }
    }
    if (current.trim()) wrapped.push(current.trim());
    return wrapped;
  };

  ctx.fillStyle = '#0f172a';
  let pngTitleSize = 26;
  ctx.font = `bold ${pngTitleSize}px "Sarabun", sans-serif`;
  let lines = wrapTextLines(ctx, params.title, 650);
  while (lines.length > 3 && pngTitleSize > 18) {
    pngTitleSize -= 2;
    ctx.font = `bold ${pngTitleSize}px "Sarabun", sans-serif`;
    lines = wrapTextLines(ctx, params.title, 650);
  }
  const lineGap = Math.round(pngTitleSize * 1.38);
  const startY = lines.length >= 3 ? 240 : 254;
  lines.slice(0, 4).forEach((ln, i) => {
    ctx.fillText(ln, canvas.width / 2, startY + i * lineGap);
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
  const [cardFontSize, setCardFontSize] = useState<number>(11);
  const [showSecondaryTitle, setShowSecondaryTitle] = useState<boolean>(true);
  const [includePortalQr, setIncludePortalQr] = useState<boolean>(false);
  const [hideDisabledOnScreen, setHideDisabledOnScreen] = useState<boolean>(false);
  const [hiddenQrKeys, setHiddenQrKeys] = useState<Set<string>>(new Set());
  const [originUrl, setOriginUrl] = useState<string>('');
  const [qrCache, setQrCache] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Load persisted QR visibility toggles
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
      try {
        const saved = localStorage.getItem(HIDDEN_QR_STORAGE_KEY);
        if (saved) {
          const arr = JSON.parse(saved);
          if (Array.isArray(arr)) {
            setHiddenQrKeys(new Set(arr.filter((v): v is string => typeof v === 'string')));
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const updateHiddenQrKeys = (updater: (prev: Set<string>) => Set<string>) => {
    setHiddenQrKeys((prev) => {
      const next = updater(prev);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(HIDDEN_QR_STORAGE_KEY, JSON.stringify(Array.from(next)));
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  };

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

  const isQrVisible = (certId: string, lang: CertDocumentLanguage) =>
    !hiddenQrKeys.has(`${certId}:${lang}`);

  const toggleQrVisibility = (certId: string, lang: CertDocumentLanguage) => {
    const key = `${certId}:${lang}`;
    updateHiddenQrKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const boardVisibleTypes = useMemo(
    () => boardFilteredTypes.filter((c) => isQrVisible(c.id, boardLanguage)),
    [boardFilteredTypes, boardLanguage, hiddenQrKeys]
  );

  const boardDisabledCount = boardFilteredTypes.length - boardVisibleTypes.length;

  const boardDisplayTypes = useMemo(
    () => (hideDisabledOnScreen ? boardVisibleTypes : boardFilteredTypes),
    [hideDisabledOnScreen, boardVisibleTypes, boardFilteredTypes]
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
    const subtitle =
      lang === 'EN' ? cert.descriptionEn || cert.description || '' : cert.description || '';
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

  const handleDownloadPdf = async (fileLabel: string) => {
    setIsExportingPdf(true);
    try {
      await exportMultiPagePdf({
        elementId: 'cert-types-qr-print-area',
        filename: `${fileLabel}_${new Date().toISOString().slice(0, 10)}.pdf`,
        orientation,
        hideSelector: '.no-print',
      });
    } catch (err) {
      console.error('Export QR PDF error:', err);
      alert('ไม่สามารถส่งออก PDF ได้ กรุณาใช้ปุ่ม สั่งพิมพ์ A4 (Print to PDF)');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const showAllInBoard = () => {
    updateHiddenQrKeys((prev) => {
      const next = new Set(prev);
      boardFilteredTypes.forEach((c) => next.delete(`${c.id}:${boardLanguage}`));
      return next;
    });
  };

  const hideAllInBoard = () => {
    updateHiddenQrKeys((prev) => {
      const next = new Set(prev);
      boardFilteredTypes.forEach((c) => next.add(`${c.id}:${boardLanguage}`));
      return next;
    });
  };

  const renderSingleQrCard = (cert: QrCertTypeItem, lang: CertDocumentLanguage) => {
    const key = `${cert.id}:${lang}`;
    const visible = isQrVisible(cert.id, lang);
    const url = buildCertificateQrUrl(originUrl, cert, lang);
    const qrSrc = qrCache[key];
    const isEn = lang === 'EN';
    const displayTitle = isEn ? cert.nameEn || cert.name : cert.name;
    const displayDesc = isEn ? cert.descriptionEn || cert.description : cert.description;

    return (
      <div
        key={key}
        className={`rounded-2xl border-2 p-5 flex flex-col justify-between space-y-4 transition-all ${
          !visible
            ? 'no-print border-dashed border-slate-300 bg-slate-100/80 opacity-65 print:hidden'
            : isEn
            ? 'border-indigo-200 bg-gradient-to-b from-indigo-50/60 to-white'
            : 'border-blue-200 bg-gradient-to-b from-blue-50/60 to-white'
        }`}
      >
        {/* Top visibility toggle bar (hidden when printing / exporting PDF) */}
        <div className="no-print flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 print:hidden">
          <span
            className={`text-[11px] font-bold flex items-center gap-1 ${
              visible ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{visible ? 'เปิดแสดงผล QR นี้' : 'ปิดแสดงผล (ไม่พิมพ์/ไม่ส่งออก)'}</span>
          </span>

          <button
            type="button"
            onClick={() => toggleQrVisibility(cert.id, lang)}
            role="switch"
            aria-checked={visible}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer border ${
              visible
                ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-2xs'
                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
            }`}
            title={visible ? 'คลิกเพื่อปิดการแสดงผล QR Code นี้' : 'คลิกเพื่อเปิดการแสดงผล QR Code นี้'}
          >
            <span
              className={`w-2 h-2 rounded-full ${visible ? 'bg-white' : 'bg-slate-400'}`}
            />
            <span>{visible ? 'เปิด' : 'ปิด'}</span>
          </button>
        </div>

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
          <div className="relative p-3 bg-white rounded-2xl border border-slate-200 shadow-sm">
            {qrSrc ? (
              <img
                src={qrSrc}
                alt={`QR ${cert.code} ${lang}`}
                className={`w-48 h-48 object-contain transition ${!visible ? 'grayscale opacity-35' : ''}`}
              />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                กำลังสร้าง QR...
              </div>
            )}
            {!visible && (
              <div className="no-print absolute inset-0 flex items-center justify-center p-2">
                <span className="px-2.5 py-1 rounded-xl bg-slate-900/85 text-white text-[11px] font-bold shadow">
                  ปิดการแสดงผลอยู่
                </span>
              </div>
            )}
          </div>
          <p className="mt-2 text-[10px] font-mono text-slate-500 break-all text-center max-w-full px-2">
            {url}
          </p>
        </div>

        <div className="no-print grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 print:hidden">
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

  const singleVisibleCount = selectedCert
    ? (supportsCertLanguage(selectedCert, 'TH') && isQrVisible(selectedCert.id, 'TH') ? 1 : 0) +
      (supportsCertLanguage(selectedCert, 'EN') && isQrVisible(selectedCert.id, 'EN') ? 1 : 0)
    : 0;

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
          #cert-types-qr-print-area .no-print {
            display: none !important;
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
                สร้าง QR Code แยกรายเรื่องพร้อมปุ่มเปิด/ปิดการแสดงผลแต่ละ QR และพิมพ์บอร์ดรวม A4 แยกชุดภาษาไทย–อังกฤษ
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
            {/* Certificate Selector + Visibility Controls */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 print:hidden">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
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

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-2 rounded-xl border text-xs font-bold ${CERT_ISSUE_LANGUAGE_META[selectedLangNormalized].badgeClass}`}
                  >
                    {CERT_ISSUE_LANGUAGE_META[selectedLangNormalized].labelTh}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadPdf(
                        `QR_${(selectedCert.code || selectedCert.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`
                      )
                    }
                    disabled={isExportingPdf || singleVisibleCount === 0}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={singleVisibleCount === 0}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>สั่งพิมพ์หน้านี้</span>
                  </button>
                </div>
              </div>

              {/* Per-QR Toggle Quick Bar for Single Cert */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-600">เปิด/ปิดแสดงผล QR:</span>
                  {supportsCertLanguage(selectedCert, 'TH') && (
                    <button
                      type="button"
                      onClick={() => toggleQrVisibility(selectedCert.id, 'TH')}
                      className={`px-3 py-1 rounded-lg border font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        isQrVisible(selectedCert.id, 'TH')
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-300 text-slate-500'
                      }`}
                    >
                      {isQrVisible(selectedCert.id, 'TH') ? (
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        🇹🇭 QR ภาษาไทย: {isQrVisible(selectedCert.id, 'TH') ? 'เปิดแสดง' : 'ปิดอยู่'}
                      </span>
                    </button>
                  )}
                  {supportsCertLanguage(selectedCert, 'EN') && (
                    <button
                      type="button"
                      onClick={() => toggleQrVisibility(selectedCert.id, 'EN')}
                      className={`px-3 py-1 rounded-lg border font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        isQrVisible(selectedCert.id, 'EN')
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-300 text-slate-500'
                      }`}
                    >
                      {isQrVisible(selectedCert.id, 'EN') ? (
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        🌐 QR ภาษาอังกฤษ: {isQrVisible(selectedCert.id, 'EN') ? 'เปิดแสดง' : 'ปิดอยู่'}
                      </span>
                    </button>
                  )}
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={hideDisabledOnScreen}
                    onChange={(e) => setHideDisabledOnScreen(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>ซ่อน QR ที่ปิดอยู่บนหน้าจอ (ดูตัวอย่างก่อนพิมพ์)</span>
                </label>
              </div>
            </div>

            {/* Printable Area for Single Cert */}
            <div id="cert-types-qr-print-area" className="bg-white rounded-2xl p-2 sm:p-4 space-y-4">
              {hideDisabledOnScreen && singleVisibleCount === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  QR Code ทั้งหมดของรายการนี้ถูกปิดแสดงผลอยู่ กดปุ่มด้านบนเพื่อเปิดแสดงผล
                </div>
              ) : (
                <div
                  className={`grid gap-5 ${
                    selectedLangNormalized === 'BOTH' &&
                    (!hideDisabledOnScreen || singleVisibleCount === 2)
                      ? 'grid-cols-1 md:grid-cols-2'
                      : 'grid-cols-1 max-w-md mx-auto'
                  }`}
                >
                  {supportsCertLanguage(selectedCert, 'TH') &&
                    (!hideDisabledOnScreen || isQrVisible(selectedCert.id, 'TH')) &&
                    renderSingleQrCard(selectedCert, 'TH')}
                  {supportsCertLanguage(selectedCert, 'EN') &&
                    (!hideDisabledOnScreen || isQrVisible(selectedCert.id, 'EN')) &&
                    renderSingleQrCard(selectedCert, 'EN')}
                </div>
              )}

              {selectedLangNormalized !== 'BOTH' && (
                <div className="no-print text-center text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3 max-w-lg mx-auto print:hidden">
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
                    onClick={() => setBoardLanguage('TH')}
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
                    onClick={() => setBoardLanguage('EN')}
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
                    onClick={() =>
                      handleDownloadPdf(
                        `QR_Certificate_Forms_${boardLanguage === 'TH' ? 'THAI' : 'ENGLISH'}`
                      )
                    }
                    disabled={isExportingPdf || boardVisibleTypes.length === 0}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={boardVisibleTypes.length === 0}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>สั่งพิมพ์บอร์ด A4</span>
                  </button>
                </div>
              </div>

              {/* Layout, Audience & Visibility Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={boardAudience}
                    onChange={(e) => setBoardAudience(e.target.value)}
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
                        onClick={() => {
                          setGridCols(n);
                          setCardFontSize(n === 4 ? 9.5 : n === 3 ? 11 : 12.5);
                        }}
                        className={`w-6 h-5 rounded text-[11px] font-bold cursor-pointer ${
                          gridCols === n
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  <div
                    className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1"
                    title="ปรับขนาดตัวอักษรชื่อหนังสือรับรองบนการ์ด QR"
                  >
                    <span className="text-slate-500">อักษร:</span>
                    <button
                      type="button"
                      onClick={() => setCardFontSize((s) => Math.max(8, Number((s - 0.5).toFixed(1))))}
                      className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                      title="ย่อขนาดอักษร"
                    >
                      -
                    </button>
                    <span className="min-w-[34px] text-center font-mono font-bold text-indigo-800 text-[11px]">
                      {cardFontSize}px
                    </span>
                    <button
                      type="button"
                      onClick={() => setCardFontSize((s) => Math.min(15, Number((s + 0.5).toFixed(1))))}
                      className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                      title="ขยายขนาดอักษร"
                    >
                      +
                    </button>
                  </div>

                  <label className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showSecondaryTitle}
                      onChange={(e) => setShowSecondaryTitle(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span className="font-semibold text-slate-700">แสดงชื่อภาษาที่ 2</span>
                  </label>

                  <label className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePortalQr}
                      onChange={(e) => setIncludePortalQr(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span className="font-semibold text-slate-700">แนบ QR หน้ารวมภาษานี้</span>
                  </label>

                  <label className="flex items-center gap-1.5 bg-white border border-indigo-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hideDisabledOnScreen}
                      onChange={(e) => setHideDisabledOnScreen(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span className="font-semibold text-indigo-800">
                      ดูตัวอย่างก่อนพิมพ์ (ซ่อนที่ปิดอยู่)
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                    เปิดแสดง {boardVisibleTypes.length} / {boardFilteredTypes.length}
                  </span>
                  {boardDisabledCount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 font-bold">
                      ปิดอยู่ {boardDisabledCount}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={showAllInBoard}
                    className="text-emerald-700 font-bold hover:underline cursor-pointer"
                  >
                    เปิดแสดงทั้งหมด
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={hideAllInBoard}
                    className="text-slate-500 font-semibold hover:underline cursor-pointer"
                  >
                    ปิดทั้งหมด
                  </button>
                </div>
              </div>
            </div>

            {/* Board Scroll Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/80">
              {/* Interactive Quick Toggle Strip (Screen Only) */}
              {boardFilteredTypes.length > 0 && (
                <div className="mb-4 p-3 bg-white rounded-2xl border border-slate-200 print:hidden">
                  <div className="text-[11px] font-bold text-slate-600 mb-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      ปุ่มเปิด/ปิดการแสดงผล QR แต่ละเรื่อง (กดได้ที่แถบนี้ หรือกดสวิตช์บนการ์ดแต่ละใบได้ทันที — รายการที่ปิดจะไม่ถูกพิมพ์/ส่งออก PDF):
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {boardFilteredTypes.map((c) => {
                      const visible = isQrVisible(c.id, boardLanguage);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleQrVisibility(c.id, boardLanguage)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer transition ${
                            visible
                              ? boardLanguage === 'EN'
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                                : 'bg-blue-50 border-blue-300 text-blue-900'
                              : 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                          }`}
                          title={
                            visible
                              ? 'กำลังเปิดแสดงผล (คลิกเพื่อปิด)'
                              : 'กำลังปิดแสดงผล (คลิกเพื่อเปิด)'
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
                              {visible ? (
                                <Eye className="w-3 h-3" />
                              ) : (
                                <EyeOff className="w-3 h-3" />
                              )}
                              <span>{visible ? 'แสดงผล' : 'ปิดอยู่'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleQrVisibility(cert.id, boardLanguage)}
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
                                } object-contain transition ${
                                  !visible ? 'grayscale opacity-35' : ''
                                }`}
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
