'use client';

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Award,
  Type,
  Globe,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Users,
  CheckCircle2,
  ExternalLink,
  Layers,
  Image as ImageIcon,
} from 'lucide-react';
import type { StudentEvent } from '@/types/event';
import type { StudentEvaluationRow } from '../evaluation';
import {
  DEFAULT_OFFICIAL_FONT_FAMILY,
  OFFICIAL_THAI_FONT_OPTIONS,
} from './officialPrintTypography';
import { toThaiDigits } from './groupPrintFilterHelpers';

export type CertificateLanguageMode = 'AUTO' | 'THAI' | 'ENGLISH' | 'BILINGUAL';
export type CertificateThemeId = 'MCU_GOLD' | 'ROYAL_EMERALD' | 'CLASSIC_MAROON';
export type CertificatePrintScope = 'SINGLE' | 'BATCH';

interface VipassanaCertificatePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  evaluationRows: StudentEvaluationRow[];
  selectedRegIds: Set<string>;
  initialFocusRowId?: string | null;
  docNoPrefix: string;
  issueDateTh: string;
  issueDateEn: string;
  signerNameTh: string;
  signerTitleTh: string;
}

interface CertTemplateDraft {
  languageMode?: CertificateLanguageMode;
  themeId?: CertificateThemeId;
  fontFamily?: string;
  nameFontSizePt?: number;
  bodyFontSizePt?: number;
  useThaiNumerals?: boolean;
  showQrCode?: boolean;
  showLogo?: boolean;
  showSecondSigner?: boolean;
  orgHeaderTh?: string;
  orgHeaderEn?: string;
  certTitleTh?: string;
  certTitleEn?: string;
  certSubtitleTh?: string;
  certSubtitleEn?: string;
  bodyLineTh?: string;
  bodyLineEn?: string;
  blessingTh?: string;
  blessingEn?: string;
  signer1Name?: string;
  signer1Title?: string;
  signer1NameEn?: string;
  signer1TitleEn?: string;
  signer2Name?: string;
  signer2Title?: string;
  signer2NameEn?: string;
  signer2TitleEn?: string;
  issueDateThOverride?: string;
  issueDateEnOverride?: string;
}

const THEME_STYLES: Record<
  CertificateThemeId,
  {
    label: string;
    outerBorder: string;
    innerBorder: string;
    accentColor: string;
    titleColor: string;
    bgTint: string;
    cornerColor: string;
  }
> = {
  MCU_GOLD: {
    label: 'ทองมหามงคล (มาตรฐาน มจร.)',
    outerBorder: '#926c15',
    innerBorder: '#d4af37',
    accentColor: '#7c2d12',
    titleColor: '#78350f',
    bgTint: 'linear-gradient(135deg, #fffdf7 0%, #ffffff 50%, #fef9ec 100%)',
    cornerColor: '#b4831f',
  },
  ROYAL_EMERALD: {
    label: 'เขียวมรกต-ทอง (วิปัสสนา)',
    outerBorder: '#065f46',
    innerBorder: '#ca8a04',
    accentColor: '#064e3b',
    titleColor: '#065f46',
    bgTint: 'linear-gradient(135deg, #f6fdf9 0%, #ffffff 50%, #fefce8 100%)',
    cornerColor: '#047857',
  },
  CLASSIC_MAROON: {
    label: 'แดงชาด-ทอง (ทางการ)',
    outerBorder: '#7f1d1d',
    innerBorder: '#d97706',
    accentColor: '#7f1d1d',
    titleColor: '#7f1d1d',
    bgTint: 'linear-gradient(135deg, #fffbfb 0%, #ffffff 50%, #fffbeb 100%)',
    cornerColor: '#991b1b',
  },
};

function readCertDraft(storageKey: string): CertTemplateDraft {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CertTemplateDraft) : {};
  } catch {
    return {};
  }
}

interface CertStudentItem {
  id: string;
  studentCode: string;
  studentName: string;
  groupNumber?: number;
  groupSpecificCode?: string;
  degreeLevel?: string;
  programType?: string;
  certificateIssued: boolean;
  docNo: string;
  isSample?: boolean;
}

