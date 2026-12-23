import type {
  EventRegistration,
  SatipatthanaChecklist,
  StudentEvent,
  VipassanaInterviewEntry,
} from '@/types/event';
import type { EditableInterviewRow } from './VipassanaInterviewCardView';

export function hasMeaningfulChecklistValues(checklist?: SatipatthanaChecklist | null): boolean {
  if (!checklist) return false;
  return Object.values(checklist).some((v) => v === true || v === false);
}

export function hasMeaningfulInterviewData(entry?: {
  result?: string | null;
  checklist?: SatipatthanaChecklist | null;
  remarks?: string | null;
}): boolean {
  if (!entry) return false;
  return (
    entry.result === 'PASS' ||
    entry.result === 'NOT_PASS' ||
    hasMeaningfulChecklistValues(entry.checklist) ||
    Boolean(entry.remarks && entry.remarks.trim())
  );
}

/**
 * Build editable interview rows strictly scoped to `sessionNumber` (s1, s2, or s3).
 *
 * Isolation guarantee:
 * - When switching to a different session (`previousSessionNumber !== sessionNumber`),
 *   `previousRows` from the old session are NEVER carried over. Every student starts
 *   fresh from `r.vipassanaInterviews[s{sessionNumber}]` (or `recentlySavedForSession`
 *   if just saved before parent registrations re-fetched), defaulting to `PENDING`
 *   with an empty checklist and remarks if that session has not been examined yet.
 * - Only when `previousSessionNumber === sessionNumber` (same session while
 *   registrations refresh) are unsaved local drafts preserved.
 */
export function buildInterviewRowsForSession(params: {
  registrations: EventRegistration[];
  sessionNumber: number;
  previousRows?: Record<string, EditableInterviewRow>;
  previousSessionNumber?: number | null;
  recentlySavedForSession?: Record<string, EditableInterviewRow>;
}): Record<string, EditableInterviewRow> {
  const {
    registrations,
    sessionNumber,
    previousRows,
    previousSessionNumber,
    recentlySavedForSession,
  } = params;
  const sessionKey = `s${sessionNumber}`;
  const isSameSession = previousSessionNumber === sessionNumber;
  const nextRows: Record<string, EditableInterviewRow> = {};

  registrations.forEach((r) => {
    const savedInterview = r.vipassanaInterviews?.[sessionKey];
    const recentlySaved = recentlySavedForSession?.[r.id];
    const existingLocal = isSameSession ? previousRows?.[r.id] : undefined;
    const gNum = extractGroupNumber(r);

    const hasSavedServerData = hasMeaningfulInterviewData(savedInterview);
    const hasLocalDraft = hasMeaningfulInterviewData(existingLocal);

    let checklist: SatipatthanaChecklist = {};
    let result: 'PASS' | 'NOT_PASS' | 'PENDING' = 'PENDING';
    let remarks = '';

    if (recentlySaved !== undefined) {
      checklist = { ...(recentlySaved.checklist || {}) };
      result = recentlySaved.result || 'PENDING';
      remarks = recentlySaved.remarks || '';
    } else if (hasSavedServerData && savedInterview) {
      checklist = { ...(savedInterview.checklist || {}) };
      result = savedInterview.result || 'PENDING';
      remarks = savedInterview.remarks || '';
    } else if (hasLocalDraft && existingLocal) {
      checklist = { ...(existingLocal.checklist || {}) };
      result = existingLocal.result || 'PENDING';
      remarks = existingLocal.remarks || '';
    }

    nextRows[r.id] = {
      regId: r.id,
      studentCode: r.studentCode,
      groupSpecificCode: r.groupSpecificCode,
      studentName: r.studentName,
      age: r.age,
      vasa: r.vasa,
      groupNumber: gNum,
      major: r.major,
      yearLevel: r.yearLevel,
      programType: r.programType,
      checklist,
      result,
      remarks,
    };
  });

  return nextRows;
}

export type InterviewSessionStatus = 'PASS' | 'NOT_PASS' | 'PENDING';

export type InterviewFinalStatus = 'PASS' | 'NOT_PASS' | 'NO_SYSTEM_DATA';

