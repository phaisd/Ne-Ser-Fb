import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  batchImportEventRegistrations,
  createEvent,
  deleteEvent,
  getEventRegistrations,
  saveVipassanaAttendance,
  recordVipassanaScanCheckin,
  batchVipassanaOfflineSync,
  batchApproveAndIssueVipassanaCertificates,
  getEvents,
  updateEvent,
  assignSeatsAuto,
  updateParticipantSeat,
  recordSeatCheckin,
  batchImportSeatingFromRows,
} from './eventService';
import * as storageHelper from './storageHelper';

vi.mock('./storageHelper', () => ({
  readLocalJson: vi.fn(() => []),
  writeLocalJson: vi.fn(),
  getSheetsClient: vi.fn(() => null),
}));

vi.mock('./studentService', () => ({
  getStudents: vi.fn(async () => []),
}));

describe('eventService unit tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates an event with defaults and writes local storage', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([]);
    const created = await createEvent({
      title: 'โครงการปฏิบัติธรรม',
      eventType: 'MEDITATION',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      location: 'มจร',
      academicYear: '2569',
      semester: 2,
      maxParticipants: 300,
      status: 'ACTIVE',
      targetDegree: 'ALL',
      targetProgram: 'ALL',
    });

    expect(created.id).toMatch(/^evt-/);
    expect(created.title).toBe('โครงการปฏิบัติธรรม');
    expect(storageHelper.writeLocalJson).toHaveBeenCalledWith(
      'events.json',
      expect.arrayContaining([expect.objectContaining({ id: created.id })])
    );
  });

  it('batch imports grouped registrations while deduplicating existing and intra-batch duplicates', async () => {
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [{ id: 'ev-1', title: 'วิปัสสนา 2569' }];
      }
      if (file === 'event_registrations.json') {
        return [
          {
            id: 'reg-existing',
            eventId: 'ev-1',
            studentCode: 'T321',
            studentName: 'พระมหาสมชาย',
            groupNumber: 3,
            status: 'REGISTERED',
            createdAt: '2026-01-01',
          },
        ];
      }
      return [];
    });

    const result = await batchImportEventRegistrations(
      'ev-1',
      [
        { studentCode: 'T321', studentName: 'พระมหาสมชาย', groupNumber: 3 }, // duplicate in storage
        { studentCode: 'T322', studentName: 'สามเณรธีรภัทร', groupNumber: 3 },
        { studentCode: 'T322', studentName: 'ซ้ำในชุดเดียวกัน', groupNumber: 3 }, // duplicate code in batch
      ],
      'APPEND'
    );

    expect(result.importedCount).toBe(1);
    expect(result.skippedCount).toBe(2);
    expect(result.items[0]).toMatchObject({
      studentCode: 'T322',
      groupNumber: 3,
      groupName: 'กลุ่มที่ 3',
      eventTitle: 'วิปัสสนา 2569',
    });
  });

  it('updates groupSpecificCode by studentCode in UPDATE_BY_STUDENT_CODE mode without duplicates or overwriting same-name different-ID students', async () => {
    const existingStore = [
      {
        id: 'reg-t15m01',
        eventId: 'ev-1',
        studentCode: '6901101021',
        studentName: 'พระศรีวัชรธรรมาจารย์',
        groupNumber: 15,
        groupName: 'กลุ่มที่ 15',
        groupSpecificCode: 'T15M01',
        role: 'พระภิกษุ',
        seatZone: 'โซน A',
        seatNumber: 'A-01',
        dailyAttendance: { day_1: { p1: { status: 'PRESENT' } } },
        status: 'ATTENDED',
        createdAt: '2026-01-01',
      },
      {
        id: 'reg-same-name-phd',
        eventId: 'ev-1',
        studentCode: '6901101032',
        studentName: 'นายจิรชา เถาทอง',
        groupNumber: 15,
        groupName: 'กลุ่มที่ 15',
        groupSpecificCode: 'T15M17',
        degreeLevel: 'ปริญญาเอก',
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
    ];

    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [{ id: 'ev-1', title: 'วิปัสสนา 2569' }];
      }
      if (file === 'event_registrations.json') {
        return existingStore.map((r) => ({ ...r }));
      }
      return [];
    });

    const result = await batchImportEventRegistrations(
      'ev-1',
      [
        {
          studentCode: '6901101021',
          studentName: 'พระศรีวัชรธรรมาจารย์',
          groupNumber: 15,
          groupSpecificCode: 'T15D01',
          role: 'พระภิกษุ',
          vasa: '32',
        },
        {
          studentCode: '\u00A06901101015',
          studentName: 'นางดุษิตา สมบัตินันท์',
          groupNumber: 16,
          groupSpecificCode: 'R1605',
          role: 'คฤหัสถ์หญิง',
        },
        {
          // Same name as reg-same-name-phd, different studentCode (Certificate program)
          studentCode: '6901601006',
          studentName: 'นายจิรชา เถาทอง',
          groupNumber: 18,
          groupSpecificCode: 'C1803',
          degreeLevel: 'หลักสูตรประกาศนียบัตร',
          role: 'คฤหัสถ์ชาย',
        },
      ],
      'UPDATE_BY_STUDENT_CODE'
    );

    expect(result.updatedCount).toBe(1);
    expect(result.importedCount).toBe(2);
    expect(result.skippedCount).toBe(0);

    const writtenCalls = vi.mocked(storageHelper.writeLocalJson).mock.calls;
    const savedRegs = writtenCalls[writtenCalls.length - 1][1] as any[];
    expect(savedRegs).toHaveLength(4);

    // 1. Existing student updated from T15M01 -> T15D01 with seating & attendance intact
    const updatedMonk = savedRegs.find((r) => r.id === 'reg-t15m01');
    expect(updatedMonk).toMatchObject({
      studentCode: '6901101021',
      groupSpecificCode: 'T15D01',
      seatZone: 'โซน A',
      seatNumber: 'A-01',
      status: 'ATTENDED',
      vasa: '32',
    });
    expect(updatedMonk.dailyAttendance).toEqual({ day_1: { p1: { status: 'PRESENT' } } });

    // 2. Non-breaking space stripped from studentCode
    const cleanedStudent = savedRegs.find((r) => r.groupSpecificCode === 'R1605');
    expect(cleanedStudent?.studentCode).toBe('6901101015');

    // 3. Same-name students with different studentCode both kept intact
    const phdStudent = savedRegs.find((r) => r.studentCode === '6901101032');
    const certStudent = savedRegs.find((r) => r.studentCode === '6901601006');
    expect(phdStudent?.groupSpecificCode).toBe('T15M17');
    expect(certStudent?.groupSpecificCode).toBe('C1803');
  });

  it('saves Vipassana 4-period daily attendance records for existing registrations', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([
      {
        id: 'reg-1',
        eventId: 'ev-1',
        studentCode: 'T321',
        studentName: 'พระสมชาย',
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
    ]);

    await saveVipassanaAttendance('ev-1', 'day_1', [
      {
        registrationId: 'reg-1',
        p1: { status: 'PRESENT' },
        p2: { status: 'PRESENT' },
        p3: { status: 'LATE' },
        p4: { status: 'PRESENT' },
        remark: 'ตรงเวลา',
      },
    ]);

    expect(storageHelper.writeLocalJson).toHaveBeenCalledWith(
      'event_registrations.json',
      expect.arrayContaining([
        expect.objectContaining({
          id: 'reg-1',
          status: 'REGISTERED',
          remarks: 'ตรงเวลา',
          dailyAttendance: expect.objectContaining({
            day_1: expect.objectContaining({
              p3: expect.objectContaining({ status: 'LATE' }),
            }),
          }),
        }),
      ])
    );

    const regs = await getEventRegistrations('ev-1');
    expect(regs).toHaveLength(1);
  });

  it('records realtime Vipassana scan check-in by student code or badge QR payload', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([
      {
        id: 'reg-vip-1',
        eventId: 'ev-vipassana',
        studentCode: '6501501071',
        studentName: 'พระสมบัติ มหาปญฺโญ',
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
    ]);

    const res = await recordVipassanaScanCheckin({
      eventId: 'ev-vipassana',
      studentCodeOrId: 'VIPASSANA:6501501071',
      dayKey: 'day_1',
      periodKey: 'p1',
      status: 'PRESENT',
      checkInTime: '04:12:30',
      recordedBy: 'MONK_COORDINATOR',
    });

    expect(res.success).toBe(true);
    expect(res.isAlreadyCheckedIn).toBe(false);
    expect(res.registration?.status).toBe('ATTENDED');
    expect(res.registration?.dailyAttendance?.day_1?.p1).toMatchObject({
      status: 'PRESENT',
      checkInTime: '04:12:30',
      recordedBy: 'MONK_COORDINATOR',
    });
    expect(storageHelper.writeLocalJson).toHaveBeenCalled();
  });

  it('batch syncs offline check-in scans into daily attendance', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([
      {
        id: 'reg-offline-1',
        eventId: 'ev-vipassana',
        studentCode: 'T101',
        studentName: 'พระมหาสมชาย',
        status: 'REGISTERED',
        createdAt: '2026-01-01',
      },
    ]);

    const result = await batchVipassanaOfflineSync('ev-vipassana', [
      {
        studentCodeOrId: 'T101',
        dayKey: 'day_1',
        periodKey: 'p1',
        status: 'PRESENT',
        checkInTime: '04:15:00',
      },
    ]);

    expect(result.success).toBe(true);
    expect(result.syncedCount).toBe(1);
    expect(storageHelper.writeLocalJson).toHaveBeenCalled();
  });

  it('batch approves registrations and automatically issues digital certificates', async () => {
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [{ id: 'ev-vipassana', title: 'วิปัสสนากัมมัฏฐาน 2569', academicYear: '2569' }];
      }
      if (file === 'event_registrations.json') {
        return [
          {
            id: 'reg-pass-1',
            eventId: 'ev-vipassana',
            studentCode: '6701501011',
            studentName: 'พระมหาสมชาย กิตฺติโสภโณ',
            status: 'REGISTERED',
            createdAt: '2026-01-01',
          },
        ];
      }
      if (file === 'certificate_requests.json') {
        return [];
      }
      return [];
    });

    const result = await batchApproveAndIssueVipassanaCertificates({
      eventId: 'ev-vipassana',
      registrationIds: ['reg-pass-1'],
      docNoPrefix: '8002',
      issueDateTh: '22 ธันวาคม 2568',
    });

    expect(result.success).toBe(true);
    expect(result.issuedCount).toBe(1);
    expect(storageHelper.writeLocalJson).toHaveBeenCalledWith(
      'certificate_requests.json',
      expect.arrayContaining([
        expect.objectContaining({
          studentCode: '6701501011',
          docNo: expect.stringContaining('มจร 8002/ว.วป-2569-'),
          status: 'APPROVED',
        }),
      ])
    );
  });

  it('deletes an event, cascade cleans its registrations, and syncs with Google Sheets', async () => {
    const mockDeleteRows = vi.fn(async () => 1);
    const mockGetValues = vi.fn(async (range: string) => {
      if (range === 'Events!A2:A') {
        return [['ev-to-delete'], ['ev-stay']];
      }
      if (range === 'EventRegistrations!A2:B') {
        return [['reg-1', 'ev-to-delete'], ['reg-2', 'ev-stay']];
      }
      return [];
    });

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue({
      deleteRows: mockDeleteRows,
      getValues: mockGetValues,
    } as any);

    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [{ id: 'ev-to-delete', title: 'ลบทิ้ง' }, { id: 'ev-stay', title: 'ยังอยู่' }];
      }
      if (file === 'event_registrations.json') {
        return [
          { id: 'r1', eventId: 'ev-to-delete', studentCode: '6701' },
          { id: 'r2', eventId: 'ev-stay', studentCode: '6702' },
        ];
      }
      return [];
    });

    const deleted = await deleteEvent('ev-to-delete');
    expect(deleted).toBe(true);

    expect(storageHelper.writeLocalJson).toHaveBeenCalledWith(
      'events.json',
      [{ id: 'ev-stay', title: 'ยังอยู่' }]
    );
    expect(storageHelper.writeLocalJson).toHaveBeenCalledWith(
      'event_registrations.json',
      [{ id: 'r2', eventId: 'ev-stay', studentCode: '6702' }]
    );

    expect(mockDeleteRows).toHaveBeenCalledWith('Events', [1]);
    expect(mockDeleteRows).toHaveBeenCalledWith('EventRegistrations', [1]);
  });

  it('merges meditationConfig.groupAssignments seamlessly between Google Sheets and local storage without data loss', async () => {
    const mockGetValues = vi.fn(async () => [
      [
        'evt-100',
        'โครงการปฏิบัติวิปัสสนา 2569',
        'MEDITATION',
        '2026-11-12',
        '2026-11-21',
        '04:00 - 21:00 น.',
        'ศาลายา',
        '2569',
        '1',
        '150',
        'ACTIVE',
        'ALL',
        'ALL',
        'คณะพุทธศาสตร์',
        'TRUE',
        JSON.stringify({
          groupAssignments: {
            '1': { groupNumber: 1, advisors: ['พระอาจารย์สมคิด'], vipassanaMasters: ['พระอาจารย์สุพจน์'] },
          },
        }),
      ],
    ]);

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue({
      getValues: mockGetValues,
      appendValues: vi.fn(),
    } as any);

    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [
          {
            id: 'evt-100',
            title: 'โครงการปฏิบัติวิปัสสนา 2569',
            meditationConfig: {
              groupAssignments: {
                '2': { groupNumber: 2, advisors: ['พระมหาดำรง'], vipassanaMasters: [] },
              },
            },
          },
        ];
      }
      return [];
    });

    const events = await getEvents();
    expect(events.length).toBe(1);
    const ev = events[0];
    expect(ev.meditationConfig?.groupAssignments?.['1']?.advisors).toContain('พระอาจารย์สมคิด');
    expect(ev.meditationConfig?.groupAssignments?.['2']?.advisors).toContain('พระมหาดำรง');
  });

  it('syncs auto-assigned seats, manual seat swaps, and QR seat check-ins to Google Sheets column U via batchUpdateValues', async () => {
    const mockBatchUpdateValues = vi.fn(async (_data: Array<{ range: string; values: any[][] }>) => ({}));
    const mockGetValues = vi.fn(async (range: string) => {
      if (range.startsWith('EventRegistrations!A2:C')) {
        return [
          ['reg-s1', 'ev-seat', '6801401003'],
          ['reg-s2', 'ev-seat', '6701501004'],
        ];
      }
      if (range.startsWith('EventRegistrations!')) {
        return [
          [
            'reg-s1', 'ev-seat', '6801401003', 'พระวิชัย วิชโย', 'REGISTERED', 'พระภิกษุ',
            'บาลี', '4', '', 'กลุ่มที่ 1', '2026-11-29', '1', 'B01T01', 'ปริญญาตรี', 'THAI',
            '', '', '{}', '{}', '[]', JSON.stringify({ vasa: '41' }),
          ],
          [
            'reg-s2', 'ev-seat', '6701501004', 'พระมหากุศล กุสลจิตโต', 'REGISTERED', 'พระภิกษุ',
            'ศาสนา', '3', '', 'กลุ่มที่ 1', '2026-11-29', '1', 'B01T02', 'ปริญญาตรี', 'THAI',
            '', '', '{}', '{}', '[]', JSON.stringify({ vasa: '15' }),
          ],
        ];
      }
      if (range.startsWith('Events!')) {
        return [];
      }
      return [];
    });

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue({
      getValues: mockGetValues,
      batchUpdateValues: mockBatchUpdateValues,
      updateValues: vi.fn(),
      appendValues: vi.fn(),
    } as any);

    const storedEvents = [
      {
        id: 'ev-seat',
        title: 'โครงการปฏิบัติวิปัสสนา 2569',
        seatingConfig: {
          enabled: true,
          layoutType: 'GRID',
          zones: [{ id: 'z1', name: 'โซน 1', color: 'amber', rows: 2, cols: 2, prefix: '' }],
          disabledSeats: [],
        },
      },
    ];
    let storedRegs: any[] = [];
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') return storedEvents;
      if (file === 'event_registrations.json') return storedRegs;
      return [];
    });
    vi.mocked(storageHelper.writeLocalJson).mockImplementation((file, data: any) => {
      if (file === 'event_registrations.json') storedRegs = data;
    });

    // 1. Auto-assign seats -> must sync via batchUpdateValues with seatNumber & seatZone in col U
    const autoRes = await assignSeatsAuto('ev-seat', { sortBy: 'VASSA', clearExisting: true });
    expect(autoRes.assignedCount).toBe(2);
    expect(mockBatchUpdateValues).toHaveBeenCalledTimes(1);
    const autoBatchArg = mockBatchUpdateValues.mock.calls[0][0] as Array<{ range: string; values: any[][] }>;
    expect(autoBatchArg).toHaveLength(2);
    expect(autoBatchArg[0].range).toBe('EventRegistrations!E2:U2');
    const colUMeta1 = JSON.parse(autoBatchArg[0].values[0][16]);
    expect(colUMeta1).toMatchObject({ seatNumber: 'A-01', seatZone: 'โซน 1', vasa: '41' });

    // 2. Manual seat swap -> must sync BOTH swapped registrations via batchUpdateValues
    mockBatchUpdateValues.mockClear();
    await updateParticipantSeat('reg-s1', 'A-02', 'โซน 1');
    expect(mockBatchUpdateValues).toHaveBeenCalledTimes(1);
    const swapBatchArg = mockBatchUpdateValues.mock.calls[0][0] as Array<{ range: string; values: any[][] }>;
    expect(swapBatchArg).toHaveLength(2);

    // 3. QR seat check-in -> must sync seatCheckinAt & seatCheckinBy in col U
    mockBatchUpdateValues.mockClear();
    const checkinRes = await recordSeatCheckin({
      eventId: 'ev-seat',
      studentCodeOrId: 'B01T01',
      recordedBy: 'พระวิปัสสนาจารย์',
    });
    expect(checkinRes.success).toBe(true);
    expect(mockBatchUpdateValues).toHaveBeenCalledTimes(1);
    const checkinBatchArg = mockBatchUpdateValues.mock.calls[0][0] as Array<{ range: string; values: any[][] }>;
    const colUCheckin = JSON.parse(checkinBatchArg[0].values[0][16]);
    expect(colUCheckin.seatCheckinAt).toBeTruthy();
    expect(colUCheckin.seatCheckinBy).toBe('พระวิปัสสนาจารย์');
  });

  it('supports partial seating import (resetExistingSeats=false) without wiping other seats and prevents seat collisions', async () => {
    const mockBatchUpdateValues = vi.fn(async (_data: Array<{ range: string; values: any[][] }>) => ({}));
    const mockGetValues = vi.fn(async (range: string) => {
      if (range.startsWith('EventRegistrations!A2:C')) {
        return [
          ['reg-p1', 'ev-part', '6801401001'],
          ['reg-p2', 'ev-part', '6801401002'],
          ['reg-p3', 'ev-part', '6801401003'],
        ];
      }
      if (range.startsWith('EventRegistrations!')) {
        return [
          [
            'reg-p1', 'ev-part', '6801401001', 'พระ ก', 'REGISTERED', 'พระภิกษุ',
            'บาลี', '4', '', 'กลุ่มที่ 1', '2026-11-29', '1', 'B01T01', 'ปริญญาตรี', 'THAI',
            '', '', '{}', '{}', '[]', JSON.stringify({ seatNumber: 'A-01', seatZone: 'โซน 1' }),
          ],
          [
            'reg-p2', 'ev-part', '6801401002', 'พระ ข', 'REGISTERED', 'พระภิกษุ',
            'บาลี', '4', '', 'กลุ่มที่ 1', '2026-11-29', '1', 'B01T02', 'ปริญญาตรี', 'THAI',
            '', '', '{}', '{}', '[]', JSON.stringify({ seatNumber: 'A-02', seatZone: 'โซน 1' }),
          ],
          [
            'reg-p3', 'ev-part', '6801401003', 'พระ ค', 'REGISTERED', 'พระภิกษุ',
            'บาลี', '4', '', 'กลุ่มที่ 2', '2026-11-29', '2', 'B02T01', 'ปริญญาตรี', 'THAI',
            '', '', '{}', '{}', '[]', JSON.stringify({ seatNumber: 'A-03', seatZone: 'โซน 1' }),
          ],
        ];
      }
      return [];
    });

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue({
      getValues: mockGetValues,
      batchUpdateValues: mockBatchUpdateValues,
      updateValues: vi.fn(),
      appendValues: vi.fn(),
    } as any);

    let savedRegs: any[] = [];
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') return [{ id: 'ev-part', title: 'วิปัสสนา 2569' }];
      if (file === 'event_registrations.json') return savedRegs;
      return [];
    });
    vi.mocked(storageHelper.writeLocalJson).mockImplementation((file, data: any) => {
      if (file === 'event_registrations.json') savedRegs = data;
    });

    // Move only B01T01 onto A-02 (which was occupied by B01T02); B02T01 on A-03 is NOT in the file
    const res = await batchImportSeatingFromRows(
      'ev-part',
      [{ studentCode: 'B01T01', seatNumber: 'A-02', seatZone: 'โซน 1' }],
      { resetExistingSeats: false }
    );

    expect(res.matchedCount).toBe(1);
    const p1 = savedRegs.find((r) => r.id === 'reg-p1');
    const p2 = savedRegs.find((r) => r.id === 'reg-p2');
    const p3 = savedRegs.find((r) => r.id === 'reg-p3');

    // B01T01 moved to A-02
    expect(p1.seatNumber).toBe('A-02');
    // B01T02 displaced cleanly (no duplicate A-02!)
    expect(p2.seatNumber).toBeUndefined();
    // B02T01 untouched on A-03
    expect(p3.seatNumber).toBe('A-03');

    // Only the 2 changed rows (p1 + displaced p2) synced to Google Sheets!
    expect(mockBatchUpdateValues).toHaveBeenCalledTimes(1);
    const batchPayload = mockBatchUpdateValues.mock.calls[0][0];
    expect(batchPayload).toHaveLength(2);
  });

  it('updateEvent preserves live Google Sheets 3-zone seatingConfig when local events.json has stale 2-zone config', async () => {
    const live3ZoneConfig = {
      enabled: true,
      layoutType: 'GRID',
      zones: [
        { id: 'zone-a', name: 'โซน A', color: 'amber', rows: 19, cols: 13, prefix: 'V' },
        { id: 'zone-b', name: 'โซน B D500', color: 'blue', rows: 13, cols: 7, prefix: 'M' },
        { id: 'zone-c', name: 'โซน C D517', color: 'rose', rows: 15, cols: 8, prefix: 'D' },
      ],
      disabledSeats: ['VA-08', 'DA-04'],
    };

    const mockUpdateValues = vi.fn(async () => ({}));
    const mockGetValues = vi.fn(async (range: string) => {
      if (range.startsWith('Events!')) {
        return [[
          'ev-live', 'วิปัสสนา 2569', 'MEDITATION', '2026-12-01', '2026-12-10',
          '08:30 - 16:30', 'มจร', '2569', '2', '350', 'ACTIVE', 'ALL', 'ALL', 'ผู้ประสานงาน', 'TRUE',
          JSON.stringify({ seatingConfig: live3ZoneConfig }),
          JSON.stringify(live3ZoneConfig),
        ]];
      }
      return [];
    });

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue({
      getValues: mockGetValues,
      updateValues: mockUpdateValues,
      appendValues: vi.fn(),
    } as any);

    // Local bundled events.json is STALE (only 1 old zone)
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [{
          id: 'ev-live',
          title: 'วิปัสสนา 2569',
          seatingConfig: {
            enabled: true,
            zones: [{ id: 'zone-a', name: 'OLD ZONE', color: 'amber', rows: 5, cols: 5, prefix: '' }],
          },
        }];
      }
      return [];
    });

    const updated = await updateEvent('ev-live', { title: 'วิปัสสนา 2569 (อัปเดต)' });

    expect(updated?.title).toBe('วิปัสสนา 2569 (อัปเดต)');
    expect(updated?.seatingConfig?.zones).toHaveLength(3);
    expect(updated?.seatingConfig?.zones[2].prefix).toBe('D');
    expect(mockUpdateValues).toHaveBeenCalledTimes(1);
    const writtenRow = (mockUpdateValues.mock.calls[0] as any)[1][0];
    const writtenSeating = JSON.parse(writtenRow[16]);
    expect(writtenSeating.zones).toHaveLength(3);
  });

  it('persists activityHours > 72 (e.g. 170 hours for 10-day retreat) to Google Sheets and reads it back over stale local JSON', async () => {
    let savedSheetRow: string[] = [
      'ev-170', 'วิปัสสนา 10 วัน', 'MEDITATION', '2026-12-01', '2026-12-10',
      '04:00 - 21:00', 'มจร', '2569', '2', '350', 'ACTIVE', 'ALL', 'ALL', 'ผู้รับผิดชอบ', 'TRUE',
      '{}', '{}',
    ];

    const mockUpdateValues = vi.fn(async (_range: string, values: string[][]) => {
      savedSheetRow = values[0];
      return {};
    });
    const mockGetValues = vi.fn(async (range: string) => {
      if (range.startsWith('Events!')) return [savedSheetRow];
      return [];
    });

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue({
      getValues: mockGetValues,
      updateValues: mockUpdateValues,
      appendValues: vi.fn(),
    } as any);

    // Local bundled events.json still has old activityHours: 72
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file) => {
      if (file === 'events.json') {
        return [{ id: 'ev-170', title: 'วิปัสสนา 10 วัน', activityHours: 72 }];
      }
      return [];
    });

    const updated = await updateEvent('ev-170', { activityHours: 170 });
    expect(updated?.activityHours).toBe(170);

    const reloaded = await getEvents();
    expect(reloaded[0].activityHours).toBe(170);
  });
});
