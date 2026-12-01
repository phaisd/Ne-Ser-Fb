import { describe, it, expect } from 'vitest';
import {
  isPractitionerEnglish,
  formatBadgeGroupLabel,
  formatBadgeDegree,
  formatBadgeFooterLocation,
  DEFAULT_NO_QR_SETTINGS,
  getBadgeFontScale,
} from './types';

describe('Vipassana Badges Formatting Helpers', () => {
  describe('isPractitionerEnglish', () => {
    it('detects english program from groupSpecificCode with E (e.g. B4E13)', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 4,
          groupSpecificCode: 'B4E13',
          studentName: 'DHAMMANANDA',
        })
      ).toBe(true);
    });

    it('detects english program from groupName containing English or อังกฤษ', () => {
      expect(
        isPractitionerEnglish({
          groupName: 'Group 4 (English)',
          studentCode: '6601001',
        })
      ).toBe(true);
      expect(
        isPractitionerEnglish({
          groupName: 'กลุ่ม 4 (อังกฤษ)',
          studentCode: '6601001',
        })
      ).toBe(true);
    });

    it('detects english program from major Buddhist Studies', () => {
      expect(
        isPractitionerEnglish({
          major: 'Buddhist Studies',
        })
      ).toBe(true);
    });

    it('returns false for standard Thai group and name', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 1,
          groupName: 'กลุ่ม 1',
          studentName: 'พระสมชาย สุทฺธิญาโณ',
          major: 'พระพุทธศาสนา',
        })
      ).toBe(false);
    });

    it('detects Group 12 English program properly when specified as English', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 12,
          groupName: 'กลุ่ม 12',
          programType: 'ENGLISH',
          groupSpecificCode: 'B12E01',
          studentName: 'Khanon Barua Purna',
        })
      ).toBe(true);
    });

    it('returns false for Group 13 Thai program', () => {
      expect(
        isPractitionerEnglish({
          groupNumber: 13,
          groupName: 'กลุ่ม 13',
          programType: 'THAI',
          studentName: 'แม่ชีสุวีรา',
          major: 'วิปัสสนาภาวนา',
        })
      ).toBe(false);
    });
  });

  describe('formatBadgeGroupLabel', () => {
    it('formats Group in English and กลุ่ม in Thai', () => {
      expect(formatBadgeGroupLabel(4, true)).toBe('Group 4');
      expect(formatBadgeGroupLabel(4, false)).toBe('กลุ่ม 4');
      expect(formatBadgeGroupLabel(undefined, true)).toBe('Group -');
      expect(formatBadgeGroupLabel(undefined, false)).toBe('กลุ่ม -');
    });
  });

  describe('formatBadgeDegree', () => {
    it('formats Bachelor of Arts for English badges', () => {
      expect(formatBadgeDegree('ปริญญาตรี', true)).toBe('Bachelor of Arts');
      expect(formatBadgeDegree(undefined, true)).toBe('Bachelor of Arts');
      expect(formatBadgeDegree("Bachelor's Degree", true)).toBe('Bachelor of Arts');
    });

    it('formats Master and Doctor in English', () => {
      expect(formatBadgeDegree('ปริญญาโท', true)).toBe('Master of Arts');
      expect(formatBadgeDegree('ปริญญาเอก', true)).toBe('Doctor of Philosophy');
    });

    it('keeps Thai degree for Thai badges', () => {
      expect(formatBadgeDegree('ปริญญาตรี', false)).toBe('ปริญญาตรี');
      expect(formatBadgeDegree('ปริญญาโท', false)).toBe('ปริญญาโท');
    });
  });

  describe('formatBadgeFooterLocation', () => {
    it('translates default and common locations for English badges', () => {
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ', true)).toBe('Meditation Venue');
      expect(formatBadgeFooterLocation('', true)).toBe('Meditation Venue');
      expect(formatBadgeFooterLocation(undefined, true)).toBe('Meditation Venue');
      expect(formatBadgeFooterLocation('ศาลาปฏิบัติธรรม', true)).toBe('Meditation Hall');
      expect(formatBadgeFooterLocation('หอประชุม', true)).toBe('Main Assembly Hall');
      expect(formatBadgeFooterLocation('ห้อง 1', true)).toBe('Meditation Hall 1');
    });

    it('preserves custom English text', () => {
      expect(formatBadgeFooterLocation('Main Meditation Hall', true)).toBe('Main Meditation Hall');
    });

    it('preserves Thai text for Thai badges and supports newline characters', () => {
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ', false)).toBe('สถานที่ปฏิบัติ');
      expect(formatBadgeFooterLocation('ศาลา 1', false)).toBe('ศาลา 1');
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ\\nอาคารวิปัสสนาธุระ', false)).toBe('สถานที่ปฏิบัติ\nอาคารวิปัสสนาธุระ');
      expect(formatBadgeFooterLocation('สถานที่ปฏิบัติ|อาคารวิปัสสนาธุระ', false)).toBe('สถานที่ปฏิบัติ\nอาคารวิปัสสนาธุระ');
    });
  });

  describe('DEFAULT_NO_QR_SETTINGS', () => {
    it('provides recommended font multipliers, spacing, and inline group code default', () => {
      expect(DEFAULT_NO_QR_SETTINGS.degreeScale).toBe(2.0);
      expect(DEFAULT_NO_QR_SETTINGS.majorScale).toBe(2.0);
      expect(DEFAULT_NO_QR_SETTINGS.groupScale).toBe(2.0);
      expect(DEFAULT_NO_QR_SETTINGS.codeScale).toBe(2.5);
      expect(DEFAULT_NO_QR_SETTINGS.nameScale).toBe(1.0);
      expect(DEFAULT_NO_QR_SETTINGS.lineGap).toBe(6);
      expect(DEFAULT_NO_QR_SETTINGS.groupCodeInline).toBe(true);
    });
  });

  describe('getBadgeFontScale', () => {
    it('supports XLARGE and XXLARGE tiers larger than LARGE for headerOrg and body text', () => {
      const parseFirstPx = (cls: string) => {
        const m = cls.match(/text-\[(\d+(?:\.\d+)?)px\]/);
        return m ? parseFloat(m[1]) : 0;
      };

      const small = getBadgeFontScale('SMALL');
      const medium = getBadgeFontScale('MEDIUM');
      const large = getBadgeFontScale('LARGE');
      const xlarge = getBadgeFontScale('XLARGE');
      const xxlarge = getBadgeFontScale('XXLARGE');

      expect(parseFirstPx(small.headerOrg)).toBeLessThan(parseFirstPx(medium.headerOrg));
      expect(parseFirstPx(medium.headerOrg)).toBeLessThan(parseFirstPx(large.headerOrg));
      expect(parseFirstPx(large.headerOrg)).toBeLessThan(parseFirstPx(xlarge.headerOrg));
      expect(parseFirstPx(xlarge.headerOrg)).toBeLessThan(parseFirstPx(xxlarge.headerOrg));

      expect(parseFirstPx(large.name)).toBeLessThan(parseFirstPx(xlarge.name));
      expect(parseFirstPx(xlarge.name)).toBeLessThan(parseFirstPx(xxlarge.name));
    });
  });
});
