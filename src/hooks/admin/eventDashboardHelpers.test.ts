import { describe, expect, it } from 'vitest';
import {
  buildEventParticipantExportRows,
  computeSelectedEventStats,
  deduplicateEventRegistrations,
  EVENT_PARTICIPANT_EXPORT_HEADERS,
  filterEventRegistrations,
} from './eventDashboardHelpers';
import type { EventRegistration, StudentEvent } from '@/types';

const makeReg = (overrides: Partial<EventRegistration>): EventRegistration =>
  ({
    id: 'r1',
    eventId: 'ev1',
    eventTitle: 'วิปัสสนา 2569',
    studentCode: '6701001',
    studentName: 'พระสมชาย',
    status: 'REGISTERED',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }) as EventRegistration;

describe('eventDashboardHelpers', () => {
  it('deduplicates registrations by eventId + studentCode', () => {
    const deduped = deduplicateEventRegistrations([
      makeReg({ id: 'r1', eventId: 'ev1', studentCode: '6701001' }),
      makeReg({ id: 'r2', eventId: 'ev1', studentCode: '6701001 ' }),
      makeReg({ id: 'r3', eventId: 'ev2', studentCode: '6701001' }),
    ]);
    expect(deduped.map((r) => r.id)).toEqual(['r1', 'r3']);
  });

  it('computes selected event KPI stats accurately', () => {
    const evt = { id: 'ev1', title: 'Test', capacity: 4 } as StudentEvent;
    const stats = computeSelectedEventStats(evt, [
      makeReg({ id: '1', status: 'ATTENDED', seatNumber: 'A-01', passedMeditation: true }),
      makeReg({ id: '2', status: 'REGISTERED', seatNumber: 'A-02' }),
    ]);
    expect(stats).toEqual({
      total: 2,
      attended: 1,
      pending: 1,
      seated: 2,
      evaluated: 1,
      capacity: 4,
      fillPercent: 50,
      attendedPercent: 50,
    });
  });

  it('filters registrations and builds export rows matching header count', () => {
    const evts = [{ id: 'ev1', title: 'Test' } as StudentEvent];
    const regs = [
      makeReg({
        id: '1',
        eventId: 'ev1',
        studentCode: '6701001',
        programType: 'ENGLISH',
        yearLevel: 2,
        major: 'พุทธศาสตร์',
        status: 'ATTENDED',
      }),
      makeReg({
        id: '2',
        eventId: 'ev1',
        studentCode: '6701002',
        programType: 'THAI',
        yearLevel: 1,
      }),
    ];

    const filtered = filterEventRegistrations({
      registrationsList: regs,
      filteredEvents: evts,
      academicYearFilter: '2569',
      search: '6701',
      selectedEventId: 'ev1',
      statusFilter: 'ATTENDED',
      degreeFilter: 'ALL',
      programFilter: 'ENGLISH',
      yearLevelFilter: '2',
      majorFilter: 'พุทธศาสตร์',
    });
    expect(filtered).toHaveLength(1);

    const rows = buildEventParticipantExportRows(filtered);
    expect(rows[0]).toHaveLength(EVENT_PARTICIPANT_EXPORT_HEADERS.length);
    expect(rows[0][10]).toBe('ผ่านเข้าร่วมแล้ว');
  });
});
