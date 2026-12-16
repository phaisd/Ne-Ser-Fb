import { describe, expect, it } from 'vitest';
import {
  EVENT_TYPE_OPTIONS,
  getEventTypeProfile,
  isMeditationEvent,
} from './eventTypeConfig';

describe('eventTypeConfig', () => {
  it('defines all 8 supported project categories including culture, academic service, and field trip', () => {
    const codes = EVENT_TYPE_OPTIONS.map((o) => o.code);
    expect(codes).toContain('MEDITATION');
    expect(codes).toContain('CULTURE');
    expect(codes).toContain('ACADEMIC_SERVICE');
    expect(codes).toContain('FIELD_TRIP');
    expect(codes).toContain('ACADEMIC');
    expect(codes).toContain('CEREMONY');
    expect(codes).toContain('VOLUNTEER');
    expect(codes).toContain('SPECIAL');
  });

  it('correctly distinguishes meditation events from general/other project types', () => {
    expect(isMeditationEvent({ eventType: 'MEDITATION', title: 'โครงการปฏิบัติธรรม' })).toBe(true);
    expect(isMeditationEvent({ title: 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน' })).toBe(true);
    expect(isMeditationEvent({ eventType: 'CULTURE', title: 'ส่งเสริมศิลปวัฒนธรรม' })).toBe(false);
    expect(isMeditationEvent({ eventType: 'ACADEMIC_SERVICE', title: 'บริการวิชาการ' })).toBe(false);
    expect(isMeditationEvent({ eventType: 'FIELD_TRIP', title: 'ทัศนศึกษาดูงาน' })).toBe(false);
    expect(
      isMeditationEvent({
        eventType: 'FIELD_TRIP',
        title: 'ทัศนศึกษาศูนย์ปฏิบัติวิปัสสนา',
      })
    ).toBe(false);
  });

  it('returns tailored profiles for culture, academic service, field trip, and fallback', () => {
    const culture = getEventTypeProfile({ eventType: 'CULTURE', title: 'ศิลปวัฒนธรรม' });
    expect(culture.isMeditation).toBe(false);
    expect(culture.certDocCode).toBe('ก.ศว');
    expect(culture.certTitleTh).toBe('เกียรติบัตร');

    const service = getEventTypeProfile({ eventType: 'ACADEMIC_SERVICE', title: 'บริการวิชาการ' });
    expect(service.certDocCode).toBe('ก.บว');
    expect(service.memoSubjectPrefix).toContain('บริการวิชาการ');

    const fieldTrip = getEventTypeProfile({ eventType: 'FIELD_TRIP', title: 'ทัศนศึกษา' });
    expect(fieldTrip.certDocCode).toBe('ก.ทศ');
    expect(fieldTrip.memoSubjectPrefix).toContain('ทัศนศึกษา');

    const fallback = getEventTypeProfile({ title: 'กิจกรรมทั่วไป' });
    expect(fallback.code).toBe('SPECIAL');
    expect(fallback.isMeditation).toBe(false);
  });
});
