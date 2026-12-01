export type PrintOrientation = 'PORTRAIT' | 'LANDSCAPE';

export interface PrintLayoutSpec {
  orientation: PrintOrientation;
  cssPageSize: 'A4 portrait' | 'A4 landscape';
  cssPageMargin: string;
  labelTh: string;
  shortLabelTh: string;
  dimensionsLabel: string;
  layoutHintTh: string;
  isSingleHorizontalCard: boolean;
  isCenteredThreeWrap: boolean;
  gridClass: string;
  cardWidthClass: string;
  cardPaddingClass: string;
  qrSizeClass: string;
  titleSizeClass: string;
  descSizeClass: string;
  urlSizeClass: string;
}

/**
 * Returns tailored A4 print layout classes & metadata for the selected paper orientation
 * and number of QR modes (1..4), ensuring crisp single-page output without overflow or clipping.
 */
export function getQuickAccessPrintLayout(
  orientation: PrintOrientation,
  modeCount: number
): PrintLayoutSpec {
  const count = Math.max(1, Math.min(4, modeCount));

  if (orientation === 'LANDSCAPE') {
    if (count === 1) {
      return {
        orientation,
        cssPageSize: 'A4 landscape',
        cssPageMargin: '8mm 10mm',
        labelTh: 'แนวนอน (A4 Landscape)',
        shortLabelTh: 'แนวนอน',
        dimensionsLabel: '297 × 210 มม.',
        layoutHintTh: 'การ์ดเดี่ยวแนวนอนขนาดใหญ่ QR คมชัดพิเศษ',
        isSingleHorizontalCard: true,
        isCenteredThreeWrap: false,
        gridClass: 'max-w-3xl mx-auto w-full',
        cardWidthClass: 'w-full',
        cardPaddingClass: 'p-5',
        qrSizeClass: 'w-52 h-52',
        titleSizeClass: 'text-lg',
        descSizeClass: 'text-xs',
        urlSizeClass: 'text-[10px]',
      };
    }

    if (count === 2) {
      return {
        orientation,
        cssPageSize: 'A4 landscape',
        cssPageMargin: '8mm 10mm',
        labelTh: 'แนวนอน (A4 Landscape)',
        shortLabelTh: 'แนวนอน',
        dimensionsLabel: '297 × 210 มม.',
        layoutHintTh: 'วางคู่ 2 การ์ดแนวนอน กว้างอ่านง่าย',
        isSingleHorizontalCard: false,
        isCenteredThreeWrap: false,
        gridClass: 'grid grid-cols-2 gap-6 max-w-4xl mx-auto w-full',
        cardWidthClass: 'w-full',
        cardPaddingClass: 'p-4',
        qrSizeClass: 'w-44 h-44',
        titleSizeClass: 'text-base',
        descSizeClass: 'text-[11px]',
        urlSizeClass: 'text-[9.5px]',
      };
    }

    if (count === 3) {
      return {
        orientation,
        cssPageSize: 'A4 landscape',
        cssPageMargin: '8mm 10mm',
        labelTh: 'แนวนอน (A4 Landscape)',
        shortLabelTh: 'แนวนอน',
        dimensionsLabel: '297 × 210 มม.',
        layoutHintTh: 'เรียง 3 การ์ดแถวเดียวแนวนอน สมดุลพอดีแผ่น',
        isSingleHorizontalCard: false,
        isCenteredThreeWrap: false,
        gridClass: 'grid grid-cols-3 gap-4 w-full',
        cardWidthClass: 'w-full',
        cardPaddingClass: 'p-3.5',
        qrSizeClass: 'w-36 h-36',
        titleSizeClass: 'text-sm',
        descSizeClass: 'text-[10.5px]',
        urlSizeClass: 'text-[9px]',
      };
    }

    // 4 modes on A4 Landscape: crisp 4-in-a-row horizontal banner
    return {
      orientation,
      cssPageSize: 'A4 landscape',
      cssPageMargin: '8mm 10mm',
      labelTh: 'แนวนอน (A4 Landscape)',
      shortLabelTh: 'แนวนอน',
      dimensionsLabel: '297 × 210 มม.',
      layoutHintTh: 'เรียงครบ 4 การ์ดในแถวเดียวแนวนอน เหมาะติดป้ายหน้าห้อง',
      isSingleHorizontalCard: false,
      isCenteredThreeWrap: false,
      gridClass: 'grid grid-cols-4 gap-3 w-full',
      cardWidthClass: 'w-full',
      cardPaddingClass: 'p-3',
      qrSizeClass: 'w-32 h-32',
      titleSizeClass: 'text-[13px]',
      descSizeClass: 'text-[10px]',
      urlSizeClass: 'text-[8.5px]',
    };
  }

  // PORTRAIT (A4 Portrait: 210 × 297 mm)
  if (count === 1) {
    return {
      orientation,
      cssPageSize: 'A4 portrait',
      cssPageMargin: '10mm 10mm',
      labelTh: 'แนวตั้ง (A4 Portrait)',
      shortLabelTh: 'แนวตั้ง',
      dimensionsLabel: '210 × 297 มม.',
      layoutHintTh: 'โปสเตอร์แนวตั้งกึ่งกลาง QR ขนาดใหญ่พิเศษ',
      isSingleHorizontalCard: false,
      isCenteredThreeWrap: false,
      gridClass: 'max-w-md mx-auto w-full',
      cardWidthClass: 'w-full',
      cardPaddingClass: 'p-5',
      qrSizeClass: 'w-56 h-56',
      titleSizeClass: 'text-base',
      descSizeClass: 'text-xs',
      urlSizeClass: 'text-[10px]',
    };
  }

  if (count === 2) {
    return {
      orientation,
      cssPageSize: 'A4 portrait',
      cssPageMargin: '10mm 10mm',
      labelTh: 'แนวตั้ง (A4 Portrait)',
      shortLabelTh: 'แนวตั้ง',
      dimensionsLabel: '210 × 297 มม.',
      layoutHintTh: 'วางคู่ 2 การ์ดแนวตั้ง จัดกึ่งกลางแผ่น A4',
      isSingleHorizontalCard: false,
      isCenteredThreeWrap: false,
      gridClass: 'grid grid-cols-2 gap-5 max-w-2xl mx-auto w-full',
      cardWidthClass: 'w-full',
      cardPaddingClass: 'p-4',
      qrSizeClass: 'w-40 h-40',
      titleSizeClass: 'text-sm',
      descSizeClass: 'text-[11px]',
      urlSizeClass: 'text-[9px]',
    };
  }

  if (count === 3) {
    return {
      orientation,
      cssPageSize: 'A4 portrait',
      cssPageMargin: '10mm 10mm',
      labelTh: 'แนวตั้ง (A4 Portrait)',
      shortLabelTh: 'แนวตั้ง',
      dimensionsLabel: '210 × 297 มม.',
      layoutHintTh: 'จัดวาง 2 การ์ดบน + 1 การ์ดล่างกึ่งกลาง ไม่อึดอัด',
      isSingleHorizontalCard: false,
      isCenteredThreeWrap: true,
      gridClass: 'flex flex-wrap justify-center gap-4 max-w-2xl mx-auto w-full',
      cardWidthClass: 'w-[calc(50%-0.5rem)]',
      cardPaddingClass: 'p-3.5',
      qrSizeClass: 'w-36 h-36',
      titleSizeClass: 'text-sm',
      descSizeClass: 'text-[10.5px]',
      urlSizeClass: 'text-[9px]',
    };
  }

  // 4 modes on A4 Portrait: clean 2×2 grid
  return {
    orientation,
    cssPageSize: 'A4 portrait',
    cssPageMargin: '10mm 10mm',
    labelTh: 'แนวตั้ง (A4 Portrait)',
    shortLabelTh: 'แนวตั้ง',
    dimensionsLabel: '210 × 297 มม.',
    layoutHintTh: 'ตาราง 2×2 แนวตั้ง เต็มพื้นที่ A4 พอดีแผ่น',
    isSingleHorizontalCard: false,
    isCenteredThreeWrap: false,
    gridClass: 'grid grid-cols-2 gap-4 max-w-2xl mx-auto w-full',
    cardWidthClass: 'w-full',
    cardPaddingClass: 'p-3.5',
    qrSizeClass: 'w-36 h-36',
    titleSizeClass: 'text-sm',
    descSizeClass: 'text-[10.5px]',
    urlSizeClass: 'text-[9px]',
  };
}

