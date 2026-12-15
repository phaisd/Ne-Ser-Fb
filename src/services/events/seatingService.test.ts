import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventRegistration, StudentEvent } from '@/types/event';

let mockEvents: StudentEvent[] = [];
let mockRegs: EventRegistration[] = [];

vi.mock('../storageHelper', () => ({
  readLocalJson: vi.fn((_file: string, fallback: unknown) => structuredClone(fallback)),
  writeLocalJson: vi.fn((file: string, data: unknown) => {
    if (file === 'event_registrations.json') {
      mockRegs = structuredClone(data as EventRegistration[]);
    }
  }),
  getSheetsClient: vi.fn(() => null),
}));

vi.mock('./eventCoreService', () => ({
  getEvents: vi.fn(async () => structuredClone(mockEvents)),
  updateEvent: vi.fn(async (id: string, updates: Partial<StudentEvent>) => {
    const idx = mockEvents.findIndex((e) => e.id === id);
    if (idx === -1) return null;
    mockEvents[idx] = { ...mockEvents[idx], ...updates };
    return structuredClone(mockEvents[idx]);
  }),
}));

vi.mock('./eventRegistrationService', () => ({
  getEventRegistrations: vi.fn(async (eventId?: string) =>
    structuredClone(eventId ? mockRegs.filter((r) => r.eventId === eventId) : mockRegs)
  ),
}));

vi.mock('./vipassanaService', () => ({
  loadAndHydrateRegistrations: vi.fn(async () => structuredClone(mockRegs)),
  syncUpdatedRegistrationsToSheets: vi.fn(async () => {}),
}));

import {
  saveEventSeatingConfig,
  assignSeatsAuto,
  updateParticipantSeat,
  clearEventSeats,
  getPublicSeatingData,
  recordSeatCheckin,
  recordDailySeatInspection,
} from './seatingService';

