import type { AdviseeOverviewItem, AdvisingLogEntry } from '@/types';

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const ADVISING_CHANNEL_LABELS: Record<string, string> = {
  IN_PERSON: 'เข้าพบโดยตรง',
  GROUP_MEETING: 'ประชุมกลุ่มที่ปรึกษา',
  ONLINE: 'ออนไลน์ (Zoom/Meet)',
  LINE: 'แชท LINE',
  PHONE: 'โทรศัพท์',
};

export const OFFICIAL_CATEGORY_ORDER: Array<{ key: string; label: string }> = [
  { key: 'ACADEMIC', label: 'การเรียน / เกรด / เวลาเรียน' },
  { key: 'REGISTRATION', label: 'การลงทะเบียน / เพิ่ม-ถอน / เทียบโอน' },
  { key: 'VISA_DOCUMENT', label: 'วีซ่า / พาสปอร์ต / หนังสือรับรอง' },
  { key: 'ACTIVITY_VIPASSANA', label: 'กิจกรรมนิสิต / วิปัสสนาภาวนา' },
  { key: 'THESIS', label: 'วิทยานิพนธ์ / สารนิพนธ์' },
  { key: 'PERSONAL_WELFARE', label: 'ส่วนตัว / สุขภาพ / ทุน / วัด-ที่พัก' },
  { key: 'OTHER', label: 'ประเด็นอื่น ๆ' },
];

/**
 * Formats ISO date string (YYYY-MM-DD) into official Thai Buddhist Era format,
 * e.g. "2026-05-01" -> "1 พฤษภาคม 2569".
 */
export function formatThaiBuddhistDate(raw?: string | null): string {
  if (!raw) return '-';
  const trimmed = String(raw).trim();
  const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return trimmed;

  const yearRaw = parseInt(match[1], 10);
  const monthIdx = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) return trimmed;

  const beYear = yearRaw > 2400 ? yearRaw : yearRaw + 543;
  return `${day} ${THAI_MONTHS[monthIdx]} ${beYear}`;
}

export interface GroupAdvisingSession {
  key: string;
  title: string;
  sessionDate: string;
  academicYear: string;
  semester: number;
  channel: string;
  category: string;
  meetingLocation?: string;
  summary: string;
  actionPlan?: string;
  nextFollowUpDate?: string;
  photoUrls: string[];
  attendees: Array<{
    studentCode: string;
    studentName: string;
    status: string;
  }>;
}

/**
 * Groups multi-student advising logs into printable Group Advising / Orientation sessions.
 */