/**
 * Generates the print stylesheet injected into document.head while the modal is open.
 * Appending at the end of document.head guarantees it overrides other tabs' @page rules
 * (such as GradeSheetPrintView's A4 portrait / visibility:hidden rules) and Dark Mode styles.
 */
export function buildQuickAccessPrintCss(orientation: PrintOrientation): string {
  const isLandscape = orientation === 'LANDSCAPE';
  const pageSize = isLandscape ? 'A4 landscape' : 'A4 portrait';
  const pageMargin = isLandscape ? '8mm 10mm' : '10mm 10mm';
  const minSheetHeight = isLandscape ? '176mm' : '258mm';

  return `
    @page {
      size: ${pageSize};
      margin: ${pageMargin};
    }
    @media print {
      @page {
        size: ${pageSize};
        margin: ${pageMargin};
      }
      html,
      body {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        background: #ffffff !important;
        color: #0f172a !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      body * {
        visibility: hidden !important;
      }
      .quick-access-modal-overlay {
        position: static !important;
        display: block !important;
        overflow: visible !important;
        padding: 0 !important;
        margin: 0 !important;
        background: #ffffff !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        width: 100% !important;
        height: auto !important;
        max-height: none !important;
        visibility: visible !important;
      }
      .quick-access-modal-dialog,
      .quick-access-screen-only,
      .quick-access-scrollable,
      #printable-grade-sheet {
        display: none !important;
        visibility: hidden !important;
      }
      .quick-access-print-container,
      .quick-access-print-container * {
        visibility: visible !important;
      }
      .quick-access-print-container {
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        width: 100% !important;
        max-width: 100% !important;
        min-height: ${minSheetHeight} !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #0f172a !important;
        box-sizing: border-box !important;
        page-break-inside: avoid !important;
        break-inside: avoid-page !important;
      }
      .quick-access-print-container .quick-access-print-card {
        background: #ffffff !important;
        color: #0f172a !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      html.dark .quick-access-print-container,
      html.dark .quick-access-print-container .bg-white {
        background-color: #ffffff !important;
      }
      html.dark .quick-access-print-container .text-slate-900,
      html.dark .quick-access-print-container .text-slate-800 {
        color: #0f172a !important;
      }
      html.dark .quick-access-print-container .text-slate-700,
      html.dark .quick-access-print-container .text-slate-600 {
        color: #334155 !important;
      }
      html.dark .quick-access-print-container .text-slate-500 {
        color: #64748b !important;
      }
      html.dark .quick-access-print-container .text-teal-900 {
        color: #134e4a !important;
      }
      html.dark .quick-access-print-container .text-purple-800 {
        color: #6b21a8 !important;
      }
    }
  `;
}
