import { describe, expect, it } from 'vitest';
import {
  buildCoursesForInstructor,
  buildInstructorLineMessage,
  filterAdminUsers,
  getDayLabelThai,
  getDayShortThai,
  normalizeTimeSlot,
} from './userManagementHelpers';
import type { Course, Student, TimetableItem, UserAccount } from '@/types';

describe('userManagementHelpers', () => {
  it('normalizes time slots and Thai day labels', () => {
    expect(normalizeTimeSlot('9:5')).toBe('09.50');
    expect(normalizeTimeSlot('13')).toBe('13.00');
    expect(normalizeTimeSlot('08:30')).toBe('08.30');
    expect(getDayLabelThai(1)).toBe('วันจันทร์');
    expect(getDayShortThai(4)).toBe('พฤ.');
    expect(getDayLabelThai(99)).toBe('');
  });

  it('deduplicates instructor timetables and fallback courses sorted by semester/day/time', () => {
    const user: UserAccount = {
      id: 'u1',
      name: 'พระมหาสมชาย ปญฺญาธโร',
      email: 'somchai@mcu.ac.th',
      role: 'INSTRUCTOR',
      isActive: true,
    };
    const timetables: TimetableItem[] = [
      {
        courseCode: '101 101',
        courseName: 'ธรรมะเบื้องต้น',
        academicYear: '2569',
        semester: 2,
        dayOfWeek: 2,
        startTime: '13:00',
        endTime: '16:00',
        room: 'B201',
        instructor: 'พระมหาสมชาย ปญฺญาธโร',
        yearLevel: 1,
      },
      {
        courseCode: '101 101',
        courseName: 'ธรรมะเบื้องต้น',
        academicYear: '2569',
        semester: 2,
        dayOfWeek: 2,
        startTime: '13.00',
        endTime: '16.00',
        room: 'B201',
        instructor: 'พระมหาสมชาย ปญฺญาธโร',
        yearLevel: 1,
      },
    ];
    const courses: Course[] = [
      {
        courseCode: '101 101',
        courseName: 'ธรรมะเบื้องต้น',
        academicYear: '2569',
        semester: 2,
        instructor: 'พระมหาสมชาย ปญฺญาธโร',
        credits: 3,
      } as Course,
      {
        courseCode: '102 201',
        courseName: 'Buddhist Studies',
        academicYear: '2569',
        semester: 1,
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '12:00',
        programType: 'ENGLISH',
        instructor: 'พระมหาสมชาย ปญฺญาธโร',
        credits: 3,
      } as Course,
    ];

    const rows = buildCoursesForInstructor({
      user,
      timetablesList: timetables,
      coursesList: courses,
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].courseCode).toBe('102 201'); // semester 1 first
    expect(rows[1].courseCode).toBe('101 101'); // deduplicated timetable row
  });

  it('builds LINE teaching summary message with instructor credentials and courses', () => {
    const msg = buildInstructorLineMessage({
      user: {
        id: 'u1',
        name: 'อ.สมศักดิ์',
        email: 'somsak@mcu.ac.th',
        role: 'INSTRUCTOR',
        isActive: true,
      },
      courses: [],
      yearToUse: '2569',
      selectedSemester: '2',
      targetUrl: 'https://ne-ser-fb.vercel.app/attendance',
    });
    expect(msg).toContain('เรียน อ.สมศักดิ์');
    expect(msg).toContain('ภาคการศึกษาที่ 2 ประจำปีการศึกษา 2569');
    expect(msg).toContain('somsak@mcu.ac.th');
  });

  it('filters users by role while hiding ADMIN/SUPER_ADMIN from OFFICER', () => {
    const users: UserAccount[] = [
      { id: '1', name: 'Super', email: 'super@mcu.ac.th', role: 'SUPER_ADMIN', isActive: true },
      { id: '2', name: 'Teacher A', email: 'a@mcu.ac.th', role: 'INSTRUCTOR', isActive: true },
    ];
    const students: Student[] = [
      {
        id: 's1',
        studentCode: '6701001',
        firstName: 'นิสิต',
        lastName: 'ทดสอบ',
        fullName: 'นิสิต ทดสอบ',
        isActingOfficer: true,
      } as Student,
    ];

    const officerView = filterAdminUsers({
      users,
      studentsList: students,
      userRoleFilter: 'ALL',
      userSearch: '',
      isOfficer: true,
    });
    expect(officerView.map((u) => u.id)).toEqual(['2']);

    const actingView = filterAdminUsers({
      users,
      studentsList: students,
      userRoleFilter: 'ACTING_OFFICER',
      userSearch: '6701',
      isOfficer: false,
    });
    expect(actingView).toHaveLength(1);
    expect(actingView[0].role).toBe('STUDENT');
  });

  it('efficiently resolves courses across multiple instructors without cross-matching', () => {
    const pad = (n: number) => String(n).padStart(3, '0');
    const users: UserAccount[] = Array.from({ length: 50 }, (_, i) => ({
      id: `inst-${pad(i)}`,
      name: `พระมหาอาจารย์${pad(i)} สุขใจ${pad(i)}`,
      email: `teacher${pad(i)}@mcu.ac.th`,
      role: 'INSTRUCTOR',
      isActive: true,
    }));

    const timetables: TimetableItem[] = Array.from({ length: 200 }, (_, j) => ({
      courseCode: `200 ${String(j).padStart(3, '0')}`,
      courseName: `รายวิชา ${j}`,
      academicYear: '2569',
      semester: (j % 2) + 1,
      dayOfWeek: (j % 5) + 1,
      startTime: '09:00',
      endTime: '11:30',
      room: 'B101',
      instructor: `พระมหาอาจารย์${pad(j % 50)} สุขใจ${pad(j % 50)}`,
      yearLevel: 1,
    }));

    const start = performance.now();
    const counts = users.map((user) =>
      buildCoursesForInstructor({
        user,
        timetablesList: timetables,
        coursesList: [],
        filterYear: '2569',
      }).length
    );
    const elapsedMs = performance.now() - start;

    expect(counts.every((c) => c === 4)).toBe(true);
    expect(elapsedMs).toBeLessThan(300);
  });
});