export function extractGroupMeetingBatches(logs: AdvisingLogEntry[]): GroupAdvisingSession[] {
  const buckets = new Map<string, AdvisingLogEntry[]>();

  for (const log of logs) {
    const isGroup = Boolean(log.groupBatchId) || log.channel === 'GROUP_MEETING';
    if (!isGroup) continue;
    const key = log.groupBatchId || `grp::${log.sessionDate}::${log.topic.trim()}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(log);
  }

  const sessions: GroupAdvisingSession[] = [];
  for (const [key, entries] of buckets.entries()) {
    const first = entries[0];
    const photoSet = new Set<string>();
    const attendeeMap = new Map<string, { studentCode: string; studentName: string; status: string }>();

    for (const e of entries) {
      for (const u of e.photoUrls || []) {
        if (u) photoSet.add(u);
      }
      if (!attendeeMap.has(e.studentCode)) {
        attendeeMap.set(e.studentCode, {
          studentCode: e.studentCode,
          studentName: e.studentNameSnapshot || e.studentCode,
          status: e.status,
        });
      }
    }

    sessions.push({
      key,
      title: first.topic,
      sessionDate: first.sessionDate,
      academicYear: first.academicYear,
      semester: first.semester,
      channel: first.channel,
      category: first.category,
      meetingLocation: entries.find((e) => e.meetingLocation)?.meetingLocation,
      summary: first.summary,
      actionPlan: first.actionPlan,
      nextFollowUpDate: first.nextFollowUpDate,
      photoUrls: Array.from(photoSet),
      attendees: Array.from(attendeeMap.values()).sort((a, b) =>
        a.studentCode.localeCompare(b.studentCode)
      ),
    });
  }

  return sessions.sort((a, b) =>
    (b.sessionDate || '').localeCompare(a.sessionDate || '')
  );
}

export interface SemesterQaSummaryData {
  totalAdvisees: number;
  advisedStudentsCount: number;
  coveragePercent: number;
  totalSessionsCount: number;
  individualSessionsCount: number;
  groupSessionsCount: number;
  resolvedCount: number;
  followUpCount: number;
  referredCount: number;
  resolutionPercent: number;
  categoryBreakdown: Array<{ key: string; label: string; count: number; percent: number }>;
  riskSummary: {
    attendanceRiskCount: number;
    gradeOrGpaRiskCount: number;
    visaOrPassportRiskCount: number;
    criticalStudentsCount: number;
    warningStudentsCount: number;
  };
}

export function buildSemesterQaSummaryData(
  advisees: AdviseeOverviewItem[],
  logs: AdvisingLogEntry[],
  filters?: { academicYear?: string; semester?: string }
): SemesterQaSummaryData {
  const filteredLogs = logs.filter((l) => {
    if (filters?.academicYear && filters.academicYear !== 'ALL' && l.academicYear !== filters.academicYear) {
      return false;
    }
    if (filters?.semester && filters.semester !== 'ALL' && String(l.semester) !== String(filters.semester)) {
      return false;
    }
    return true;
  });

  const uniqueStudents = new Set(filteredLogs.map((l) => l.studentCode));
  const totalAdvisees = advisees.length;
  const advisedStudentsCount = uniqueStudents.size;
  const coveragePercent =
    totalAdvisees > 0 ? Math.round((advisedStudentsCount / totalAdvisees) * 100) : 0;

  const groupBatches = new Set<string>();
  let individualSessionsCount = 0;
  let resolvedCount = 0;
  let followUpCount = 0;
  let referredCount = 0;
  const catCounts = new Map<string, number>();

  for (const log of filteredLogs) {
    if (log.groupBatchId) {
      groupBatches.add(log.groupBatchId);
    } else if (log.channel === 'GROUP_MEETING') {
      groupBatches.add(`grp::${log.sessionDate}::${log.topic}`);
    } else {
      individualSessionsCount++;
    }

    if (log.status === 'RESOLVED') resolvedCount++;
    else if (log.status === 'REFERRED') referredCount++;
    else followUpCount++;

    catCounts.set(log.category, (catCounts.get(log.category) || 0) + 1);
  }

  const totalLogRecords = filteredLogs.length;
  const resolutionPercent =
    totalLogRecords > 0 ? Math.round((resolvedCount / totalLogRecords) * 100) : 0;

  const categoryBreakdown = OFFICIAL_CATEGORY_ORDER.map((cat) => {
    const count = catCounts.get(cat.key) || 0;
    return {
      key: cat.key,
      label: cat.label,
      count,
      percent: totalLogRecords > 0 ? Math.round((count / totalLogRecords) * 100) : 0,
    };
  });

  const riskSummary = {
    attendanceRiskCount: advisees.filter((a) =>
      a.warnings.some((w) => w.code.startsWith('ATTENDANCE'))
    ).length,
    gradeOrGpaRiskCount: advisees.filter((a) =>
      a.warnings.some((w) => w.code === 'GRADE_RISK' || w.code === 'LOW_GPA')
    ).length,
    visaOrPassportRiskCount: advisees.filter((a) =>
      a.warnings.some((w) => w.code.startsWith('VISA') || w.code.startsWith('PASSPORT'))
    ).length,
    criticalStudentsCount: advisees.filter((a) => a.highestSeverity === 'CRITICAL').length,
    warningStudentsCount: advisees.filter((a) => a.highestSeverity === 'WARNING').length,
  };

  return {
    totalAdvisees,
    advisedStudentsCount,
    coveragePercent,
    totalSessionsCount: totalLogRecords,
    individualSessionsCount,
    groupSessionsCount: groupBatches.size,
    resolvedCount,
    followUpCount,
    referredCount,
    resolutionPercent,
    categoryBreakdown,
    riskSummary,
  };
}
