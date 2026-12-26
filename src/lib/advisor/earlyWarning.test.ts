import { describe, it, expect } from 'vitest';
import type { AdvisingLogEntry, AttendanceRecord, CourseGradeSheet, Student } from '@/types';
import { evaluateAdviseeEarlyWarnings } from './earlyWarning';

describe('evaluateAdviseeEarlyWarnings', () => {
  const fixedNow = new Date(2026, 4, 1); // 2026-05-01

  it('flags critical attendance ineligibility, F grade, low GPA, expiring visa, and due follow-up', () => {
    const intlStudent: Student = {
      studentCode: '6801501099',
      firstName: 'Ven. Kyaw',
      lastName: 'Zin',
      degree: 'ปริญญาตรี (B.A. English Program)',
      major: 'Philosophy',
      yearLevel: 1,
      nationality: 'Myanmar',
      programType: 'ENGLISH',
      gpa: '1.70',
      visaExpireDate: '2026-05-15', // 14 days remaining -> CRITICAL
      passportExpireDate: '2026-04-01', // expired -> CRITICAL
    };

    const attendanceRecords: AttendanceRecord[] = [
      { id: '1', courseCode: '000101', date: '2026-01-10', studentCode: '6801501099', studentName: 'Kyaw', status: 'ABSENT', createdAt: '' },
      { id: '2', courseCode: '000101', date: '2026-01-17', studentCode: '6801501099', studentName: 'Kyaw', status: 'ABSENT', createdAt: '' },
      { id: '3', courseCode: '000101', date: '2026-01-24', studentCode: '6801501099', studentName: 'Kyaw', status: 'ABSENT', createdAt: '' },
      { id: '4', courseCode: '000101', date: '2026-01-31', studentCode: '6801501099', studentName: 'Kyaw', status: 'ABSENT', createdAt: '' },
    ];

    const gradesMap: Record<string, CourseGradeSheet> = {
      '000101': {
        courseCode: '000101',
        courseName: 'Buddhist Philosophy',
        maxAssignScore: 20,
        maxAffectiveScore: 10,
        maxMidtermScore: 30,
        maxFinalScore: 40,
        scores: {
          '6801501099': {
            studentCode: '6801501099',
            totalScore: 42,
            grade: 'F',
          },
        },
      },
    };

    const advisingLogs: AdvisingLogEntry[] = [
      {
        id: 'log-1',
        studentCode: '6801501099',
        studentNameSnapshot: 'Ven. Kyaw Zin',
        advisorId: 'inst-1',
        advisorNameSnapshot: 'Advisor',
        academicYear: '2569',
        semester: 1,
        sessionDate: '2026-04-10',
        channel: 'IN_PERSON',
        category: 'ACADEMIC',
        topic: 'ติดตามการขาดเรียน',
        summary: 'นัดส่งรายงาน',
        nextFollowUpDate: '2026-04-30', // due before 2026-05-01
        status: 'FOLLOW_UP',
        visibility: 'SHARED_WITH_STUDENT',
        createdAt: '',
        updatedAt: '',
      },
    ];

    const res = evaluateAdviseeEarlyWarnings({
      student: intlStudent,
      attendanceRecords,
      gradesMap,
      advisingLogs,
      eventRegistrations: [],
      now: fixedNow,
    });

    expect(res.highestSeverity).toBe('CRITICAL');
    const codes = res.warnings.map((w) => w.code);
    expect(codes).toContain('ATTENDANCE_INELIGIBLE');
    expect(codes).toContain('GRADE_RISK');
    expect(codes).toContain('LOW_GPA');
    expect(codes).toContain('VISA_EXPIRING_CRITICAL');
    expect(codes).toContain('PASSPORT_EXPIRED');
    expect(codes).toContain('FOLLOW_UP_DUE');
  });

  it('returns NONE severity for a healthy Thai student with good GPA and full attendance', () => {
    const thaiStudent: Student = {
      studentCode: '6801501002',
      firstName: 'สมหญิง',
      lastName: 'รักเรียน',
      degree: 'ปริญญาตรี',
      major: 'พระพุทธศาสนา',
      yearLevel: 2,
      nationality: 'ไทย',
      programType: 'THAI',
      gpa: '3.65',
    };

    const res = evaluateAdviseeEarlyWarnings({
      student: thaiStudent,
      attendanceRecords: [
        { id: '1', courseCode: '000102', date: '2026-01-10', studentCode: '6801501002', studentName: 'สมหญิง', status: 'PRESENT', createdAt: '' },
      ],
      gradesMap: {},
      advisingLogs: [],
      eventRegistrations: [],
      now: fixedNow,
    });

    expect(res.highestSeverity).toBe('NONE');
    expect(res.warnings).toHaveLength(0);
  });
});
