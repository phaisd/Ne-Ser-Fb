import { describe, expect, it } from 'vitest';
import type { EventRegistration, StudentEvent } from '@/types/event';
import {
  DEFAULT_OPENING_SESSION_ID,
  buildSuggestedOfficialSubtitle,
  computeSpecialSessionStats,
  createNewLectureTemplate,
  filterRegistrationsForSpecialSession,
  formatOfficialThaiHeaderLines,
  formatThaiDateDisplay,
  resolveEventSpecialSessions,
} from './specialSessionsHelpers';

const baseEvent: Pick<StudentEvent, 'startDate' | 'location' | 'meditationConfig'> = {
  startDate: '2026-12-12',
  location: 'อาคารวิปัสสนาธุระ มจร',
  meditationConfig: {},
};

const sampleRegs: EventRegistration[] = [
  {
    id: 'r1',
    eventId: 'e1',
    studentCode: '6801001',
    studentName: 'พระวิชัย วิชโย',
    groupSpecificCode: 'B01T01',
    seatNumber: 'MA-01',
    status: 'REGISTERED',
    createdAt: '2026-12-01',
    specialSessions: {
      opening_day1: { badgeReceived: true, checkedIn: true, checkedInAt: '08:20:00' },
    },
  },
  {
    id: 'r2',
    eventId: 'e1',
    studentCode: '6801002',
    studentName: 'นายสมชาย ใจดี',
    groupSpecificCode: 'B01T02',
    seatNumber: 'MA-02',
    status: 'REGISTERED',
    createdAt: '2026-12-01',
    specialSessions: {
      opening_day1: { badgeReceived: true, checkedIn: false },
    },
  },
  {
    id: 'r3',
    eventId: 'e1',
    studentCode: '6801003',
    studentName: 'สามเณรสุชาติ',
    groupSpecificCode: 'B01T03',
    seatNumber: 'MA-03',
    status: 'REGISTERED',
    createdAt: '2026-12-01',
  },
];

describe('specialSessionsHelpers', () => {
  it('provides a default Day 1 opening & badge pickup session when none configured', () => {
    const sessions = resolveEventSpecialSessions(baseEvent);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].id).toBe(DEFAULT_OPENING_SESSION_ID);
    expect(sessions[0].type).toBe('OPENING');
    expect(sessions[0].trackBadgePickup).toBe(true);
    expect(sessions[0].date).toBe('2026-12-12');
    expect(sessions[0].location).toBe('อาคารวิปัสสนาธุระ มจร');
  });

  it('creates an editable executive lecture template', () => {
    const tpl = createNewLectureTemplate(baseEvent, 'SPECIAL_LECTURE');
    expect(tpl.type).toBe('SPECIAL_LECTURE');
    expect(tpl.trackBadgePickup).toBe(false);
    expect(tpl.title).toContain('บรรยายพิเศษ');
    expect(tpl.id.startsWith('sp-')).toBe(true);
  });

  it('formats ISO date into Thai Buddhist Era with Arabic or Thai numerals', () => {
    expect(formatThaiDateDisplay('2026-12-12')).toBe('12 ธันวาคม 2569');
    expect(formatThaiDateDisplay('2026-12-12', { useThaiNumerals: true })).toBe('๑๒ ธันวาคม ๒๕๖๙');
    expect(formatThaiDateDisplay('2026-12-15', { shortMonth: true })).toBe('15 ธ.ค. 2569');
  });

  it('computes accurate badge and check-in statistics', () => {
    const stats = computeSpecialSessionStats(sampleRegs, 'opening_day1');
    expect(stats.total).toBe(3);
    expect(stats.badgeReceivedCount).toBe(2);
    expect(stats.badgePendingCount).toBe(1);
    expect(stats.checkedInCount).toBe(1);
    expect(stats.notCheckedInCount).toBe(2);
    expect(stats.bothDoneCount).toBe(1);
  });

  it('filters participants by badge status, check-in status, and search query', () => {
    expect(filterRegistrationsForSpecialSession(sampleRegs, 'opening_day1', 'PENDING_BADGE', '').map((r) => r.id)).toEqual(['r3']);
    expect(filterRegistrationsForSpecialSession(sampleRegs, 'opening_day1', 'RECEIVED_BADGE', '').map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(filterRegistrationsForSpecialSession(sampleRegs, 'opening_day1', 'CHECKED_IN', '').map((r) => r.id)).toEqual(['r1']);
    expect(filterRegistrationsForSpecialSession(sampleRegs, 'opening_day1', 'ALL', 'MA-02').map((r) => r.id)).toEqual(['r2']);
  });

  it('automatically wraps long official Thai royal project titles without splitting royal titles mid-word', () => {
    const royalTitle =
      'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปีการศึกษา ๒๕๖๙ อุทิศถวายเป็นพระราชกุศลแด่ สมเด็จพระนางเจ้าสิริกิติ์ พระบรมราชินีนาถ พระบรมราชชนนีพันปีหลวง';
    const lines = formatOfficialThaiHeaderLines(royalTitle);
    expect(lines).toEqual([
      'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปีการศึกษา ๒๕๖๙ อุทิศถวายเป็นพระราชกุศลแด่',
      'สมเด็จพระนางเจ้าสิริกิติ์ พระบรมราชินีนาถ พระบรมราชชนนีพันปีหลวง',
    ]);
    expect(buildSuggestedOfficialSubtitle(royalTitle)).toBe(lines.join('\n'));
  });

  it('preserves explicit user line breaks verbatim in official header text', () => {
    const manual = 'บรรทัดที่ ๑\nบรรทัดที่ ๒\n  บรรทัดที่ ๓  ';
    expect(formatOfficialThaiHeaderLines(manual)).toEqual([
      'บรรทัดที่ ๑',
      'บรรทัดที่ ๒',
      'บรรทัดที่ ๓',
    ]);
  });

  it('keeps short official titles on a single line', () => {
    const shortTitle = 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ประจำปีการศึกษา ๒๕๖๙';
    expect(formatOfficialThaiHeaderLines(shortTitle)).toEqual([shortTitle]);
  });
});
