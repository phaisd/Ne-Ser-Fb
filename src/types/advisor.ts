export type AdvisorAssignmentMode =
  | 'FIXED_YEAR'        // ดูแลประจำชั้นปีทุกปี (เช่น ปี 1 ของทุกปีการศึกษา)
  | 'COHORT_UNTIL_GRAD' // ดูแลทั้งกลุ่ม/รุ่นต่อเนื่องจนจบหลักสูตร
  | 'INDIVIDUAL';       // ดูแลรายบุคคล (เช่น ป.โท/ป.เอก, ที่ปรึกษาวิทยานิพนธ์, ย้ายอาจารย์เฉพาะราย)

export type AdvisorRoleType =
  | 'PRIMARY'           // อาจารย์ที่ปรึกษาหลัก
  | 'CO_ADVISOR'        // อาจารย์ที่ปรึกษาร่วม
  | 'THESIS_ADVISOR';   // อาจารย์ที่ปรึกษาวิทยานิพนธ์ / สารนิพนธ์

export type AdvisorOverridePolicy = 'OVERRIDE' | 'SUPPLEMENT';

export type DegreeCategory = 'BACHELOR' | 'MASTER' | 'DOCTORAL' | 'CERTIFICATE' | 'ALL';

export type CohortStrategy = 'CODE_PREFIX' | 'PINNED_MEMBERS' | 'BOTH';

export interface AdvisorAssignmentCriteria {
  degreeCategory?: DegreeCategory;
  majorKey?: string;                  // ค่ามาตรฐานจาก normalizeMajorKey หรือ 'ALL'
  majorLabel?: string;                // ชื่อสาขาที่แสดงผล
  programType?: 'THAI' | 'ENGLISH' | 'ALL';

  // ใช้เมื่อ mode === 'FIXED_YEAR'
  yearLevel?: number;

  // ใช้เมื่อ mode === 'COHORT_UNTIL_GRAD'
  cohortStrategy?: CohortStrategy;
  cohortCodePrefixes?: string[];      // เช่น ["68"] จับคู่รหัสนิสิตที่ขึ้นต้นด้วย 68
  pinnedStudentCodes?: string[];      // รายชื่อรหัสนิสิตที่ตรึงเข้ากลุ่ม (รองรับเทียบโอน/ป.เอกรหัส 6 หลัก)
  excludedStudentCodes?: string[];    // ยกเว้นนิสิตบางรายออกจากกฎกลุ่มนี้

  // ใช้เมื่อ mode === 'INDIVIDUAL'
  studentCode?: string;
}