export const VipassanaCertificatePreviewModal: React.FC<VipassanaCertificatePreviewModalProps> = ({
  isOpen,
  onClose,
  event,
  evaluationRows,
  selectedRegIds,
  initialFocusRowId,
  docNoPrefix,
  issueDateTh,
  issueDateEn,
  signerNameTh,
  signerTitleTh,
}) => {
  const storageKey = `vipassana_cert_tpl_v1_${event.id}`;
  const [initialDraft] = useState<CertTemplateDraft>(() => readCertDraft(storageKey));

  // Real system settings logo (fetched once)
  const [systemLogoUrl, setSystemLogoUrl] = useState<string>('');
  useEffect(() => {
    let active = true;
    fetch('/api/system-settings')
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const logo = json?.data?.logoUrl || json?.logoUrl;
        if (typeof logo === 'string' && logo.trim()) {
          setSystemLogoUrl(logo.trim());
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Build candidate student list (with filter scope)
  const [listMode, setListMode] = useState<'SELECTED' | 'ISSUED' | 'PASSED' | 'ALL'>(() => {
    if (initialFocusRowId) return 'ALL';
    if (selectedRegIds.size > 0) return 'SELECTED';
    if (evaluationRows.some((r) => r.certificateIssued)) return 'ISSUED';
    if (evaluationRows.some((r) => r.overallStatus === 'PASSED')) return 'PASSED';
    return 'ALL';
  });

  const academicYear = event.academicYear || '2569';

  const studentItems: CertStudentItem[] = useMemo(() => {
    let rows = evaluationRows;
    if (listMode === 'SELECTED' && selectedRegIds.size > 0) {
      rows = evaluationRows.filter((r) => selectedRegIds.has(r.id));
    } else if (listMode === 'ISSUED') {
      rows = evaluationRows.filter((r) => r.certificateIssued);
    } else if (listMode === 'PASSED') {
      rows = evaluationRows.filter((r) => r.overallStatus === 'PASSED');
    }

    if (rows.length === 0) {
      return [
        {
          id: 'sample-preview',
          studentCode: '6701501001',
          studentName: 'พระมหาสมชาย กตปุญฺโญ (ตัวอย่าง)',
          groupNumber: 1,
          degreeLevel: 'ปริญญาตรี',
          programType: 'THAI',
          certificateIssued: false,
          docNo: `มจร ${docNoPrefix || '8002'}/ว.วป-${academicYear}-001`,
          isSample: true,
        },
      ];
    }

    return rows.map((r, idx) => ({
      id: r.id,
      studentCode: r.studentCode,
      studentName: r.studentName,
      groupNumber: r.groupNumber,
      groupSpecificCode: r.groupSpecificCode,
      degreeLevel: r.degreeLevel,
      programType: r.programType,
      certificateIssued: r.certificateIssued,
      docNo:
        r.certificateDocNo ||
        `มจร ${docNoPrefix || '8002'}/ว.วป-${academicYear}-${String(idx + 1).padStart(3, '0')}`,
      isSample: !r.certificateIssued,
    }));
  }, [evaluationRows, listMode, selectedRegIds, docNoPrefix, academicYear]);

  const [activeIndex, setActiveIndex] = useState<number>(() => {
    if (initialFocusRowId) {
      const found = evaluationRows.findIndex((r) => r.id === initialFocusRowId);
      if (found >= 0) return found;
    }
    return 0;
  });

  const safeActiveIndex = Math.min(activeIndex, Math.max(0, studentItems.length - 1));
  const activeStudent = studentItems[safeActiveIndex];

  // Print scope: single certificate or batch all in current list
  const [printScope, setPrintScope] = useState<CertificatePrintScope>('SINGLE');

  // Visual & Typography controls
  const [languageMode, setLanguageMode] = useState<CertificateLanguageMode>(
    initialDraft.languageMode || 'BILINGUAL'
  );
  const [themeId, setThemeId] = useState<CertificateThemeId>(
    initialDraft.themeId || 'MCU_GOLD'
  );
  const [fontFamily, setFontFamily] = useState<string>(
    initialDraft.fontFamily || DEFAULT_OFFICIAL_FONT_FAMILY
  );
  const [nameFontSizePt, setNameFontSizePt] = useState<number>(
    typeof initialDraft.nameFontSizePt === 'number' ? initialDraft.nameFontSizePt : 30
  );
  const [bodyFontSizePt, setBodyFontSizePt] = useState<number>(
    typeof initialDraft.bodyFontSizePt === 'number' ? initialDraft.bodyFontSizePt : 17
  );
  const [useThaiNumerals, setUseThaiNumerals] = useState<boolean>(
    initialDraft.useThaiNumerals ?? true
  );
  const [showQrCode, setShowQrCode] = useState<boolean>(initialDraft.showQrCode ?? true);
  const [showLogo, setShowLogo] = useState<boolean>(initialDraft.showLogo ?? true);
  const [showSecondSigner, setShowSecondSigner] = useState<boolean>(
    initialDraft.showSecondSigner ?? false
  );

  // Editable Official Certificate Texts
  const defaultBodyTh = `ได้ผ่านการฝึกอบรมและปฏิบัติธรรมตามหลักสูตร ${event.title} ระหว่างวันที่ ${
    event.startDate || '-'
  } ถึงวันที่ ${event.endDate || '-'} ณ ${
    event.location || 'อาคารปฏิบัติธรรมโพธิญาณมหาวิชชาลัย จังหวัดนครปฐม'
  } ครบตามเกณฑ์มาตรฐานที่กำหนด`;

  const defaultBodyEn = `has successfully completed the Vipassana Meditation Training Program (${event.title}) conducted from ${
    event.startDate || '-'
  } to ${event.endDate || '-'} in accordance with the academic and monastic standards of Mahachulalongkornrajavidyalaya University.`;

  const [orgHeaderTh, setOrgHeaderTh] = useState<string>(
    initialDraft.orgHeaderTh || 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'
  );
  const [orgHeaderEn, setOrgHeaderEn] = useState<string>(
    initialDraft.orgHeaderEn ||
      'FACULTY OF BUDDHISM, MAHACHULALONGKORNRAJAVIDYALAYA UNIVERSITY'
  );
  const [certTitleTh, setCertTitleTh] = useState<string>(
    initialDraft.certTitleTh || 'วุฒิบัตร'
  );
  const [certTitleEn, setCertTitleEn] = useState<string>(
    initialDraft.certTitleEn || 'CERTIFICATE OF COMPLETION'
  );
  const [certSubtitleTh, setCertSubtitleTh] = useState<string>(
    initialDraft.certSubtitleTh || 'ขอมอบวุฒิบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า'
  );
  const [certSubtitleEn, setCertSubtitleEn] = useState<string>(
    initialDraft.certSubtitleEn || 'This certificate is proudly presented to'
  );
  const [bodyLineTh, setBodyLineTh] = useState<string>(
    initialDraft.bodyLineTh || defaultBodyTh
  );
  const [bodyLineEn, setBodyLineEn] = useState<string>(
    initialDraft.bodyLineEn || defaultBodyEn
  );
  const [blessingTh, setBlessingTh] = useState<string>(
    initialDraft.blessingTh ||
      'ขออำนาจคุณพระศรีรัตนตรัย จงดลบันดาลให้ประสบความสุขความเจริญในธรรมตลอดกาลนานเทอญ'
  );
  const [blessingEn, setBlessingEn] = useState<string>(
    initialDraft.blessingEn ||
      'May the Triple Gem bless you with peace, wisdom, and steadfast mindfulness.'
  );

  // Signer 1 (Executive / Dean)
  const [signer1Name, setSigner1Name] = useState<string>(
    initialDraft.signer1Name || signerNameTh || 'พระราชอุดมวัชรเมธี, ผศ.ดร.'
  );
  const [signer1Title, setSigner1Title] = useState<string>(
    initialDraft.signer1Title || signerTitleTh || 'คณบดีคณะพุทธศาสตร์'
  );
  const [signer1NameEn, setSigner1NameEn] = useState<string>(
    initialDraft.signer1NameEn || 'Asst. Prof. Phra Ratcha-udomwatcharamethee, Ph.D.'
  );
  const [signer1TitleEn, setSigner1TitleEn] = useState<string>(
    initialDraft.signer1TitleEn || 'Dean, Faculty of Buddhism'
  );

  // Optional Signer 2 (Chairman of Vipassana Masters)
  const [signer2Name, setSigner2Name] = useState<string>(
    initialDraft.signer2Name || 'พระมหาไพศาล ดิษฐพันธ์'
  );
  const [signer2Title, setSigner2Title] = useState<string>(
    initialDraft.signer2Title || 'ประธานคณะทำงานพระวิปัสสนาจารย์'
  );
  const [signer2NameEn, setSigner2NameEn] = useState<string>(
    initialDraft.signer2NameEn || 'Phramaha Phaisan Ditthaphan'
  );
  const [signer2TitleEn, setSigner2TitleEn] = useState<string>(
    initialDraft.signer2TitleEn || 'Chairman of Vipassana Meditation Masters'
  );

  const [issueDateThText, setIssueDateThText] = useState<string>(
    initialDraft.issueDateThOverride || issueDateTh || '22 ธันวาคม 2569'
  );
  const [issueDateEnText, setIssueDateEnText] = useState<string>(
    initialDraft.issueDateEnOverride || issueDateEn || 'December 22, 2026'
  );

  // Custom editable recipient name override for quick sample testing
  const [customRecipientOverrides, setCustomRecipientOverrides] = useState<Record<string, string>>(
    {}
  );

  // Persist template customizations
  useEffect(() => {
    try {
      const payload: CertTemplateDraft = {
        languageMode,
        themeId,
        fontFamily,
        nameFontSizePt,
        bodyFontSizePt,
        useThaiNumerals,
        showQrCode,
        showLogo,
        showSecondSigner,
        orgHeaderTh,
        orgHeaderEn,
        certTitleTh,
        certTitleEn,
        certSubtitleTh,
        certSubtitleEn,
        bodyLineTh,
        bodyLineEn,
        blessingTh,
        blessingEn,
        signer1Name,
        signer1Title,
        signer1NameEn,
        signer1TitleEn,
        signer2Name,
        signer2Title,
        signer2NameEn,
        signer2TitleEn,
        issueDateThOverride: issueDateThText,
        issueDateEnOverride: issueDateEnText,
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [
    storageKey,
    languageMode,
    themeId,
    fontFamily,
    nameFontSizePt,
    bodyFontSizePt,
    useThaiNumerals,
    showQrCode,
    showLogo,
    showSecondSigner,
    orgHeaderTh,
    orgHeaderEn,
    certTitleTh,
    certTitleEn,
    certSubtitleTh,
    certSubtitleEn,
    bodyLineTh,
    bodyLineEn,
    blessingTh,
    blessingEn,
    signer1Name,
    signer1Title,
    signer1NameEn,
    signer1TitleEn,
    signer2Name,
    signer2Title,
    signer2NameEn,
    signer2TitleEn,
    issueDateThText,
    issueDateEnText,
  ]);

  // Generate QR codes for certificates to render
  const certificatesToRender = useMemo(() => {
    return printScope === 'BATCH' ? studentItems : [activeStudent];
  }, [printScope, studentItems, activeStudent]);

  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!showQrCode || !isOpen) return;
    let cancelled = false;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ne-ser-fb.vercel.app';

    Promise.all(
      certificatesToRender.map(async (item) => {
        const verifyUrl = `${origin}/verify?docNo=${encodeURIComponent(item.docNo)}`;
        try {
          const url = await QRCode.toDataURL(verifyUrl, {
            width: 180,
            margin: 1,
            color: { dark: '#1e293b', light: '#ffffff' },
          });
          return [item.id, url] as const;
        } catch {
          return [item.id, ''] as const;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      entries.forEach(([id, url]) => {
        if (url) next[id] = url;
      });
      setQrMap(next);
    });

    return () => {
      cancelled = true;
    };
  }, [certificatesToRender, showQrCode, isOpen]);

  const handleResetDefaults = () => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    setLanguageMode('BILINGUAL');
    setThemeId('MCU_GOLD');
    setFontFamily(DEFAULT_OFFICIAL_FONT_FAMILY);
    setNameFontSizePt(30);
    setBodyFontSizePt(17);
    setUseThaiNumerals(true);
    setShowQrCode(true);
    setShowLogo(true);
    setShowSecondSigner(false);
    setOrgHeaderTh('คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย');
    setOrgHeaderEn('FACULTY OF BUDDHISM, MAHACHULALONGKORNRAJAVIDYALAYA UNIVERSITY');
    setCertTitleTh('วุฒิบัตร');
    setCertTitleEn('CERTIFICATE OF COMPLETION');
    setCertSubtitleTh('ขอมอบวุฒิบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า');
    setCertSubtitleEn('This certificate is proudly presented to');
    setBodyLineTh(defaultBodyTh);
    setBodyLineEn(defaultBodyEn);
    setBlessingTh(
      'ขออำนาจคุณพระศรีรัตนตรัย จงดลบันดาลให้ประสบความสุขความเจริญในธรรมตลอดกาลนานเทอญ'
    );
    setBlessingEn('May the Triple Gem bless you with peace, wisdom, and steadfast mindfulness.');
    setSigner1Name(signerNameTh || 'พระราชอุดมวัชรเมธี, ผศ.ดร.');
    setSigner1Title(signerTitleTh || 'คณบดีคณะพุทธศาสตร์');
    setSigner1NameEn('Asst. Prof. Phra Ratcha-udomwatcharamethee, Ph.D.');
    setSigner1TitleEn('Dean, Faculty of Buddhism');
    setSigner2Name('พระมหาไพศาล ดิษฐพันธ์');
    setSigner2Title('ประธานคณะทำงานพระวิปัสสนาจารย์');
    setSigner2NameEn('Phramaha Phaisan Ditthaphan');
    setSigner2TitleEn('Chairman of Vipassana Meditation Masters');
    setIssueDateThText(issueDateTh || '22 ธันวาคม 2569');
    setIssueDateEnText(issueDateEn || 'December 22, 2026');
    setCustomRecipientOverrides({});
  };

  if (!isOpen) return null;

  const theme = THEME_STYLES[themeId];
  const fmtTh = (text: string) => (useThaiNumerals ? toThaiDigits(text) : text);

  const resolveLangForStudent = (student: CertStudentItem): 'THAI' | 'ENGLISH' | 'BILINGUAL' => {
    if (languageMode === 'AUTO') {
      const pt = String(student.programType || '').toUpperCase();
      return pt === 'ENGLISH' || pt.includes('ENG') || pt.includes('INTER') ? 'ENGLISH' : 'THAI';
    }
    return languageMode;
  };

  const renderCertificateSheet = (student: CertStudentItem, idx: number, isInteractive: boolean) => {
    const lang = resolveLangForStudent(student);
    const displayName = customRecipientOverrides[student.id] ?? student.studentName;
    const qrSrc = qrMap[student.id];

    const showThai = lang === 'THAI' || lang === 'BILINGUAL';
    const showEnglish = lang === 'ENGLISH' || lang === 'BILINGUAL';
    const docNoFormatted = showThai ? fmtTh(student.docNo) : student.docNo;

    return (
      <div
        key={`${student.id}-${idx}`}
        style={{
          fontFamily,
          width: '297mm',
          height: '210mm',
          background: theme.bgTint,
          boxSizing: 'border-box',
        }}
        className={`relative mx-auto shadow-2xl overflow-hidden flex flex-col justify-between p-[11mm] select-text print:shadow-none print:m-0 ${
          idx > 0 ? 'cert-page-break' : ''
        }`}
      >
        {/* Outer Ornamental Frame */}
        <div
          style={{
            borderColor: theme.outerBorder,
          }}
          className="relative flex-1 border-[4px] p-[3.5mm] flex flex-col justify-between"
        >
          {/* Inner Ceremonial Border */}
          <div
            style={{
              borderColor: theme.innerBorder,
            }}
            className="relative flex-1 border-[1.5px] px-[16mm] py-[10mm] flex flex-col justify-between bg-white/85"
          >
            {/* 4 Corner Ornamental Accents */}
            <span
              style={{ borderColor: theme.cornerColor }}
              className="pointer-events-none absolute top-2 left-2 w-7 h-7 border-t-[3px] border-l-[3px]"
            />
            <span
              style={{ borderColor: theme.cornerColor }}
              className="pointer-events-none absolute top-2 right-2 w-7 h-7 border-t-[3px] border-r-[3px]"
            />
            <span
              style={{ borderColor: theme.cornerColor }}
              className="pointer-events-none absolute bottom-2 left-2 w-7 h-7 border-b-[3px] border-l-[3px]"
            />
            <span
              style={{ borderColor: theme.cornerColor }}
              className="pointer-events-none absolute bottom-2 right-2 w-7 h-7 border-b-[3px] border-r-[3px]"
            />

            {/* Sample Watermark (only on unissued preview, hidden if already issued) */}
            {student.isSample && (
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06] print:hidden select-none"
                style={{ transform: 'rotate(-22deg)' }}
              >
                <span className="text-[84pt] font-black tracking-widest text-amber-900">
                  ตัวอย่าง (PREVIEW)
                </span>
              </div>
            )}

            {/* Top Row: Document Number (Top Right) + Emblem + University Header */}
            <div className="relative z-10 text-center">
              <div
                className="absolute top-0 right-0 text-right font-semibold text-slate-700 print:text-black"
                style={{ fontSize: `${Math.max(11, bodyFontSizePt - 4)}pt` }}
              >
                <div>{showThai ? `เลขที่ ${docNoFormatted}` : `No. ${student.docNo}`}</div>
                {student.isSample && (
                  <div className="text-[9.5pt] text-amber-700 font-bold print:hidden">
                    (ยังไม่ออกจริง • เลขที่จำลอง)
                  </div>
                )}
              </div>

              {/* Official Logo */}
              {showLogo && (
                <div className="flex justify-center mb-1.5">
                  {systemLogoUrl ? (
                    <img
                      src={systemLogoUrl}
                      alt="MCU Emblem"
                      className="h-[22mm] w-auto object-contain"
                    />
                  ) : (
                    <div
                      style={{ borderColor: theme.innerBorder, color: theme.titleColor }}
                      className="w-[20mm] h-[20mm] rounded-full border-2 flex items-center justify-center font-bold text-xs bg-amber-50/50"
                    >
                      ตรา มจร.
                    </div>
                  )}
                </div>
              )}

              {/* Organization Header */}
              {showThai &&
                (isInteractive ? (
                  <input
                    type="text"
                    value={orgHeaderTh}
                    onChange={(e) => setOrgHeaderTh(e.target.value)}
                    style={{
                      fontSize: `${bodyFontSizePt + 2}pt`,
                      color: theme.accentColor,
                    }}
                    className="w-full text-center font-bold bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                  />
                ) : (
                  <div
                    style={{ fontSize: `${bodyFontSizePt + 2}pt`, color: theme.accentColor }}
                    className="font-bold"
                  >
                    {orgHeaderTh}
                  </div>
                ))}

              {showEnglish &&
                (isInteractive ? (
                  <input
                    type="text"
                    value={orgHeaderEn}
                    onChange={(e) => setOrgHeaderEn(e.target.value)}
                    style={{
                      fontSize: `${Math.max(11, bodyFontSizePt - 3)}pt`,
                      color: theme.accentColor,
                    }}
                    className="w-full text-center font-bold tracking-wider bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                  />
                ) : (
                  <div
                    style={{
                      fontSize: `${Math.max(11, bodyFontSizePt - 3)}pt`,
                      color: theme.accentColor,
                    }}
                    className="font-bold tracking-wider"
                  >
                    {orgHeaderEn}
                  </div>
                ))}

              {/* Main Certificate Title */}
              <div className="mt-1">
                {showThai &&
                  (isInteractive ? (
                    <input
                      type="text"
                      value={certTitleTh}
                      onChange={(e) => setCertTitleTh(e.target.value)}
                      style={{
                        fontSize: `${bodyFontSizePt + 13}pt`,
                        color: theme.titleColor,
                        lineHeight: 1.15,
                      }}
                      className="w-full text-center font-black tracking-widest bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  ) : (
                    <div
                      style={{
                        fontSize: `${bodyFontSizePt + 13}pt`,
                        color: theme.titleColor,
                        lineHeight: 1.15,
                      }}
                      className="font-black tracking-widest"
                    >
                      {certTitleTh}
                    </div>
                  ))}

                {showEnglish &&
                  (isInteractive ? (
                    <input
                      type="text"
                      value={certTitleEn}
                      onChange={(e) => setCertTitleEn(e.target.value)}
                      style={{
                        fontSize: `${
                          lang === 'ENGLISH' ? bodyFontSizePt + 11 : bodyFontSizePt + 1
                        }pt`,
                        color: theme.titleColor,
                      }}
                      className="w-full text-center font-bold tracking-[0.18em] bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  ) : (
                    <div
                      style={{
                        fontSize: `${
                          lang === 'ENGLISH' ? bodyFontSizePt + 11 : bodyFontSizePt + 1
                        }pt`,
                        color: theme.titleColor,
                      }}
                      className="font-bold tracking-[0.18em]"
                    >
                      {certTitleEn}
                    </div>
                  ))}
              </div>
            </div>

            {/* Center Section: Subtitle + Recipient Name + Body + Blessing */}
            <div className="relative z-10 text-center space-y-1.5 my-auto py-1">
              {showThai &&
                (isInteractive ? (
                  <input
                    type="text"
                    value={certSubtitleTh}
                    onChange={(e) => setCertSubtitleTh(e.target.value)}
                    style={{ fontSize: `${bodyFontSizePt}pt` }}
                    className="w-full text-center text-slate-800 font-medium bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                  />
                ) : (
                  <div style={{ fontSize: `${bodyFontSizePt}pt` }} className="text-slate-800 font-medium">
                    {certSubtitleTh}
                  </div>
                ))}

              {showEnglish && (
                <div
                  style={{ fontSize: `${Math.max(12, bodyFontSizePt - 2)}pt` }}
                  className="text-slate-600 italic"
                >
                  {isInteractive ? (
                    <input
                      type="text"
                      value={certSubtitleEn}
                      onChange={(e) => setCertSubtitleEn(e.target.value)}
                      className="w-full text-center italic bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  ) : (
                    certSubtitleEn
                  )}
                </div>
              )}

              {/* Recipient Full Name */}
              <div className="py-1">
                {isInteractive ? (
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) =>
                      setCustomRecipientOverrides((prev) => ({
                        ...prev,
                        [student.id]: e.target.value,
                      }))
                    }
                    style={{
                      fontSize: `${nameFontSizePt}pt`,
                      color: '#0f172a',
                      lineHeight: 1.2,
                    }}
                    className="w-full text-center font-black bg-transparent outline-none border-b-2 border-dashed border-amber-300/80 hover:border-amber-500 focus:border-amber-600 print:border-none"
                  />
                ) : (
                  <div
                    style={{
                      fontSize: `${nameFontSizePt}pt`,
                      color: '#0f172a',
                      lineHeight: 1.2,
                    }}
                    className="font-black"
                  >
                    {displayName}
                  </div>
                )}
              </div>

              {/* Body Description */}
              <div className="max-w-[230mm] mx-auto space-y-1">
                {showThai && (
                  <>
                    {isInteractive && (
                      <textarea
                        rows={2}
                        value={bodyLineTh}
                        onChange={(e) => setBodyLineTh(e.target.value)}
                        style={{ fontSize: `${bodyFontSizePt}pt`, lineHeight: 1.35 }}
                        className="print:hidden w-full text-center text-slate-900 bg-transparent outline-none border border-transparent hover:border-amber-400 focus:border-amber-500 rounded resize-none"
                      />
                    )}
                    <div
                      style={{ fontSize: `${bodyFontSizePt}pt`, lineHeight: 1.35 }}
                      className={`${isInteractive ? 'hidden print:block' : 'block'} text-slate-900 whitespace-pre-wrap`}
                    >
                      {fmtTh(bodyLineTh)}
                    </div>
                  </>
                )}

                {showEnglish && (
                  <>
                    {isInteractive && (
                      <textarea
                        rows={2}
                        value={bodyLineEn}
                        onChange={(e) => setBodyLineEn(e.target.value)}
                        style={{
                          fontSize: `${Math.max(12, bodyFontSizePt - 2)}pt`,
                          lineHeight: 1.32,
                        }}
                        className="print:hidden w-full text-center text-slate-700 bg-transparent outline-none border border-transparent hover:border-amber-400 focus:border-amber-500 rounded resize-none"
                      />
                    )}
                    <div
                      style={{
                        fontSize: `${Math.max(12, bodyFontSizePt - 2)}pt`,
                        lineHeight: 1.32,
                      }}
                      className={`${isInteractive ? 'hidden print:block' : 'block'} text-slate-700 whitespace-pre-wrap`}
                    >
                      {bodyLineEn}
                    </div>
                  </>
                )}
              </div>

              {/* Issue Date & Blessing */}
              <div className="pt-0.5 space-y-0.5">
                {showThai && (
                  <div
                    style={{ fontSize: `${Math.max(13, bodyFontSizePt - 1)}pt` }}
                    className="text-slate-800 font-semibold"
                  >
                    ให้ไว้ ณ วันที่{' '}
                    {isInteractive ? (
                      <input
                        type="text"
                        value={issueDateThText}
                        onChange={(e) => setIssueDateThText(e.target.value)}
                        className="w-44 text-center font-semibold bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                      />
                    ) : (
                      fmtTh(issueDateThText)
                    )}
                  </div>
                )}

                {showEnglish && (
                  <div
                    style={{ fontSize: `${Math.max(12, bodyFontSizePt - 3)}pt` }}
                    className="text-slate-600"
                  >
                    Given on{' '}
                    {isInteractive ? (
                      <input
                        type="text"
                        value={issueDateEnText}
                        onChange={(e) => setIssueDateEnText(e.target.value)}
                        className="w-44 text-center bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                      />
                    ) : (
                      issueDateEnText
                    )}
                  </div>
                )}

                {showThai &&
                  (isInteractive ? (
                    <input
                      type="text"
                      value={blessingTh}
                      onChange={(e) => setBlessingTh(e.target.value)}
                      style={{
                        fontSize: `${Math.max(13, bodyFontSizePt - 2)}pt`,
                        color: theme.accentColor,
                      }}
                      className="w-full text-center font-semibold bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  ) : (
                    <div
                      style={{
                        fontSize: `${Math.max(13, bodyFontSizePt - 2)}pt`,
                        color: theme.accentColor,
                      }}
                      className="font-semibold"
                    >
                      {blessingTh}
                    </div>
                  ))}

                {!showThai && showEnglish && (
                  <div
                    style={{
                      fontSize: `${Math.max(12, bodyFontSizePt - 3)}pt`,
                      color: theme.accentColor,
                    }}
                    className="italic"
                  >
                    {isInteractive ? (
                      <input
                        type="text"
                        value={blessingEn}
                        onChange={(e) => setBlessingEn(e.target.value)}
                        className="w-full text-center italic bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                      />
                    ) : (
                      blessingEn
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Section: Signatures & QR Verification */}
            <div className="relative z-10 flex items-end justify-between pt-2">
              {/* Left spacer or QR code */}
              <div className="w-[34mm] shrink-0 flex flex-col items-start">
                {showQrCode && (
                  <div className="flex flex-col items-center">
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt="Verification QR Code"
                        className="w-[21mm] h-[21mm] border border-slate-300 p-0.5 bg-white rounded"
                      />
                    ) : (
                      <div className="w-[21mm] h-[21mm] border border-slate-300 flex items-center justify-center text-[8pt] text-slate-400">
                        QR Verify
                      </div>
                    )}
                    <div
                      style={{ fontSize: '8.5pt' }}
                      className="text-slate-600 text-center leading-tight mt-0.5 font-semibold"
                    >
                      {showThai ? 'สแกนตรวจสอบวุฒิบัตร' : 'Scan to Verify'}
                    </div>
                  </div>
                )}
              </div>

              {/* Center Signer(s) */}
              <div
                className={`flex-1 grid ${
                  showSecondSigner ? 'grid-cols-2 gap-8' : 'grid-cols-1'
                } text-center items-end`}
                style={{ fontSize: `${Math.max(13, bodyFontSizePt - 2)}pt` }}
              >
                {showSecondSigner && (
                  <div className="space-y-0.5">
                    <div className="text-slate-400 print:text-slate-600 pb-1">
                      ......................................................
                    </div>
                    {isInteractive ? (
                      <>
                        <div className="flex items-center justify-center gap-0.5 font-bold text-slate-900">
                          <span>(</span>
                          <input
                            type="text"
                            value={showThai ? signer2Name : signer2NameEn}
                            onChange={(e) =>
                              showThai
                                ? setSigner2Name(e.target.value)
                                : setSigner2NameEn(e.target.value)
                            }
                            className="text-center font-bold bg-transparent outline-none border-b border-dashed border-slate-300 hover:border-amber-500 focus:border-amber-500 print:border-none w-56"
                          />
                          <span>)</span>
                        </div>
                        <input
                          type="text"
                          value={showThai ? signer2Title : signer2TitleEn}
                          onChange={(e) =>
                            showThai
                              ? setSigner2Title(e.target.value)
                              : setSigner2TitleEn(e.target.value)
                          }
                          className="w-full text-center text-slate-700 font-semibold bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                        />
                      </>
                    ) : (
                      <>
                        <div className="font-bold text-slate-900">
                          ( {showThai ? signer2Name : signer2NameEn} )
                        </div>
                        <div className="text-slate-700 font-semibold">
                          {showThai ? signer2Title : signer2TitleEn}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Primary Signer (Dean / Executive) */}
                <div className="space-y-0.5">
                  <div className="text-slate-400 print:text-slate-600 pb-1">
                    ......................................................
                  </div>
                  {isInteractive ? (
                    <>
                      <div className="flex items-center justify-center gap-0.5 font-bold text-slate-900">
                        <span>(</span>
                        <input
                          type="text"
                          value={showThai ? signer1Name : signer1NameEn}
                          onChange={(e) =>
                            showThai
                              ? setSigner1Name(e.target.value)
                              : setSigner1NameEn(e.target.value)
                          }
                          className="text-center font-bold bg-transparent outline-none border-b border-dashed border-slate-300 hover:border-amber-500 focus:border-amber-500 print:border-none w-60"
                        />
                        <span>)</span>
                      </div>
                      <input
                        type="text"
                        value={showThai ? signer1Title : signer1TitleEn}
                        onChange={(e) =>
                          showThai
                            ? setSigner1Title(e.target.value)
                            : setSigner1TitleEn(e.target.value)
                        }
                        className="w-full text-center text-slate-700 font-semibold bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                      />
                      {lang === 'BILINGUAL' && (
                        <input
                          type="text"
                          value={signer1TitleEn}
                          onChange={(e) => setSigner1TitleEn(e.target.value)}
                          style={{ fontSize: '0.84em' }}
                          className="w-full text-center text-slate-600 bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <div className="font-bold text-slate-900">
                        ( {showThai ? signer1Name : signer1NameEn} )
                      </div>
                      <div className="text-slate-700 font-semibold">
                        {showThai ? signer1Title : signer1TitleEn}
                      </div>
                      {lang === 'BILINGUAL' && (
                        <div style={{ fontSize: '0.84em' }} className="text-slate-600">
                          {signer1TitleEn}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Right Student Code / Reference */}
              <div
                className="w-[34mm] shrink-0 text-right text-slate-500 print:text-slate-700"
                style={{ fontSize: '8.5pt' }}
              >
                <div>ID: {student.studentCode}</div>
                {student.groupNumber ? <div>Group: {student.groupNumber}</div> : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in print:p-0 print:bg-white print:static print:block print:overflow-visible">
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .cert-page-break {
            page-break-before: always;
            break-before: page;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl w-full max-w-[1280px] max-h-[96vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-h-none print:h-auto print:w-full print:p-0 print:static print:block print:overflow-visible">
        {/* Top Bar (Screen Only) */}
        <div className="print:hidden px-5 py-3.5 bg-gradient-to-r from-amber-800 via-amber-900 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <Award className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                  แบบฟอร์มและหน้าวุฒิบัตรดิจิทัล (A4 แนวนอน • พิมพ์จริง / ดูตัวอย่าง)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-400 text-amber-950 whitespace-nowrap">
                  {activeStudent.certificateIssued ? 'ออกวุฒิบัตรแล้ว' : 'โหมดตัวอย่าง (Preview)'}
                </span>
              </div>
              <p className="text-[11px] text-amber-200/90 truncate max-w-2xl">
                {event.title} • คลิกแก้ไขข้อความบนใบวุฒิบัตรได้โดยตรง พร้อม QR Code ตรวจสอบเอกสารจริง
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {activeStudent.certificateIssued && (
              <a
                href={`/verify?docNo=${encodeURIComponent(activeStudent.docNo)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition flex items-center gap-1.5 border border-white/20"
                title="เปิดหน้าตรวจสอบความถูกต้องของวุฒิบัตรนี้ (/verify)"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">หน้าตรวจสอบ (/verify)</span>
              </a>
            )}

            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 hover:text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border border-white/15"
              title="รีเซ็ตข้อความและการตั้งค่ากลับเป็นค่าเริ่มต้น"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">คืนค่าเริ่มต้น</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md"
              title="สั่งพิมพ์วุฒิบัตร A4 แนวนอน หรือบันทึกเป็น PDF"
            >
              <Printer className="w-4 h-4" />
              <span>
                {printScope === 'BATCH'
                  ? `พิมพ์ทั้งหมด ${studentItems.length} ฉบับ (PDF / A4)`
                  : 'พิมพ์วุฒิบัตรฉบับนี้ (PDF / A4)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Controls Bar (Screen Only) */}
        <div className="print:hidden px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2 text-xs shrink-0">
          {/* Row 1: Student Navigator & Print Scope */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
              <Users className="w-3.5 h-3.5 text-amber-700" />
              <span className="font-bold text-slate-600">กลุ่มรายชื่อ:</span>
              <select
                value={listMode}
                onChange={(e) => {
                  setListMode(e.target.value as 'SELECTED' | 'ISSUED' | 'PASSED' | 'ALL');
                  setActiveIndex(0);
                }}
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                <option value="ALL">นิสิตทั้งหมด ({evaluationRows.length})</option>
                {selectedRegIds.size > 0 && (
                  <option value="SELECTED">เฉพาะที่เลือกไว้ ({selectedRegIds.size})</option>
                )}
                <option value="ISSUED">
                  เฉพาะออกวุฒิบัตรแล้ว ({evaluationRows.filter((r) => r.certificateIssued).length})
                </option>
                <option value="PASSED">
                  เฉพาะผู้ผ่านเกณฑ์ ({evaluationRows.filter((r) => r.overallStatus === 'PASSED').length})
                </option>
              </select>
            </div>

            {/* Student Switcher */}
            <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-amber-300 shadow-2xs">
              <button
                type="button"
                disabled={safeActiveIndex <= 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                className="p-1 rounded-lg hover:bg-amber-50 disabled:opacity-30 cursor-pointer"
                title="นิสิตคนก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4 text-amber-900" />
              </button>
              <select
                value={safeActiveIndex}
                onChange={(e) => setActiveIndex(parseInt(e.target.value, 10))}
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer max-w-[240px]"
              >
                {studentItems.map((s, idx) => (
                  <option key={s.id} value={idx}>
                    {idx + 1}. {s.studentName} {s.certificateIssued ? '✓' : '(ตัวอย่าง)'}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={safeActiveIndex >= studentItems.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(studentItems.length - 1, i + 1))}
                className="p-1 rounded-lg hover:bg-amber-50 disabled:opacity-30 cursor-pointer"
                title="นิสิตคนถัดไป"
              >
                <ChevronRight className="w-4 h-4 text-amber-900" />
              </button>
              <span className="text-[11px] font-bold text-slate-500 px-1">
                {safeActiveIndex + 1}/{studentItems.length}
              </span>
            </div>

            {/* Single vs Batch Print Mode */}
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setPrintScope('SINGLE')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer ${
                  printScope === 'SINGLE'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                ดู/พิมพ์เฉพาะฉบับนี้ (1 ใบ)
              </button>
              <button
                type="button"
                onClick={() => setPrintScope('BATCH')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer flex items-center gap-1 ${
                  printScope === 'BATCH'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>พิมพ์ชุดทั้งหมด ({studentItems.length} ใบ)</span>
              </button>
            </div>
          </div>

          {/* Row 2: Theme, Language, Official Font, Font Sizes, Toggles */}
          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
              <Globe className="w-3.5 h-3.5 text-indigo-600" />
              <span className="font-bold text-slate-600">ภาษา:</span>
              <select
                value={languageMode}
                onChange={(e) => setLanguageMode(e.target.value as CertificateLanguageMode)}
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                <option value="BILINGUAL">สองภาษา (ไทย + อังกฤษ)</option>
                <option value="THAI">ภาษาไทย (ทางการ มจร.)</option>
                <option value="ENGLISH">English (International)</option>
                <option value="AUTO">อัตโนมัติตามหลักสูตรนิสิต</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
              <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
              <span className="font-bold text-slate-600">ธีมกรอบ:</span>
              <select
                value={themeId}
                onChange={(e) => setThemeId(e.target.value as CertificateThemeId)}
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                {Object.entries(THEME_STYLES).map(([id, cfg]) => (
                  <option key={id} value={id}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
              <Type className="w-3.5 h-3.5 text-indigo-600" />
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                {OFFICIAL_THAI_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Name Font Size */}
            <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-600">ชื่อ:</span>
              <button
                type="button"
                onClick={() => setNameFontSizePt((s) => Math.max(18, s - 2))}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
              >
                -
              </button>
              <span className="w-9 text-center font-bold text-slate-900">{nameFontSizePt}pt</span>
              <button
                type="button"
                onClick={() => setNameFontSizePt((s) => Math.min(44, s + 2))}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
              >
                +
              </button>
            </div>

            {/* Body Font Size */}
            <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-600">เนื้อหา:</span>
              <button
                type="button"
                onClick={() => setBodyFontSizePt((s) => Math.max(12, s - 1))}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
              >
                -
              </button>
              <span className="w-9 text-center font-bold text-slate-900">{bodyFontSizePt}pt</span>
              <button
                type="button"
                onClick={() => setBodyFontSizePt((s) => Math.min(24, s + 1))}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
              >
                +
              </button>
            </div>

            <label className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={useThaiNumerals}
                onChange={(e) => setUseThaiNumerals(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>เลขไทย</span>
            </label>

            <label className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={showLogo}
                onChange={(e) => setShowLogo(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>ตรา มจร.</span>
            </label>

            <label className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={showQrCode}
                onChange={(e) => setShowQrCode(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>QR ตรวจสอบ</span>
            </label>

            <label className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={showSecondSigner}
                onChange={(e) => setShowSecondSigner(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>ลงนาม 2 ท่าน</span>
            </label>
          </div>
        </div>

        {/* Certificate Preview & Print Canvas */}
        <div className="p-4 sm:p-6 overflow-auto flex-1 bg-slate-200/80 print:bg-white print:p-0 print:overflow-visible">
          {printScope === 'BATCH' && (
            <div className="print:hidden max-w-[297mm] mx-auto mb-3 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                โหมดพิมพ์ชุดทั้งหมด: แสดงวุฒิบัตรจำนวน <strong>{studentItems.length}</strong> ฉบับ (1 ฉบับต่อ 1 หน้า A4 แนวนอน) — กดปุ่ม &quot;พิมพ์ทั้งหมด&quot; ด้านบนเพื่อพิมพ์หรือบันทึกเป็น PDF
              </span>
            </div>
          )}

          <div className="space-y-6 print:space-y-0">
            {certificatesToRender.map((student, idx) =>
              renderCertificateSheet(student, idx, printScope === 'SINGLE')
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