describe('seatingService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEvents = [
      {
        id: 'ev-1',
        title: 'โครงการปฏิบัติวิปัสสนา',
        seatingConfig: {
          enabled: true,
          layoutType: 'GRID',
          zones: [
            { id: 'z1', name: 'โซน A', color: 'amber', rows: 1, cols: 3, prefix: 'A' },
          ],
          disabledSeats: ['A-02'],
        },
      },
    ];
    mockRegs = [
      {
        id: 'r-lay',
        eventId: 'ev-1',
        studentCode: '6701003',
        studentName: 'นางสาวสมหญิง ใจดี',
        role: 'ฆราวาสหญิง',
        status: 'REGISTERED',
        createdAt: '2026-11-01',
      },
      {
        id: 'r-monk-junior',
        eventId: 'ev-1',
        studentCode: '6701002',
        studentName: 'พระสมชาย สุจิตโต',
        role: 'พระภิกษุ',
        vasa: '5',
        status: 'REGISTERED',
        createdAt: '2026-11-01',
      },
      {
        id: 'r-monk-senior',
        eventId: 'ev-1',
        studentCode: '6701001',
        studentName: 'พระมหาวิชัย วิชโย',
        role: 'พระภิกษุ',
        vasa: '20',
        status: 'REGISTERED',
        createdAt: '2026-11-01',
      },
    ];
  });

  it('saves seating config with enabled default and updatedAt timestamp', async () => {
    const updated = await saveEventSeatingConfig('ev-1', {
      enabled: true,
      layoutType: 'GRID',
      zones: [{ id: 'z1', name: 'โซน A', color: 'amber', rows: 2, cols: 2, prefix: 'A' }],
    });

    expect(updated?.seatingConfig?.updatedAt).toBeTruthy();
    await expect(saveEventSeatingConfig('', { enabled: true, zones: [] })).rejects.toThrow('eventId');
  });

  it('auto-assigns seats skipping disabled aisles and ordering monks by vassa descending', async () => {
    // Zone has 3 cols, A-02 disabled -> 2 active seats: A-01, A-03
    const result = await assignSeatsAuto('ev-1', { sortBy: 'VASSA' });

    expect(result).toEqual({
      assignedCount: 2,
      unassignedCount: 1,
      totalParticipants: 3,
    });

    const senior = mockRegs.find((r) => r.id === 'r-monk-senior');
    const junior = mockRegs.find((r) => r.id === 'r-monk-junior');
    const lay = mockRegs.find((r) => r.id === 'r-lay');

    expect(senior?.seatNumber).toBe('A-01');
    expect(junior?.seatNumber).toBe('A-03');
    expect(lay?.seatNumber).toBeUndefined();
  });

  it('swaps seats cleanly when assigning an already-occupied seat and supports clearing', async () => {
    await assignSeatsAuto('ev-1', { sortBy: 'VASSA' });

    // Swap junior (A-03) into senior's seat (A-01)
    const moved = await updateParticipantSeat('r-monk-junior', 'A-01', 'โซน A');
    expect(moved?.seatNumber).toBe('A-01');
    expect(mockRegs.find((r) => r.id === 'r-monk-senior')?.seatNumber).toBe('A-03');

    // Unassign single participant
    const unassigned = await updateParticipantSeat('r-monk-junior', null);
    expect(unassigned?.seatNumber).toBeUndefined();

    // Clear all seats for event
    const cleared = await clearEventSeats('ev-1');
    expect(cleared).toBeGreaterThanOrEqual(1);
    expect(mockRegs.every((r) => !r.seatNumber)).toBe(true);
  });

  it('getPublicSeatingData resolves the current zone display name from seatingConfig for matched student', async () => {
    mockEvents[0].seatingConfig = {
      enabled: true,
      layoutType: 'GRID',
      zones: [
        { id: 'zone-c', name: 'โซน C (ปฏิบัติ&ทำวัตร บัณฑิตศึกษา D517)', color: 'rose', rows: 15, cols: 8, prefix: 'D' },
      ],
      disabledSeats: [],
    };
    mockRegs[0].seatNumber = 'DH-01';
    mockRegs[0].seatZone = 'โซน 3'; // outdated legacy label

    const res = await getPublicSeatingData('ev-1', '6701003');
    expect(res.matchedParticipant?.seatNumber).toBe('DH-01');
    expect(res.matchedParticipant?.seatZone).toBe('โซน C (ปฏิบัติ&ทำวัตร บัณฑิตศึกษา D517)');
    expect(res.matchedParticipant?.seatZoneId).toBe('zone-c');
  });

  it('getPublicSeatingData finds participant by seatNumber (VC-04, vc-4, VC04) and returns empty seat info when unoccupied', async () => {
    mockEvents[0].seatingConfig = {
      enabled: true,
      layoutType: 'GRID',
      zones: [
        { id: 'zone-a', name: 'โซน A (ปฏิบัติ&ทำวัตร ปริญญาตรี)', color: 'amber', rows: 5, cols: 6, prefix: 'V' },
      ],
      disabledSeats: ['VA-05'],
    };
    mockRegs[0].seatNumber = 'VC-04';
    mockRegs[0].seatZone = 'โซน 1';

    for (const q of ['VC-04', 'vc-4', 'VC04']) {
      const res = await getPublicSeatingData('ev-1', q);
      expect(res.matchedParticipant?.studentCode).toBe('6701003');
      expect(res.matchedParticipant?.seatNumber).toBe('VC-04');
      expect(res.matchedParticipant?.seatZoneId).toBe('zone-a');
      expect(res.matchedEmptySeat).toBeNull();
    }

    const emptyRes = await getPublicSeatingData('ev-1', 'VA-02');
    expect(emptyRes.matchedParticipant).toBeNull();
    expect(emptyRes.matchedEmptySeat).toEqual({
      seatNumber: 'VA-02',
      zoneId: 'zone-a',
      zoneName: 'โซน A (ปฏิบัติ&ทำวัตร ปริญญาตรี)',
      isDisabled: false,
    });

    const aisleRes = await getPublicSeatingData('ev-1', 'VA-05');
    expect(aisleRes.matchedEmptySeat?.isDisabled).toBe(true);
  });

  it('recordSeatCheckin parses prefixed, JSON, and URL QR codes and detects duplicate check-in', async () => {
    mockRegs[0].groupSpecificCode = 'B01T01';
    mockRegs[0].seatNumber = 'MA-01';

    const first = await recordSeatCheckin({
      eventId: 'ev-1',
      studentCodeOrId: 'VIPASSANA:B01T01',
      recordedBy: 'Staff A',
    });
    expect(first.success).toBe(true);
    expect(first.isAlreadyCheckedIn).toBe(false);
    expect(first.registration?.seatNumber).toBe('MA-01');
    expect(first.registration?.status).toBe('ATTENDED');

    const second = await recordSeatCheckin({
      eventId: 'ev-1',
      studentCodeOrId: JSON.stringify({ studentCode: '6701003' }),
      recordedBy: 'Staff A',
    });
    expect(second.success).toBe(true);
    expect(second.isAlreadyCheckedIn).toBe(true);

    const third = await recordSeatCheckin({
      eventId: 'ev-1',
      studentCodeOrId: 'https://example.com/events/seating?code=B01T01',
      recordedBy: 'Staff A',
    });
    expect(third.success).toBe(true);
    expect(third.isAlreadyCheckedIn).toBe(true);
  });

  it('recordDailySeatInspection batches updates, supports per-record day/period, and returns updatedRegistrations', async () => {
    mockRegs[0].seatNumber = 'VC-05';
    mockRegs[1].seatNumber = 'VC-06';

    const result = await recordDailySeatInspection({
      eventId: 'ev-1',
      dayKey: 'day_4',
      periodKey: 'p1',
      records: [
        { registrationId: 'r-lay', seatNumber: 'VC-05', seatOccupied: false },
        {
          registrationId: 'r-monk-junior',
          seatNumber: 'VC-06',
          dayKey: 'day_4',
          periodKey: 'p2',
          seatOccupied: true,
        },
      ],
      recordedBy: 'Inspector 1',
    });

    expect(result.success).toBe(true);
    expect(result.updatedCount).toBe(2);
    expect(result.emptySeatCount).toBe(1);
    expect(result.updatedRegistrations?.length).toBe(2);

    const updatedLay = mockRegs.find((r) => r.id === 'r-lay');
    const updatedMonk = mockRegs.find((r) => r.id === 'r-monk-junior');
    expect(updatedLay?.dailyAttendance?.day_4?.p1?.seatOccupied).toBe(false);
    expect(updatedMonk?.dailyAttendance?.day_4?.p2?.seatOccupied).toBe(true);

    // Clear seatOccupied with null
    const cleared = await recordDailySeatInspection({
      eventId: 'ev-1',
      dayKey: 'day_4',
      periodKey: 'p1',
      records: [{ registrationId: 'r-lay', seatOccupied: null }],
    });
    expect(cleared.updatedCount).toBe(1);
    expect(mockRegs.find((r) => r.id === 'r-lay')?.dailyAttendance?.day_4?.p1?.seatOccupied).toBeUndefined();
  });

  it('recordDailySeatInspection with syncAttendance marks PRESENT/ABSENT and updates attendedDays while preserving QR scans', async () => {
    mockRegs[0].seatNumber = 'VC-05';
    mockRegs[0].dailyAttendance = {
      day_4: {
        p1: { status: 'PRESENT', checkInTime: '04:05', recordedBy: 'LIVE_SCANNER' },
        p2: { status: 'PRESENT', checkInTime: '08:05', recordedBy: 'LIVE_SCANNER' },
      },
    };
    mockRegs[1].seatNumber = 'VC-06';

    // Mark r-lay present on p3 via seat map (now 3 periods -> attendedDays includes 4),
    // and mark r-monk-junior absent on p1 via seat map (no QR scan -> ABSENT)
    const res = await recordDailySeatInspection({
      eventId: 'ev-1',
      dayKey: 'day_4',
      periodKey: 'p3',
      syncAttendance: true,
      records: [
        { registrationId: 'r-lay', seatOccupied: true },
        { registrationId: 'r-monk-junior', dayKey: 'day_4', periodKey: 'p1', seatOccupied: false },
      ],
      recordedBy: 'Ajarn A',
    });

    expect(res.success).toBe(true);
    const lay = mockRegs.find((r) => r.id === 'r-lay');
    const monk = mockRegs.find((r) => r.id === 'r-monk-junior');
    expect(lay?.dailyAttendance?.day_4?.p3?.status).toBe('PRESENT');
    expect(lay?.dailyAttendance?.day_4?.p3?.recordedBy).toBe('SEAT_MAP:Ajarn A');
    expect(lay?.attendedDays).toEqual([4]);
    expect(monk?.dailyAttendance?.day_4?.p1?.status).toBe('ABSENT');
    expect(monk?.dailyAttendance?.day_4?.p1?.seatOccupied).toBe(false);

    // Marking a genuine QR-scanned period as empty preserves QR checkInTime so "สแกนแต่ไม่อยู่" still works
    await recordDailySeatInspection({
      eventId: 'ev-1',
      dayKey: 'day_4',
      periodKey: 'p1',
      syncAttendance: true,
      records: [{ registrationId: 'r-lay', seatOccupied: false }],
    });
    const layAfter = mockRegs.find((r) => r.id === 'r-lay');
    expect(layAfter?.dailyAttendance?.day_4?.p1?.status).toBe('PRESENT');
    expect(layAfter?.dailyAttendance?.day_4?.p1?.checkInTime).toBe('04:05');
    expect(layAfter?.dailyAttendance?.day_4?.p1?.seatOccupied).toBe(false);
  });
});
