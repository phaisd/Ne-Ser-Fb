import type { Student, TimetableItem } from '@/types';
import type { AttendanceStatusValue } from '@/lib/attendance/workspaceHelpers';
import type { EligibilityRowItem } from '@/components/attendance/EligibilityTab';
import { toSafeCsvCell } from '@/lib/security';

export const ELIGIBILITY_CSV_HEADERS: string[] = [
  'ลำดับ',
  'รหัสนิสิต',
  'ชื่อ-นามสกุล',
  'สาขาวิชา',
  'ชั้นปี',
  'มา(ครั้ง)',
  'สาย(ครั้ง)',
  'ลา(ครั้ง)',
  'ขาด(ครั้ง)',
  'ขาดสุทธิ(ครั้ง)',
  'เวลาเรียนจริง(%)',
  'โควตาขาดที่เหลือ(ครั้ง)',
  'ผลการประเมินสิทธิ์สอบ',
  'เหตุผล/เงื่อนไข',
];

export type EligibilityCsvRowItem = EligibilityRowItem & {
  effectiveAbsences: number;
};

export function buildEligibilityCsvRows(
  eligibilityList: EligibilityCsvRowItem[]
): (string | number)[][] {
  return eligibilityList.map((item, idx) => [
    idx + 1,
    toSafeCsvCell(item.studentCode),
    toSafeCsvCell(item.studentName),
    toSafeCsvCell(item.major || '-'),
    item.yearLevel || 1,
    item.present,
    item.late,
    item.leave,
    item.absent,
    item.effectiveAbsences,
    `${item.attendedPercent}%`,
    item.remainingAbsences >= 0 ? item.remainingAbsences : 0,
    toSafeCsvCell(item.statusText),
    toSafeCsvCell(item.reason),
  ]);
}

export interface SimulatedAttendancePayload {
  courseCode: string;
  courseName: string;
  date: string;
  studentCode: string;
  studentName: string;
  status: AttendanceStatusValue;
  recordedBy: string;
}

export const SIMULATION_BASE_DATES: string[] = [
  '2026-06-15',
  '2026-06-22',
  '2026-06-29',
  '2026-07-06',
  '2026-07-13',
  '2026-07-20',
  '2026-07-27',
  '2026-08-03',
  '2026-08-10',
  '2026-08-17',
  '2026-08-24',
  '2026-08-31',
];

export function buildSimulatedAttendanceRecords(params: {
  course: TimetableItem;
  targetStudents: Student[];
  recordedBy: string;
  baseDates?: string[];
}): SimulatedAttendancePayload[] {
  const { course, targetStudents, recordedBy, baseDates = SIMULATION_BASE_DATES } = params;
  const records: SimulatedAttendancePayload[] = [];

  baseDates.forEach((dt, dateIdx) => {
    targetStudents.forEach((s, sIdx) => {
      let status: AttendanceStatusValue = 'PRESENT';
      if (sIdx % 17 === 0 && dateIdx % 2 === 0) {
        status = 'ABSENT';
      } else if (sIdx % 11 === 0 && (dateIdx === 2 || dateIdx === 5 || dateIdx === 9)) {
        status = 'ABSENT';
      } else if (sIdx % 7 === 0 && dateIdx % 3 === 0) {
        status = 'LATE';
      } else if (sIdx % 13 === 0 && dateIdx === 4) {
        status = 'LEAVE';
      }

      records.push({
        courseCode: course.courseCode,
        courseName: course.courseName,
        date: dt,
        studentCode: s.studentCode,
        studentName: s.fullName || `${s.title || ''} ${s.firstName} ${s.lastName}`,
        status,
        recordedBy,
      });
    });
  });

  return records;
}

export function buildAttendanceSessionMeta(params: {
  sessionNumber: number;
  sessionType: string;
  sessionTopic?: string;
  room: string;
  startTime: string;
  endTime: string;
  note?: string;
  leadInstructor: string;
  coInstructors: string[];
  customCoInstructorText?: string;
}): { fullRecordedBy: string; sessionNote: string } {
  const allCoInstructors = [
    ...params.coInstructors,
    ...(params.customCoInstructorText
      ? params.customCoInstructorText.split(',').map((s) => s.trim())
      : []),
  ].filter(Boolean);

  const fullRecordedBy =
    allCoInstructors.length > 0
      ? `${params.leadInstructor} [ร่วมกับ: ${allCoInstructors.join(', ')}]`
      : params.leadInstructor;

  const typeLabel =
    params.sessionType === 'MAKEUP'
      ? 'สอนชดเชย'
      : params.sessionType === 'SPECIAL'
      ? 'บรรยายพิเศษ'
      : params.sessionType === 'EXAM'
      ? 'สอบเก็บคะแนน'
      : 'คาบปกติ';

  const sessionNote = [
    `คาบที่ ${params.sessionNumber} (${typeLabel})`,
    params.sessionTopic ? `หัวข้อ: ${params.sessionTopic}` : null,
    `ห้อง: ${params.room} (${params.startTime}-${params.endTime} น.)`,
    params.note ? `บันทึก: ${params.note}` : null,
  ]
    .filter(Boolean)
    .join(' | ');

  return { fullRecordedBy, sessionNote };
}
