import type { StudentEvent, VipassanaEvaluationCriteria } from '@/types';
import { downloadCsvFile, downloadXlsx, type XlsxSheet } from '@/lib/utils';
import type { StudentEvaluationRow } from '../evaluation';
import {
  formatCriteriaBroadcastLine,
  formatCriteriaShortSummary,
  resolveEvaluationCriteria,
} from './evaluationCriteriaHelpers';

export type EvaluationExportMode = 'ALL' | 'PASSED' | 'FAILED' | 'REVIEW';
export type EvaluationExportFormat = 'XLSX' | 'CSV';

export const EVALUATION_EXPORT_HEADERS: string[] = [
  'ลำดับ',
  'กลุ่ม',
  'เลขเฉพาะกลุ่ม',
  'รหัสนิสิต',
  'ชื่อ-ฉายา/นามสกุล',
  'พรรษา',
  'ระดับการศึกษา',
  'หลักสูตร',
  'สาขาวิชา',
  'ชั้นปี',
  'เวลาปฏิบัติที่เข้า (รอบ)',
  'ขาด (รอบ)',
  'เกณฑ์รวม (รอบ)',
  'ร้อยละเวลา (%)',
  'สถานะเกณฑ์เวลา',
  'สอบอารมณ์ครั้งที่ 1',
  'สอบอารมณ์ครั้งที่ 2',
  'สอบอารมณ์ครั้งที่ 3',
  'สถานะสอบอารมณ์',
  'ผลรวมโครงการ',
  'มติ/ดุลยพินิจ',
  'สถานะวุฒิบัตร',
  'เลขที่วุฒิบัตร',
];

export const EVALUATION_EXPORT_COLUMN_WIDTHS: number[] = [
  8, 8, 14, 15, 26, 8, 14, 16, 20, 8, 12, 10, 12, 14, 16, 12, 12, 12, 18, 16, 18, 14, 25,
];

export function filterEvaluationRowsByMode(
  evaluationRows: StudentEvaluationRow[],
  mode: EvaluationExportMode
): StudentEvaluationRow[] {
  if (mode === 'ALL') return evaluationRows;
  return evaluationRows.filter((r) => r.overallStatus === mode);
}

export function getEvaluationModeEmptyLabel(mode: EvaluationExportMode): string {
  if (mode === 'PASSED') return 'ผู้ผ่านโครงการ';
  if (mode === 'FAILED') return 'ผู้ไม่ผ่านโครงการ';
  if (mode === 'REVIEW') return 'ผู้รอพิจารณา/ดุลยพินิจ';
  return 'ทั้งหมด';
}

export function buildEvaluationExportRows(
  targetRows: StudentEvaluationRow[],
  statusOverrides: Record<string, 'PASS' | 'NOT_PASS' | 'RESET'>
): (string | number)[][] {
  return targetRows.map((r, idx) => {
    const interviewStatus = r.interviewsPassed ? 'ผ่านครบตามเกณฑ์' : 'ยังไม่ครบ/รอประเมิน';
    const overallText =
      r.overallStatus === 'PASSED'
        ? 'ผ่านโครงการ'
        : r.overallStatus === 'FAILED'
        ? 'ไม่ผ่าน'
        : 'ดุลยพินิจ/รอผล';

    const overrideText =
      r.registration.finalMeditationResult === 'PASS' || statusOverrides[r.id] === 'PASS'
        ? 'มติผ่าน (ดุลยพินิจ)'
        : r.registration.finalMeditationResult === 'NOT_PASS' || statusOverrides[r.id] === 'NOT_PASS'
        ? 'มติไม่ผ่าน'
        : 'คำนวณตามเกณฑ์';

    return [
      idx + 1,
      r.groupNumber || '-',
      r.groupSpecificCode || '-',
      r.studentCode,
      r.studentName,
      r.vasa || '-',
      r.degreeLevel || 'ปริญญาตรี',
      r.programType === 'ENGLISH' ? 'นานาชาติ (Inter)' : 'ภาคภาษาไทย',
      r.registration.major || '-',
      r.yearLevel || 1,
      r.attendedPeriods,
      r.absentPeriods,
      r.totalPeriodsRequired,
      `${r.attendancePercent}%`,
      r.attendancePassed ? 'ผ่านเกณฑ์เวลา' : 'เวลาไม่ถึง',
      r.interviewS1 === 'PASS' ? 'ผ่าน' : r.interviewS1 === 'NOT_PASS' ? 'ไม่ผ่าน' : '-',
      r.interviewS2 === 'PASS' ? 'ผ่าน' : r.interviewS2 === 'NOT_PASS' ? 'ไม่ผ่าน' : '-',
      r.interviewS3 === 'PASS' ? 'ผ่าน' : r.interviewS3 === 'NOT_PASS' ? 'ไม่ผ่าน' : '-',
      interviewStatus,
      overallText,
      overrideText,
      r.certificateIssued ? 'ออกแล้ว' : 'ยังไม่ออก',
      r.certificateDocNo || '-',
    ];
  });
}

