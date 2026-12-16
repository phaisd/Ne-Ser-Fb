'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Printer,
  FileSpreadsheet,
  FileText,
  Filter,
  Type,
  Plus,
  Trash2,
  RotateCcw,
  Edit3,
} from 'lucide-react';
import type { StudentEvent, EventRegistration, VipassanaEvaluationCriteria } from '@/types/event';
import type { StudentEvaluationRow } from '../VipassanaCombinedEvaluationModal';
import { downloadXlsx, type XlsxSheet } from '@/lib/utils/xlsx-export';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { getEventTypeProfile } from '@/lib/events/eventTypeConfig';
import {
  formatCriteriaExecutiveBadge,
  formatCriteriaShortSummary,
  resolveEvaluationCriteria,
} from './evaluationCriteriaHelpers';
import {
  computeEvaluationStats,
  filterEvaluationRowsByGroups,
  filterRegistrationsByGroups,
  formatGroupsToInput,
  formatSelectedGroupsLabel,
  parseGroupFilterInput,
  toThaiDigits,
  UNASSIGNED_GROUP_KEY,
} from './groupPrintFilterHelpers';
import {
  DEFAULT_OFFICIAL_FONT_FAMILY,
  OFFICIAL_FONT_SIZE_PRESETS,
  OFFICIAL_LINE_HEIGHT_OPTIONS,
  OFFICIAL_THAI_FONT_OPTIONS,
} from './officialPrintTypography';

interface DecisionOption {
  id: string;
  label: string;
  checked: boolean;
}

interface VipassanaExecutiveReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  evaluationRows: StudentEvaluationRow[];
  criteria?: VipassanaEvaluationCriteria;
  initialSelectedGroups?: number[];
  stats: {
    total: number;
    passed: number;
    review: number;
    failed: number;
    certIssued: number;
  };
}

function formatTodayThaiDate(): string {
  const today = new Date();
  const thMonths = [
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
  const thYear = today.getFullYear() + 543;
  return `${toThaiDigits(today.getDate())} ${thMonths[today.getMonth()]} ${toThaiDigits(thYear)}`;
}

const DEFAULT_SECTION4_CLOSING = 'จึงเรียนมาเพื่อโปรดทราบและพิจารณาอนุมัติ';

const DEFAULT_DECISION_OPTIONS: DecisionOption[] = [
  { id: 'opt-1', label: 'ทราบ', checked: false },
  { id: 'opt-2', label: 'อนุมัติผลการประเมินและให้ออกวุฒิบัตรได้', checked: false },
];

interface SavedMemoDraft {
  fontFamily?: string;
  bodyFontSizePt?: number;
  titleFontSizePt?: number;
  lineHeight?: number;
  memoDepartment?: string;
  memoNo?: string;
  memoDate?: string;
  memoSubject?: string;
  memoRecipient?: string;
  para1Text?: string;
  para2Text?: string;
  section3Heading?: string;
  customObservations?: string;
  section4Heading?: string;
  section4Intro?: string;
  customSection4Items?: string[] | null;
  section4Closing?: string;
  leftSignPrefix?: string;
  masterChairmanName?: string;
  masterChairmanTitle?: string;
  leftSignDate?: string;
  rightSignPrefix?: string;
  coordinatorName?: string;
  coordinatorTitle?: string;
  rightSignDate?: string;
  decisionBoxTitle?: string;
  decisionOptions?: DecisionOption[];
  decisionExtraNote?: string;
  executiveSignPrefix?: string;
  deanName?: string;
  deanTitle?: string;
  executiveSignDate?: string;
}

function readSavedMemoDraft(storageKey: string): SavedMemoDraft {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SavedMemoDraft) : {};
  } catch {
    return {};
  }
}

