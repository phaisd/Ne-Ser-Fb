export type A4Orientation = 'portrait' | 'landscape';

export interface A4PrintStyleOptions {
  orientation?: A4Orientation;
  /** Margin string like '8mm' or '10mm 12mm', or a number (interpreted as mm). */
  margin?: string | number;
  /** Preserve exact background colors in print output (default: true). */
  preserveColors?: boolean;
  /** Optional selector to isolate during printing (hides body * except this element). */
  isolateSelector?: string;
  /** Optional additional raw CSS rules placed inside @media print { ... }. */
  extraPrintRules?: string;
}

/**
 * Generates standardized A4 @page + @media print CSS for printable modals and reports.
 */
export function buildA4PrintCss(options: A4PrintStyleOptions = {}): string {
  const orientation: A4Orientation = options.orientation ?? 'portrait';
  const marginValue =
    typeof options.margin === 'number'
      ? `${options.margin}mm`
      : options.margin ?? '8mm';
  const preserveColors = options.preserveColors !== false;

  const colorRules = preserveColors
    ? `
    html, body {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }`
    : '';

  const isolateRules = options.isolateSelector
    ? `
    body * {
      visibility: hidden !important;
    }
    ${options.isolateSelector},
    ${options.isolateSelector} * {
      visibility: visible !important;
    }
    ${options.isolateSelector} {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
    }`
    : '';

  const extra = options.extraPrintRules ? `\n${options.extraPrintRules}` : '';

  return `@media print {
  @page {
    size: A4 ${orientation};
    margin: ${marginValue};
  }${colorRules}${isolateRules}${extra}
}`;
}

/**
 * Appends or updates a <style id="..."> tag at the end of document.head
 * so dynamic @page rules reliably override background tabs.
 */
export function syncDynamicPrintStyle(styleId: string, css: string): () => void {
  if (typeof document === 'undefined') return () => {};
  const existing = document.getElementById(styleId);
  if (existing) existing.remove();
  const styleEl = document.createElement('style');
  styleEl.id = styleId;
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  return () => {
    const el = document.getElementById(styleId);
    if (el) el.remove();
  };
}