export function exportEvaluationReport(params: {
  event: StudentEvent;
  evaluationRows: StudentEvaluationRow[];
  statusOverrides: Record<string, 'PASS' | 'NOT_PASS' | 'RESET'>;
  mode: EvaluationExportMode;
  format: EvaluationExportFormat;
  criteria?: VipassanaEvaluationCriteria;
  groupScopeLabel?: string;
}): { exported: boolean; emptyLabel?: string } {
  const { event, evaluationRows, statusOverrides, mode, format, groupScopeLabel } = params;
  const activeCriteria = params.criteria || resolveEvaluationCriteria(event);
  const targetRows = filterEvaluationRowsByMode(evaluationRows, mode);

  if (targetRows.length === 0) {
    return { exported: false, emptyLabel: getEvaluationModeEmptyLabel(mode) };
  }

  const modeLabel =
    mode === 'ALL'
      ? 'ทั้งหมด'
      : mode === 'PASSED'
      ? `ผู้ผ่าน_${targetRows.length}_รูป`
      : mode === 'FAILED'
      ? `ผู้ไม่ผ่าน_${targetRows.length}_รูป`
      : `รอพิจารณา_${targetRows.length}_รูป`;

  const safeTitle = (event.title || 'วิปัสสนากัมมัฏฐาน')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .slice(0, 30);
  const safeGroupTag = groupScopeLabel
    ? `_${groupScopeLabel.replace(/[/\\?%*:|"<>()\s]+/g, '_').slice(0, 24)}`
    : '';
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `ผลประเมิน_${safeTitle}${safeGroupTag}_${modeLabel}_${dateTag}`;

  const dataRows = buildEvaluationExportRows(targetRows, statusOverrides);

  if (format === 'CSV') {
    downloadCsvFile(`${filename}.csv`, EVALUATION_EXPORT_HEADERS, dataRows);
  } else {
    const groupText = groupScopeLabel ? ` | กลุ่ม: ${groupScopeLabel}` : '';
    const sheet: XlsxSheet = {
      name:
        mode === 'PASSED'
          ? 'ผู้ผ่านโครงการ'
          : mode === 'FAILED'
          ? 'ผู้ไม่ผ่านโครงการ'
          : mode === 'REVIEW'
          ? 'ผู้รอพิจารณา'
          : 'ผลการประเมินรวม',
      title: `รายงานผลการประเมินโครงการ: ${event.title}`,
      subtitle: `ประเภท: ${modeLabel}${groupText} | เกณฑ์เวลา: ${formatCriteriaShortSummary(
        activeCriteria
      )} | ข้อมูล ณ วันที่ ${new Date().toLocaleDateString('th-TH')} | จำนวน ${targetRows.length} รายการ`,
      headers: EVALUATION_EXPORT_HEADERS,
      rows: dataRows,
      columnWidths: EVALUATION_EXPORT_COLUMN_WIDTHS,
    };
    downloadXlsx(`${filename}.xlsx`, [sheet]);
  }

  return { exported: true };
}

export interface EvaluationBroadcastStats {
  total: number;
  passed: number;
  review: number;
  certIssued: number;
}

export function buildLineBroadcastText(
  eventTitle: string,
  stats: EvaluationBroadcastStats,
  criteria?: VipassanaEvaluationCriteria,
  options?: { isMeditation?: boolean; certTitleTh?: string }
): string {
  const isMeditation = options?.isMeditation ?? true;
  const certTitle = options?.certTitleTh || (isMeditation ? 'วุฒิบัตร' : 'เกียรติบัตร');
  const attendanceRuleText = criteria
    ? formatCriteriaBroadcastLine(criteria)
    : 'การบันทึกเวลา 4 ช่วงเวลาต่อวัน: ขาดได้ไม่เกิน 4 ช่วงเวลา (คิดเป็น 1 วัน) หรือเวลาปฏิบัติ >= 80%';

  if (!isMeditation) {
    return `📢 ประกาศผลการเข้าร่วมโครงการ
คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
โครงการ: ${eventTitle}

📊 สรุปภาพรวม:
• ผู้เข้าร่วมทั้งหมด: ${stats.total} รูป/คน
• ผ่านเกณฑ์เข้าร่วมโครงการ: ${stats.passed} รูป/คน
• อยู่ระหว่างตรวจสอบ/รอผล: ${stats.review} รูป/คน
• ออก${certTitle}ดิจิทัลแล้ว: ${stats.certIssued} ฉบับ

🔗 ตรวจสอบรายชื่อและ${certTitle}ดิจิทัลได้ที่ระบบบริการการศึกษา คณะพุทธศาสตร์`;
  }

  return `📢 ประกาศผลการประเมินโครงการปฏิบัติวิปัสสนากัมมัฏฐาน
คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
โครงการ: ${eventTitle}

📊 สรุปภาพรวม:
• นิสิตเข้าร่วมทั้งหมด: ${stats.total} รูป/คน
• ผ่านเกณฑ์สมบูรณ์: ${stats.passed} รูป/คน
• อยู่ระหว่างพิจารณา/สอบซ่อม: ${stats.review} รูป/คน
• ออกวุฒิบัตรดิจิทัลแล้ว: ${stats.certIssued} ฉบับ

✅ เกณฑ์การผ่านโครงการ:
1. ${attendanceRuleText}
2. การสอบอารมณ์สติปัฏฐาน 4: ผ่านการประเมินจากพระวิปัสสนาจารย์

🔗 ตรวจสอบรายชื่อและวุฒิบัตรดิจิทัลได้ที่ระบบบริการการศึกษา คณะพุทธศาสตร์`;
}
