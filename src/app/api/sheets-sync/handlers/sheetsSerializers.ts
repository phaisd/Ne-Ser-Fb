import fs from 'fs';
import path from 'path';
import type {
  AdvisorAssignment,
  AdvisingLogEntry,
  EventRegistration,
  InstructorAccount,
  StudentEvent,
  SystemSettings,
} from '@/types';

export const STUDENTS_ARCHIVE_HEADERS = [
  'รหัสนิสิต',
  'คำนำหน้า',
  'ชื่อ',
  'นามสกุล',
  'ชื่อ-นามสกุล',
  'ชั้นปี',
  'ระดับการศึกษา',
  'ภาควิชา',
  'สาขาวิชา',
  'สถานภาพเดิม',
  'คณะ',
  'เบอร์โทรศัพท์',
  'อีเมล',
  'หลักสูตร',
  'หมายเหตุเดิม',
  'วัน-เวลาที่ย้ายเข้าแฟ้มประวัติ (Deleted At)',
  'ผู้ดำเนินการลบ (Deleted By)',
  'เหตุผลการลบ (Reason)',
];

export const EVENTS_SHEET_HEADERS = [
  'id',
  'title',
  'eventType',
  'startDate',
  'endDate',
  'eventTime',
  'location',
  'academicYear',
  'semester',
  'maxParticipants',
  'status',
  'targetDegree',
  'targetProgram',
  'coordinatorName',
  'showCoordinator',
  'meditationConfig',
  'seatingConfig',
];

export const EVENT_REGISTRATIONS_SHEET_HEADERS = [
  'id',
  'eventId',
  'studentCode',
  'studentName',
  'status',
  'role',
  'major',
  'yearLevel',
  'department',
  'groupName',
  'createdAt',
  'groupNumber',
  'groupSpecificCode',
  'degreeLevel',
  'programType',
  'remarks',
  'attendedAt',
  'dailyAttendance',
  'vipassanaInterviews',
  'attendedDays',
  'extraMeta',
];

export const INSTRUCTORS_EXPORT_HEADERS = [
  'id',
  'name',
  'nameEn',
  'email',
  'gmail',
  'department',
  'instructorType',
  'role',
  'isActive',
  'isSuspended',
  'aliases',
  'updatedAt',
];

export function buildEventSheetRows(events: StudentEvent[]): string[][] {
  return [
    EVENTS_SHEET_HEADERS,
    ...events.map((evt) => {
      const meditationConfigWithSeating = {
        ...(evt.meditationConfig || {}),
        seatingConfig: evt.seatingConfig || evt.meditationConfig?.seatingConfig,
        eventMeta: {
          ...(evt.meditationConfig?.eventMeta || {}),
          activityHours: evt.activityHours,
          description: evt.description,
          durationFormat: evt.durationFormat,
          totalDays: evt.totalDays,
          attendanceMode: evt.attendanceMode,
          meditationDaysRequired: evt.meditationDaysRequired,
          coordinatorTitle: evt.coordinatorTitle,
          coordinatorPhone: evt.coordinatorPhone,
          coordinatorEmail: evt.coordinatorEmail,
          targetYearLevels: evt.targetYearLevels,
        },
      };
      return [
        evt.id || '',
        evt.title || '',
        evt.eventType || 'SPECIAL',
        evt.startDate || '',
        evt.endDate || '',
        evt.eventTime || '',
        evt.location || '',
        evt.academicYear || '2569',
        String(evt.semester || 1),
        String(evt.maxParticipants || 100),
        evt.status || 'ACTIVE',
        evt.targetDegree || 'ALL',
        evt.targetProgram || 'ALL',
        evt.coordinatorName || '',
        evt.showCoordinator !== false ? 'TRUE' : 'FALSE',
        JSON.stringify(meditationConfigWithSeating),
        JSON.stringify(evt.seatingConfig || {}),
      ];
    }),
  ];
}

