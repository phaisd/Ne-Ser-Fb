export type VipassanaQrPrintLayout = 'TWO_PAGES' | 'ONE_PAGE' | 'ONE_PER_PAGE';
export type VipassanaQrPageOrientation = 'LANDSCAPE' | 'PORTRAIT';
export type VipassanaQrCardKey =
  | 'SMART'
  | 'SCAN'
  | 'SPECIAL_SCAN'
  | 'INTERVIEW'
  | 'SEAT_INSPECT'
  | 'SEAT_SCAN'
  | 'SEATING';

export const ALL_VIPASSANA_QR_KEYS: readonly VipassanaQrCardKey[] = [
  'SMART',
  'SCAN',
  'SPECIAL_SCAN',
  'INTERVIEW',
  'SEAT_INSPECT',
  'SEAT_SCAN',
  'SEATING',
] as const;

export const VIPASSANA_QR_PRINT_STYLE_ID = 'vipassana-event-qr-print-style';

/**
 * Returns the recommended default A4 page orientation for a given layout mode.
 */
export function getDefaultOrientationForLayout(
  layout: VipassanaQrPrintLayout
): VipassanaQrPageOrientation {
  if (layout === 'ONE_PER_PAGE') {
    return 'PORTRAIT';
  }
  return 'LANDSCAPE';
}

/**
 * Resolves the ordered list of QR sheets to render in 1:1 (ONE_PER_PAGE) mode.
 * If a singlePrintTarget is active ("พิมพ์เฉพาะแผ่นนี้"), only that card is returned.
 * Otherwise returns selectedKeys in canonical order (falling back to all 5 if empty).
 */
export function resolveOnePerPageSheets(
  selectedKeys: readonly VipassanaQrCardKey[],
  singlePrintTarget: VipassanaQrCardKey | null = null
): VipassanaQrCardKey[] {
  if (singlePrintTarget && ALL_VIPASSANA_QR_KEYS.includes(singlePrintTarget)) {
    return [singlePrintTarget];
  }
  const selectedSet = new Set(selectedKeys);
  const ordered = ALL_VIPASSANA_QR_KEYS.filter((key) => selectedSet.has(key));
  return ordered.length > 0 ? ordered : [...ALL_VIPASSANA_QR_KEYS];
}

/**
 * Toggles a QR card in the 1:1 sheet selection while keeping at least 1 sheet selected.
 */
export function toggleOnePerPageSelection(
  current: readonly VipassanaQrCardKey[],
  key: VipassanaQrCardKey
): VipassanaQrCardKey[] {
  if (current.includes(key)) {
    if (current.length <= 1) return [...current];
    return current.filter((item) => item !== key);
  }
  const nextSet = new Set([...current, key]);
  return ALL_VIPASSANA_QR_KEYS.filter((item) => nextSet.has(item));
}

/**
 * Calculates how many physical A4 sheets will be printed for the active layout.
 */
export function getTotalPrintPages(
  layout: VipassanaQrPrintLayout,
  selectedSheetCount: number
): number {
  if (layout === 'ONE_PAGE') return 1;
  if (layout === 'TWO_PAGES') return 2;
  return Math.max(1, selectedSheetCount);
}

/**
 * Builds the dynamic A4 @media print stylesheet injected into document.head while
 * VipassanaEventQrModal is open. Isolates the portaled modal overlay in normal document
 * flow so multi-page 2-up and 1:1 (1 QR per A4 sheet) pagination works without overflow,
 * trailing blank pages, or dark-mode color inversion.
 */