export interface AdvisorAssignment {
  id: string;
  title: string;
  mode: AdvisorAssignmentMode;
  roleType: AdvisorRoleType;
  overridePolicy?: AdvisorOverridePolicy;
  advisorIds: string[];
  advisorNamesSnapshot?: string[];
  criteria: AdvisorAssignmentCriteria;
  orderNumber?: string;
  effectiveFromYear?: string;
  effectiveToYear?: string;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface ResolvedAdvisorContact {
  advisorId: string;
  name: string;
  nameEn?: string;
  ecclesiasticalTitle?: string;
  department?: string;
  email?: string;
  phoneNumber?: string;               // แสดงเฉพาะเมื่ออาจารย์อนุญาตหรือฝั่ง admin
  advisorOfficeHours?: string;
  advisorContactNote?: string;
  roleType: AdvisorRoleType;
  mode: AdvisorAssignmentMode;
  assignmentId: string;
  assignmentTitle: string;
  orderNumber?: string;
}

export interface StudentAdvisorSummary {
  studentCode: string;
  isAssigned: boolean;
  advisors: ResolvedAdvisorContact[];
  primaryAdvisors: ResolvedAdvisorContact[];
  secondaryAdvisors: ResolvedAdvisorContact[];
  matchedAssignmentIds: string[];
  effectiveMode: AdvisorAssignmentMode | null;
}

export type AdvisingCategory =
  | 'ACADEMIC'           // การเรียน / เกรด / การเข้าเรียน
  | 'REGISTRATION'       // ลงทะเบียน / เพิ่ม-ถอน / เทียบโอน
  | 'VISA_DOCUMENT'      // วีซ่า / พาสปอร์ต / หนังสือรับรอง
  | 'ACTIVITY_VIPASSANA' // กิจกรรม / วิปัสสนาภาวนา
  | 'THESIS'             // วิทยานิพนธ์ / สารนิพนธ์
  | 'PERSONAL_WELFARE'   // ส่วนตัว / สุขภาพ / ทุนการศึกษา / วัด-ที่พัก
  | 'OTHER';

export type AdvisingChannel =
  | 'IN_PERSON'
  | 'ONLINE'
  | 'PHONE'
  | 'LINE'
  | 'GROUP_MEETING';

export type AdvisingCaseStatus = 'OPEN' | 'FOLLOW_UP' | 'RESOLVED' | 'REFERRED';

export type AdvisingVisibility =
  | 'ADVISOR_ONLY'
  | 'SHARED_WITH_STUDENT'
  | 'FACULTY_ADMIN';

export interface AdvisingLogEntry {
  id: string;
  studentCode: string;
  studentNameSnapshot: string;
  advisorId: string;
  advisorNameSnapshot: string;
  academicYear: string;
  semester: number;
  sessionDate: string;
  channel: AdvisingChannel;
  category: AdvisingCategory;
  topic: string;
  summary: string;
  actionPlan?: string;
  nextFollowUpDate?: string;
  status: AdvisingCaseStatus;
  visibility: AdvisingVisibility;
  triggeredByWarning?: string[];
  groupBatchId?: string;
  meetingLocation?: string;
  photoUrls?: string[];
  createdAt: string;
  updatedAt: string;
}

export type EarlyWarningSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export type EarlyWarningCode =
  | 'ATTENDANCE_INELIGIBLE'
  | 'ATTENDANCE_WARNING'
  | 'VISA_EXPIRED'
  | 'VISA_EXPIRING_CRITICAL'
  | 'VISA_EXPIRING_SOON'
  | 'PASSPORT_EXPIRED'
  | 'PASSPORT_EXPIRING_SOON'
  | 'GRADE_RISK'
  | 'LOW_GPA'
  | 'FOLLOW_UP_DUE'
  | 'NO_ACTIVITY';

export interface EarlyWarningFlag {
  code: EarlyWarningCode;
  severity: EarlyWarningSeverity;
  title: string;
  detail: string;
  courseCode?: string;
  daysRemaining?: number;
}

export interface AdviseeCourseAttendanceSummary {
  courseCode: string;
  present: number;
  late: number;
  leave: number;
  absent: number;
  attendedPercent: number;
  status: 'ELIGIBLE' | 'WARNING' | 'INELIGIBLE';
  reason: string;
}

export interface AdviseeCourseGradeSummary {
  courseCode: string;
  courseName?: string;
  totalScore?: number | null;
  grade?: string;
  remark?: string;
}

export interface AdviseeOverviewItem {
  student: import('./student').Student;
  assignmentId: string;
  assignmentTitle: string;
  assignmentMode: AdvisorAssignmentMode;
  roleType: AdvisorRoleType;
  warnings: EarlyWarningFlag[];
  highestSeverity: EarlyWarningSeverity | 'NONE';
  attendanceSummaries: AdviseeCourseAttendanceSummary[];
  gradeSummaries: AdviseeCourseGradeSummary[];
  recentLogsCount: number;
  openFollowUpsCount: number;
  lastAdvisedAt?: string;
  eventsAttendedCount: number;
  certificatesCount: number;
}

export type AdvisingAppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'RESCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface AdvisingAppointmentRequest {
  id: string;
  studentCode: string;
  studentName: string;
  advisorId: string;
  advisorName: string;
  category: AdvisingCategory;
  preferredDate: string;
  preferredTimeSlot: string;
  channel: 'IN_PERSON' | 'ONLINE';
  message: string;
  status: AdvisingAppointmentStatus;
  advisorReply?: string;
  meetingLocationOrLink?: string;
  linkedLogId?: string;
  createdAt: string;
  updatedAt: string;
}
