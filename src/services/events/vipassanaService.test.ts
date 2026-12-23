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
  saveSpecialSessionAttendance,
  saveVipassanaRemarks,
  recordSpecialSessionScanCheckin,
  batchVipassanaOfflineSync,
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

  it('keeps session 1, 2, and 3 interview results completely separate and skips untouched PENDING rows', async () => {
    mockRegs.push(
      {
        id: 'reg-2',
        eventId: 'ev-vip',
        studentCode: '6701501002',
        studentName: 'พระสมศักดิ์ ธมฺมธโร',
        groupSpecificCode: 'B01T02',
        status: 'REGISTERED',
        createdAt: '2026-11-01',
      },
      {
        id: 'reg-3',
        eventId: 'ev-vip',
        studentCode: '6701501003',
        studentName: 'พระอานนท์ อานนฺโท',
        groupSpecificCode: 'B01T03',
        status: 'REGISTERED',
        createdAt: '2026-11-01',
      }
    );

    // Session 1: reg-1 PASS, reg-2 NOT_PASS, reg-3 NOT_PASS
    await saveVipassanaInterview({
      eventId: 'ev-vip',
      sessionNumber: 1,
      sessionDate: '2026-12-10',
      meditationMasterName: 'พระครู ก',
      entries: [
        { registrationId: 'reg-1', checklist: { sitting: true }, result: 'PASS', remarks: 'รอบ 1 ผ่าน' },
        { registrationId: 'reg-2', checklist: { sitting: false }, result: 'NOT_PASS', remarks: 'รอบ 1 ไม่ผ่าน' },
        { registrationId: 'reg-3', checklist: { sitting: false }, result: 'NOT_PASS', remarks: 'รอบ 1 ไม่ผ่าน' },
      ],
    });

    // Session 2: reg-1 NOT_PASS, reg-2 PASS, reg-3 untouched PENDING
    const resS2 = await saveVipassanaInterview({
      eventId: 'ev-vip',
      sessionNumber: 2,
      sessionDate: '2026-12-15',
      meditationMasterName: 'พระครู ข',
      entries: [
        { registrationId: 'reg-1', checklist: { walking: false }, result: 'NOT_PASS', remarks: 'รอบ 2 ไม่ผ่าน' },
        { registrationId: 'reg-2', checklist: { walking: true }, result: 'PASS', remarks: 'รอบ 2 ผ่าน' },
        { registrationId: 'reg-3', checklist: {}, result: 'PENDING', remarks: '' },
      ],
    });

    expect(resS2.success).toBe(true);
    // Only reg-1 and reg-2 were modified in Session 2; untouched PENDING reg-3 must not get a blank s2 stub
    expect(resS2.updatedCount).toBe(2);

    // Session 1 remains completely intact
    expect(mockRegs[0].vipassanaInterviews?.s1?.result).toBe('PASS');
    expect(mockRegs[0].vipassanaInterviews?.s1?.remarks).toBe('รอบ 1 ผ่าน');
    expect(mockRegs[1].vipassanaInterviews?.s1?.result).toBe('NOT_PASS');
    expect(mockRegs[2].vipassanaInterviews?.s1?.result).toBe('NOT_PASS');

    // Session 2 has its own independent results
    expect(mockRegs[0].vipassanaInterviews?.s2?.result).toBe('NOT_PASS');
    expect(mockRegs[0].vipassanaInterviews?.s2?.remarks).toBe('รอบ 2 ไม่ผ่าน');
    expect(mockRegs[1].vipassanaInterviews?.s2?.result).toBe('PASS');
    expect(mockRegs[2].vipassanaInterviews?.s2).toBeUndefined();

    // Pass rule: pass at least 1 session => passedMeditation = true
    expect(mockRegs[0].passedMeditation).toBe(true);
    expect(mockRegs[1].passedMeditation).toBe(true);
    expect(mockRegs[2].passedMeditation).toBe(false);
  });

  it('saves and scans special sessions (opening/badge/executive lecture) without disturbing existing attendance or seating data', async () => {
    mockRegs[0].seatNumber = 'MA-01';
    mockRegs[0].vasa = '12';
    mockRegs[0].dailyAttendance = {
      day_1: { p1: { status: 'PRESENT', checkInTime: '04:15:00' } },
    };

    const batchRes = await saveSpecialSessionAttendance({
      eventId: 'ev-vip',
      sessionId: 'opening_day1',
      recordedBy: 'เจ้าหน้าที่โต๊ะลงทะเบียน',
      records: [
        {
          registrationId: 'reg-1',
          badgeReceived: true,
          checkedIn: true,
          remark: 'รับป้ายคล้องคอครบ',
        },
      ],
    });

    expect(batchRes.success).toBe(true);
    expect(batchRes.updatedCount).toBe(1);
    expect(mockRegs[0].specialSessions?.opening_day1?.badgeReceived).toBe(true);
    expect(mockRegs[0].specialSessions?.opening_day1?.checkedIn).toBe(true);
    expect(mockRegs[0].specialSessions?.opening_day1?.remark).toBe('รับป้ายคล้องคอครบ');

    // Existing daily attendance & seat data must remain completely intact
    expect(mockRegs[0].dailyAttendance?.day_1?.p1?.status).toBe('PRESENT');
    expect(mockRegs[0].seatNumber).toBe('MA-01');
    expect(mockRegs[0].vasa).toBe('12');

    // Scan into a separate executive special lecture session
    const scan1 = await recordSpecialSessionScanCheckin({
      eventId: 'ev-vip',
      sessionId: 'lecture-exec-1',
      studentCodeOrId: 'VIPASSANA:B01T01',
      mode: 'CHECKIN',
      checkInTime: '13:35:00',
      recordedBy: 'อ.ผู้ดูแล',
    });
    expect(scan1.success).toBe(true);
    expect(scan1.isAlreadyCheckedIn).toBe(false);
    expect(mockRegs[0].specialSessions?.['lecture-exec-1']?.checkedIn).toBe(true);
    expect(mockRegs[0].specialSessions?.['lecture-exec-1']?.checkedInAt).toBe('13:35:00');
    // Previous opening session record must still be intact
    expect(mockRegs[0].specialSessions?.opening_day1?.badgeReceived).toBe(true);

    // Scanning again detects duplicate cleanly
    const scan2 = await recordSpecialSessionScanCheckin({
      eventId: 'ev-vip',
      sessionId: 'lecture-exec-1',
      studentCodeOrId: '6701501001',
      mode: 'CHECKIN',
      checkInTime: '13:36:00',
    });
    expect(scan2.success).toBe(true);
    expect(scan2.isAlreadyCheckedIn).toBe(true);
    expect(scan2.firstCheckInTime).toBe('13:35:00');
  });

  it('batches mixed 4-period (including SICK) and special session offline scans cleanly without clobbering concurrent writes', async () => {
    // Run concurrent scans across p1 & p2 to verify write lock prevents lost updates
    await Promise.all([
      recordVipassanaScanCheckin({
        eventId: 'ev-vip',
        studentCodeOrId: 'B01T01',
        dayKey: 'day_2',
        periodKey: 'p1',
        status: 'PRESENT',
        checkInTime: '04:10:00',
      }),
      recordVipassanaScanCheckin({
        eventId: 'ev-vip',
        studentCodeOrId: 'B01T01',
        dayKey: 'day_2',
        periodKey: 'p2',
        status: 'LATE',
        checkInTime: '08:25:00',
      }),
    ]);

    expect(mockRegs[0].dailyAttendance?.day_2?.p1?.status).toBe('PRESENT');
    expect(mockRegs[0].dailyAttendance?.day_2?.p2?.status).toBe('LATE');

    // Batch offline sync with SICK status + SPECIAL_SESSION item
    const syncRes = await batchVipassanaOfflineSync(
      'ev-vip',
      [
        {
          kind: 'MEDITATION_4P',
          studentCodeOrId: 'B01T01',
          dayKey: 'day_2',
          periodKey: 'p3',
          status: 'SICK',
          checkInTime: '13:05:00',
        },
        {
          kind: 'SPECIAL_SESSION',
          studentCodeOrId: '6701501001',
          sessionId: 'opening_day1',
          specialMode: 'BOTH',
          checkInTime: '08:45:00',
        },
      ],
      'อ.ผู้ดูแล'
    );

    expect(syncRes.success).toBe(true);
    expect(syncRes.syncedCount).toBe(2);
    expect(mockRegs[0].dailyAttendance?.day_2?.p1?.status).toBe('PRESENT');
    expect(mockRegs[0].dailyAttendance?.day_2?.p2?.status).toBe('LATE');
    expect(mockRegs[0].dailyAttendance?.day_2?.p3?.status).toBe('SICK');
    expect(mockRegs[0].specialSessions?.opening_day1?.checkedIn).toBe(true);
    expect(mockRegs[0].specialSessions?.opening_day1?.badgeReceived).toBe(true);
  });

  it('batch-saves editable remarks without modifying existing dailyAttendance or seat data', async () => {
    mockRegs[0].seatNumber = 'A-01';
    mockRegs[0].dailyAttendance = {
      day_1: { p1: { status: 'PRESENT', checkInTime: '04:05:00' } },
    };

    const res = await saveVipassanaRemarks('ev-vip', [
      { registrationId: 'reg-1', remarks: 'ลาป่วยช่วงบ่าย ยื่นใบรับรองแพทย์แล้ว' },
    ]);

    expect(res.success).toBe(true);
    expect(res.updatedCount).toBe(1);
    expect(mockRegs[0].remarks).toBe('ลาป่วยช่วงบ่าย ยื่นใบรับรองแพทย์แล้ว');
    expect(mockRegs[0].seatNumber).toBe('A-01');
    expect(mockRegs[0].dailyAttendance?.day_1?.p1?.status).toBe('PRESENT');

    // Re-saving identical remark is a no-op
    const resNoop = await saveVipassanaRemarks('ev-vip', [
      { registrationId: 'reg-1', remarks: 'ลาป่วยช่วงบ่าย ยื่นใบรับรองแพทย์แล้ว' },
    ]);
    expect(resNoop.success).toBe(true);
    expect(resNoop.updatedCount).toBe(0);
  });
});