export const VipassanaExecutiveReportModal: React.FC<VipassanaExecutiveReportModalProps> = ({
  isOpen,
  onClose,
  event,
  registrations,
  evaluationRows,
  criteria,
  initialSelectedGroups = [],
}) => {
  const typeProfile = useMemo(() => getEventTypeProfile(event), [event]);
  const isMeditation = typeProfile.isMeditation;
  const certLabel = typeProfile.certTitleTh;
  const eventYearTh = toThaiDigits(event.academicYear || '2569');

  const activeCriteria = useMemo(
    () => criteria || resolveEvaluationCriteria(event),
    [criteria, event]
  );

  const storageKey = `vipassana_exec_memo_v2_${event.id}`;
  const [initialDraft] = useState<SavedMemoDraft>(() => readSavedMemoDraft(storageKey));

  // Available groups (including unassigned if present)
  const { availableGroups, hasUnassigned } = useMemo(() => {
    const s = new Set<number>();
    let unassigned = false;
    evaluationRows.forEach((r) => {
      if (r.groupNumber && r.groupNumber > 0) s.add(r.groupNumber);
      else unassigned = true;
    });
    return {
      availableGroups: Array.from(s).sort((a, b) => a - b),
      hasUnassigned: unassigned,
    };
  }, [evaluationRows]);

  // Group Filter for Printing & Export
  const [selectedGroups, setSelectedGroups] = useState<number[]>(initialSelectedGroups);
  const [groupInputText, setGroupInputText] = useState<string>(
    formatGroupsToInput(initialSelectedGroups)
  );
  const [customGroupScopeText, setCustomGroupScopeText] = useState<string>('');
  const [showGroupSummaryTable, setShowGroupSummaryTable] = useState<boolean>(false);
  const [includeStudentAppendix, setIncludeStudentAppendix] = useState<boolean>(false);

  // Scoped rows & registrations based on group filter
  const scopedRows = useMemo(
    () => filterEvaluationRowsByGroups(evaluationRows, selectedGroups),
    [evaluationRows, selectedGroups]
  );
  const scopedRegistrations = useMemo(
    () => filterRegistrationsByGroups(registrations, selectedGroups),
    [registrations, selectedGroups]
  );
  const scopedStats = useMemo(() => computeEvaluationStats(scopedRows), [scopedRows]);

  const defaultGroupScopeLabel = useMemo(
    () =>
      selectedGroups.length > 0
        ? formatSelectedGroupsLabel(selectedGroups, registrations, event)
        : '',
    [selectedGroups, registrations, event]
  );
  const effectiveGroupScopeText = customGroupScopeText.trim() || defaultGroupScopeLabel;

  // Typography Settings (Official Thai Government Fonts & Adjustable Size)
  const [fontFamily, setFontFamily] = useState<string>(
    initialDraft.fontFamily || DEFAULT_OFFICIAL_FONT_FAMILY
  );
  const [bodyFontSizePt, setBodyFontSizePt] = useState<number>(
    typeof initialDraft.bodyFontSizePt === 'number' ? initialDraft.bodyFontSizePt : 16
  );
  const [titleFontSizePt, setTitleFontSizePt] = useState<number>(
    typeof initialDraft.titleFontSizePt === 'number' ? initialDraft.titleFontSizePt : 26
  );
  const [lineHeight, setLineHeight] = useState<number>(
    typeof initialDraft.lineHeight === 'number' ? initialDraft.lineHeight : 1.45
  );

  // Editable Formal Header Fields
  const [memoDepartment, setMemoDepartment] = useState<string>(
    initialDraft.memoDepartment ||
      'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย โทร. ๐๓๕-๒๔๘-๐๐๐ ต่อ ๘๓๒๓'
  );
  const [memoNo, setMemoNo] = useState<string>(initialDraft.memoNo || 'อว ๔๕.๐๓ / พิเศษ ๒๕๖๙');
  const [memoDate, setMemoDate] = useState<string>(
    () => initialDraft.memoDate || formatTodayThaiDate()
  );
  const defaultMemoSubject = `${typeProfile.memoSubjectPrefix} ประจำปีการศึกษา ${eventYearTh} และเสนอพิจารณาอนุมัติผล`;

  const [memoSubject, setMemoSubject] = useState<string>(
    initialDraft.memoSubject || defaultMemoSubject
  );
  const [memoRecipient, setMemoRecipient] = useState<string>(
    initialDraft.memoRecipient || 'คณบดีคณะพุทธศาสตร์'
  );

  // Editable Body Paragraphs 1 & 2 (auto-adapted to project type)
  const defaultPara1 = useMemo(
    () =>
      isMeditation
        ? `ตามที่ คณะพุทธศาสตร์ ได้ดำเนินการจัด ${event.title} ประจำปีการศึกษา ${eventYearTh} ระหว่างวันที่ ${
            event.startDate || '-'
          } ถึงวันที่ ${event.endDate || '-'} ณ ${
            event.location || 'อาคารปฏิบัติธรรมโพธิญาณมหาวิชชาลัย จ.นครปฐม'
          } ${typeProfile.memoObjectiveClauseTh} และบูรณาการการประเมินผล ๒ มิติ ได้แก่ มิติเวลาปฏิบัติธรรม ${toThaiDigits(
            activeCriteria.periodsPerDay
          )} ช่วงเวลาต่อวัน (ฐาน ${toThaiDigits(activeCriteria.totalDays)} วัน รวม ${toThaiDigits(
            activeCriteria.totalDays * activeCriteria.periodsPerDay
          )} รอบ) และมิติการสอบอารมณ์สติปัฏฐาน ๔ นั้น`
        : `ตามที่ คณะพุทธศาสตร์ ได้ดำเนินการจัด ${event.title} ประจำปีการศึกษา ${eventYearTh} ระหว่างวันที่ ${
            event.startDate || '-'
          } ถึงวันที่ ${event.endDate || '-'} ณ ${
            event.location || 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'
          } ${typeProfile.memoObjectiveClauseTh} นั้น`,
    [event, activeCriteria, isMeditation, eventYearTh, typeProfile.memoObjectiveClauseTh]
  );
  const defaultPara2 = isMeditation
    ? 'บัดนี้ คณะทำงานพระวิปัสสนาจารย์และผู้รับผิดชอบโครงการได้ดำเนินโครงการและประมวลผลการเข้าร่วมปฏิบัติธรรมของนิสิตเรียบร้อยแล้ว จึงขอรายงานสรุปผลการประเมินโครงการ ดังนี้'
    : 'บัดนี้ คณะทำงานและผู้รับผิดชอบโครงการได้ดำเนินโครงการและประมวลผลการเข้าร่วมกิจกรรมของนิสิตและผู้เข้าร่วมเรียบร้อยแล้ว จึงขอรายงานสรุปผลการดำเนินโครงการ ดังนี้';

  const [para1Text, setPara1Text] = useState<string>(initialDraft.para1Text || defaultPara1);
  const [para2Text, setPara2Text] = useState<string>(initialDraft.para2Text || defaultPara2);

  // Section 3: Editable Observations
  const [section3Heading, setSection3Heading] = useState<string>(
    initialDraft.section3Heading || typeProfile.defaultObservationsHeading
  );
  const [customObservations, setCustomObservations] = useState<string>(
    initialDraft.customObservations || typeProfile.defaultObservationsBody
  );

  // Section 4: Editable Recommendations (Red Box 1)
  const [section4Heading, setSection4Heading] = useState<string>(
    initialDraft.section4Heading || '๔. ข้อเสนอเพื่อโปรดพิจารณา:'
  );
  const [section4Intro, setSection4Intro] = useState<string>(
    initialDraft.section4Intro || typeProfile.defaultSection4Intro
  );
  const [customSection4Items, setCustomSection4Items] = useState<string[] | null>(
    Array.isArray(initialDraft.customSection4Items) && initialDraft.customSection4Items.length > 0
      ? initialDraft.customSection4Items
      : null
  );
  const section4Items = useMemo<string[]>(() => {
    if (customSection4Items !== null) return customSection4Items;
    return [
      `๑. โปรดทราบผลการดำเนินโครงการ ${event.title} ประจำปีการศึกษา ${eventYearTh}`,
      `๒. โปรดพิจารณาอนุมัติผลการประเมินผู้ผ่านเกณฑ์ จำนวน ${scopedStats.passed} รูป/คน และเห็นชอบการออก${certLabel}ดิจิทัล`,
    ];
  }, [customSection4Items, scopedStats.passed, event.title, eventYearTh, certLabel]);

  const [section4Closing, setSection4Closing] = useState<string>(
    initialDraft.section4Closing || DEFAULT_SECTION4_CLOSING
  );

  // Signatures Row 1: Left (Red Box 2) & Right (Red Box 3)
  const [leftSignPrefix, setLeftSignPrefix] = useState<string>(
    initialDraft.leftSignPrefix || 'ลงชื่อ ...........................................................'
  );
  const [masterChairmanName, setMasterChairmanName] = useState<string>(
    initialDraft.masterChairmanName || 'พระมหาไพศาล ดิษฐพันธ์'
  );
  const [masterChairmanTitle, setMasterChairmanTitle] = useState<string>(
    initialDraft.masterChairmanTitle || typeProfile.leftSignerDefaultTitle
  );
  const [leftSignDate, setLeftSignDate] = useState<string>(
    () => initialDraft.leftSignDate || `วันที่ ${formatTodayThaiDate()}`
  );

  const [rightSignPrefix, setRightSignPrefix] = useState<string>(
    initialDraft.rightSignPrefix || 'ลงชื่อ ...........................................................'
  );
  const [coordinatorName, setCoordinatorName] = useState<string>(
    initialDraft.coordinatorName || event.coordinatorName || 'พระมหาสุรพงษ์ อาจารวํโส'
  );
  const [coordinatorTitle, setCoordinatorTitle] = useState<string>(
    initialDraft.coordinatorTitle ||
      event.coordinatorTitle ||
      'รองคณบดีฝ่ายวิชาการ คณะพุทธศาสตร์ / ผู้รับผิดชอบโครงการ'
  );
  const [rightSignDate, setRightSignDate] = useState<string>(
    () => initialDraft.rightSignDate || `วันที่ ${formatTodayThaiDate()}`
  );

  // Decision Box (Red Box 4) & Executive Signature (Red Box 5)
  const [decisionBoxTitle, setDecisionBoxTitle] = useState<string>(
    initialDraft.decisionBoxTitle || 'คำสั่งการ / ความเห็นของคณบดีคณะพุทธศาสตร์'
  );
  const [decisionOptions, setDecisionOptions] = useState<DecisionOption[]>(
    Array.isArray(initialDraft.decisionOptions) && initialDraft.decisionOptions.length > 0
      ? initialDraft.decisionOptions
      : DEFAULT_DECISION_OPTIONS
  );
  const [decisionExtraNote, setDecisionExtraNote] = useState<string>(
    initialDraft.decisionExtraNote || ''
  );
  const [executiveSignPrefix, setExecutiveSignPrefix] = useState<string>(
    initialDraft.executiveSignPrefix ||
      'ลงชื่อ ...........................................................'
  );
  const [deanName, setDeanName] = useState<string>(
    initialDraft.deanName || 'พระธรรมวัชรบัณฑิต, ศ.ดร.'
  );
  const [deanTitle, setDeanTitle] = useState<string>(
    initialDraft.deanTitle || 'คณบดีคณะพุทธศาสตร์'
  );
  const [executiveSignDate, setExecutiveSignDate] = useState<string>(
    initialDraft.executiveSignDate || 'วันที่ ......./......./.......'
  );

  // Auto-save draft changes to localStorage
  useEffect(() => {
    try {
      const payload: SavedMemoDraft = {
        fontFamily,
        bodyFontSizePt,
        titleFontSizePt,
        lineHeight,
        memoDepartment,
        memoNo,
        memoDate,
        memoSubject,
        memoRecipient,
        para1Text,
        para2Text,
        section3Heading,
        customObservations,
        section4Heading,
        section4Intro,
        customSection4Items,
        section4Closing,
        leftSignPrefix,
        masterChairmanName,
        masterChairmanTitle,
        leftSignDate,
        rightSignPrefix,
        coordinatorName,
        coordinatorTitle,
        rightSignDate,
        decisionBoxTitle,
        decisionOptions,
        decisionExtraNote,
        executiveSignPrefix,
        deanName,
        deanTitle,
        executiveSignDate,
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore quota / private browsing errors
    }
  }, [
    storageKey,
    fontFamily,
    bodyFontSizePt,
    titleFontSizePt,
    lineHeight,
    memoDepartment,
    memoNo,
    memoDate,
    memoSubject,
    memoRecipient,
    para1Text,
    para2Text,
    section3Heading,
    customObservations,
    section4Heading,
    section4Intro,
    customSection4Items,
    section4Closing,
    leftSignPrefix,
    masterChairmanName,
    masterChairmanTitle,
    leftSignDate,
    rightSignPrefix,
    coordinatorName,
    coordinatorTitle,
    rightSignDate,
    decisionBoxTitle,
    decisionOptions,
    decisionExtraNote,
    executiveSignPrefix,
    deanName,
    deanTitle,
    executiveSignDate,
  ]);

  const handleResetDefaults = () => {
    const todayStr = formatTodayThaiDate();
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    setFontFamily(DEFAULT_OFFICIAL_FONT_FAMILY);
    setBodyFontSizePt(16);
    setTitleFontSizePt(26);
    setLineHeight(1.45);
    setMemoDepartment(
      'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย โทร. ๐๓๕-๒๔๘-๐๐๐ ต่อ ๘๓๒๓'
    );
    setMemoNo('อว ๔๕.๐๓ / พิเศษ ๒๕๖๙');
    setMemoDate(todayStr);
    setMemoSubject(defaultMemoSubject);
    setMemoRecipient('คณบดีคณะพุทธศาสตร์');
    setPara1Text(defaultPara1);
    setPara2Text(defaultPara2);
    setSection3Heading(typeProfile.defaultObservationsHeading);
    setCustomObservations(typeProfile.defaultObservationsBody);
    setSection4Heading('๔. ข้อเสนอเพื่อโปรดพิจารณา:');
    setSection4Intro(typeProfile.defaultSection4Intro);
    setCustomSection4Items(null);
    setSection4Closing(DEFAULT_SECTION4_CLOSING);
    setLeftSignPrefix('ลงชื่อ ...........................................................');
    setMasterChairmanName('พระมหาไพศาล ดิษฐพันธ์');
    setMasterChairmanTitle(typeProfile.leftSignerDefaultTitle);
    setLeftSignDate(`วันที่ ${todayStr}`);
    setRightSignPrefix('ลงชื่อ ...........................................................');
    setCoordinatorName(event.coordinatorName || 'พระมหาสุรพงษ์ อาจารวํโส');
    setCoordinatorTitle(
      event.coordinatorTitle || 'รองคณบดีฝ่ายวิชาการ คณะพุทธศาสตร์ / ผู้รับผิดชอบโครงการ'
    );
    setRightSignDate(`วันที่ ${todayStr}`);
    setDecisionBoxTitle('คำสั่งการ / ความเห็นของคณบดีคณะพุทธศาสตร์');
    setDecisionOptions(DEFAULT_DECISION_OPTIONS);
    setDecisionExtraNote('');
    setExecutiveSignPrefix('ลงชื่อ ...........................................................');
    setDeanName('พระธรรมวัชรบัณฑิต, ศ.ดร.');
    setDeanTitle('คณบดีคณะพุทธศาสตร์');
    setExecutiveSignDate('วันที่ ......./......./.......');
  };

  // Group Filter handlers
  const handleGroupInputChange = (raw: string) => {
    setGroupInputText(raw);
    const parsed = parseGroupFilterInput(raw, availableGroups);
    setSelectedGroups(parsed.mode === 'ALL' ? [] : parsed.groups);
  };

  const toggleGroup = (g: number) => {
    setSelectedGroups((prev) => {
      const exists = prev.includes(g);
      const next = exists ? prev.filter((item) => item !== g) : [...prev, g].sort((a, b) => a - b);
      setGroupInputText(formatGroupsToInput(next));
      return next;
    });
  };

  const handleSelectAllGroups = () => {
    setSelectedGroups([]);
    setGroupInputText('');
    setCustomGroupScopeText('');
  };

  // Section 4 item helpers
  const handleUpdateSection4Item = (idx: number, value: string) => {
    setCustomSection4Items(section4Items.map((item, i) => (i === idx ? value : item)));
  };

  const handleAddSection4Item = () => {
    setCustomSection4Items([...section4Items, `${toThaiDigits(section4Items.length + 1)}. `]);
  };

  const handleRemoveSection4Item = (idx: number) => {
    setCustomSection4Items(section4Items.filter((_, i) => i !== idx));
  };

  // Decision option helpers
  const handleToggleDecisionOption = (id: string) => {
    setDecisionOptions((prev) =>
      prev.map((opt) => (opt.id === id ? { ...opt, checked: !opt.checked } : opt))
    );
  };

  const handleEditDecisionOptionLabel = (id: string, label: string) => {
    setDecisionOptions((prev) =>
      prev.map((opt) => (opt.id === id ? { ...opt, label } : opt))
    );
  };

  const handleAddDecisionOption = () => {
    setDecisionOptions((prev) => [
      ...prev,
      { id: `opt-${Date.now()}`, label: 'ความเห็นเพิ่มเติม...', checked: false },
    ]);
  };

  const handleRemoveDecisionOption = (id: string) => {
    setDecisionOptions((prev) => prev.filter((opt) => opt.id !== id));
  };

  // Compute Percentages (scoped by group filter)
  const passPercent =
    scopedStats.total > 0 ? ((scopedStats.passed / scopedStats.total) * 100).toFixed(2) : '0.00';
  const failPercent =
    scopedStats.total > 0 ? ((scopedStats.failed / scopedStats.total) * 100).toFixed(2) : '0.00';
  const reviewPercent =
    scopedStats.total > 0 ? ((scopedStats.review / scopedStats.total) * 100).toFixed(2) : '0.00';

  // Breakdown by Degree Level
  const degreeStats = useMemo(() => {
    const map = new Map<string, { total: number; passed: number; failed: number; review: number }>();
    ['ปริญญาตรี', 'ปริญญาโท', 'ปริญญาเอก'].forEach((d) => {
      map.set(d, { total: 0, passed: 0, failed: 0, review: 0 });
    });

    scopedRows.forEach((r) => {
      let deg = 'ปริญญาตรี';
      const rawDeg = String(r.degreeLevel || '').toLowerCase();
      if (rawDeg.includes('เอก') || rawDeg.includes('phd') || rawDeg.includes('doctor')) {
        deg = 'ปริญญาเอก';
      } else if (rawDeg.includes('โท') || rawDeg.includes('master')) {
        deg = 'ปริญญาโท';
      }

      const curr = map.get(deg) || { total: 0, passed: 0, failed: 0, review: 0 };
      curr.total += 1;
      if (r.overallStatus === 'PASSED') curr.passed += 1;
      else if (r.overallStatus === 'FAILED') curr.failed += 1;
      else curr.review += 1;
      map.set(deg, curr);
    });

    return Array.from(map.entries()).map(([deg, s]) => ({
      degree: deg,
      total: s.total,
      passed: s.passed,
      failed: s.failed,
      review: s.review,
      passPercent: s.total > 0 ? ((s.passed / s.total) * 100).toFixed(1) : '0.0',
    }));
  }, [scopedRows]);

  // Breakdown by Program Type (THAI vs ENGLISH)
  const programStats = useMemo(() => {
    let thaiTotal = 0;
    let thaiPassed = 0;
    let interTotal = 0;
    let interPassed = 0;

    scopedRows.forEach((r) => {
      if (r.programType === 'ENGLISH') {
        interTotal += 1;
        if (r.overallStatus === 'PASSED') interPassed += 1;
      } else {
        thaiTotal += 1;
        if (r.overallStatus === 'PASSED') thaiPassed += 1;
      }
    });

    return {
      thai: {
        total: thaiTotal,
        passed: thaiPassed,
        passPercent: thaiTotal > 0 ? ((thaiPassed / thaiTotal) * 100).toFixed(1) : '0.0',
      },
      inter: {
        total: interTotal,
        passed: interPassed,
        passPercent: interTotal > 0 ? ((interPassed / interTotal) * 100).toFixed(1) : '0.0',
      },
    };
  }, [scopedRows]);

  // Breakdown by Group
  const groupStats = useMemo(() => {
    const map = new Map<number, { total: number; passed: number; failed: number; review: number }>();
    scopedRows.forEach((r) => {
      const g = r.groupNumber && r.groupNumber > 0 ? r.groupNumber : UNASSIGNED_GROUP_KEY;
      const curr = map.get(g) || { total: 0, passed: 0, failed: 0, review: 0 };
      curr.total += 1;
      if (r.overallStatus === 'PASSED') curr.passed += 1;
      else if (r.overallStatus === 'FAILED') curr.failed += 1;
      else curr.review += 1;
      map.set(g, curr);
    });

    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([groupNum, s]) => ({
        groupNum,
        groupLabel:
          groupNum === UNASSIGNED_GROUP_KEY
            ? 'ยังไม่ระบุกลุ่ม'
            : formatGroupDisplay(
                groupNum,
                registrations,
                event.meditationConfig?.groupAssignments?.[String(groupNum)]?.groupName
              ),
        total: s.total,
        passed: s.passed,
        failed: s.failed,
        review: s.review,
        passPercent: s.total > 0 ? ((s.passed / s.total) * 100).toFixed(1) : '0.0',
      }));
  }, [scopedRows, registrations, event]);

  // Real comments aggregated from interview sessions (scoped)
  const actualMasterObservations = useMemo(() => {
    const list: Array<{ studentName: string; group?: number; session: number; remarks: string }> = [];
    scopedRegistrations.forEach((reg) => {
      const ints = reg.vipassanaInterviews;
      if (!ints) return;
      if (ints.s1?.remarks?.trim()) {
        list.push({
          studentName: reg.studentName,
          group: reg.groupNumber,
          session: 1,
          remarks: ints.s1.remarks.trim(),
        });
      }
      if (ints.s2?.remarks?.trim()) {
        list.push({
          studentName: reg.studentName,
          group: reg.groupNumber,
          session: 2,
          remarks: ints.s2.remarks.trim(),
        });
      }
      if (ints.s3?.remarks?.trim()) {
        list.push({
          studentName: reg.studentName,
          group: reg.groupNumber,
          session: 3,
          remarks: ints.s3.remarks.trim(),
        });
      }
    });
    return list;
  }, [scopedRegistrations]);

  // Handle Excel Export (reflects group filter and all edited fields)
  const handleExportExcel = () => {
    const groupSuffix = effectiveGroupScopeText
      ? `_${effectiveGroupScopeText.replace(/[/\\?%*:|"<>()\s]+/g, '_').slice(0, 24)}`
      : '';

    const sheet1Rows: Array<Array<string | number>> = [
      ['บันทึกข้อความสรุปผลโครงการสำหรับเสนอผู้บริหาร'],
      ['ส่วนงาน', memoDepartment],
      ['ที่', memoNo],
      ['วันที่', memoDate],
      ['เรื่อง', memoSubject],
      ['เรียน', memoRecipient],
      ...(effectiveGroupScopeText ? [['ขอบเขตกลุ่ม', effectiveGroupScopeText]] : []),
      [''],
      ['๑. ข้อมูลทั่วไปของโครงการ'],
      ['ชื่อโครงการ', event.title],
      ['สถานที่จัด', event.location || 'อาคารปฏิบัติธรรมโพธิญาณมหาวิชชาลัย จ.นครปฐม'],
      ['ระยะเวลา', `${event.startDate || '-'} ถึง ${event.endDate || '-'}`],
      [
        'เวลากิจกรรม',
        event.eventTime || `ปฏิบัติวิปัสสนากัมมัฏฐานต่อเนื่อง ${activeCriteria.periodsPerDay} ช่วงเวลาต่อวัน`,
      ],
      ['เกณฑ์ประเมินเวลาปฏิบัติ', formatCriteriaShortSummary(activeCriteria)],
      [''],
      ['๒. สรุปสถิติผลการเข้าร่วมและประเมินผลโครงการ (Key Performance Indicators)'],
      ['รายการสถิติ', 'จำนวน (รูป/คน)', 'คิดเป็นร้อยละ (%)'],
      ['นิสิตลงทะเบียนเข้าร่วมทั้งหมด', scopedStats.total, '100.00%'],
      [
        `ผู้ผ่านการประเมินตามเกณฑ์สมบูรณ์ (${formatCriteriaExecutiveBadge(activeCriteria)})`,
        scopedStats.passed,
        `${passPercent}%`,
      ],
      ['ผู้ไม่ผ่านเกณฑ์', scopedStats.failed, `${failPercent}%`],
      ['ผู้อยู่ในดุลยพินิจคณะกรรมการ/รอสอบซ่อม', scopedStats.review, `${reviewPercent}%`],
      [
        'ออกวุฒิบัตรดิจิทัลแล้ว',
        scopedStats.certIssued,
        scopedStats.total > 0 ? `${((scopedStats.certIssued / scopedStats.total) * 100).toFixed(2)}%` : '0.00%',
      ],
      [''],
      ['๓. สรุปผลจำแนกตามระดับการศึกษา'],
      ['ระดับการศึกษา', 'จำนวนทั้งหมด', 'ผ่านเกณฑ์', 'ไม่ผ่าน', 'รอผล', 'ร้อยละผู้ผ่าน (%)'],
      ...degreeStats.map((d) => [d.degree, d.total, d.passed, d.failed, d.review, `${d.passPercent}%`]),
      [''],
      ['๔. สรุปผลจำแนกตามหลักสูตรภาษา'],
      ['หลักสูตร', 'จำนวนทั้งหมด', 'ผ่านเกณฑ์', 'ร้อยละผู้ผ่าน (%)'],
      [
        'หลักสูตรภาษาไทย (Thai Program)',
        programStats.thai.total,
        programStats.thai.passed,
        `${programStats.thai.passPercent}%`,
      ],
      [
        'หลักสูตรนานาชาติ (International Program)',
        programStats.inter.total,
        programStats.inter.passed,
        `${programStats.inter.passPercent}%`,
      ],
      [''],
      [section3Heading],
      [customObservations],
      [''],
      [section4Heading],
      [section4Intro],
      ...section4Items.map((item) => [item]),
      [section4Closing],
      [''],
      ['ผู้รับรองและเสนอรายงาน'],
      [masterChairmanTitle, masterChairmanName, leftSignDate],
      [coordinatorTitle, coordinatorName, rightSignDate],
      [decisionBoxTitle, deanName, deanTitle],
    ];

    const sheet1: XlsxSheet = {
      name: 'บันทึกข้อความสรุปผล (Memo)',
      title: `บันทึกข้อความ: ${memoSubject}`,
      subtitle: `โครงการ: ${event.title}${effectiveGroupScopeText ? ` | กลุ่ม: ${effectiveGroupScopeText}` : ''} | วันที่ ${memoDate}`,
      headers: ['หัวข้อ / รายการ', 'รายละเอียด / ค่าสถิติ', 'หมายเหตุ / ร้อยละ'],
      rows: sheet1Rows,
      columnWidths: [38, 44, 30],
    };

    const sheet2Headers = ['กลุ่ม', 'จำนวนนิสิตทั้งหมด (รูป/คน)', 'ผ่านเกณฑ์', 'ไม่ผ่าน', 'รอผล', 'ร้อยละผู้ผ่าน (%)'];
    const sheet2Rows = groupStats.map((g) => [
      g.groupLabel,
      g.total,
      g.passed,
      g.failed,
      g.review,
      `${g.passPercent}%`,
    ]);

    const sheet2: XlsxSheet = {
      name: 'สถิติแยกตามกลุ่ม (By Group)',
      title: `สถิติการประเมินผลแยกตามกลุ่ม: ${event.title}`,
      subtitle: `ขอบเขต: ${effectiveGroupScopeText || 'ทุกกลุ่ม'} | ข้อมูล ณ วันที่ ${memoDate}`,
      headers: sheet2Headers,
      rows: sheet2Rows,
      columnWidths: [24, 24, 16, 16, 16, 20],
    };

    const sheet3Headers = ['ลำดับ', 'ชื่อ-นามสกุล นิสิต', 'กลุ่ม', 'สอบอารมณ์ครั้งที่', 'ข้อสังเกต / คำแนะนำสภาวะธรรม'];
    const sheet3Rows = actualMasterObservations.map((obs, idx) => [
      idx + 1,
      obs.studentName,
      obs.group ? `กลุ่มที่ ${obs.group}` : '-',
      `รอบที่ ${obs.session}`,
      obs.remarks,
    ]);

    const sheet3: XlsxSheet = {
      name: 'ข้อสังเกตพระวิปัสสนาจารย์',
      title: `รวบรวมข้อสังเกตและคำแนะนำสภาวะธรรมจากการสอบอารมณ์: ${event.title}`,
      subtitle: `จำนวน ${actualMasterObservations.length} รายการบันทึก`,
      headers: sheet3Headers,
      rows:
        sheet3Rows.length > 0
          ? sheet3Rows
          : [[1, '-', '-', '-', 'ยังไม่มีข้อความบันทึกสภาวะธรรมเพิ่มเติม']],
      columnWidths: [8, 28, 12, 18, 55],
    };

    downloadXlsx(
      `บันทึกข้อความสรุปผลโครงการ_${event.title.replace(/\s+/g, '_')}${groupSuffix}.xlsx`,
      [sheet1, sheet2, sheet3]
    );
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in print:p-0 print:bg-white print:static print:block print:overflow-visible">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 14mm 15mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .exec-memo-page-break {
            page-break-before: always;
            break-before: page;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl w-full max-w-5xl max-h-[96vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-h-none print:h-auto print:w-full print:p-0 print:static print:block print:overflow-visible">
        {/* Top Control Bar (Screen Only) */}
        <div className="print:hidden px-5 py-3.5 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <FileText className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                  บันทึกข้อความสรุปผลโครงการสำหรับเสนอผู้บริหาร (Executive Summary Report)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-400 text-amber-950 whitespace-nowrap">
                  แบบฟอร์มทางการ
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-emerald-200/90 truncate max-w-xl">
                {event.title} • ฟอนต์ราชการปรับขนาดได้ • แก้ไขข้อความทุกส่วนได้โดยตรงก่อนพิมพ์ A4
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 hover:text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border border-white/15"
              title="รีเซ็ตข้อความและการตั้งค่าฟอนต์กลับเป็นค่าเริ่มต้น"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">คืนค่าเริ่มต้น</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="ส่งออกเอกสารสรุปผลและสถิติเป็นไฟล์ Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>ส่งออก Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md"
              title="สั่งพิมพ์เอกสาร A4 หรือบันทึกเป็น PDF"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์บันทึกข้อความ (PDF / A4)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Customization Toolbar: Official Font, Font Size & Group Filter for Print (Screen Only) */}
        <div className="print:hidden px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2 text-xs shrink-0">
          {/* Row 1: Official Thai Font & Font Size Customization */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-indigo-200 shadow-2xs">
              <Type className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="font-bold text-slate-600 whitespace-nowrap">ฟอนต์ราชการ:</span>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="bg-transparent font-bold text-indigo-950 outline-none cursor-pointer"
                title="เลือกแบบอักษรมาตรฐานหนังสือราชการ"
              >
                {OFFICIAL_THAI_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Body Font Size */}
            <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl border border-indigo-200 shadow-2xs">
              <span className="font-bold text-slate-600 mr-1 whitespace-nowrap">ขนาดเนื้อหา:</span>
              <button
                type="button"
                onClick={() => setBodyFontSizePt((s) => Math.max(10, s - 1))}
                className="w-6 h-6 rounded-lg bg-indigo-50 hover:bg-indigo-100 font-bold text-indigo-900 cursor-pointer"
                title="ลดขนาดตัวอักษรเนื้อหา"
              >
                -
              </button>
              <span className="w-11 text-center font-black text-indigo-950">
                {bodyFontSizePt}pt
              </span>
              <button
                type="button"
                onClick={() => setBodyFontSizePt((s) => Math.min(24, s + 1))}
                className="w-6 h-6 rounded-lg bg-indigo-50 hover:bg-indigo-100 font-bold text-indigo-900 cursor-pointer"
                title="เพิ่มขนาดตัวอักษรเนื้อหา"
              >
                +
              </button>
              <div className="hidden md:flex items-center gap-1 ml-1 pl-1.5 border-l border-slate-200">
                {OFFICIAL_FONT_SIZE_PRESETS.map((p) => (
                  <button
                    key={p.pt}
                    type="button"
                    onClick={() => setBodyFontSizePt(p.pt)}
                    className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold cursor-pointer ${
                      bodyFontSizePt === p.pt
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Heading Font Size */}
            <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
              <span className="font-bold text-slate-600 mr-0.5 whitespace-nowrap">หัวเรื่อง:</span>
              <button
                type="button"
                onClick={() => setTitleFontSizePt((s) => Math.max(18, s - 1))}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-slate-800 cursor-pointer"
              >
                -
              </button>
              <span className="w-10 text-center font-bold text-slate-900">
                {titleFontSizePt}pt
              </span>
              <button
                type="button"
                onClick={() => setTitleFontSizePt((s) => Math.min(36, s + 1))}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-slate-800 cursor-pointer"
              >
                +
              </button>
            </div>

            {/* Line Height */}
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
              <span className="font-bold text-slate-600 whitespace-nowrap">ระยะบรรทัด:</span>
              <select
                value={lineHeight}
                onChange={(e) => setLineHeight(parseFloat(e.target.value))}
                className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer"
              >
                {OFFICIAL_LINE_HEIGHT_OPTIONS.map((lh) => (
                  <option key={lh.value} value={lh.value}>
                    {lh.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Group Filter / Input for Printing */}
          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-emerald-300 shadow-2xs">
              <Filter className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="font-bold text-emerald-950 whitespace-nowrap">
                กรอก/กรองกลุ่มพิมพ์:
              </span>
              <input
                type="text"
                value={groupInputText}
                onChange={(e) => handleGroupInputChange(e.target.value)}
                placeholder="เช่น 1, 3 หรือ 1-4 (ว่าง = ทุกกลุ่ม)"
                className="w-44 sm:w-52 bg-transparent outline-none font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400"
              />
              {selectedGroups.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllGroups}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="ล้างตัวกรองกลุ่ม"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Editable Group Scope Display Label */}
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 flex-1 min-w-[200px]">
              <Edit3 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="font-bold text-slate-600 whitespace-nowrap">ข้อความกลุ่มบนเอกสาร:</span>
              <input
                type="text"
                value={customGroupScopeText}
                onChange={(e) => setCustomGroupScopeText(e.target.value)}
                placeholder={defaultGroupScopeLabel || 'ทุกกลุ่ม (ไม่แสดงบรรทัดขอบเขต)'}
                className="bg-transparent outline-none font-semibold text-slate-800 w-full placeholder:text-slate-400"
              />
            </div>

            <label className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={showGroupSummaryTable}
                onChange={(e) => setShowGroupSummaryTable(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>ตารางแยกกลุ่ม</span>
            </label>

            <label className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includeStudentAppendix}
                onChange={(e) => setIncludeStudentAppendix(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>แนบรายชื่อนิสิตท้ายเอกสาร</span>
            </label>
          </div>

          {/* Row 3: Quick Clickable Group Chips */}
          {availableGroups.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-slate-500 text-[11px] mr-0.5">เลือกกลุ่มด่วน:</span>
              <button
                type="button"
                onClick={handleSelectAllGroups}
                className={`px-2 py-0.5 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                  selectedGroups.length === 0
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                ทุกกลุ่ม ({evaluationRows.length})
              </button>
              {availableGroups.map((g) => {
                const active = selectedGroups.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGroup(g)}
                    className={`px-2 py-0.5 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {formatGroupDisplay(
                      g,
                      registrations,
                      event.meditationConfig?.groupAssignments?.[String(g)]?.groupName
                    )}
                  </button>
                );
              })}
              {hasUnassigned && (
                <button
                  type="button"
                  onClick={() => toggleGroup(UNASSIGNED_GROUP_KEY)}
                  className={`px-2 py-0.5 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                    selectedGroups.includes(UNASSIGNED_GROUP_KEY)
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  ยังไม่ระบุกลุ่ม
                </button>
              )}
              <span className="ml-auto text-[11px] text-amber-800 font-semibold hidden sm:inline">
                💡 คลิกข้อความในเอกสารเพื่อแก้ไข เพิ่มเติม หรือปรับแต่งได้ทันที
              </span>
            </div>
          )}
        </div>

        {/* Scrollable Printable Memo Container */}
        <div className="p-4 sm:p-8 overflow-y-auto flex-1 bg-slate-100 print:bg-white print:p-0 print:overflow-visible">
          {/* A4 Paper Sheet Canvas */}
          <div
            style={{
              fontFamily,
              fontSize: `${bodyFontSizePt}pt`,
              lineHeight,
            }}
            className="max-w-[210mm] mx-auto bg-white p-8 sm:p-12 rounded-2xl shadow-lg border border-slate-200 print:border-none print:shadow-none print:rounded-none print:p-2 text-slate-900"
          >
            {/* Header: MCU Emblem & Official Title */}
            <div className="relative border-b-2 border-slate-900 pb-3 mb-4">
              <div className="flex items-center justify-between">
                <div
                  className="w-16 h-16 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center font-bold text-slate-500 shrink-0 print:border-black"
                  style={{ fontSize: '0.68em' }}
                >
                  [ตรา มจร]
                </div>
                <div className="text-center flex-1 pr-16">
                  <h1
                    className="font-bold tracking-wider text-slate-900"
                    style={{ fontSize: `${titleFontSizePt}pt`, lineHeight: 1.15 }}
                  >
                    บันทึกข้อความ
                  </h1>
                </div>
              </div>

              {/* Memo Formal Meta Table (All Fields Editable) */}
              <div className="grid grid-cols-12 gap-y-1 pt-3">
                <div className="col-span-12 flex items-baseline gap-2">
                  <span className="font-bold shrink-0">ส่วนงาน</span>
                  <input
                    type="text"
                    value={memoDepartment}
                    onChange={(e) => setMemoDepartment(e.target.value)}
                    className="font-normal text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 flex-1 print:border-none"
                  />
                </div>
                <div className="col-span-6 flex items-baseline gap-2">
                  <span className="font-bold shrink-0">ที่</span>
                  <input
                    type="text"
                    value={memoNo}
                    onChange={(e) => setMemoNo(e.target.value)}
                    className="font-normal text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 w-full print:border-none"
                  />
                </div>
                <div className="col-span-6 flex items-baseline justify-end gap-2">
                  <span className="font-bold shrink-0">วันที่</span>
                  <input
                    type="text"
                    value={memoDate}
                    onChange={(e) => setMemoDate(e.target.value)}
                    className="font-normal text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 text-right print:border-none w-52"
                  />
                </div>
                <div className="col-span-12 flex items-baseline gap-2 pt-0.5">
                  <span className="font-bold shrink-0">เรื่อง</span>
                  <input
                    type="text"
                    value={memoSubject}
                    onChange={(e) => setMemoSubject(e.target.value)}
                    className="font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 flex-1 print:border-none"
                  />
                </div>
                {effectiveGroupScopeText && (
                  <div className="col-span-12 flex items-baseline gap-2">
                    <span className="font-bold shrink-0">กลุ่ม</span>
                    <span className="font-semibold text-emerald-900 print:text-black flex-1">
                      {effectiveGroupScopeText}
                    </span>
                  </div>
                )}
                <div className="col-span-12 flex items-baseline gap-2 pt-1 border-t border-slate-200 print:border-black mt-1">
                  <span className="font-bold shrink-0">เรียน</span>
                  <input
                    type="text"
                    value={memoRecipient}
                    onChange={(e) => setMemoRecipient(e.target.value)}
                    className="font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 flex-1 print:border-none"
                  />
                </div>
              </div>
            </div>

            {/* Memo Content Body */}
            <div className="space-y-3 text-slate-900">
              {/* Paragraph 1: Background (Editable) */}
              <div>
                <textarea
                  rows={3}
                  value={para1Text}
                  onChange={(e) => setPara1Text(e.target.value)}
                  className="print:hidden w-full p-2 rounded-lg border border-transparent hover:border-amber-300 focus:border-amber-500 focus:bg-amber-50/20 bg-transparent outline-none text-justify resize-y leading-relaxed"
                />
                <p className="hidden print:block indent-10 text-justify whitespace-pre-wrap">
                  {para1Text}
                </p>
              </div>

              {/* Paragraph 2: Executive Results Summary (Editable) */}
              <div>
                <textarea
                  rows={2}
                  value={para2Text}
                  onChange={(e) => setPara2Text(e.target.value)}
                  className="print:hidden w-full p-2 rounded-lg border border-transparent hover:border-amber-300 focus:border-amber-500 focus:bg-amber-50/20 bg-transparent outline-none text-justify resize-y leading-relaxed"
                />
                <p className="hidden print:block indent-10 text-justify whitespace-pre-wrap">
                  {para2Text}
                </p>
              </div>

              {/* Table 1: KPI Summary */}
              <div className="my-2 p-3 rounded-xl bg-slate-50 border border-slate-300 print:bg-white print:border-black break-inside-avoid">
                <div className="font-bold text-slate-900 mb-1.5 flex items-center justify-between gap-2">
                  <span>
                    ตารางที่ ๑ สรุปภาพรวมการประเมินผลโครงการ
                    {effectiveGroupScopeText ? ` (${effectiveGroupScopeText})` : ''}
                  </span>
                  <span className="text-emerald-700 print:text-black font-bold whitespace-nowrap">
                    ผ่านเกณฑ์ {passPercent}%
                  </span>
                </div>
                <table
                  className="w-full text-center border-collapse"
                  style={{ fontSize: '0.9em' }}
                >
                  <thead>
                    <tr className="bg-slate-200/80 print:bg-slate-100 text-slate-900 border-y border-slate-400 print:border-black">
                      <th className="py-1.5 px-2 text-left">รายการสถิติการประเมิน</th>
                      <th className="py-1.5 px-2">จำนวน (รูป/คน)</th>
                      <th className="py-1.5 px-2">คิดเป็นร้อยละ (%)</th>
                      <th className="py-1.5 px-2">สถานะวุฒิบัตรดิจิทัล</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 print:divide-black">
                    <tr>
                      <td className="py-1 px-2 text-left font-semibold">
                        ๑. นิสิตลงทะเบียนเข้าร่วมโครงการทั้งหมด
                      </td>
                      <td className="py-1 px-2 font-bold">{scopedStats.total}</td>
                      <td className="py-1 px-2 font-bold">๑๐๐.๐๐ %</td>
                      <td className="py-1 px-2 text-slate-500 print:text-black">-</td>
                    </tr>
                    <tr className="bg-emerald-50/70 print:bg-white font-bold text-emerald-950 print:text-black">
                      <td className="py-1 px-2 text-left">
                        ๒. ผู้ผ่านเกณฑ์มาตรฐานสมบูรณ์ ({formatCriteriaExecutiveBadge(activeCriteria)})
                      </td>
                      <td className="py-1 px-2 font-bold text-emerald-700 print:text-black">
                        {scopedStats.passed}
                      </td>
                      <td className="py-1 px-2 font-bold text-emerald-700 print:text-black">
                        {passPercent} %
                      </td>
                      <td className="py-1 px-2 font-semibold text-emerald-800 print:text-black">
                        พร้อมออกวุฒิบัตรดิจิทัล
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-left">
                        ๓. ผู้อยู่ในดุลยพินิจคณะกรรมการ / รอสอบซ่อม
                      </td>
                      <td className="py-1 px-2 font-bold text-amber-700 print:text-black">
                        {scopedStats.review}
                      </td>
                      <td className="py-1 px-2 text-amber-800 print:text-black">{reviewPercent} %</td>
                      <td className="py-1 px-2 text-amber-800 print:text-black">รอผลการสอบซ่อม</td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-left">๔. ผู้ไม่ผ่านเกณฑ์การประเมิน</td>
                      <td className="py-1 px-2 font-bold text-rose-700 print:text-black">
                        {scopedStats.failed}
                      </td>
                      <td className="py-1 px-2 text-rose-800 print:text-black">{failPercent} %</td>
                      <td className="py-1 px-2 text-rose-800 print:text-black">ไม่อนุมัติวุฒิบัตร</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Sub-tables: Degree Level & Program Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2 break-inside-avoid">
                <div className="p-2.5 rounded-xl border border-slate-300 print:border-black">
                  <div className="font-bold text-slate-900 mb-1" style={{ fontSize: '0.92em' }}>
                    ตารางที่ ๒ จำแนกตามระดับการศึกษา
                  </div>
                  <table
                    className="w-full text-center border-collapse"
                    style={{ fontSize: '0.86em' }}
                  >
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 print:border-black font-bold">
                        <th className="py-1 text-left px-1.5">ระดับ</th>
                        <th className="py-1 px-1">รวม</th>
                        <th className="py-1 px-1 text-emerald-700 print:text-black">ผ่าน</th>
                        <th className="py-1 px-1 text-rose-700 print:text-black">ไม่ผ่าน</th>
                        <th className="py-1 px-1">ร้อยละ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 print:divide-black">
                      {degreeStats.map((d) => (
                        <tr key={d.degree}>
                          <td className="py-1 px-1.5 text-left font-medium">{d.degree}</td>
                          <td className="py-1 px-1 font-bold">{d.total}</td>
                          <td className="py-1 px-1 text-emerald-700 print:text-black font-bold">
                            {d.passed}
                          </td>
                          <td className="py-1 px-1 text-rose-700 print:text-black">{d.failed}</td>
                          <td className="py-1 px-1 font-semibold">{d.passPercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-300 print:border-black">
                  <div className="font-bold text-slate-900 mb-1" style={{ fontSize: '0.92em' }}>
                    ตารางที่ ๓ จำแนกตามหลักสูตรภาษา
                  </div>
                  <table
                    className="w-full text-center border-collapse"
                    style={{ fontSize: '0.86em' }}
                  >
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 print:border-black font-bold">
                        <th className="py-1 text-left px-1.5">หลักสูตร</th>
                        <th className="py-1 px-1">รวม</th>
                        <th className="py-1 px-1 text-emerald-700 print:text-black">ผ่าน</th>
                        <th className="py-1 px-1">ร้อยละ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 print:divide-black">
                      <tr>
                        <td className="py-1 px-1.5 text-left font-medium">ภาคภาษาไทย</td>
                        <td className="py-1 px-1 font-bold">{programStats.thai.total}</td>
                        <td className="py-1 px-1 text-emerald-700 print:text-black font-bold">
                          {programStats.thai.passed}
                        </td>
                        <td className="py-1 px-1 font-semibold">{programStats.thai.passPercent}%</td>
                      </tr>
                      <tr>
                        <td className="py-1 px-1.5 text-left font-medium">นานาชาติ (Inter)</td>
                        <td className="py-1 px-1 font-bold">{programStats.inter.total}</td>
                        <td className="py-1 px-1 text-emerald-700 print:text-black font-bold">
                          {programStats.inter.passed}
                        </td>
                        <td className="py-1 px-1 font-semibold">
                          {programStats.inter.passPercent}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Optional Table: Breakdown by Group */}
              {showGroupSummaryTable && groupStats.length > 0 && (
                <div className="p-2.5 rounded-xl border border-slate-300 print:border-black break-inside-avoid">
                  <div className="font-bold text-slate-900 mb-1" style={{ fontSize: '0.92em' }}>
                    ตารางสรุปผลจำแนกตามกลุ่มปฏิบัติธรรม
                  </div>
                  <table
                    className="w-full text-center border-collapse"
                    style={{ fontSize: '0.86em' }}
                  >
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 print:border-black font-bold">
                        <th className="py-1 text-left px-2">กลุ่ม</th>
                        <th className="py-1 px-2">ทั้งหมด</th>
                        <th className="py-1 px-2">ผ่านเกณฑ์</th>
                        <th className="py-1 px-2">รอพิจารณา</th>
                        <th className="py-1 px-2">ไม่ผ่าน</th>
                        <th className="py-1 px-2">ร้อยละผ่าน</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 print:divide-black">
                      {groupStats.map((g) => (
                        <tr key={g.groupNum}>
                          <td className="py-1 px-2 text-left font-medium">{g.groupLabel}</td>
                          <td className="py-1 px-2 font-bold">{g.total}</td>
                          <td className="py-1 px-2 font-bold text-emerald-700 print:text-black">
                            {g.passed}
                          </td>
                          <td className="py-1 px-2 text-amber-700 print:text-black">{g.review}</td>
                          <td className="py-1 px-2 text-rose-700 print:text-black">{g.failed}</td>
                          <td className="py-1 px-2 font-semibold">{g.passPercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Section 3: Master Observations & Feedback (Editable + Full Print without Clipping) */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={section3Heading}
                    onChange={(e) => setSection3Heading(e.target.value)}
                    className="font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 flex-1 print:border-none"
                  />
                  <span
                    className="text-slate-400 font-normal print:hidden shrink-0"
                    style={{ fontSize: '0.72em' }}
                  >
                    (แก้ไขได้โดยตรง)
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={customObservations}
                  onChange={(e) => setCustomObservations(e.target.value)}
                  className="print:hidden w-full p-2.5 rounded-xl border border-slate-300 hover:border-amber-400 focus:border-amber-500 text-slate-900 bg-slate-50/50 outline-none resize-y"
                />
                <div className="hidden print:block whitespace-pre-wrap text-justify pl-2">
                  {customObservations}
                </div>
              </div>

              {/* Section 4: Recommendations for Decision — FULLY EDITABLE (Red Box 1) */}
              <div className="space-y-1.5 pt-1 rounded-xl print:rounded-none print:border-none print:p-0 sm:p-2 -mx-2 border border-dashed border-transparent hover:border-amber-300/80 transition">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={section4Heading}
                    onChange={(e) => setSection4Heading(e.target.value)}
                    className="font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500 flex-1 print:border-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddSection4Item}
                    className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold cursor-pointer shrink-0"
                    style={{ fontSize: '0.72em' }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>เพิ่มข้อเสนอ</span>
                  </button>
                </div>

                {/* Editable Intro Paragraph */}
                <div>
                  <textarea
                    rows={2}
                    value={section4Intro}
                    onChange={(e) => setSection4Intro(e.target.value)}
                    className="print:hidden w-full p-2 rounded-lg border border-slate-200 hover:border-amber-400 focus:border-amber-500 bg-slate-50/40 outline-none text-justify resize-y"
                  />
                  <p className="hidden print:block indent-10 text-justify whitespace-pre-wrap">
                    {section4Intro}
                  </p>
                </div>

                {/* Editable Numbered Proposal Items */}
                <div className="pl-4 sm:pl-8 space-y-1">
                  {section4Items.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 group">
                      <textarea
                        rows={1}
                        value={item}
                        onChange={(e) => handleUpdateSection4Item(idx, e.target.value)}
                        className="print:hidden flex-1 px-2 py-1 rounded-lg border border-slate-200 hover:border-amber-400 focus:border-amber-500 bg-white outline-none resize-y"
                      />
                      <div className="hidden print:block flex-1 whitespace-pre-wrap">{item}</div>
                      {section4Items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSection4Item(idx)}
                          className="print:hidden p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-60 group-hover:opacity-100 transition cursor-pointer shrink-0"
                          title="ลบข้อเสนอนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Editable Closing Sentence */}
                <div className="pt-1">
                  <input
                    type="text"
                    value={section4Closing}
                    onChange={(e) => setSection4Closing(e.target.value)}
                    className="print:hidden w-full px-2 py-1 rounded-lg border border-transparent hover:border-amber-400 focus:border-amber-500 bg-transparent outline-none indent-8"
                  />
                  <p className="hidden print:block indent-10">{section4Closing}</p>
                </div>
              </div>

              {/* Signatures: 3 Official Signing Blocks — ALL FULLY EDITABLE (Red Boxes 2, 3, 4, 5) */}
              <div className="pt-6 mt-4 border-t border-slate-200 print:border-black space-y-7">
                {/* Row 1: Left Signer (Red Box 2) & Right Signer (Red Box 3) */}
                <div
                  className="grid grid-cols-2 gap-6 sm:gap-8 text-center break-inside-avoid"
                  style={{ fontSize: '0.94em' }}
                >
                  {/* Left Signature Block (Red Box 2) */}
                  <div className="space-y-1 p-2 rounded-xl border border-dashed border-transparent hover:border-amber-300 transition print:border-none print:p-0">
                    <input
                      type="text"
                      value={leftSignPrefix}
                      onChange={(e) => setLeftSignPrefix(e.target.value)}
                      className="w-full text-center text-slate-500 print:text-black bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                    <div className="flex items-center justify-center gap-0.5 font-bold text-slate-900">
                      <span>(</span>
                      <input
                        type="text"
                        value={masterChairmanName}
                        onChange={(e) => setMasterChairmanName(e.target.value)}
                        className="text-center font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-slate-300 hover:border-amber-500 focus:border-amber-500 print:border-none w-56 max-w-full"
                      />
                      <span>)</span>
                    </div>
                    <div>
                      <textarea
                        rows={2}
                        value={masterChairmanTitle}
                        onChange={(e) => setMasterChairmanTitle(e.target.value)}
                        className="print:hidden w-full text-center text-slate-700 font-medium bg-transparent outline-none border border-transparent hover:border-amber-400 focus:border-amber-500 rounded resize-none"
                      />
                      <div className="hidden print:block text-black font-medium whitespace-pre-wrap">
                        {masterChairmanTitle}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={leftSignDate}
                      onChange={(e) => setLeftSignDate(e.target.value)}
                      style={{ fontSize: '0.9em' }}
                      className="w-full text-center text-slate-600 print:text-black bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  </div>

                  {/* Right Signature Block (Red Box 3) */}
                  <div className="space-y-1 p-2 rounded-xl border border-dashed border-transparent hover:border-amber-300 transition print:border-none print:p-0">
                    <input
                      type="text"
                      value={rightSignPrefix}
                      onChange={(e) => setRightSignPrefix(e.target.value)}
                      className="w-full text-center text-slate-500 print:text-black bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                    <div className="flex items-center justify-center gap-0.5 font-bold text-slate-900">
                      <span>(</span>
                      <input
                        type="text"
                        value={coordinatorName}
                        onChange={(e) => setCoordinatorName(e.target.value)}
                        className="text-center font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-slate-300 hover:border-amber-500 focus:border-amber-500 print:border-none w-56 max-w-full"
                      />
                      <span>)</span>
                    </div>
                    <div>
                      <textarea
                        rows={2}
                        value={coordinatorTitle}
                        onChange={(e) => setCoordinatorTitle(e.target.value)}
                        className="print:hidden w-full text-center text-slate-700 font-medium bg-transparent outline-none border border-transparent hover:border-amber-400 focus:border-amber-500 rounded resize-none"
                      />
                      <div className="hidden print:block text-black font-medium whitespace-pre-wrap">
                        {coordinatorTitle}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={rightSignDate}
                      onChange={(e) => setRightSignDate(e.target.value)}
                      style={{ fontSize: '0.9em' }}
                      className="w-full text-center text-slate-600 print:text-black bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  </div>
                </div>

                {/* Row 2: Executive Decision Box (Red Box 4) & Signature (Red Box 5) */}
                <div
                  className="p-4 rounded-xl border-2 border-slate-800 print:border-black bg-slate-50/70 print:bg-white space-y-3 max-w-xl mx-auto break-inside-avoid"
                  style={{ fontSize: '0.94em' }}
                >
                  {/* Editable Decision Box Title (Red Box 4) */}
                  <div className="border-b border-slate-300 print:border-black pb-1.5 flex items-center gap-2">
                    <input
                      type="text"
                      value={decisionBoxTitle}
                      onChange={(e) => setDecisionBoxTitle(e.target.value)}
                      className="font-bold text-slate-900 text-center w-full bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-500 focus:border-amber-500 print:border-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddDecisionOption}
                      className="print:hidden inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 font-bold cursor-pointer shrink-0"
                      style={{ fontSize: '0.72em' }}
                      title="เพิ่มตัวเลือกคำสั่งการ"
                    >
                      <Plus className="w-3 h-3" />
                      <span>เพิ่ม</span>
                    </button>
                  </div>

                  {/* Editable Decision Options */}
                  <div className="flex flex-wrap items-center justify-around gap-x-4 gap-y-2 font-semibold">
                    {decisionOptions.map((opt) => (
                      <div key={opt.id} className="flex items-center gap-1.5 group">
                        <input
                          type="checkbox"
                          checked={opt.checked}
                          onChange={() => handleToggleDecisionOption(opt.id)}
                          className="print:hidden rounded text-emerald-600 cursor-pointer"
                        />
                        <span className="hidden print:inline font-normal">
                          {opt.checked ? '☑' : '☐'}
                        </span>
                        <input
                          type="text"
                          value={opt.label}
                          onChange={(e) => handleEditDecisionOptionLabel(opt.id, e.target.value)}
                          size={Math.max(8, opt.label.length + 2)}
                          className="print:hidden font-semibold text-slate-900 bg-transparent outline-none border-b border-dashed border-transparent hover:border-amber-400 focus:border-amber-500"
                        />
                        <span className="hidden print:inline">{opt.label}</span>
                        {decisionOptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDecisionOption(opt.id)}
                            className="print:hidden text-slate-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                            title="ลบตัวเลือกนี้"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Optional Editable Extra Comment Line */}
                  <div className={decisionExtraNote.trim() ? '' : 'print:hidden'}>
                    <input
                      type="text"
                      value={decisionExtraNote}
                      onChange={(e) => setDecisionExtraNote(e.target.value)}
                      placeholder="ความเห็นเพิ่มเติม / บันทึกสั่งการ (พิมพ์เพิ่มเติมได้ หรือเว้นว่างเพื่อซ่อนตอนพิมพ์)..."
                      className="w-full text-center text-slate-700 print:text-black bg-transparent outline-none border-b border-dashed border-slate-300 hover:border-amber-400 focus:border-amber-500 print:border-none py-0.5 placeholder:text-slate-400"
                      style={{ fontSize: '0.9em' }}
                    />
                  </div>

                  {/* Editable Bottom Executive Signature Block (Red Box 5) */}
                  <div className="pt-3 text-center space-y-1">
                    <input
                      type="text"
                      value={executiveSignPrefix}
                      onChange={(e) => setExecutiveSignPrefix(e.target.value)}
                      className="w-full text-center text-slate-500 print:text-black bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                    <div className="flex items-center justify-center gap-0.5 font-bold text-slate-900">
                      <span>(</span>
                      <input
                        type="text"
                        value={deanName}
                        onChange={(e) => setDeanName(e.target.value)}
                        className="text-center font-bold text-slate-900 bg-transparent outline-none border-b border-dashed border-slate-300 hover:border-amber-500 focus:border-amber-500 print:border-none w-60 max-w-full"
                      />
                      <span>)</span>
                    </div>
                    <div>
                      <textarea
                        rows={2}
                        value={deanTitle}
                        onChange={(e) => setDeanTitle(e.target.value)}
                        className="print:hidden w-full text-center font-bold text-slate-800 bg-transparent outline-none border border-transparent hover:border-amber-400 focus:border-amber-500 rounded resize-none"
                      />
                      <div className="hidden print:block font-bold text-black whitespace-pre-wrap">
                        {deanTitle}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={executiveSignDate}
                      onChange={(e) => setExecutiveSignDate(e.target.value)}
                      style={{ fontSize: '0.9em' }}
                      className="w-full text-center text-slate-600 print:text-black bg-transparent outline-none border-b border-transparent hover:border-amber-400 focus:border-amber-500 print:border-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Optional Appendix: Student List for Selected Group(s) on Next Page */}
          {includeStudentAppendix && (
            <div
              style={{
                fontFamily,
                fontSize: `${Math.max(11, bodyFontSizePt - 2)}pt`,
                lineHeight: 1.35,
              }}
              className="exec-memo-page-break max-w-[210mm] mx-auto bg-white p-8 sm:p-10 mt-6 rounded-2xl shadow-lg border border-slate-200 print:mt-0 print:border-none print:shadow-none print:rounded-none print:p-2 text-slate-900"
            >
              <div className="text-center border-b-2 border-slate-900 pb-2 mb-3">
                <div className="font-bold" style={{ fontSize: '1.18em' }}>
                  เอกสารแนบท้าย: บัญชีรายชื่อและผลการประเมินนิสิต
                  {effectiveGroupScopeText ? ` (${effectiveGroupScopeText})` : ''}
                </div>
                <div className="text-slate-700 print:text-black" style={{ fontSize: '0.92em' }}>
                  {event.title} • จำนวน {scopedRows.length} รูป/คน (ผ่าน {scopedStats.passed} / รอพิจารณา{' '}
                  {scopedStats.review} / ไม่ผ่าน {scopedStats.failed})
                </div>
              </div>

              <table
                className="w-full border-collapse border border-slate-400 print:border-black"
                style={{ fontSize: '0.9em' }}
              >
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-slate-400 print:border-black py-1 px-1.5 text-center w-10">
                      ลำดับ
                    </th>
                    <th className="border border-slate-400 print:border-black py-1 px-1.5 text-center w-12">
                      กลุ่ม
                    </th>
                    <th className="border border-slate-400 print:border-black py-1 px-2 text-left w-28">
                      รหัส
                    </th>
                    <th className="border border-slate-400 print:border-black py-1 px-2 text-left">
                      ชื่อ-ฉายา / นามสกุล
                    </th>
                    <th className="border border-slate-400 print:border-black py-1 px-1.5 text-center w-24">
                      เวลา (%)
                    </th>
                    <th className="border border-slate-400 print:border-black py-1 px-1.5 text-center w-20">
                      {isMeditation ? 'สอบอารมณ์' : 'เช็คชื่อ'}
                    </th>
                    <th className="border border-slate-400 print:border-black py-1 px-1.5 text-center w-24">
                      ผลประเมิน
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {scopedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="border border-slate-400 print:border-black py-6 text-center text-slate-500"
                      >
                        ไม่พบข้อมูลนิสิตตามเงื่อนไขกลุ่มที่เลือก
                      </td>
                    </tr>
                  ) : (
                    scopedRows.map((row, idx) => (
                      <tr key={row.id} className="break-inside-avoid">
                        <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center font-semibold">
                          {row.groupNumber || '-'}
                        </td>
                        <td className="border border-slate-300 print:border-black py-1 px-2">
                          {row.groupSpecificCode || row.studentCode}
                        </td>
                        <td className="border border-slate-300 print:border-black py-1 px-2 font-semibold">
                          {row.studentName}
                        </td>
                        <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center">
                          {row.attendancePercent}%
                        </td>
                        <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center">
                          {isMeditation
                            ? row.interviewsPassed
                              ? 'ผ่านครบ'
                              : 'รอประเมิน'
                            : row.registration.status === 'ATTENDED' || row.attendancePassed
                            ? 'เข้าร่วมแล้ว'
                            : 'ลงทะเบียน'}
                        </td>
                        <td className="border border-slate-300 print:border-black py-1 px-1.5 text-center font-bold">
                          {row.overallStatus === 'PASSED'
                            ? 'ผ่านโครงการ'
                            : row.overallStatus === 'FAILED'
                            ? 'ไม่ผ่าน'
                            : 'รอพิจารณา'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
