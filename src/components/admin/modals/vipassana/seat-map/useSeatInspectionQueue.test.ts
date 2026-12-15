import { describe, expect, it } from 'vitest';
import type { EventRegistration } from '@/types/event';
import {
  applyInspectionOverrides,
  buildInspectionQueueKey,
  type ConfirmedSeatInspectionOverride,
  type PendingSeatInspectionItem,
} from './useSeatInspectionQueue';
import { formatEventDayShortDate } from './types';

describe('useSeatInspectionQueue helpers', () => {
  const baseRegs: EventRegistration[] = [
    {
      id: 'reg-1',
      eventId: 'ev-1',
      studentCode: '6901501035',
      studentName: 'Tejavanata',
      status: 'REGISTERED',
      seatNumber: 'VC-05',
      createdAt: '2026-12-01',
      dailyAttendance: {
        day_4: {
          p1: { status: 'PRESENT', checkInTime: '04:05', seatOccupied: true },
        },
      },
    },
    {
      id: 'reg-2',
      eventId: 'ev-1',
      studentCode: '6901501036',
      studentName: 'Somsak',
      status: 'REGISTERED',
      seatNumber: 'VC-06',
      createdAt: '2026-12-01',
    },
  ];

  it('builds deterministic queue keys per day, period, and target', () => {
    const key = buildInspectionQueueKey('day_4', 'p1', { registrationId: 'REG-1' });
    expect(key).toBe('day_4::p1::reg-1');
  });

  it('overlays confirmed and pending seat inspection overrides with pending taking precedence', () => {
    const k1 = buildInspectionQueueKey('day_4', 'p1', { registrationId: 'reg-1' });
    const k2 = buildInspectionQueueKey('day_4', 'p1', { registrationId: 'reg-2' });

    const confirmedMap: Record<string, ConfirmedSeatInspectionOverride> = {
      [k1]: {
        dayKey: 'day_4',
        periodKey: 'p1',
        registrationId: 'reg-1',
        seatNumber: 'VC-05',
        seatOccupied: true,
      },
    };

    const pendingMap: Record<string, PendingSeatInspectionItem> = {
      [k1]: {
        key: k1,
        dayKey: 'day_4',
        periodKey: 'p1',
        registrationId: 'reg-1',
        seatNumber: 'VC-05',
        seatOccupied: false,
        version: 2,
        queuedAt: Date.now(),
      },
      [k2]: {
        key: k2,
        dayKey: 'day_4',
        periodKey: 'p1',
        registrationId: 'reg-2',
        seatNumber: 'VC-06',
        seatOccupied: true,
        version: 3,
        queuedAt: Date.now(),
      },
    };

    const merged = applyInspectionOverrides(baseRegs, confirmedMap, pendingMap);
    // Pending override (false) wins over confirmed (true)
    expect(merged[0].dailyAttendance?.day_4?.p1?.seatOccupied).toBe(false);
    // Preserves existing check-in status and time
    expect(merged[0].dailyAttendance?.day_4?.p1?.checkInTime).toBe('04:05');
    // Creates missing day/period entry for reg-2
    expect(merged[1].dailyAttendance?.day_4?.p1?.seatOccupied).toBe(true);
  });

  it('clears seatOccupied when override is null without mutating original array', () => {
    const k1 = buildInspectionQueueKey('day_4', 'p1', { registrationId: 'reg-1' });
    const pendingMap: Record<string, PendingSeatInspectionItem> = {
      [k1]: {
        key: k1,
        dayKey: 'day_4',
        periodKey: 'p1',
        registrationId: 'reg-1',
        seatNumber: 'VC-05',
        seatOccupied: null,
        version: 1,
        queuedAt: Date.now(),
      },
    };

    const merged = applyInspectionOverrides(baseRegs, {}, pendingMap);
    expect(merged[0].dailyAttendance?.day_4?.p1?.seatOccupied).toBeUndefined();
    expect(baseRegs[0].dailyAttendance?.day_4?.p1?.seatOccupied).toBe(true);
  });

  it('optimistically updates attendance status when syncAttendance is true', () => {
    const k2 = buildInspectionQueueKey('day_4', 'p1', { registrationId: 'reg-2' });
    const pendingPresent: Record<string, PendingSeatInspectionItem> = {
      [k2]: {
        key: k2,
        dayKey: 'day_4',
        periodKey: 'p1',
        registrationId: 'reg-2',
        seatNumber: 'VC-06',
        seatOccupied: true,
        syncAttendance: true,
        version: 1,
        queuedAt: Date.now(),
      },
    };
    const mergedPresent = applyInspectionOverrides(baseRegs, {}, pendingPresent);
    expect(mergedPresent[1].dailyAttendance?.day_4?.p1?.status).toBe('PRESENT');
    expect(mergedPresent[1].dailyAttendance?.day_4?.p1?.seatOccupied).toBe(true);

    const pendingAbsent: Record<string, PendingSeatInspectionItem> = {
      [k2]: { ...pendingPresent[k2], seatOccupied: false, version: 2 },
    };
    const mergedAbsent = applyInspectionOverrides(baseRegs, {}, pendingAbsent);
    expect(mergedAbsent[1].dailyAttendance?.day_4?.p1?.status).toBe('ABSENT');
    expect(mergedAbsent[1].dailyAttendance?.day_4?.p1?.seatOccupied).toBe(false);
  });

  it('formats event day numbers into Thai short date labels e.g. 12 ธ.ค.', () => {
    expect(formatEventDayShortDate('2026-12-12', 1)).toBe('12 ธ.ค.');
    expect(formatEventDayShortDate('2026-12-12', 4)).toBe('15 ธ.ค.');
    expect(formatEventDayShortDate('2026-12-12', 10)).toBe('21 ธ.ค.');
    expect(formatEventDayShortDate('2026-12-12', 'ALL')).toBe('');
  });
});
