import { describe, it, expect } from 'vitest';
import {
  getQuickAccessPrintLayout,
  buildQuickAccessPrintCss,
} from './quickAccessPrintConfig';

describe('quickAccessPrintConfig', () => {
  describe('getQuickAccessPrintLayout', () => {
    it('returns A4 portrait specs for 1..4 modes without squishing 3-card layout', () => {
      const one = getQuickAccessPrintLayout('PORTRAIT', 1);
      expect(one.cssPageSize).toBe('A4 portrait');
      expect(one.isSingleHorizontalCard).toBe(false);
      expect(one.dimensionsLabel).toBe('210 × 297 มม.');
      expect(one.qrSizeClass).toContain('w-56');

      const two = getQuickAccessPrintLayout('PORTRAIT', 2);
      expect(two.cssPageSize).toBe('A4 portrait');
      expect(two.gridClass).toContain('grid-cols-2');

      const three = getQuickAccessPrintLayout('PORTRAIT', 3);
      expect(three.cssPageSize).toBe('A4 portrait');
      expect(three.isCenteredThreeWrap).toBe(true);
      expect(three.gridClass).toContain('flex-wrap');
      expect(three.gridClass).toContain('justify-center');

      const four = getQuickAccessPrintLayout('PORTRAIT', 4);
      expect(four.cssPageSize).toBe('A4 portrait');
      expect(four.gridClass).toContain('grid-cols-2');
    });

    it('returns A4 landscape specs with horizontal single card and 2/3/4 single-row grids', () => {
      const one = getQuickAccessPrintLayout('LANDSCAPE', 1);
      expect(one.cssPageSize).toBe('A4 landscape');
      expect(one.isSingleHorizontalCard).toBe(true);
      expect(one.dimensionsLabel).toBe('297 × 210 มม.');

      const two = getQuickAccessPrintLayout('LANDSCAPE', 2);
      expect(two.cssPageSize).toBe('A4 landscape');
      expect(two.isSingleHorizontalCard).toBe(false);
      expect(two.gridClass).toContain('grid-cols-2');

      const three = getQuickAccessPrintLayout('LANDSCAPE', 3);
      expect(three.cssPageSize).toBe('A4 landscape');
      expect(three.gridClass).toContain('grid-cols-3');

      const four = getQuickAccessPrintLayout('LANDSCAPE', 4);
      expect(four.cssPageSize).toBe('A4 landscape');
      expect(four.gridClass).toContain('grid-cols-4');
    });

    it('clamps out-of-range mode counts safely to [1, 4]', () => {
      expect(getQuickAccessPrintLayout('LANDSCAPE', 0).isSingleHorizontalCard).toBe(true);
      expect(getQuickAccessPrintLayout('LANDSCAPE', 9).gridClass).toContain('grid-cols-4');
      expect(getQuickAccessPrintLayout('PORTRAIT', 0).gridClass).toContain('max-w-md');
      expect(getQuickAccessPrintLayout('PORTRAIT', 10).gridClass).toContain('grid-cols-2');
    });
  });

  describe('buildQuickAccessPrintCss', () => {
    it('generates valid A4 portrait @page rules and print visibility overrides', () => {
      const css = buildQuickAccessPrintCss('PORTRAIT');
      expect(css).toContain('size: A4 portrait;');
      expect(css).toContain('margin: 10mm 10mm;');
      expect(css).toContain('min-height: 258mm !important;');
      expect(css).toContain('.quick-access-print-container');
      expect(css).toContain('visibility: visible !important;');
      expect(css).toContain('#printable-grade-sheet');
    });

    it('generates valid A4 landscape @page rules and print visibility overrides', () => {
      const css = buildQuickAccessPrintCss('LANDSCAPE');
      expect(css).toContain('size: A4 landscape;');
      expect(css).toContain('margin: 8mm 10mm;');
      expect(css).toContain('min-height: 176mm !important;');
      expect(css).toContain('html.dark .quick-access-print-container');
    });
  });
});
