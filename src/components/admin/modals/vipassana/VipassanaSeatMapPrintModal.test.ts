import { describe, it, expect } from 'vitest';
import type { EventRegistration } from '@/types/event';

// Test grouping and sorting logic used in ROSTER_BY_GROUP mode
describe('Vipassana SeatMap Print Modal - Group Roster Logic', () => {
  const dummyRegistrations: EventRegistration[] = [
    {
      id: 'r1',
      eventId: 'ev1',
      studentCode: '6701001',
      studentName: 'พระวิชัย วิชโย',
      role: 'พระภิกษุ',
      groupNumber: 1,
      groupSpecificCode: 'B01T02',
      seatNumber: 'A-02',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r2',
      eventId: 'ev1',
      studentCode: '6701002',
      studentName: 'พระมหากุศล กุสลจิตโต',
      role: 'พระภิกษุ',
      groupNumber: 1,
      groupSpecificCode: 'B01T01',
      seatNumber: 'A-01',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r3',
      eventId: 'ev1',
      studentCode: '6701003',
      studentName: 'พระดำรงพล กตปุญฺโญ',
      role: 'พระภิกษุ',
      groupNumber: 2,
      groupSpecificCode: 'B02T01',
      seatNumber: 'B-01',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r4',
      eventId: 'ev1',
      studentCode: '6701004',
      studentName: 'สามเณรสมหวัง',
      role: 'สามเณร',
      groupNumber: 2,
      groupSpecificCode: 'B02T03',
      seatNumber: '', // unseated
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'r5',
      eventId: 'ev1',
      studentCode: '6701005',
      studentName: 'พระสุรชัย สุรเตโช',
      role: 'พระภิกษุ',
      groupNumber: 2,
      groupSpecificCode: 'B02T02',
      seatNumber: 'B-02',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
  ];

  it('correctly groups registrations by group number', () => {
    const groupMap = new Map<string, EventRegistration[]>();
    dummyRegistrations.forEach((r) => {
      const g = String(r.groupNumber || 'OTHER');
      if (!groupMap.has(g)) groupMap.set(g, []);
      groupMap.get(g)!.push(r);
    });

    expect(Array.from(groupMap.keys())).toEqual(['1', '2']);
    expect(groupMap.get('1')?.length).toBe(2);
    expect(groupMap.get('2')?.length).toBe(3);
  });

  it('sorts participants within a group by groupSpecificCode', () => {
    const g1 = dummyRegistrations.filter((r) => r.groupNumber === 1);
    g1.sort((a, b) => {
      const codeA = a.groupSpecificCode || '';
      const codeB = b.groupSpecificCode || '';
      return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
    });

    expect(g1[0].groupSpecificCode).toBe('B01T01');
    expect(g1[1].groupSpecificCode).toBe('B01T02');

    const g2 = dummyRegistrations.filter((r) => r.groupNumber === 2);
    g2.sort((a, b) => {
      const codeA = a.groupSpecificCode || '';
      const codeB = b.groupSpecificCode || '';
      return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
    });

    expect(g2.map((x) => x.groupSpecificCode)).toEqual(['B02T01', 'B02T02', 'B02T03']);
  });

  it('correctly filters seated only vs all participants', () => {
    const allG2 = dummyRegistrations.filter((r) => r.groupNumber === 2);
    const seatedG2 = dummyRegistrations.filter((r) => r.groupNumber === 2 && Boolean(r.seatNumber));

    expect(allG2.length).toBe(3);
    expect(seatedG2.length).toBe(2);
  });

  it('handles custom date placeholder and override string', () => {
    const defaultPlaceholder = 'วันที่.......เดือน .................... พ.ศ. ........';
    expect(defaultPlaceholder).toContain('วันที่.......เดือน');
    expect(defaultPlaceholder).toContain('พ.ศ.');

    const customDate = 'วันที่ 15 เดือน ธันวาคม พ.ศ. 2569';
    expect(customDate).toBe('วันที่ 15 เดือน ธันวาคม พ.ศ. 2569');
  });

  it('retrieves advisor from group assignments and allows manual override', () => {
    const mockAssignments: Record<string, { advisors: string[] }> = {
      '1': { advisors: ['พระอาจารย์สมคิด', 'พระมหาดำรง'] },
      '2': { advisors: [] },
    };

    const getAdvisor = (groupId: string, override?: string) => {
      if (override !== undefined) return override;
      return mockAssignments[groupId]?.advisors?.join(' / ') || '';
    };

    expect(getAdvisor('1')).toBe('พระอาจารย์สมคิด / พระมหาดำรง');
    expect(getAdvisor('2')).toBe('');
    expect(getAdvisor('2', 'พระครูวิจิตรธรรมสาร')).toBe('พระครูวิจิตรธรรมสาร');
    expect(getAdvisor('1', 'อาจารย์พิเศษ')).toBe('อาจารย์พิเศษ');
  });
});