export type InterviewSummaryFailReason =
  | 'NONE'
  | 'NOT_PASS_ALL'
  | 'NOT_PASS_PARTIAL_ABSENT'
  | 'ABSENT_NO_EXAM'
  | 'GROUP_NOT_USING_SYSTEM';

export const DEFAULT_NO_SYSTEM_REMARK_TH =
  'พระวิปัสสนาจารย์ไม่ได้บันทึกผ่านระบบ (ตรวจสอบจากสมุดบัญชีสอบอารมณ์)';
export const DEFAULT_NO_SYSTEM_REMARK_EN =
  'Not recorded in system (check paper interview ledger)';

export interface StudentInterviewSummaryRow {
  regId: string;
  studentCode: string;
  groupSpecificCode?: string;
  studentName: string;
  groupNumber?: number;
  yearLevel?: number;
  vasa?: string | number;
  major?: string;
  s1: InterviewSessionStatus;
  s2: InterviewSessionStatus;
  s3: InterviewSessionStatus;
  passedCount: number;
  notPassedCount: number;
  evaluatedCount: number;
  groupHeldSessions: number[];
  denominator: number;
  finalStatus: InterviewFinalStatus;
  failReason: InterviewSummaryFailReason;
  ratioLabel: string;
  latestRemarks: string;
  isGroupNotUsingSystem: boolean;
}

export interface GroupInterviewSummaryStats {
  groupNumber: number;
  groupLabel: string;
  masters: string[];
  heldSessions: number[];
  isNotUsingSystem: boolean;
  total: number;
  passed: number;
  notPassed: number;
  noSystemData: number;
  failedByExam: number;
  failedByAbsent: number;
  passPercent: number;
}

function normalizeResult(val?: string | null): InterviewSessionStatus {
  if (val === 'PASS') return 'PASS';
  if (val === 'NOT_PASS') return 'NOT_PASS';
  return 'PENDING';
}

