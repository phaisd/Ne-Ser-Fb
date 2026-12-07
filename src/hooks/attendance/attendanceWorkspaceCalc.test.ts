import { describe, expect, it } from 'vitest';
import {
  buildAttendanceSessionMeta,
  buildEligibilityCsvRows,
  buildSimulatedAttendanceRecords,
  ELIGIBILITY_CSV_HEADERS,
} from './attendanceWorkspaceCalc';
import type { Student, TimetableItem } from '@/types';

describe('attendanceWorkspaceCalc', () => {
  it('builds CSV rows matching header count and clamps negative remaining absences to 0', () => {
    const rows = buildEligibilityCsvRows([
      {
        studentCode: '6701001',
        studentName: 'พระสมชาย',
        major: 'พุทธศาสตร์',
        yearLevel: 2,
        present: 8,
        late: 1,
        leave: 0,
        absent: 5,
        effectiveAbsences: 5,
        attendedPercent: 64,
        remainingAbsences: -2,
        status: 'INELIGIBLE',
        statusText: 'หมดสิทธิ์สอบ',
        reason: 'ขาดเกินเกณฑ์',
      },
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveLength(ELIGIBILITY_CSV_HEADERS.length);
    expect(rows[0][11]).toBe(0);
    expect(rows[0][10]).toBe('64%');
  });

  it('builds 12-week simulated attendance records deterministically', () => {
    const course: TimetableItem = {
      courseCode: '101 101',
      courseName: 'พุทธศาสตร์เบื้องต้น',
      academicYear: '2569',
      semester: 1,
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '12:00',
      room: 'A101',
      instructor: 'อ.ทดสอบ',
      yearLevel: 1,
    };
    const students: Student[] = [
      { id: '1', studentCode: '6701', firstName: 'A', lastName: 'B', fullName: 'A B' } as Student,
      { id: '2', studentCode: '6702', firstName: 'C', lastName: 'D', fullName: 'C D' } as Student,
    ];

    const records = buildSimulatedAttendanceRecords({
      course,
      targetStudents: students,
      recordedBy: 'อ.ทดสอบ',
    });
    expect(records).toHaveLength(24);
    expect(records[0].status).toBe('ABSENT'); // sIdx 0, dateIdx 0 -> 0%17===0 && 0%2===0
    expect(records[1].status).toBe('PRESENT');
  });

  it('formats co-instructors and session note metadata cleanly', () => {
    const meta = buildAttendanceSessionMeta({
      sessionNumber: 5,
      sessionType: 'MAKEUP',
      sessionTopic: 'สติปัฏฐาน 4',
      room: 'B302',
      startTime: '09:00',
      endTime: '12:00',
      note: 'นิสิตครบ',
      leadInstructor: 'อ.หลัก',
      coInstructors: ['อ.ร่วม 1'],
      customCoInstructorText: 'อ.ร่วม 2, อ.ร่วม 3',
    });

    expect(meta.fullRecordedBy).toBe('อ.หลัก [ร่วมกับ: อ.ร่วม 1, อ.ร่วม 2, อ.ร่วม 3]');
    expect(meta.sessionNote).toBe(
      'คาบที่ 5 (สอนชดเชย) | หัวข้อ: สติปัฏฐาน 4 | ห้อง: B302 (09:00-12:00 น.) | บันทึก: นิสิตครบ'
    );
  });
});