export function buildEventRegistrationSheetRows(registrations: EventRegistration[]): string[][] {
  return [
    EVENT_REGISTRATIONS_SHEET_HEADERS,
    ...registrations.map((r) => {
      const extraMeta: Record<string, unknown> = {};
      if (r.age !== undefined) extraMeta.age = r.age;
      if (r.vasa !== undefined && r.vasa !== '') extraMeta.vasa = r.vasa;
      if (r.seatZone) extraMeta.seatZone = r.seatZone;
      if (r.seatNumber) extraMeta.seatNumber = r.seatNumber;
      if (r.seatCheckinAt) extraMeta.seatCheckinAt = r.seatCheckinAt;
      if (r.seatCheckinBy) extraMeta.seatCheckinBy = r.seatCheckinBy;
      if (r.passedMeditation !== undefined) extraMeta.passedMeditation = r.passedMeditation;
      if (r.finalMeditationResult) extraMeta.finalMeditationResult = r.finalMeditationResult;
      if (r.certificateIssued !== undefined) extraMeta.certificateIssued = r.certificateIssued;
      if (r.certificateDocNo) extraMeta.certificateDocNo = r.certificateDocNo;
      if (r.certificateIssuedAt) extraMeta.certificateIssuedAt = r.certificateIssuedAt;
      if (r.specialSessions && Object.keys(r.specialSessions).length > 0) {
        extraMeta.specialSessions = r.specialSessions;
      }
      if (r.updatedAt) extraMeta.updatedAt = r.updatedAt;

      return [
        r.id || '',
        r.eventId || '',
        r.studentCode || '',
        r.studentName || '',
        r.status || 'REGISTERED',
        r.role || 'STUDENT',
        r.major || '',
        String(r.yearLevel || 1),
        r.department || '',
        r.groupName || '',
        r.createdAt || new Date().toISOString(),
        r.groupNumber !== undefined ? String(r.groupNumber) : '',
        r.groupSpecificCode || '',
        r.degreeLevel || '',
        r.programType || 'THAI',
        r.remarks || '',
        r.attendedAt || '',
        typeof r.dailyAttendance === 'object'
          ? JSON.stringify(r.dailyAttendance)
          : String(r.dailyAttendance || '{}'),
        typeof r.vipassanaInterviews === 'object'
          ? JSON.stringify(r.vipassanaInterviews)
          : String(r.vipassanaInterviews || '{}'),
        typeof r.attendedDays === 'object'
          ? JSON.stringify(r.attendedDays)
          : String(r.attendedDays || '[]'),
        JSON.stringify(extraMeta),
      ];
    }),
  ];
}

export function buildInstructorSheetRows(instructors: InstructorAccount[]): string[][] {
  return [
    INSTRUCTORS_EXPORT_HEADERS,
    ...instructors.map((inst) => [
      inst.id || '',
      inst.name || '',
      inst.nameEn || '',
      inst.email || '',
      inst.gmail || '',
      inst.department || 'คณะพุทธศาสตร์ มจร',
      inst.instructorType || 'อาจารย์ประจำ',
      inst.role || 'INSTRUCTOR',
      inst.isActive !== false ? 'TRUE' : 'FALSE',
      inst.isSuspended ? 'TRUE' : 'FALSE',
      Array.isArray(inst.aliases) ? inst.aliases.join(';') : String(inst.aliases || ''),
      inst.updatedAt || inst.createdAt || new Date().toISOString(),
    ]),
  ];
}

