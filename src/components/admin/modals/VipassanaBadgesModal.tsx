'use client';

import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Sparkles,
  Download,
  FileText,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Users,
  ChevronDown,
  Check,
  Eye,
  Plus,
  Trash2,
} from 'lucide-react';
import type { StudentEvent, EventRegistration } from '@/types/event';
import { toast } from '@/lib/toast';
import { useWatermarkSettings } from '@/hooks/useWatermarkSettings';
import { downloadCsvFile } from '@/lib/utils/csv-helpers';
import { exportMultiPagePdf } from '@/lib/utils/pdf-export';
import { captureElementToCanvas } from '@/lib/utils/dom-capture';
import { extractThaiYear } from '@/lib/utils/thai-formatters';
import { syncDynamicPrintStyle } from '@/lib/print/a4PrintStyles';

import {
  type BadgeLayoutMode,
  type BadgeOrientation,
  type BadgeHolderMode,
  type BadgePrintSideMode,
  type BadgeDuplexBackStyle,
  type BadgeColorTheme,
  type BadgeFrameColor,
  type BadgeFontSize,
  type QrScaleMode,
  type BadgeThemeStyles,
  type BadgeFontScale,
  type BadgeNoQrCustomSettings,
  type BadgePresetId,
  type BadgeBackOffsetMm,
  DEFAULT_NO_QR_SETTINGS,
  DEFAULT_BACK_OFFSET_MM,
  VALID_BADGE_FRAME_COLORS,
  A4_WIDTH_MM,
  A4_HEIGHT_MM,
  A4_SHEET_WIDTH_PX,
  A4_SHEET_HEIGHT_PX,
  A4_BADGE_MARGIN_MM,
  A4_BADGE_MARGIN_PX,
  A4_BADGE_GAP_MM,
  A4_BADGE_GAP_PX,
  clampBadgeBackOffset,
  mmToA4SheetPx,
  getBadgeFontScale,
  getBadgeInnerFrameBorderClass,
  getBadgeGridLayout,
  getBadgeCropMarkPositionsMm,
  getBadgePresetConfig,
  buildPrintableBadgeSheets,
  filterBadgesForPrint,
  isPractitionerEnglish,
} from './badges/types';
import { VipassanaBadgeToolbar } from './badges/VipassanaBadgeToolbar';
import { VipassanaBadgeSettingsDrawer } from './badges/VipassanaBadgeSettingsDrawer';
import { VipassanaBadgeCardVertical } from './badges/VipassanaBadgeCardVertical';
import { VipassanaBadgeCardHorizontal } from './badges/VipassanaBadgeCardHorizontal';
import { DuplexPrintGuideBanner } from './badges/DuplexPrintGuideBanner';

export type {
  BadgeLayoutMode,
  BadgeOrientation,
  BadgeColorTheme,
  BadgeFontSize,
  QrScaleMode,
};

export type BadgeWatermarkMode = 'MCU_LOGO' | 'CUSTOM' | 'NONE';

interface VipassanaBadgesModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
}

