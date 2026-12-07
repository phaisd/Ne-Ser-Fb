import { describe, expect, it } from 'vitest';
import type { EventRegistration } from '@/types/event';
import { parseDelimitedTextToMatrix, parseSeatingImportMatrix } from './seatImportParser';

describe('seatImportParser', () => {
  const registrations: EventRegistration[] = [
    {
      id: 'reg-1',
      eventId: 'ev-1',
      studentCode: '6701501001',
      studentName: 'พระวิชัย วิชโย',
      groupSpecificCode: 'B01T01',
      role: 'พระภิกษุ',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
    {
      id: 'reg-2',
      eventId: 'ev-1',
      studentCode: '6701501002',
      studentName: 'พระมหากุศล กุสลจิตโต',
      groupSpecificCode: 'B01T02',
      role: 'พระภิกษุ',
      status: 'REGISTERED',
      createdAt: '2026-11-01',
    },
  ];

  it('parses both TSV and quoted CSV text into a 2D matrix', () => {
    expect(parseDelimitedTextToMatrix('')).toEqual([]);
    expect(parseDelimitedTextToMatrix('a\tb\tc\n1\t2\t3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
    expect(parseDelimitedTextToMatrix('code,"name, with comma",seat\n6701,"Test, A",A-01')).toEqual([
      ['code', 'name, with comma', 'seat'],
      ['6701', 'Test, A', 'A-01'],
    ]);
  });

  it('matches by studentCode/groupSpecificCode, parses vasa & check-in, and flags duplicates & not-found', () => {
    const matrix = [
      ['รหัสนิสิต', 'รหัสกลุ่ม', 'ชื่อ-สกุล', 'หมายเลขที่นั่ง', 'พรรษา', 'เช็คอิน'],
      ['6701501001', 'B01T01', 'พระวิชัย วิชโย', 'a-1', '12 พรรษา', 'เช็คอินแล้ว'],
      ['', 'B01T02', 'พระมหากุศล กุสลจิตโต', 'A-01', '-', 'ยังไม่เช็คอิน'],
      ['9999999999', '', 'นิสิตไม่พบ', 'A-02', '', ''],
    ];

    const preview = parseSeatingImportMatrix(matrix, registrations);
    expect(preview).toHaveLength(3);

    expect(preview[0]).toMatchObject({
      studentCode: '6701501001',
      seatNumber: 'A-01',
      vasa: '12',
      seatCheckedIn: true,
      status: 'VALID',
    });

    expect(preview[1]).toMatchObject({
      studentCode: '6701501002',
      seatNumber: 'A-01',
      vasa: '',
      seatCheckedIn: false,
      status: 'DUPLICATE_SEAT',
    });

    expect(preview[2]).toMatchObject({
      studentCode: '9999999999',
      status: 'NOT_FOUND',
    });
  });
});
