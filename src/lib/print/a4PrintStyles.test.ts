import { describe, expect, it } from 'vitest';
import { buildA4PrintCss } from './a4PrintStyles';

describe('buildA4PrintCss', () => {
  it('generates default A4 portrait @page rules with color preservation', () => {
    const css = buildA4PrintCss();
    expect(css).toContain('size: A4 portrait;');
    expect(css).toContain('margin: 8mm;');
    expect(css).toContain('-webkit-print-color-adjust: exact !important;');
  });

  it('supports landscape orientation, numeric margin, isolateSelector, and extraPrintRules', () => {
    const css = buildA4PrintCss({
      orientation: 'landscape',
      margin: 5,
      isolateSelector: '#print-root',
      extraPrintRules: '.card { break-inside: avoid; }',
    });

    expect(css).toContain('size: A4 landscape;');
    expect(css).toContain('margin: 5mm;');
    expect(css).toContain('#print-root,');
    expect(css).toContain('visibility: visible !important;');
    expect(css).toContain('.card { break-inside: avoid; }');
  });

  it('omits color adjust block when preserveColors is false', () => {
    const css = buildA4PrintCss({ preserveColors: false, margin: '10mm 12mm' });
    expect(css).toContain('margin: 10mm 12mm;');
    expect(css).not.toContain('print-color-adjust');
  });
});