export function VipassanaBadgesModal({
  isOpen,
  onClose,
  event,
  registrations,
}: VipassanaBadgesModalProps) {
  const [selectedGroup, setSelectedGroup] = useState<number | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedBadgeIds, setSelectedBadgeIds] = useState<string[]>([]);
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [layoutMode, setLayoutMode] = useState<BadgeLayoutMode>('NINE_3X3_PER_PAGE');
  const [orientation, setOrientation] = useState<BadgeOrientation>('VERTICAL');
  const [holderMode, setHolderMode] = useState<BadgeHolderMode>(() => {
    if (typeof window === 'undefined') return 'PLASTIC_SLEEVE';
    try {
      const saved = window.localStorage.getItem('mcu_badge_holder_mode_v1');
      return saved === 'DIRECT_PUNCH' ? 'DIRECT_PUNCH' : 'PLASTIC_SLEEVE';
    } catch {
      return 'PLASTIC_SLEEVE';
    }
  });
  const [printSideMode, setPrintSideMode] = useState<BadgePrintSideMode>('FRONT');
  const [duplexBackStyle, setDuplexBackStyle] = useState<BadgeDuplexBackStyle>('NO_QR_TEXT');
  const [backOffsetMm, setBackOffsetMm] = useState<BadgeBackOffsetMm>(() => {
    if (typeof window === 'undefined') return DEFAULT_BACK_OFFSET_MM;
    try {
      const saved = window.localStorage.getItem('mcu_badge_back_offset_v1');
      if (!saved) return DEFAULT_BACK_OFFSET_MM;
      return clampBadgeBackOffset(JSON.parse(saved));
    } catch {
      return DEFAULT_BACK_OFFSET_MM;
    }
  });
  const [showCropMarks, setShowCropMarks] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('mcu_badge_show_crop_marks_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [showInnerFrame, setShowInnerFrame] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('mcu_badge_show_inner_frame_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [frameColor, setFrameColor] = useState<BadgeFrameColor>(() => {
    if (typeof window === 'undefined') return 'EMERALD';
    try {
      const saved = window.localStorage.getItem('mcu_badge_frame_color_v1') as BadgeFrameColor | null;
      return saved && VALID_BADGE_FRAME_COLORS.has(saved) ? saved : 'EMERALD';
    } catch {
      return 'EMERALD';
    }
  });
  const [showCutLine, setShowCutLine] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem('mcu_badge_show_cut_line_v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [isTestSheetPrinting, setIsTestSheetPrinting] = useState(false);
  const [colorTheme, setColorTheme] = useState<BadgeColorTheme>('GOLD');
  const [fontSize, setFontSize] = useState<BadgeFontSize>('MEDIUM');
  const [qrScale, setQrScale] = useState<QrScaleMode>('2X');
  const [showScanPass, setShowScanPass] = useState(false);
  const [showStudentName, setShowStudentName] = useState(true);
  const [showStudentCode, setShowStudentCode] = useState(false);
  const [showVasa, setShowVasa] = useState(false);
  const [showQrCode, setShowQrCode] = useState(true);
  const [noQrSettings, setNoQrSettings] = useState<BadgeNoQrCustomSettings>(DEFAULT_NO_QR_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [headerProjectTitle, setHeaderProjectTitle] = useState<string>('');
  const [footerLocationText, setFooterLocationText] = useState<string>('');
  const [qrCodeUrls, setQrCodeUrls] = useState<Record<string, string>>({});

  // Deduplicate registrations strictly by eventId & studentCode
  const uniqueRegistrations = useMemo(() => {
    const seen = new Set<string>();
    return registrations.filter((r) => {
      if (event?.id && r.eventId && r.eventId !== event.id) return false;
      const key = `${r.eventId || event?.id || ''}_${(r.studentCode || r.id || '').trim().toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [registrations, event?.id]);
  // Admin types the header project title & footer text manually.
  // Saved per event in localStorage so they persist between sessions.
  useEffect(() => {
    try {
      const savedHeader = localStorage.getItem(`mcu_badge_header_project_${event.id}`);
      setHeaderProjectTitle(savedHeader !== null ? savedHeader : '');
    } catch {
      setHeaderProjectTitle('');
    }
    try {
      const saved = localStorage.getItem(`mcu_badge_footer_text_${event.id}`);
      setFooterLocationText(saved !== null ? saved : 'สถานที่ปฏิบัติ');
    } catch {
      setFooterLocationText('สถานที่ปฏิบัติ');
    }
  }, [event.id]);

  const handleHeaderProjectTitleChange = (val: string) => {
    setHeaderProjectTitle(val);
    try {
      localStorage.setItem(`mcu_badge_header_project_${event.id}`, val);
    } catch {}
  };

  const handleHolderModeChange = (mode: BadgeHolderMode) => {
    setHolderMode(mode);
    try {
      localStorage.setItem('mcu_badge_holder_mode_v1', mode);
    } catch {}
  };

  const handleBackOffsetChange = (next: BadgeBackOffsetMm) => {
    const clamped = clampBadgeBackOffset(next);
    setBackOffsetMm(clamped);
    try {
      localStorage.setItem('mcu_badge_back_offset_v1', JSON.stringify(clamped));
    } catch {}
  };

  const handleToggleCropMarks = (val: boolean) => {
    setShowCropMarks(val);
    try {
      localStorage.setItem('mcu_badge_show_crop_marks_v1', String(val));
    } catch {}
  };

  const handleToggleInnerFrame = (val: boolean) => {
    setShowInnerFrame(val);
    try {
      localStorage.setItem('mcu_badge_show_inner_frame_v1', String(val));
    } catch {}
  };

  const handleFrameColorChange = (color: BadgeFrameColor) => {
    setFrameColor(color);
    try {
      localStorage.setItem('mcu_badge_frame_color_v1', color);
    } catch {}
  };

  const handleToggleCutLine = (val: boolean) => {
    setShowCutLine(val);
    try {
      localStorage.setItem('mcu_badge_show_cut_line_v1', String(val));
    } catch {}
  };

  // Inject authoritative A4 portrait @page + print rules at the end of document.head
  // while this modal is open so no background tab @page rule can override badge geometry.
  useEffect(() => {
    if (!isOpen) return;
    const printCss = `
      @media print {
        @page {
          size: A4 portrait;
          margin: 0;
        }
        html, body {
          height: auto !important;
          min-height: 100% !important;
          overflow: visible !important;
          background: white !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        body {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        #vipassana-badges-root,
        #vipassana-badges-root * {
          visibility: visible !important;
        }
        #vipassana-badges-root {
          position: static !important;
          display: block !important;
          width: ${A4_WIDTH_MM}mm !important;
          height: auto !important;
          overflow: visible !important;
          margin: 0 auto !important;
          padding: 0 !important;
          background: white !important;
        }
        .print\\:hidden, .no-print {
          display: none !important;
        }
        #vipassana-badges-root .a4-sheet-wrapper {
          width: ${A4_WIDTH_MM}mm !important;
          margin: 0 auto !important;
          padding: 0 !important;
        }
        #vipassana-badges-root .a4-print-sheet {
          position: relative !important;
          width: ${A4_WIDTH_MM}mm !important;
          height: 296.8mm !important;
          min-height: 296.8mm !important;
          max-height: 296.8mm !important;
          padding: ${A4_BADGE_MARGIN_MM}mm !important;
          page-break-after: always !important;
          break-after: page !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          overflow: hidden !important;
          box-sizing: border-box !important;
          margin: 0 auto !important;
          border: none !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          display: block !important;
        }
        #vipassana-badges-root.print-test-sheet-only .a4-sheet-wrapper:not([data-physical-sheet="1"]) {
          display: none !important;
        }
        #vipassana-badges-root.print-test-sheet-only .a4-sheet-wrapper[data-test-sheet-last="true"] .a4-print-sheet {
          page-break-after: auto !important;
          break-after: auto !important;
        }
        #vipassana-badges-root .a4-badge-grid {
          width: 100% !important;
          height: 100% !important;
          gap: ${A4_BADGE_GAP_MM}mm !important;
        }
        #vipassana-badges-root .a4-badge-grid-calibrated {
          position: relative !important;
          left: var(--badge-back-offset-x-mm, 0mm) !important;
          top: var(--badge-back-offset-y-mm, 0mm) !important;
        }
        #vipassana-badges-root .a4-sheet-wrapper:last-of-type .a4-print-sheet,
        #vipassana-badges-root .a4-sheet-wrapper:last-child .a4-print-sheet,
        #vipassana-badges-root .a4-print-sheet:last-of-type,
        #vipassana-badges-root .a4-print-sheet:last-child {
          page-break-after: auto !important;
          break-after: auto !important;
        }
      }
    `;
    return syncDynamicPrintStyle('vipassana-badges-print-style', printCss);
  }, [isOpen]);

  const handleApplyPreset = (presetId: BadgePresetId) => {
    const preset = getBadgePresetConfig(presetId);
    setLayoutMode(preset.layoutMode);
    setOrientation(preset.orientation);
    handleHolderModeChange(preset.holderMode);
    setPrintSideMode(preset.printSideMode);
    setDuplexBackStyle(preset.duplexBackStyle);
    setShowQrCode(preset.showQrCode);
    setShowStudentName(preset.showStudentName);
  };

  const handleFooterTextChange = (val: string) => {
    setFooterLocationText(val);
    try {
      localStorage.setItem(`mcu_badge_footer_text_${event.id}`, val);
    } catch {}
  };
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);

  // Watermark / Custom Background hook
  const {
    watermarkMode,
    setWatermarkMode,
    watermarkOpacity,
    setWatermarkOpacity,
    customWatermarkUrl,
    systemLogoUrl,
    activeWatermark,
    fileInputRef,
    handleFileUpload,
    clearCustomWatermark,
  } = useWatermarkSettings({ isOpen });

  // Available groups
  const availableGroups = useMemo(() => {
    const groupNums = new Set<number>();
    uniqueRegistrations.forEach((r) => {
      if (r.groupNumber) groupNums.add(r.groupNumber);
      else if (r.groupName) {
        const m = r.groupName.match(/\d+/);
        if (m) groupNums.add(parseInt(m[0], 10));
      }
    });
    if (groupNums.size === 0) {
      [1, 2, 3, 12].forEach((g) => groupNums.add(g));
    }
    return Array.from(groupNums).sort((a, b) => a - b);
  }, [uniqueRegistrations]);

  // Filtered registrations (supports cross-group custom reprint queue + comma-separated multi-search)
  const filteredRegistrations = useMemo(() => {
    return filterBadgesForPrint(uniqueRegistrations, {
      selectedGroup,
      searchQuery,
      selectedIds: selectedBadgeIds,
      showSelectedOnly,
    });
  }, [uniqueRegistrations, selectedGroup, searchQuery, selectedBadgeIds, showSelectedOnly]);

  const selectedBadgeIdSet = useMemo(() => new Set(selectedBadgeIds), [selectedBadgeIds]);

  const selectedBadgeItems = useMemo(() => {
    const byId = new Map(uniqueRegistrations.map((r) => [r.id, r]));
    return selectedBadgeIds
      .map((id) => byId.get(id))
      .filter((r): r is EventRegistration => Boolean(r));
  }, [uniqueRegistrations, selectedBadgeIds]);

  const handleToggleSelectBadge = (regId: string) => {
    setSelectedBadgeIds((prev) => {
      if (prev.includes(regId)) {
        const next = prev.filter((id) => id !== regId);
        if (next.length === 0) setShowSelectedOnly(false);
        return next;
      }
      return [...prev, regId];
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedBadgeIds((prev) => {
      const next = new Set(prev);
      filteredRegistrations.forEach((r) => next.add(r.id));
      return Array.from(next);
    });
  };

  const handleClearSelectedBadges = () => {
    setSelectedBadgeIds([]);
    setShowSelectedOnly(false);
  };

  const handleToggleSelectMode = () => {
    if (!isSelectMode && selectedBadgeIds.length === 0) {
      setIsSelectMode(true);
      setShowSelectedOnly(false);
    } else if (isSelectMode && selectedBadgeIds.length === 0) {
      setIsSelectMode(false);
      setShowSelectedOnly(false);
    } else {
      // Toggle panel visibility while keeping selection intact
      setIsSelectMode((prev) => !prev);
    }
  };

  // Stable key for registrations to prevent unnecessary triggers
  const registrationKey = useMemo(() => {
    return filteredRegistrations.map((r) => r.id + ':' + (r.groupSpecificCode || r.studentCode)).join('|');
  }, [filteredRegistrations]);

  // QR Code dark color synchronized with selected color theme
  const qrColor = useMemo(() => {
    switch (colorTheme) {
      case 'GOLD':
        return '#451a03';
      case 'NAVY':
        return '#0f172a';
      case 'CRIMSON':
        return '#4c0519';
      case 'CLASSIC_BLACK':
        return '#000000';
      case 'PURPLE':
      default:
        return '#1e1b4b';
    }
  }, [colorTheme]);

  // Pre-generate QR codes for badges (needed when front shows QR or duplex back explicitly shows QR)
  const needsQrGeneration =
    showQrCode || (printSideMode === 'DUPLEX_BOTH' && duplexBackStyle === 'WITH_QR');

  useEffect(() => {
    if (!isOpen) return;
    if (!needsQrGeneration || filteredRegistrations.length === 0) {
      setIsGeneratingQr(false);
      return;
    }

    let isMounted = true;
    setIsGeneratingQr(true);

    async function generateCodes() {
      try {
        const entries = await Promise.all(
          filteredRegistrations.map(async (reg) => {
            try {
              const payload = (reg.groupSpecificCode || reg.studentCode).trim();
              const dataUrl = await QRCode.toDataURL(payload, {
                width: 480,
                margin: 1,
                color: {
                  dark: qrColor,
                  light: '#ffffff',
                },
                errorCorrectionLevel: 'M',
              });
              return [reg.id, dataUrl] as const;
            } catch (e) {
              console.error('Failed to generate QR code for', reg.studentCode, e);
              return [reg.id, ''] as const;
            }
          })
        );

        if (isMounted) {
          setQrCodeUrls(Object.fromEntries(entries));
          setIsGeneratingQr(false);
        }
      } catch (err) {
        console.error('Error generating QR batch', err);
        if (isMounted) setIsGeneratingQr(false);
      }
    }

    generateCodes();

    return () => {
      isMounted = false;
    };
  }, [isOpen, registrationKey, qrColor, needsQrGeneration]);

  // Color Theme Configuration
  const themeConfig: BadgeThemeStyles = useMemo(() => {
    switch (colorTheme) {
      case 'GOLD':
        return {
          headerOrg: 'text-amber-950',
          headerUniv: 'text-stone-800',
          headerProject: 'text-amber-600',
          headerBorder: 'border-amber-300/80',
          groupPill: 'bg-amber-100/90 text-amber-950 border-amber-300 shadow-2xs',
          degreeText: 'text-stone-800',
          majorText: 'text-amber-800',
          participantCode: 'text-amber-950',
          participantName: 'text-stone-900',
          qrBorder: 'border-amber-300/80',
          footerBorder: 'border-amber-200',
          footerLabel: 'text-amber-700',
          footerIndex: 'text-slate-300/75',
        };
      case 'NAVY':
        return {
          headerOrg: 'text-blue-950',
          headerUniv: 'text-slate-800',
          headerProject: 'text-blue-700',
          headerBorder: 'border-blue-200/90',
          groupPill: 'bg-blue-100 text-blue-900 border-blue-200 shadow-2xs',
          degreeText: 'text-slate-800',
          majorText: 'text-blue-900',
          participantCode: 'text-blue-950',
          participantName: 'text-slate-900',
          qrBorder: 'border-blue-200/80',
          footerBorder: 'border-blue-200/80',
          footerLabel: 'text-blue-700',
          footerIndex: 'text-slate-300/75',
        };
      case 'CRIMSON':
        return {
          headerOrg: 'text-rose-950',
          headerUniv: 'text-slate-800',
          headerProject: 'text-rose-700',
          headerBorder: 'border-rose-200/90',
          groupPill: 'bg-rose-100 text-rose-900 border-rose-200 shadow-2xs',
          degreeText: 'text-slate-800',
          majorText: 'text-rose-900',
          participantCode: 'text-rose-950',
          participantName: 'text-slate-900',
          qrBorder: 'border-rose-200/80',
          footerBorder: 'border-rose-200/80',
          footerLabel: 'text-rose-700',
          footerIndex: 'text-slate-300/75',
        };
      case 'CLASSIC_BLACK':
        return {
          headerOrg: 'text-black',
          headerUniv: 'text-slate-800',
          headerProject: 'text-slate-900',
          headerBorder: 'border-slate-300',
          groupPill: 'bg-slate-100 text-black border-slate-300 shadow-2xs',
          degreeText: 'text-slate-800',
          majorText: 'text-slate-900',
          participantCode: 'text-black',
          participantName: 'text-black',
          qrBorder: 'border-slate-300',
          footerBorder: 'border-slate-300',
          footerLabel: 'text-slate-800',
          footerIndex: 'text-slate-300/75',
        };
      case 'PURPLE':
      default:
        return {
          headerOrg: 'text-purple-950',
          headerUniv: 'text-slate-800',
          headerProject: 'text-purple-700',
          headerBorder: 'border-purple-200/90',
          groupPill: 'bg-purple-100 text-purple-700 border-purple-200 shadow-2xs',
          degreeText: 'text-slate-800',
          majorText: 'text-purple-900',
          participantCode: 'text-purple-950',
          participantName: 'text-slate-900',
          qrBorder: 'border-slate-200/90',
          footerBorder: 'border-slate-200/80',
          footerLabel: 'text-purple-700',
          footerIndex: 'text-slate-300/75',
        };
    }
  }, [colorTheme]);

  // Typography Scaling Configuration (supports SMALL, MEDIUM, LARGE, XLARGE, XXLARGE)
  const fontScale: BadgeFontScale = useMemo(() => getBadgeFontScale(fontSize), [fontSize]);
  const innerFrameBorderClass = useMemo(
    () => getBadgeInnerFrameBorderClass(frameColor, colorTheme),
    [frameColor, colorTheme]
  );

  // Thai Buddhist Year representation for header
  const eventYearTh = useMemo(() => {
    return extractThaiYear(event.academicYear, event.title);
  }, [event.academicYear, event.title]);

  // Symmetrical A4 grid specification (rows, columns, badges per page)
  const gridLayout = useMemo(() => getBadgeGridLayout(layoutMode), [layoutMode]);
  const cropMarkPositions = useMemo(() => getBadgeCropMarkPositionsMm(layoutMode), [layoutMode]);
  const badgesPerPage = gridLayout.badgesPerPage;
  const colsPerRow = gridLayout.cols;

  // Chunk registrations into pages for exact A4 print pagination
  const pages = useMemo(() => {
    const chunks: EventRegistration[][] = [];
    for (let i = 0; i < filteredRegistrations.length; i += badgesPerPage) {
      chunks.push(filteredRegistrations.slice(i, i + badgesPerPage));
    }
    return chunks;
  }, [filteredRegistrations, badgesPerPage]);

  // Expand pages into printable A4 sheets (FRONT, BACK_MIRROR, or interleaved DUPLEX_BOTH)
  const printableSheets = useMemo(
    () => buildPrintableBadgeSheets(pages, badgesPerPage, colsPerRow, printSideMode),
    [pages, badgesPerPage, colsPerRow, printSideMode]
  );

  // Export CSV
  const handleExportCsv = () => {
    if (filteredRegistrations.length === 0) return;
    downloadCsvFile({
      filename: `vipassana_badges_${event.id}_group_${selectedGroup}`,
      headers: ['ลำดับ', 'กลุ่ม', 'เลขเฉพาะกลุ่ม', 'รหัสนิสิต', 'ชื่อ-นามสกุล', 'หลักสูตรภาษา', 'สาขาวิชา', 'ชั้นปี'],
      rows: filteredRegistrations.map((r, idx) => [
        idx + 1,
        r.groupNumber || '',
        r.groupSpecificCode || '',
        r.studentCode,
        r.studentName,
        r.programType || 'THAI',
        r.major || '',
        r.yearLevel || '',
      ]),
    });
  };

  const handlePrintBadges = () => {
    setIsTestSheetPrinting(false);
    try {
      window.print();
    } catch (err) {
      console.error('window.print error:', err);
      toast.error('ไม่สามารถเปิดคำสั่งพิมพ์ได้ กรุณาใช้ปุ่ม "ดาวน์โหลด → บันทึก PDF หรือ PNG" แทน');
    }
  };

  // Print only Physical Sheet 1 (pages 1-2 in DUPLEX_BOTH, or page 1 in single-side modes)
  // so admins can check front/back alignment against light before printing the full batch.
  const handlePrintTestSheet = () => {
    setIsTestSheetPrinting(true);
    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      window.removeEventListener('afterprint', cleanup);
      setIsTestSheetPrinting(false);
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        try {
          window.print();
        } catch (err) {
          console.error('window.print test sheet error:', err);
          toast.error('ไม่สามารถเปิดคำสั่งพิมพ์ได้ กรุณาใช้ปุ่ม "ดาวน์โหลด → บันทึก PDF" แทน');
        } finally {
          setTimeout(cleanup, 300);
        }
      });
    });
  };

  // Export all pages directly to a multi-page A4 PDF file using the unified exporter
  const handleExportPdf = async () => {
    if (printableSheets.length === 0) return;
    setIsExportingPdf(true);
    setExportProgress('กำลังเตรียมข้อมูลเอกสาร PDF...');

    try {
      const pageElements = printableSheets
        .map((_, i) => document.getElementById(`vipassana-badge-page-${i}`))
        .filter(Boolean) as HTMLElement[];

      const cleanTitle = (event.title || 'vipassana').replace(/[\s/\\:*?"<>|]+/g, '_');
      const sideSuffix =
        printSideMode === 'BACK_MIRROR'
          ? '_ด้านหลัง'
          : printSideMode === 'DUPLEX_BOTH'
          ? '_2หน้าอัตโนมัติ'
          : '';
      await exportMultiPagePdf({
        pageElements,
        filename: `ป้ายคล้องคอ_${cleanTitle}_กลุ่ม_${selectedGroup}${sideSuffix}`,
        orientation: 'portrait',
        format: 'a4',
        scale: 2,
        onProgress: (msg) => setExportProgress(msg),
      });
    } catch (err) {
      console.error('Failed to export badges PDF:', err);
      alert('เกิดข้อผิดพลาดในการสร้างไฟล์ PDF กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  // Export each page directly as a high-resolution PNG image
  const handleExportPng = async () => {
    if (printableSheets.length === 0) return;
    setIsExportingPng(true);
    setExportProgress('กำลังเตรียมรูปภาพ PNG...');

    try {
      const cleanTitle = (event.title || 'vipassana').replace(/[\s/\\:*?"<>|]+/g, '_');

      for (let i = 0; i < printableSheets.length; i++) {
        setExportProgress(`กำลังบันทึกรูปภาพ PNG หน้าที่ ${i + 1} จากทั้งหมด ${printableSheets.length} หน้า...`);
        const pageEl = document.getElementById(`vipassana-badge-page-${i}`);
        if (!pageEl) continue;

        const headers = pageEl.querySelectorAll('.screen-only-header');
        headers.forEach((h) => ((h as HTMLElement).style.display = 'none'));

        const origBorder = pageEl.style.border;
        const origShadow = pageEl.style.boxShadow;
        const origRadius = pageEl.style.borderRadius;
        pageEl.style.border = 'none';
        pageEl.style.boxShadow = 'none';
        pageEl.style.borderRadius = '0';

        let canvas: HTMLCanvasElement;
        try {
          canvas = await captureElementToCanvas(pageEl, {
            scale: 2,
            backgroundColor: '#ffffff',
          });
        } finally {
          pageEl.style.border = origBorder;
          pageEl.style.boxShadow = origShadow;
          pageEl.style.borderRadius = origRadius;
          headers.forEach((h) => ((h as HTMLElement).style.display = ''));
        }

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        const sheet = printableSheets[i];
        const sideSuffix =
          printSideMode === 'BACK_MIRROR'
            ? '_ด้านหลัง'
            : printSideMode === 'DUPLEX_BOTH'
            ? `_แผ่น${sheet.physicalSheetNumber}_${sheet.side === 'FRONT' ? 'ด้านหน้า' : 'ด้านหลัง'}`
            : '';
        const fileName =
          printableSheets.length === 1
            ? `ป้ายคล้องคอ_${cleanTitle}_กลุ่ม_${selectedGroup}${sideSuffix}.png`
            : printSideMode === 'DUPLEX_BOTH'
            ? `ป้ายคล้องคอ_${cleanTitle}_กลุ่ม_${selectedGroup}${sideSuffix}.png`
            : `ป้ายคล้องคอ_${cleanTitle}_กลุ่ม_${selectedGroup}${sideSuffix}_หน้า_${i + 1}.png`;
        link.download = fileName;
        link.click();

        if (printableSheets.length > 1) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    } catch (err) {
      console.error('Failed to export badges PNG:', err);
      toast.error('เกิดข้อผิดพลาดในการบันทึกรูปภาพ PNG กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsExportingPng(false);
      setExportProgress(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="vipassana-badges-root"
      className={`fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:block print:overflow-visible animate-in fade-in${
        isTestSheetPrinting ? ' print-test-sheet-only' : ''
      }`}
    >
      {/* Container */}
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-7xl max-h-[95vh] flex flex-col overflow-hidden print:shadow-none print:border-none print:max-h-none print:w-full print:p-0 print:static print:block print:overflow-visible print:h-auto animate-in fade-in zoom-in-95 duration-200">
        {/* HEADER (Compact & Clean — Hidden in Print) */}
        <div className="px-4 py-3 sm:px-5 border-b border-slate-200 bg-gradient-to-r from-purple-50/90 via-white to-amber-50/90 flex items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-purple-700 text-white shadow-xs shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base truncate">
                  พิมพ์ป้ายชื่อคล้องคอ (Event Badges)
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {event.title} • {filteredRegistrations.length} รูป/คน • {printableSheets.length} หน้า A4
                  {printSideMode === 'DUPLEX_BOTH' ? ` (${pages.length} แผ่น หน้า–หลัง)` : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Primary Actions: 1 Consolidated Download Dropdown + 1 Print CTA + Close */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDownloadMenuOpen((v) => !v)}
                disabled={filteredRegistrations.length === 0 || isExportingPdf || isExportingPng}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                title="บันทึกเป็นไฟล์ PDF, รูปภาพ PNG หรือรายชื่อ CSV"
              >
                {isExportingPdf || isExportingPng ? (
                  <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                ) : (
                  <Download className="w-4 h-4 text-slate-600" />
                )}
                <span>
                  {isExportingPdf
                    ? 'กำลังสร้าง PDF...'
                    : isExportingPng
                    ? 'กำลังสร้างรูป...'
                    : 'ดาวน์โหลด'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isDownloadMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsDownloadMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        handleExportPdf();
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-rose-50 flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-rose-600 shrink-0" />
                      <div>
                        <div>บันทึกเป็นไฟล์ PDF</div>
                        <div className="text-[10.5px] font-normal text-slate-500">
                          รวมทุกหน้า A4 พร้อมส่งพิมพ์ (แนะนำ)
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        handleExportPng();
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-emerald-50 flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div>บันทึกเป็นรูปภาพ PNG</div>
                        <div className="text-[10.5px] font-normal text-slate-500">
                          ความละเอียดสูง แยกทีละหน้า A4
                        </div>
                      </div>
                    </button>
                    <hr className="my-1 border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        handleExportCsv();
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-slate-500 shrink-0" />
                      <div>
                        <div>ส่งออกรายชื่อ CSV</div>
                        <div className="text-[10.5px] font-normal text-slate-500">
                          ตารางรหัสและรายชื่อนิสิตที่กรองไว้
                        </div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Print A4 */}
            <button
              type="button"
              onClick={handlePrintBadges}
              disabled={filteredRegistrations.length === 0 || isExportingPdf || isExportingPng}
              className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 active:scale-95 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              title="สั่งพิมพ์ออกเครื่องพิมพ์หรือเลือก Print to PDF"
            >
              <Printer className="w-4 h-4" />
              <span>สั่งพิมพ์ A4</span>
            </button>

            {/* Close Modal */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Export Progress Notification */}
        {exportProgress && (
          <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white px-4 py-2 text-xs flex items-center justify-between shrink-0 shadow-inner animate-in fade-in">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-amber-300" />
              <span className="font-bold">{exportProgress}</span>
            </div>
            <span className="text-[11px] text-purple-200 hidden sm:inline">
              ⚡ ระบบกำลังประมวลผลความละเอียดสูง (2x Retina) กรุณารอสักครู่...
            </span>
          </div>
        )}

        {/* COMPACT 1-ROW PRIMARY TOOLBAR */}
        <VipassanaBadgeToolbar
          isSettingsOpen={isSettingsOpen}
          onToggleSettings={() => setIsSettingsOpen((v) => !v)}
          selectedGroup={selectedGroup}
          setSelectedGroup={(g) => {
            setSelectedGroup(g);
            if (showSelectedOnly) setShowSelectedOnly(false);
          }}
          availableGroups={availableGroups}
          registrations={uniqueRegistrations}
          registrationsCount={uniqueRegistrations.length}
          filteredCount={filteredRegistrations.length}
          pagesCount={printableSheets.length}
          isGeneratingQr={isGeneratingQr}
          layoutMode={layoutMode}
          holderMode={holderMode}
          printSideMode={printSideMode}
          setPrintSideMode={setPrintSideMode}
          searchQuery={searchQuery}
          setSearchQuery={(q) => {
            setSearchQuery(q);
            if (q.trim() && showSelectedOnly) setShowSelectedOnly(false);
          }}
          isSelectMode={isSelectMode}
          onToggleSelectMode={handleToggleSelectMode}
          selectedCount={selectedBadgeIds.length}
          showSelectedOnly={showSelectedOnly}
        />

        {/* CROSS-GROUP CUSTOM REPRINT QUEUE BAR (Screen only - never printed) */}
        {(isSelectMode || selectedBadgeIds.length > 0) && (
          <div className="px-3 sm:px-4 py-2.5 bg-emerald-50/90 border-b border-emerald-200 text-xs space-y-2 shrink-0 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-700 text-white font-extrabold text-[11px]">
                  🎯 คิวเลือกพิมพ์เฉพาะคน (ข้ามกลุ่มได้)
                </span>
                {selectedBadgeIds.length === 0 ? (
                  <span className="text-emerald-900 text-[11.5px]">
                    คลิกที่ป้ายชื่อด้านล่างเพื่อเลือกคน (สลับกลุ่มหรือค้นหาแล้วเลือกเพิ่มได้ ระบบจะรวมทุกคนลงแผ่น A4 เดียวกัน)
                  </span>
                ) : (
                  <span className="text-emerald-950 font-bold text-[11.5px]">
                    เลือกแล้ว <strong className="text-emerald-700">{selectedBadgeIds.length}</strong> คน • ใช้กระดาษ{' '}
                    <strong className="text-emerald-700">
                      {Math.ceil(selectedBadgeIds.length / badgesPerPage)}
                    </strong>{' '}
                    แผ่น A4 (ประหยัดกระดาษ {printSideMode === 'DUPLEX_BOTH' ? '• พร้อมพิมพ์ 2 หน้า' : ''})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {!showSelectedOnly && filteredRegistrations.length > 0 && filteredRegistrations.length <= 50 && (
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px] transition cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>เพิ่มทั้ง {filteredRegistrations.length} คนในหน้านี้</span>
                  </button>
                )}

                {selectedBadgeIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowSelectedOnly((v) => !v)}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-extrabold text-[11px] transition cursor-pointer shadow-2xs ${
                      showSelectedOnly
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {showSelectedOnly ? (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>เลือกคนเพิ่ม (ข้ามกลุ่มได้)</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>รวมพิมพ์เฉพาะ {selectedBadgeIds.length} คนที่เลือก</span>
                      </>
                    )}
                  </button>
                )}

                {selectedBadgeIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSelectedBadges}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>ล้างที่เลือก</span>
                  </button>
                )}
              </div>
            </div>

            {selectedBadgeItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 max-h-20 overflow-y-auto pt-0.5">
                {selectedBadgeItems.map((item, idx) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-white border border-emerald-300 text-[11px] text-slate-800 shadow-2xs"
                  >
                    <span className="font-mono font-black text-emerald-700">#{idx + 1}</span>
                    {item.groupNumber && (
                      <span className="text-[10px] font-bold text-purple-700">ก.{item.groupNumber}</span>
                    )}
                    <span className="font-mono font-bold text-slate-600">
                      {item.groupSpecificCode || item.studentCode}
                    </span>
                    <span className="max-w-[130px] truncate font-medium">{item.studentName}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleSelectBadge(item.id)}
                      className="p-0.5 rounded-full hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                      title="นำออกจากคิวพิมพ์"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BADGE TYPOGRAPHY FONTS (A4 @media print rules are synced dynamically to document.head) */}
        <style>{`
              @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Sarabun:wght@300;400;500;600;700;800&display=swap');

              .badge-font-th {
                font-family: 'Sarabun', 'TH Sarabun New', Tahoma, sans-serif !important;
              }

              .badge-font-en {
                font-family: 'Cinzel', 'Playfair Display', 'Georgia', serif !important;
              }
            `}</style>

        {/* WORKSPACE: LIVE A4 PREVIEW + OPTIONAL SIDE SETTINGS DRAWER */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden print:block print:overflow-visible">
        {/* BADGES CONTAINER */}
        <div id="vipassana-badges-print-area" className="flex-1 min-w-0 overflow-auto p-3 sm:p-5 bg-slate-100/70 print:p-0 print:bg-white print:overflow-visible">
          {printSideMode === 'BACK_MIRROR' && filteredRegistrations.length > 0 && (
            <div className="mb-4 max-w-[794px] mx-auto p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-2 shadow-2xs print:hidden">
              <div className="space-y-0.5 leading-relaxed flex-1 min-w-0">
                <div className="font-extrabold text-amber-900">
                  🔄 โหมด &quot;พิมพ์ด้านหลัง (ประกบหน้า-หลัง)&quot; — เรียงสลับซ้าย-ขวา ({Array.from({ length: colsPerRow }, (_, i) => colsPerRow - i).join(' | ')})
                  {(backOffsetMm.xMm !== 0 || backOffsetMm.yMm !== 0) && (
                    <span className="ml-2 inline-block px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10.5px]">
                      ชดเชยด้านหลัง: X {backOffsetMm.xMm > 0 ? `+${backOffsetMm.xMm}` : backOffsetMm.xMm} มม., Y {backOffsetMm.yMm > 0 ? `+${backOffsetMm.yMm}` : backOffsetMm.yMm} มม.
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-amber-800">
                  ขอบกระดาษ A4 สมมาตร 4 ด้าน (บน-ล่าง-ซ้าย-ขวา {A4_BADGE_MARGIN_MM} มม. เท่ากันเป๊ะ) • ตั้งค่าเครื่องพิมพ์เป็น <strong>ขนาดจริง 100% (Actual Size)</strong> และ <strong>พลิกตามขอบยาว (Long-edge flip)</strong> — หากเครื่องพิมพ์ดึงกระดาษเยื้อง กด <strong>ปรับแต่งป้าย → ชดเชยระยะด้านหลัง</strong>
                </p>
              </div>
              {!isSettingsOpen && (
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-100/70 border border-amber-300 text-amber-900 font-bold text-[11px] shrink-0 cursor-pointer transition"
                >
                  ปรับชดเชย มม.
                </button>
              )}
            </div>
          )}

          {printSideMode === 'DUPLEX_BOTH' && filteredRegistrations.length > 0 && (
            <DuplexPrintGuideBanner
              totalPrintablePages={printableSheets.length}
              physicalSheetCount={pages.length}
              colsPerRow={colsPerRow}
              duplexBackStyle={duplexBackStyle}
              holderMode={holderMode}
              backOffsetMm={backOffsetMm}
              showCropMarks={showCropMarks}
              isSettingsOpen={isSettingsOpen}
              isExporting={isExportingPdf || isExportingPng}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onToggleCropMarks={() => handleToggleCropMarks(!showCropMarks)}
              onExportPdf={handleExportPdf}
              onPrintTestSheet={handlePrintTestSheet}
              onPrint={handlePrintBadges}
            />
          )}

          {filteredRegistrations.length === 0 ? (
            <div className="p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 max-w-lg mx-auto">
              <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="font-bold text-slate-600 text-sm">ไม่พบนิสิตในกลุ่มที่เลือก หรือยังไม่มีรายการลงทะเบียน</p>
              <p className="text-xs text-slate-400 mt-1">กรุณาเลือกกลุ่มอื่น หรือนำเข้านิสิตในแท็บกิจกรรม</p>
            </div>
          ) : (
            <div className="space-y-6 print:space-y-0">
              {printableSheets.map((sheet, sheetIdx) => {
                // Determine whether QR Code is shown on this specific sheet
                const sheetShowQrCode =
                  printSideMode === 'DUPLEX_BOTH' && sheet.side === 'BACK'
                    ? duplexBackStyle === 'WITH_QR'
                      ? true
                      : duplexBackStyle === 'NO_QR_TEXT'
                      ? false
                      : showQrCode
                    : showQrCode;

                // All cards fill 100% of their equal CSS Grid cell track (repeat(R, minmax(0, 1fr)))
                // ensuring identical frame coordinates between Front (QR) and Back (No-QR) sheets
                const printCardHeight = 'h-full min-h-0 print:h-full';
                const hasBackCalibration =
                  sheet.side === 'BACK' && (backOffsetMm.xMm !== 0 || backOffsetMm.yMm !== 0);
                const backGridStyle: React.CSSProperties = hasBackCalibration
                  ? {
                      gap: `${A4_BADGE_GAP_PX}px`,
                      position: 'relative',
                      left: `${mmToA4SheetPx(backOffsetMm.xMm)}px`,
                      top: `${mmToA4SheetPx(backOffsetMm.yMm)}px`,
                      ['--badge-back-offset-x-mm' as string]: `${backOffsetMm.xMm}mm`,
                      ['--badge-back-offset-y-mm' as string]: `${backOffsetMm.yMm}mm`,
                    }
                  : {
                      gap: `${A4_BADGE_GAP_PX}px`,
                    };

                const isLastPageOfFirstSheet =
                  sheet.physicalSheetNumber === 1 &&
                  (printableSheets[sheetIdx + 1]?.physicalSheetNumber !== 1);

                return (
                <div
                  key={sheet.sheetKey}
                  data-physical-sheet={sheet.physicalSheetNumber}
                  data-test-sheet-last={isLastPageOfFirstSheet ? 'true' : undefined}
                  className="a4-sheet-wrapper mx-auto w-[794px] print:w-full"
                >
                  {/* Screen-only Sheet Indicator (placed OUTSIDE the captured A4 sheet so PDF/PNG capture is 100% pure A4 geometry) */}
                  <div className="screen-only-header flex items-center justify-between pb-2 mb-2 px-1 text-xs text-slate-500 print:hidden font-medium flex-wrap gap-2">
                    <span className="font-bold text-purple-900 flex items-center gap-1.5 flex-wrap">
                      <FileText className="w-3.5 h-3.5 text-purple-600" />
                      <span>หน้าที่ {sheetIdx + 1} / {printableSheets.length}</span>
                      {printSideMode === 'DUPLEX_BOTH' ? (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold ${
                            sheet.side === 'FRONT'
                              ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {sheet.side === 'FRONT'
                            ? `📄 แผ่นที่ ${sheet.physicalSheetNumber} • ด้านหน้า (${Array.from({ length: colsPerRow }, (_, i) => i + 1).join('-')})${sheetShowQrCode ? ' • มี QR' : ' • ไม่มี QR'}`
                            : `🔄 แผ่นที่ ${sheet.physicalSheetNumber} • ด้านหลังประกบ (${Array.from({ length: colsPerRow }, (_, i) => colsPerRow - i).join('-')})${sheetShowQrCode ? ' • มี QR' : ' • ข้อความใหญ่'}`}
                        </span>
                      ) : printSideMode === 'BACK_MIRROR' ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-extrabold">
                          🔄 ด้านหลังประกบ ({Array.from({ length: colsPerRow }, (_, i) => colsPerRow - i).join('-')})
                        </span>
                      ) : null}
                    </span>
                    <span>
                      ({sheet.badgeCount} ป้ายในหน้านี้ • A4 Portrait 210×297 มม. • ขอบสมมาตร {A4_BADGE_MARGIN_MM} มม.)
                    </span>
                  </div>

                  {/* Pure A4 Portrait Sheet (Exact 794x1123px / 210x297mm with 7mm symmetrical padding on all 4 sides) */}
                  <div
                    id={`vipassana-badge-page-${sheetIdx}`}
                    style={{
                      width: `${A4_SHEET_WIDTH_PX}px`,
                      height: `${A4_SHEET_HEIGHT_PX}px`,
                      padding: `${A4_BADGE_MARGIN_PX}px`,
                    }}
                    className="a4-print-sheet relative bg-white rounded-2xl border border-slate-200 print:border-none shadow-sm print:shadow-none box-border overflow-hidden"
                  >
                    {/* Optional Guillotine Crop Marks in 7mm outer margin (pure mm SVG, follows back-side calibration offset) */}
                    {showCropMarks && (
                      <svg
                        viewBox={`0 0 ${A4_WIDTH_MM} ${A4_HEIGHT_MM}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 w-full h-full z-20"
                      >
                        <g
                          transform={
                            hasBackCalibration
                              ? `translate(${backOffsetMm.xMm}, ${backOffsetMm.yMm})`
                              : undefined
                          }
                          stroke="#64748b"
                          strokeWidth="0.25"
                          strokeLinecap="square"
                        >
                          {cropMarkPositions.xLinesMm.map((xMm, i) => (
                            <React.Fragment key={`cx-${i}`}>
                              <line x1={xMm} y1={1.5} x2={xMm} y2={5.5} />
                              <line x1={xMm} y1={A4_HEIGHT_MM - 5.5} x2={xMm} y2={A4_HEIGHT_MM - 1.5} />
                            </React.Fragment>
                          ))}
                          {cropMarkPositions.yLinesMm.map((yMm, i) => (
                            <React.Fragment key={`cy-${i}`}>
                              <line x1={1.5} y1={yMm} x2={5.5} y2={yMm} />
                              <line x1={A4_WIDTH_MM - 5.5} y1={yMm} x2={A4_WIDTH_MM - 1.5} y2={yMm} />
                            </React.Fragment>
                          ))}
                        </g>
                      </svg>
                    )}
                    {/* Grid of badges on this A4 sheet — equal columns & equal rows for exact Front/Back frame alignment */}
                    <div
                      style={backGridStyle}
                      className={`a4-badge-grid grid w-full h-full ${gridLayout.gridClass}${
                        hasBackCalibration ? ' a4-badge-grid-calibrated' : ''
                      }`}
                    >
                      {sheet.slots.map((slot, slotIdx) => {
                        if (!slot.item) {
                          return (
                            <div
                              key={`empty-slot-${sheetIdx}-${slotIdx}`}
                              aria-hidden="true"
                              className={`w-full ${printCardHeight} invisible pointer-events-none`}
                            />
                          );
                        }

                        const reg = slot.item;
                        const overallIdx = slot.originalIndex;
                        const isEnglish = isPractitionerEnglish(reg);

                      // Base QR code dimensions per layout
                      const baseQrDimension =
                        layoutMode === 'FOUR_PER_PAGE'
                          ? 116
                          : layoutMode === 'SIX_PER_PAGE'
                          ? 90
                          : layoutMode === 'NINE_3X3_PER_PAGE'
                          ? 75
                          : layoutMode === 'EIGHT_PER_PAGE'
                          ? 70
                          : layoutMode === 'TWELVE_4X3_PER_PAGE'
                          ? 60
                          : layoutMode === 'TWELVE_3X4_PER_PAGE'
                          ? 54
                          : 52;

                      // Apply QR scale multiplier (1x, 1.5x, 2.0x, 2.5x)
                      const qrScaleMultiplier =
                        qrScale === '2.5X'
                          ? 2.15
                          : qrScale === '2X'
                          ? 1.8
                          : qrScale === '1.5X'
                          ? 1.4
                          : 1.0;

                      const qrDimension = Math.round(baseQrDimension * qrScaleMultiplier);
                      const showSelectionOverlay =
                        isSelectMode && !showSelectedOnly && !isExportingPdf && !isExportingPng;
                      const isCardSelected = selectedBadgeIdSet.has(reg.id);
                      const selectedOrderNum = isCardSelected
                        ? selectedBadgeIds.indexOf(reg.id) + 1
                        : 0;

                      const badgeNode =
                        orientation === 'VERTICAL' ? (
                          <VipassanaBadgeCardVertical
                            key={`${sheet.sheetKey}-${reg.id}`}
                            reg={reg}
                            overallIdx={overallIdx}
                            printCardHeight={printCardHeight}
                            watermarkMode={watermarkMode}
                            activeWatermark={activeWatermark}
                            watermarkOpacity={watermarkOpacity}
                            systemLogoUrl={systemLogoUrl}
                            isEnglish={isEnglish}
                            eventYearTh={eventYearTh}
                            eventAcademicYear={event.academicYear}
                            headerProjectTitle={headerProjectTitle}
                            holderMode={holderMode}
                            themeConfig={themeConfig}
                            fontScale={fontScale}
                            qrDimension={qrDimension}
                            qrCodeUrl={qrCodeUrls[reg.id]}
                            showScanPass={showScanPass}
                            showStudentName={showStudentName}
                            showQrCode={sheetShowQrCode}
                            showCutLine={showCutLine}
                            showInnerFrame={showInnerFrame}
                            innerFrameBorderClass={innerFrameBorderClass}
                            noQrSettings={noQrSettings}
                            footerLocationText={footerLocationText}
                          />
                        ) : (
                          <VipassanaBadgeCardHorizontal
                            key={`${sheet.sheetKey}-${reg.id}`}
                            reg={reg}
                            overallIdx={overallIdx}
                            printCardHeight={printCardHeight}
                            watermarkMode={watermarkMode}
                            activeWatermark={activeWatermark}
                            watermarkOpacity={watermarkOpacity}
                            systemLogoUrl={systemLogoUrl}
                            isEnglish={isEnglish}
                            eventYearTh={eventYearTh}
                            eventAcademicYear={event.academicYear}
                            headerProjectTitle={headerProjectTitle}
                            holderMode={holderMode}
                            themeConfig={themeConfig}
                            fontScale={fontScale}
                            qrDimension={qrDimension}
                            qrCodeUrl={qrCodeUrls[reg.id]}
                            showScanPass={showScanPass}
                            showStudentName={showStudentName}
                            showStudentCode={showStudentCode}
                            showVasa={showVasa}
                            showQrCode={sheetShowQrCode}
                            showCutLine={showCutLine}
                            showInnerFrame={showInnerFrame}
                            innerFrameBorderClass={innerFrameBorderClass}
                            noQrSettings={noQrSettings}
                            footerLocationText={footerLocationText}
                          />
                        );

                      if (!showSelectionOverlay) {
                        return badgeNode;
                      }

                      return (
                        <div
                          key={`${sheet.sheetKey}-${reg.id}`}
                          onClick={() => handleToggleSelectBadge(reg.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleToggleSelectBadge(reg.id);
                            }
                          }}
                          className={`relative h-full min-h-0 cursor-pointer rounded-xl transition ${
                            isCardSelected
                              ? 'ring-4 ring-emerald-500 ring-offset-1 z-10 print:ring-0 print:ring-offset-0'
                              : 'hover:ring-2 hover:ring-emerald-400/70 opacity-90 hover:opacity-100 print:opacity-100 print:ring-0'
                          }`}
                          title={isCardSelected ? 'คลิกเพื่อนำออกจากคิวพิมพ์เฉพาะคน' : 'คลิกเพื่อเพิ่มเข้าคิวพิมพ์เฉพาะคน'}
                        >
                          {badgeNode}
                          <div
                            data-html2canvas-ignore="true"
                            className={`absolute top-1.5 right-1.5 z-30 print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-md border ${
                              isCardSelected
                                ? 'bg-emerald-600 text-white border-emerald-700'
                                : 'bg-white/95 text-slate-700 border-slate-300'
                            }`}
                          >
                            {isCardSelected ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>เลือก #{selectedOrderNum}</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>เลือก</span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {/* COLLAPSIBLE SIDE SETTINGS DRAWER (Hidden in Print) */}
        <VipassanaBadgeSettingsDrawer
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          onApplyPreset={handleApplyPreset}
          layoutMode={layoutMode}
          setLayoutMode={setLayoutMode}
          orientation={orientation}
          setOrientation={setOrientation}
          holderMode={holderMode}
          setHolderMode={handleHolderModeChange}
          printSideMode={printSideMode}
          duplexBackStyle={duplexBackStyle}
          setDuplexBackStyle={setDuplexBackStyle}
          backOffsetMm={backOffsetMm}
          onBackOffsetChange={handleBackOffsetChange}
          showCropMarks={showCropMarks}
          onToggleCropMarks={handleToggleCropMarks}
          showInnerFrame={showInnerFrame}
          onToggleInnerFrame={handleToggleInnerFrame}
          frameColor={frameColor}
          onFrameColorChange={handleFrameColorChange}
          showCutLine={showCutLine}
          onToggleCutLine={handleToggleCutLine}
          watermarkMode={watermarkMode}
          setWatermarkMode={setWatermarkMode}
          watermarkOpacity={watermarkOpacity}
          setWatermarkOpacity={setWatermarkOpacity}
          customWatermarkUrl={customWatermarkUrl}
          fileInputRef={fileInputRef}
          handleFileUpload={handleFileUpload}
          clearCustomWatermark={clearCustomWatermark}
          qrScale={qrScale}
          setQrScale={setQrScale}
          colorTheme={colorTheme}
          setColorTheme={setColorTheme}
          fontSize={fontSize}
          setFontSize={setFontSize}
          showScanPass={showScanPass}
          setShowScanPass={setShowScanPass}
          showStudentName={showStudentName}
          setShowStudentName={setShowStudentName}
          showStudentCode={showStudentCode}
          setShowStudentCode={setShowStudentCode}
          showVasa={showVasa}
          setShowVasa={setShowVasa}
          showQrCode={showQrCode}
          setShowQrCode={setShowQrCode}
          noQrSettings={noQrSettings}
          setNoQrSettings={setNoQrSettings}
          headerProjectTitle={headerProjectTitle}
          setHeaderProjectTitle={handleHeaderProjectTitleChange}
          defaultEventYearTh={eventYearTh}
          footerLocationText={footerLocationText}
          setFooterLocationText={handleFooterTextChange}
        />
        </div>
      </div>
    </div>
  );
}
