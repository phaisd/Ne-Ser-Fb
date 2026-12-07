import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventRegistration } from '@/types';

let mockRegs: EventRegistration[] = [];

vi.mock('../storageHelper', () => ({
  readLocalJson: vi.fn((_file: string, fallback: unknown) =>
    mockRegs.length > 0 ? structuredClone(mockRegs) : structuredClone(fallback)
  ),
  writeLocalJson: vi.fn((file: string, data: unknown) => {
    if (file === 'event_registrations.json') {
      mockRegs = structuredClone(data as EventRegistration[]);
    }
  }),
  getSheetsClient: vi.fn(() => null),
}));

vi.mock('./eventCoreService', () => ({
  getEvents: vi.fn(async () => [{ id: 'ev-vip', title: 'โครงการปฏิบัติวิปัสสนา' }]),
}));

vi.mock('./eventRegistrationService', () => ({
  getEventRegistrations: vi.fn(async () => structuredClone(mockRegs)),
}));

import {
  saveVipassanaAttendance,
  recordVipassanaScanCheckin,
  saveVipassanaInterview,
} from './vipassanaService';

describe('vipassanaService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRegs = [
      {
        id: 'reg-1',
        eventId: 'ev-vip',
        studentCode: '6701501001',
        studentName: 'พระวิชัย วิชโย',
        groupSpecificCode: 'B01T01',
        status: 'REGISTERED',
        createdAt: '2026-11-01',
      },
    ];
  });

  it('saves daily 4-period attendance and remarks for matching event registrations', async () => {
    const ok = await saveVipassanaAttendance('ev-vip', 'day1', [
      {
        registrationId: 'reg-1',
        p1: { status: 'PRESENT', checkInTime: '04:10:00' },
        p2: { status: 'LATE', checkInTime: '08:35:00' },
        remark: 'เข้าปฏิบัติครบช่วงเช้า',
      },
    ]);

    expect(ok).toBe(true);
    expect(mockRegs[0].dailyAttendance?.day1?.p1?.status).toBe('PRESENT');
    expect(mockRegs[0].dailyAttendance?.day1?.p2?.status).toBe('LATE');
    expect(mockRegs[0].dailyAttendance?.day1?.p3?.status).toBe('UNCHECKED');
    expect(mockRegs[0].remarks).toBe('เข้าปฏิบัติครบช่วงเช้า');
  });

  it('parses prefixed/JSON QR scans, flags duplicate & excessive scans, and marks attendedDays at 3 periods', async () => {
    // 1st scan via prefixed code -> normal check-in
    const scan1 = await recordVipassanaScanCheckin({
      eventId: 'ev-vip',
      studentCodeOrId: 'VIPASSANA:B01T01',
      dayKey: 'day1',
      periodKey: 'p1',
      checkInTime: '04:05:00',
    });
    expect(scan1.success).toBe(true);
    expect(scan1.scanCount).toBe(1);
    expect(scan1.isAlreadyCheckedIn).toBe(false);
    expect(scan1.isOverDuplicateLimit).toBe(false);

    // 2nd & 3rd scan on same period -> duplicate flag
    await recordVipassanaScanCheckin({
      eventId: 'ev-vip',
      studentCodeOrId: JSON.stringify({ studentCode: '6701501001' }),
      dayKey: 'day1',
      periodKey: 'p1',
      checkInTime: '04:06:00',
    });
    const scan3 = await recordVipassanaScanCheckin({
      eventId: 'ev-vip',
      studentCodeOrId: '6701501001',
      dayKey: 'day1',
      periodKey: 'p1',
      checkInTime: '04:07:00',
    });
    expect(scan3.scanCount).toBe(3);
    expect(scan3.isOverDuplicateLimit).toBe(true);
    expect(scan3.isExcessiveScan).toBe(false);
    expect(mockRegs[0].remarks).toContain('[สแกนซ้ำ:');

    // 4th scan -> excessive scan flag
    const scan4 = await recordVipassanaScanCheckin({
      eventId: 'ev-vip',
      studentCodeOrId: '6701501001',
      dayKey: 'day1',
      periodKey: 'p1',
      checkInTime: '04:08:00',
    });
    expect(scan4.isExcessiveScan).toBe(true);
    expect(mockRegs[0].remarks).toContain('[ไม่ตั้งใจปฏิบัติ:');

    // Check in p2 & p3 -> total 3 periods present => day 1 added to attendedDays
    await recordVipassanaScanCheckin({ eventId: 'ev-vip', studentCodeOrId: 'reg-1', dayKey: 'day1', periodKey: 'p2' });
    await recordVipassanaScanCheckin({ eventId: 'ev-vip', studentCodeOrId: 'reg-1', dayKey: 'day1', periodKey: 'p3' });
    expect(mockRegs[0].attendedDays).toEqual([1]);

    // Unknown student returns error
    const missing = await recordVipassanaScanCheckin({
      eventId: 'ev-vip',
      studentCodeOrId: 'UNKNOWN-999',
      dayKey: 'day1',
      periodKey: 'p1',
    });
    expect(missing.success).toBe(false);
  });

  it('saves vipassana interview checklist entries', async () => {
    const res = await saveVipassanaInterview({
      eventId: 'ev-vip',
      sessionNumber: 1,
      meditationMasterName: 'พระครูวิปัสสนา',
      entries: [
        {
          registrationId: 'reg-1',
          checklist: { sitting: true, walking: true },
          result: 'PASS',
          remarks: 'กำหนดรู้ได้ดี',
        },
      ],
    });

    expect(res.success).toBe(true);
    expect(res.updatedCount).toBe(1);
    expect(mockRegs[0].vipassanaInterviews?.s1?.result).toBe('PASS');
    expect(mockRegs[0].vipassanaInterviews?.s1?.meditationMasterName).toBe('พระครูวิปัสสนา');
  });
});