export function buildVipassanaQrPrintCss(
  layout: VipassanaQrPrintLayout,
  orientation: VipassanaQrPageOrientation
): string {
  const isLandscape = orientation === 'LANDSCAPE';
  const pageSize = isLandscape ? 'A4 landscape' : 'A4 portrait';
  const pageMargin =
    layout === 'ONE_PAGE'
      ? '6mm 6mm'
      : layout === 'ONE_PER_PAGE'
      ? isLandscape
        ? '8mm 10mm'
        : '10mm 10mm'
      : isLandscape
      ? '10mm 12mm'
      : '12mm 10mm';

  // Exact usable height inside @page margins with a 2mm safety buffer to avoid trailing blank pages
  const twoPageMinHeight = isLandscape ? '184mm' : '268mm';
  const singleSheetHeight = isLandscape ? '192mm' : '275mm';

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
      /* Hide everything outside the portaled QR modal so background tabs/modals never bleed into print */
      body > *:not(.qr-modal-overlay) {
        display: none !important;
      }
      .qr-modal-overlay {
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
      }
      .qr-modal-dialog {
        position: static !important;
        display: block !important;
        overflow: visible !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        background: #ffffff !important;
        width: 100% !important;
        max-width: 100% !important;
        height: auto !important;
        max-height: none !important;
      }
      .qr-modal-scrollable {
        display: block !important;
        overflow: visible !important;
        padding: 0 !important;
        margin: 0 !important;
        height: auto !important;
        max-height: none !important;
      }
      .qr-pages-wrapper {
        display: block !important;
        overflow: visible !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .qr-print-page {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        box-sizing: border-box !important;
        page-break-inside: avoid !important;
        break-inside: avoid-page !important;
      }
      .qr-print-page-1 {
        page-break-after: always !important;
        break-after: page !important;
        page-break-before: auto !important;
        break-before: auto !important;
        min-height: ${twoPageMinHeight} !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: center !important;
        align-items: center !important;
      }
      .qr-print-page-2 {
        page-break-before: always !important;
        break-before: page !important;
        page-break-after: auto !important;
        break-after: auto !important;
        min-height: ${twoPageMinHeight} !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: center !important;
        align-items: center !important;
      }
      /* 1:1 Mode — strictly 1 QR poster per physical A4 sheet */
      .qr-single-sheet {
        width: 100% !important;
        max-width: 100% !important;
        height: ${singleSheetHeight} !important;
        max-height: ${singleSheetHeight} !important;
        margin: 0 !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        page-break-inside: avoid !important;
        break-inside: avoid-page !important;
        page-break-after: always !important;
        break-after: page !important;
        box-shadow: none !important;
      }
      .qr-single-sheet:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
      .page-break-inside-avoid {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
      /* Ensure Dark Mode never inverts printed paper sheets */
      html.dark .qr-modal-overlay,
      html.dark .qr-modal-overlay .bg-white {
        background-color: #ffffff !important;
      }
      html.dark .qr-modal-overlay .bg-slate-50,
      html.dark .qr-modal-overlay [class*="bg-slate-50"] {
        background-color: #f8fafc !important;
      }
      html.dark .qr-modal-overlay .bg-amber-50,
      html.dark .qr-modal-overlay [class*="bg-amber-50"] {
        background-color: #fffbeb !important;
      }
      html.dark .qr-modal-overlay .bg-indigo-50,
      html.dark .qr-modal-overlay [class*="bg-indigo-50"] {
        background-color: #eef2ff !important;
      }
      html.dark .qr-modal-overlay .bg-teal-50,
      html.dark .qr-modal-overlay [class*="bg-teal-50"] {
        background-color: #f0fdfa !important;
      }
      html.dark .qr-modal-overlay .bg-emerald-50,
      html.dark .qr-modal-overlay [class*="bg-emerald-50"] {
        background-color: #ecfdf5 !important;
      }
      html.dark .qr-modal-overlay [class*="from-"] {
        background-color: #ffffff !important;
      }
      html.dark .qr-modal-overlay .border-slate-200 {
        border-color: #e2e8f0 !important;
      }
      html.dark .qr-modal-overlay .text-slate-950,
      html.dark .qr-modal-overlay .text-slate-900,
      html.dark .qr-modal-overlay .text-slate-800 {
        color: #0f172a !important;
      }
      html.dark .qr-modal-overlay .text-slate-700,
      html.dark .qr-modal-overlay .text-slate-600 {
        color: #334155 !important;
      }
      html.dark .qr-modal-overlay .text-slate-500 {
        color: #64748b !important;
      }
      html.dark .qr-modal-overlay .text-indigo-950,
      html.dark .qr-modal-overlay .text-indigo-900 {
        color: #1e1b4b !important;
      }
      html.dark .qr-modal-overlay .text-indigo-800 {
        color: #3730a3 !important;
      }
      html.dark .qr-modal-overlay .text-emerald-950,
      html.dark .qr-modal-overlay .text-emerald-900 {
        color: #022c22 !important;
      }
      html.dark .qr-modal-overlay .text-emerald-800 {
        color: #065f46 !important;
      }
      html.dark .qr-modal-overlay .text-amber-950,
      html.dark .qr-modal-overlay .text-amber-900 {
        color: #451a03 !important;
      }
      html.dark .qr-modal-overlay .text-amber-800 {
        color: #92400e !important;
      }
      html.dark .qr-modal-overlay .text-teal-950,
      html.dark .qr-modal-overlay .text-teal-900 {
        color: #042f2e !important;
      }
      html.dark .qr-modal-overlay .text-teal-800 {
        color: #115e59 !important;
      }
    }
  `;
}