export function buildSettingsSheetRows(settings: SystemSettings): string[][] {
  return [
    ['Key (ชื่อตัวแปร)', 'Value (ค่าที่กำหนด)', 'Description (คำอธิบาย)'],
    ['logoUrl', settings.logoUrl || '', 'URL รูปภาพโลโก้ หรือ ลิงก์แชร์จาก Google Drive'],
    ['logoEmoji', settings.logoEmoji || '☸️', 'Emoji สัญลักษณ์สำรอง'],
    ['universityNameTh', settings.universityNameTh || '', 'ชื่อมหาวิทยาลัย (ภาษาไทย)'],
    ['universityNameEn', settings.universityNameEn || '', 'ชื่อมหาวิทยาลัย (ภาษาอังกฤษ)'],
    ['facultyNameTh', settings.facultyNameTh || '', 'ชื่อคณะ (ภาษาไทย)'],
    ['facultyNameEn', settings.facultyNameEn || '', 'ชื่อคณะ (ภาษาอังกฤษ)'],
    ['signerNameTh', settings.signerNameTh || '', 'ชื่อคณบดี/ผู้ลงนาม (ภาษาไทย)'],
    ['signerTitleTh', settings.signerTitleTh || '', 'ตำแหน่งผู้ลงนาม (ภาษาไทย)'],
    ['signerNameEn', settings.signerNameEn || '', 'ชื่อคณบดี/ผู้ลงนาม (ภาษาอังกฤษ)'],
    ['signerTitleEn', settings.signerTitleEn || '', 'ตำแหน่งผู้ลงนาม (ภาษาอังกฤษ)'],
    ['contactPhone', settings.contactPhone || '', 'เบอร์โทรศัพท์ติดต่อ'],
    ['contactEmail', settings.contactEmail || '', 'อีเมลติดต่อสถาบัน'],
    ['announcementText', settings.announcementText || '', 'ข้อความประกาศต้อนรับ'],
  ];
}

export function readCsvRowsFromDataDir(dataDir: string, filename: string): string[][] {
  const p = path.join(dataDir, filename);
  if (!fs.existsSync(p)) return [];
  const content = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(',').map((c) => c.replace(/^"|"$/g, '').trim()));
}

export const ADVISOR_ASSIGNMENTS_HEADERS = [
  'id',
  'title',
  'mode',
  'roleType',
  'overridePolicy',
  'advisorIds',
  'advisorNames',
  'criteriaJson',
  'orderNumber',
  'effectiveFromYear',
  'effectiveToYear',
  'isActive',
  'notes',
  'updatedAt',
];

export function buildAdvisorAssignmentSheetRows(assignments: AdvisorAssignment[]): string[][] {
  return [
    ADVISOR_ASSIGNMENTS_HEADERS,
    ...assignments.map((a) => [
      a.id || '',
      a.title || '',
      a.mode || 'FIXED_YEAR',
      a.roleType || 'PRIMARY',
      a.overridePolicy || '',
      (a.advisorIds || []).join(';'),
      (a.advisorNamesSnapshot || []).join(';'),
      JSON.stringify(a.criteria || {}),
      a.orderNumber || '',
      a.effectiveFromYear || '',
      a.effectiveToYear || '',
      a.isActive ? 'TRUE' : 'FALSE',
      a.notes || '',
      a.updatedAt || a.createdAt || '',
    ]),
  ];
}

export const ADVISING_LOGS_HEADERS = [
  'id',
  'studentCode',
  'studentName',
  'advisorId',
  'advisorName',
  'academicYear',
  'semester',
  'sessionDate',
  'channel',
  'category',
  'topic',
  'summary',
  'actionPlan',
  'nextFollowUpDate',
  'status',
  'visibility',
  'updatedAt',
];

export function buildAdvisingLogSheetRows(logs: AdvisingLogEntry[]): string[][] {
  return [
    ADVISING_LOGS_HEADERS,
    ...logs.map((l) => {
      const isPrivate = l.visibility === 'ADVISOR_ONLY';
      return [
        l.id || '',
        l.studentCode || '',
        l.studentNameSnapshot || '',
        l.advisorId || '',
        l.advisorNameSnapshot || '',
        l.academicYear || '',
        String(l.semester || 1),
        l.sessionDate || '',
        l.channel || 'IN_PERSON',
        l.category || 'ACADEMIC',
        isPrivate ? '[บันทึกความลับอาจารย์ที่ปรึกษา]' : l.topic || '',
        isPrivate ? '[ซ่อนเนื้อหาตามนโยบายความลับ PDPA]' : l.summary || '',
        isPrivate ? '' : l.actionPlan || '',
        l.nextFollowUpDate || '',
        l.status || 'RESOLVED',
        l.visibility || 'SHARED_WITH_STUDENT',
        l.updatedAt || l.createdAt || '',
      ];
    }),
  ];
}
