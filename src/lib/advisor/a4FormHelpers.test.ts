import { describe, it, expect } from 'vitest';
import type { AdviseeOverviewItem, AdvisingLogEntry } from '@/types';
import {
  buildSemesterQaSummaryData,
  extractGroupMeetingBatches,
  formatThaiBuddhistDate,
} from './a4FormHelpers';

describe('a4FormHelpers', () => {
  it('formats ISO dates and BE dates into official Thai Buddhist format', () => {
    expect(formatThaiBuddhistDate('2026-05-01')).toBe('1 พฤษภาคม 2569');
    expect(formatThaiBuddhistDate('2569-12-26')).toBe('26 ธันวาคม 2569');
    expect(formatThaiBuddhistDate('')).toBe('-');
  });

  it('groups multi-student advising logs into printable Group Advising sessions with photos', () => {
    const logs: AdvisingLogEntry[] = [
      {
        id: 'l1',
        studentCode: '6801501001',
        studentNameSnapshot: 'สมชาย',
        advisorId: 'inst-1',
        advisorNameSnapshot: 'อาจารย์หนึ่ง',
        academicYear: '2569',
        semester: 1,
        sessionDate: '2026-06-15',
        channel: 'GROUP_MEETING',
        category: 'ACADEMIC',
        topic: 'ปฐมนิเทศนิสิตปี 1',
        summary: 'ชี้แจงแผนการเรียน',
        meetingLocation: 'ห้อง B204',
        photoUrls: ['/uploads/p1.jpg'],
        groupBatchId: 'grp-1',
        status: 'RESOLVED',
        visibility: 'SHARED_WITH_STUDENT',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'l2',
        studentCode: '6801501002',
        studentNameSnapshot: 'สมหญิง',
        advisorId: 'inst-1',
        advisorNameSnapshot: 'อาจารย์หนึ่ง',
        academicYear: '2569',
        semester: 1,
        sessionDate: '2026-06-15',
        channel: 'GROUP_MEETING',
        category: 'ACADEMIC',
        topic: 'ปฐมนิเทศนิสิตปี 1',
        summary: 'ชี้แจงแผนการเรียน',
        photoUrls: ['/uploads/p2.jpg'],
        groupBatchId: 'grp-1',
        status: 'RESOLVED',
        visibility: 'SHARED_WITH_STUDENT',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'l3',
        studentCode: '6801501001',
        studentNameSnapshot: 'สมชาย',
        advisorId: 'inst-1',
        advisorNameSnapshot: 'อาจารย์หนึ่ง',
        academicYear: '2569',
        semester: 1,
        sessionDate: '2026-07-01',
        channel: 'IN_PERSON',
        category: 'VISA_DOCUMENT',
        topic: 'ต่อวีซ่า',
        summary: 'แนะนำเอกสารต่อวีซ่า',
        status: 'FOLLOW_UP',
        visibility: 'SHARED_WITH_STUDENT',
        createdAt: '',
        updatedAt: '',
      },
    ];

    const groups = extractGroupMeetingBatches(logs);
    expect(groups).toHaveLength(1);
    expect(groups[0].attendees).toHaveLength(2);
    expect(groups[0].meetingLocation).toBe('ห้อง B204');
    expect(groups[0].photoUrls).toEqual(['/uploads/p1.jpg', '/uploads/p2.jpg']);
  });

  it('computes Semester QA summary statistics and Early Warning risk breakdown accurately', () => {
    const advisees: AdviseeOverviewItem[] = [
      {
        student: { studentCode: '6801501001', firstName: 'A', lastName: 'B' },
        assignmentId: 'a1',
        assignmentTitle: 'กลุ่ม 1',
        assignmentMode: 'FIXED_YEAR',
        roleType: 'PRIMARY',
        warnings: [
          { code: 'ATTENDANCE_INELIGIBLE', severity: 'CRITICAL', title: 'หมดสิทธิ์สอบ', detail: '' },
          { code: 'VISA_EXPIRING_CRITICAL', severity: 'CRITICAL', title: 'วีซ่าใกล้หมด', detail: '' },
        ],
        highestSeverity: 'CRITICAL',
        attendanceSummaries: [],
        gradeSummaries: [],
        recentLogsCount: 1,
        openFollowUpsCount: 0,
        eventsAttendedCount: 0,
        certificatesCount: 0,
      },
      {
        student: { studentCode: '6801501002', firstName: 'C', lastName: 'D' },
        assignmentId: 'a1',
        assignmentTitle: 'กลุ่ม 1',
        assignmentMode: 'FIXED_YEAR',
        roleType: 'PRIMARY',
        warnings: [{ code: 'LOW_GPA', severity: 'WARNING', title: 'GPA ต่ำ', detail: '' }],
        highestSeverity: 'WARNING',
        attendanceSummaries: [],
        gradeSummaries: [],
        recentLogsCount: 0,
        openFollowUpsCount: 0,
        eventsAttendedCount: 0,
        certificatesCount: 0,
      },
    ];

    const logs: AdvisingLogEntry[] = [
      {
        id: 'l1',
        studentCode: '6801501001',
        studentNameSnapshot: 'A B',
        advisorId: 'inst-1',
        advisorNameSnapshot: 'Advisor',
        academicYear: '2569',
        semester: 1,
        sessionDate: '2026-06-15',
        channel: 'IN_PERSON',
        category: 'VISA_DOCUMENT',
        topic: 'ต่อวีซ่า',
        summary: 'แนะนำแล้ว',
        status: 'RESOLVED',
        visibility: 'SHARED_WITH_STUDENT',
        createdAt: '',
        updatedAt: '',
      },
    ];

    const qa = buildSemesterQaSummaryData(advisees, logs, { academicYear: '2569', semester: '1' });
    expect(qa.totalAdvisees).toBe(2);
    expect(qa.advisedStudentsCount).toBe(1);
    expect(qa.coveragePercent).toBe(50);
    expect(qa.resolutionPercent).toBe(100);
    expect(qa.riskSummary.attendanceRiskCount).toBe(1);
    expect(qa.riskSummary.visaOrPassportRiskCount).toBe(1);
    expect(qa.riskSummary.gradeOrGpaRiskCount).toBe(1);
    expect(qa.categoryBreakdown.find((c) => c.key === 'VISA_DOCUMENT')?.count).toBe(1);
  });
});