export function extractGroupNumber(r: Pick<EventRegistration, 'groupNumber' | 'groupName'>): number | undefined {
  if (r.groupNumber && r.groupNumber > 0) return r.groupNumber;
  if (r.groupName) {
    const parsed = parseInt(r.groupName.replace(/\D/g, ''), 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

/**
 * Core Vipassana Interview pass/fail evaluator across up to 3 sessions.
 *
 * Rules:
 * - Passed at least 1 session (1/1, 1/2, 2/2, 1/3, 2/3, 3/3) => PASS (สอบผ่าน)
 * - If the entire group has 0 recorded exam sessions in the system (groupHeldSessions.length === 0)
 *   and this student has 0 recorded evaluations => NO_SYSTEM_DATA (พระวิปัสสนาจารย์ไม่ได้บันทึกผ่านระบบ / ใช้สมุดบัญชีฯ)
 * - Otherwise, 0 passed sessions (failed 3/3, failed 2/2, failed 1/1, partial fail+absent, or absent while group used system) => NOT_PASS (สอบไม่ผ่าน)
 */
export function evaluateStudentInterviewSummary(params: {
  s1?: InterviewSessionStatus;
  s2?: InterviewSessionStatus;
  s3?: InterviewSessionStatus;
  groupHeldSessions?: number[];
}): {
  passedCount: number;
  notPassedCount: number;
  evaluatedCount: number;
  denominator: number;
  finalStatus: InterviewFinalStatus;
  failReason: InterviewSummaryFailReason;
  ratioLabel: string;
  isGroupNotUsingSystem: boolean;
} {
  const results: InterviewSessionStatus[] = [
    normalizeResult(params.s1),
    normalizeResult(params.s2),
    normalizeResult(params.s3),
  ];

  const passedCount = results.filter((x) => x === 'PASS').length;
  const notPassedCount = results.filter((x) => x === 'NOT_PASS').length;
  const evaluatedCount = passedCount + notPassedCount;
  const heldCount = params.groupHeldSessions ? params.groupHeldSessions.length : 0;
  const denominator = Math.max(evaluatedCount, heldCount);

  if (passedCount >= 1) {
    return {
      passedCount,
      notPassedCount,
      evaluatedCount,
      denominator,
      finalStatus: 'PASS',
      failReason: 'NONE',
      ratioLabel: `ผ่าน ${passedCount}/${denominator} ครั้ง`,
      isGroupNotUsingSystem: false,
    };
  }

  if (evaluatedCount === 0 && heldCount === 0) {
    return {
      passedCount: 0,
      notPassedCount: 0,
      evaluatedCount: 0,
      denominator: 0,
      finalStatus: 'NO_SYSTEM_DATA',
      failReason: 'GROUP_NOT_USING_SYSTEM',
      ratioLabel: 'ไม่มีข้อมูลในระบบ',
      isGroupNotUsingSystem: true,
    };
  }

  if (evaluatedCount === 0) {
    return {
      passedCount: 0,
      notPassedCount: 0,
      evaluatedCount: 0,
      denominator,
      finalStatus: 'NOT_PASS',
      failReason: 'ABSENT_NO_EXAM',
      ratioLabel: `ขาดสอบ (0/${denominator})`,
      isGroupNotUsingSystem: false,
    };
  }

  if (notPassedCount >= denominator) {
    return {
      passedCount: 0,
      notPassedCount,
      evaluatedCount,
      denominator,
      finalStatus: 'NOT_PASS',
      failReason: 'NOT_PASS_ALL',
      ratioLabel: `ไม่ผ่าน ${notPassedCount}/${denominator} ครั้ง`,
      isGroupNotUsingSystem: false,
    };
  }

  return {
    passedCount: 0,
    notPassedCount,
    evaluatedCount,
    denominator,
    finalStatus: 'NOT_PASS',
    failReason: 'NOT_PASS_PARTIAL_ABSENT',
    ratioLabel: `ไม่ผ่าน ${notPassedCount}/${denominator} (ขาดสอบบางครั้ง)`,
    isGroupNotUsingSystem: false,
  };
}

/**
 * Determine which sessions (1, 2, 3) were actually conducted for each group,
 * merging any unsaved local edits from the currently active session.
 */
export function buildInterviewSummaryData(params: {
  registrations: EventRegistration[];
  event: StudentEvent;
  activeSession?: number;
  localRows?: Record<string, EditableInterviewRow>;
  recentlySavedBySession?: Record<number, Record<string, EditableInterviewRow>>;
}): {
  studentSummaries: StudentInterviewSummaryRow[];
  groupSummaries: GroupInterviewSummaryStats[];
} {
  const { registrations, event, activeSession, localRows, recentlySavedBySession } = params;

  const resolveSessionEntry = (
    r: EventRegistration,
    sessionNum: 1 | 2 | 3
  ): { result: InterviewSessionStatus; remarks: string } => {
    const saved: VipassanaInterviewEntry | undefined = r.vipassanaInterviews?.[`s${sessionNum}`];
    const local = activeSession === sessionNum && localRows ? localRows[r.id] : undefined;
    if (local) {
      return {
        result: normalizeResult(local.result),
        remarks: local.remarks || saved?.remarks || '',
      };
    }
    const recentSaved = recentlySavedBySession?.[sessionNum]?.[r.id];
    if (recentSaved) {
      return {
        result: normalizeResult(recentSaved.result),
        remarks: recentSaved.remarks || saved?.remarks || '',
      };
    }
    return {
      result: normalizeResult(saved?.result),
      remarks: saved?.remarks || '',
    };
  };

  // Pass 1: collect per-registration raw results and detect held sessions per group
  const rawList = registrations.map((r) => {
    const groupNumber = extractGroupNumber(r);
    const e1 = resolveSessionEntry(r, 1);
    const e2 = resolveSessionEntry(r, 2);
    const e3 = resolveSessionEntry(r, 3);
    const latestRemarks = e3.remarks.trim() || e2.remarks.trim() || e1.remarks.trim() || '';
    return {
      reg: r,
      groupNumber,
      s1: e1.result,
      s2: e2.result,
      s3: e3.result,
      latestRemarks,
    };
  });

  const heldSessionsByGroup = new Map<number, Set<number>>();
  rawList.forEach((item) => {
    const gKey = item.groupNumber ?? 0;
    if (!heldSessionsByGroup.has(gKey)) heldSessionsByGroup.set(gKey, new Set<number>());
    const set = heldSessionsByGroup.get(gKey)!;
    if (item.s1 === 'PASS' || item.s1 === 'NOT_PASS') set.add(1);
    if (item.s2 === 'PASS' || item.s2 === 'NOT_PASS') set.add(2);
    if (item.s3 === 'PASS' || item.s3 === 'NOT_PASS') set.add(3);
  });

  // Pass 2: compute per-student summary rows
  const studentSummaries: StudentInterviewSummaryRow[] = rawList.map((item) => {
    const gKey = item.groupNumber ?? 0;
    const heldSessions = Array.from(heldSessionsByGroup.get(gKey) || []).sort((a, b) => a - b);
    const evalRes = evaluateStudentInterviewSummary({
      s1: item.s1,
      s2: item.s2,
      s3: item.s3,
      groupHeldSessions: heldSessions,
    });

    return {
      regId: item.reg.id,
      studentCode: item.reg.studentCode,
      groupSpecificCode: item.reg.groupSpecificCode,
      studentName: item.reg.studentName,
      groupNumber: item.groupNumber,
      yearLevel: item.reg.yearLevel,
      vasa: item.reg.vasa,
      major: item.reg.major,
      s1: item.s1,
      s2: item.s2,
      s3: item.s3,
      passedCount: evalRes.passedCount,
      notPassedCount: evalRes.notPassedCount,
      evaluatedCount: evalRes.evaluatedCount,
      groupHeldSessions: heldSessions,
      denominator: evalRes.denominator,
      finalStatus: evalRes.finalStatus,
      failReason: evalRes.failReason,
      ratioLabel: evalRes.ratioLabel,
      latestRemarks: item.latestRemarks,
      isGroupNotUsingSystem: evalRes.isGroupNotUsingSystem,
    };
  });

  // Pass 3: aggregate group-by-group statistics
  const groupBuckets = new Map<number, StudentInterviewSummaryRow[]>();
  studentSummaries.forEach((row) => {
    const gNum = row.groupNumber ?? 0;
    const arr = groupBuckets.get(gNum) || [];
    arr.push(row);
    groupBuckets.set(gNum, arr);
  });

  const assignments = event.meditationConfig?.groupAssignments || {};
  const groupSummaries: GroupInterviewSummaryStats[] = Array.from(groupBuckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([gNum, members]) => {
      const heldSessions = Array.from(heldSessionsByGroup.get(gNum) || []).sort((a, b) => a - b);
      const isNotUsingSystem = heldSessions.length === 0;
      const passed = members.filter((m) => m.finalStatus === 'PASS').length;
      const notPassed = members.filter((m) => m.finalStatus === 'NOT_PASS').length;
      const noSystemData = members.filter((m) => m.finalStatus === 'NO_SYSTEM_DATA').length;
      const failedByAbsent = members.filter(
        (m) => m.finalStatus === 'NOT_PASS' && m.failReason === 'ABSENT_NO_EXAM'
      ).length;
      const failedByExam = notPassed - failedByAbsent;
      const gConf = gNum > 0 ? assignments[String(gNum)] : undefined;
      const masters = (gConf?.vipassanaMasters || []).filter(Boolean);
      const customName = gConf?.groupName?.trim();
      const isRedundantGroupName =
        customName &&
        new RegExp(`^(กลุ่ม(ที่)?|group)\\s*0*${gNum}$`, 'i').test(customName);
      const groupLabel =
        gNum > 0
          ? customName && !isRedundantGroupName
            ? `กลุ่ม ${gNum} (${customName})`
            : `กลุ่ม ${gNum}`
          : 'ยังไม่ระบุกลุ่ม';

      return {
        groupNumber: gNum,
        groupLabel,
        masters,
        heldSessions,
        isNotUsingSystem,
        total: members.length,
        passed,
        notPassed,
        noSystemData,
        failedByExam,
        failedByAbsent,
        passPercent:
          !isNotUsingSystem && members.length > 0
            ? Math.round((passed / members.length) * 100)
            : 0,
      };
    });

  return { studentSummaries, groupSummaries };
}
