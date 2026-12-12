import { describe, it, expect } from 'vitest';
import {
  ALL_VIPASSANA_QR_KEYS,
  buildVipassanaQrPrintCss,
  getDefaultOrientationForLayout,
  getTotalPrintPages,
  resolveOnePerPageSheets,
  toggleOnePerPageSelection,
} from './vipassanaQrPrintConfig';

describe('vipassanaQrPrintConfig', () => {
  describe('getDefaultOrientationForLayout', () => {
    it('defaults ONE_PER_PAGE (1:1) to PORTRAIT and multi-card layouts to LANDSCAPE', () => {
      expect(getDefaultOrientationForLayout('ONE_PER_PAGE')).toBe('PORTRAIT');
      expect(getDefaultOrientationForLayout('TWO_PAGES')).toBe('LANDSCAPE');
      expect(getDefaultOrientationForLayout('ONE_PAGE')).toBe('LANDSCAPE');
    });
  });

  describe('resolveOnePerPageSheets', () => {
    it('returns selected keys in canonical order', () => {
      const result = resolveOnePerPageSheets(['SEATING', 'SMART', 'INTERVIEW']);
      expect(result).toEqual(['SMART', 'INTERVIEW', 'SEATING']);
    });

    it('falls back to all 7 keys if selection is empty', () => {
      expect(resolveOnePerPageSheets([])).toEqual([...ALL_VIPASSANA_QR_KEYS]);
      expect(ALL_VIPASSANA_QR_KEYS).toContain('SPECIAL_SCAN');
      expect(ALL_VIPASSANA_QR_KEYS).toContain('SEAT_INSPECT');
      expect(ALL_VIPASSANA_QR_KEYS).toHaveLength(7);
    });

    it('isolates a single sheet when singlePrintTarget is provided', () => {
      const result = resolveOnePerPageSheets(['SMART', 'SCAN'], 'SEATING');
      expect(result).toEqual(['SEATING']);
    });
  });

  describe('toggleOnePerPageSelection', () => {
    it('adds and removes keys while preserving canonical order', () => {
      const added = toggleOnePerPageSelection(['SEATING'], 'SMART');
      expect(added).toEqual(['SMART', 'SEATING']);

      const removed = toggleOnePerPageSelection(['SMART', 'SEATING'], 'SMART');
      expect(removed).toEqual(['SEATING']);
    });

    it('prevents unselecting the last remaining QR sheet', () => {
      const unchanged = toggleOnePerPageSelection(['SCAN'], 'SCAN');
      expect(unchanged).toEqual(['SCAN']);
    });
  });

  describe('getTotalPrintPages', () => {
    it('returns accurate physical A4 sheet counts per layout', () => {
      expect(getTotalPrintPages('ONE_PAGE', 7)).toBe(1);
      expect(getTotalPrintPages('TWO_PAGES', 7)).toBe(2);
      expect(getTotalPrintPages('ONE_PER_PAGE', 7)).toBe(7);
      expect(getTotalPrintPages('ONE_PER_PAGE', 2)).toBe(2);
      expect(getTotalPrintPages('ONE_PER_PAGE', 0)).toBe(1);
    });
  });

  describe('buildVipassanaQrPrintCss', () => {
    it('generates 1:1 A4 portrait rules with strict 1-QR-per-page sizing and no trailing blank page', () => {
      const css = buildVipassanaQrPrintCss('ONE_PER_PAGE', 'PORTRAIT');
      expect(css).toContain('size: A4 portrait;');
      expect(css).toContain('margin: 10mm 10mm;');
      expect(css).toContain('height: 275mm !important;');
      expect(css).toContain('.qr-single-sheet');
      expect(css).toContain('break-after: page !important;');
      expect(css).toContain('.qr-single-sheet:last-child');
      expect(css).toContain('break-after: auto !important;');
      expect(css).toContain('body > *:not(.qr-modal-overlay)');
      expect(css).toContain('html.dark .qr-modal-overlay');
    });

    it('generates 1:1 A4 landscape rules with safe 192mm sheet height', () => {
      const css = buildVipassanaQrPrintCss('ONE_PER_PAGE', 'LANDSCAPE');
      expect(css).toContain('size: A4 landscape;');
      expect(css).toContain('margin: 8mm 10mm;');
      expect(css).toContain('height: 192mm !important;');
      expect(css).toContain('max-height: 192mm !important;');
    });

    it('preserves TWO_PAGES and ONE_PAGE margins cleanly', () => {
      expect(buildVipassanaQrPrintCss('TWO_PAGES', 'LANDSCAPE')).toContain('margin: 10mm 12mm;');
      expect(buildVipassanaQrPrintCss('ONE_PAGE', 'LANDSCAPE')).toContain('margin: 6mm 6mm;');
    });
  });
});
