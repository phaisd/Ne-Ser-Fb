import { detectDelimiter, parseCSVRow, splitCSVLines } from '@/lib/parsers/csvParser';
import type { CertIssueLanguage } from '@/types';
import { normalizeIssueLanguage, normalizeTargetAudience } from './certTemplateHelpers';

export interface CertificateTypeRecord {
  id: string;
  code: string;
  name: string;
  nameEn?: string;
  targetAudience: 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL' | string;
  issueLanguage?: CertIssueLanguage;
  badge: string;
  category: string;
  iconName: string;
  description: string;
  descriptionEn?: string;
  templateType: string;
  templateTypeTh?: string;
  templateTypeEn?: string;
  bodyTemplateTh?: string;
  bodyTemplateEn?: string;
  isActive: boolean;
}

export const CERT_TYPE_CSV_HEADERS = [
  'id',
  'code',
  'name',
  'nameEn',
  'targetAudience',
  'issueLanguage',
  'badge',
  'category',
  'iconName',
  'templateType',
  'templateTypeTh',
  'templateTypeEn',
  'description',
  'descriptionEn',
  'bodyTemplateTh',
  'bodyTemplateEn',
  'isActive',
] as const;

export type CertTypeCsvHeader = (typeof CERT_TYPE_CSV_HEADERS)[number];

const HEADER_ALIAS_MAP: Record<string, CertTypeCsvHeader> = {
  id: 'id',
  certid: 'id',
  'รหัสอ้างอิง': 'id',

  code: 'code',
  certcode: 'code',
  'รหัส': 'code',
  'รหัสเอกสาร': 'code',

  name: 'name',
  nameth: 'name',
  title: 'name',
  titleth: 'name',
  'ชื่อ': 'name',
  'ชื่อหนังสือ': 'name',
  'ชื่อหนังสือรับรอง': 'name',
  'ชื่อภาษาไทย': 'name',

  nameen: 'nameEn',
  titleen: 'nameEn',
  englishname: 'nameEn',
  'ชื่ออังกฤษ': 'nameEn',
  'ชื่อภาษาอังกฤษ': 'nameEn',

  targetaudience: 'targetAudience',
  audience: 'targetAudience',
  group: 'targetAudience',
  'กลุ่มเป้าหมาย': 'targetAudience',
  'กลุ่มผู้ขอ': 'targetAudience',

  issuelanguage: 'issueLanguage',
  language: 'issueLanguage',
  lang: 'issueLanguage',
  doclanguage: 'issueLanguage',
  'ภาษา': 'issueLanguage',
  'ภาษาที่ออก': 'issueLanguage',
  'ภาษาหนังสือ': 'issueLanguage',

  badge: 'badge',
  'ป้ายกำกับ': 'badge',

  category: 'category',
  'หมวดหมู่': 'category',
  'หมวด': 'category',

  iconname: 'iconName',
  icon: 'iconName',
  'ไอคอน': 'iconName',

  templatetype: 'templateType',
  template: 'templateType',
  'เทมเพลต': 'templateType',
  'รหัสเทมเพลต': 'templateType',

  templatetypeth: 'templateTypeTh',
  templateth: 'templateTypeTh',
  'เทมเพลตไทย': 'templateTypeTh',

  templatetypeen: 'templateTypeEn',
  templateen: 'templateTypeEn',
  'เทมเพลตอังกฤษ': 'templateTypeEn',

  description: 'description',
  descriptionth: 'description',
  desc: 'description',
  'คำอธิบาย': 'description',
  'คำอธิบายไทย': 'description',

  descriptionen: 'descriptionEn',
  descen: 'descriptionEn',
  'คำอธิบายอังกฤษ': 'descriptionEn',

  bodytemplateth: 'bodyTemplateTh',
  bodyth: 'bodyTemplateTh',
  'ข้อความต้นฉบับไทย': 'bodyTemplateTh',
  'เนื้อหาไทย': 'bodyTemplateTh',

  bodytemplateen: 'bodyTemplateEn',
  bodyen: 'bodyTemplateEn',
  'ข้อความต้นฉบับอังกฤษ': 'bodyTemplateEn',
  'เนื้อหาอังกฤษ': 'bodyTemplateEn',

  isactive: 'isActive',
  active: 'isActive',
  enabled: 'isActive',
  status: 'isActive',
  'เปิดใช้งาน': 'isActive',
  'สถานะ': 'isActive',
};

function escapeCsvCell(value: unknown): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function normalizeHeaderKey(header: string): CertTypeCsvHeader | null {
  const clean = header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-\/()]+/g, '');
  return HEADER_ALIAS_MAP[clean] || null;
}

function parseActiveFlag(raw?: string): boolean {
  if (raw === undefined || raw === null || raw.trim() === '') return true;
  const val = raw.trim().toLowerCase();
  if (['false', '0', 'no', 'n', 'off', 'inactive', 'ปิด', 'ปิดใช้งาน'].includes(val)) {
    return false;
  }
  return true;
}

function defaultBadgeForAudience(audience: string): string {
  if (audience === 'INTERNATIONAL') return 'International / ต่างชาติ';
  if (audience === 'STAFF') return 'อาจารย์/บุคลากร';
  if (audience === 'CANDIDATE') return 'ผู้ผ่านการคัดเลือก';
  if (audience === 'ALL') return 'ทุกกลุ่ม';
  return 'นิสิตไทย';
}

export function serializeCertificateTypesToCsv(types: CertificateTypeRecord[]): string {
  const headerLine = CERT_TYPE_CSV_HEADERS.join(',');
  const rows = types.map((t) => {
    const lang = normalizeIssueLanguage(t.issueLanguage, t);
    const values: Record<CertTypeCsvHeader, string> = {
      id: t.id || '',
      code: t.code || '',
      name: t.name || '',
      nameEn: t.nameEn || '',
      targetAudience: t.targetAudience || 'THAI',
      issueLanguage: lang,
      badge: t.badge || defaultBadgeForAudience(t.targetAudience),
      category: t.category || 'ACADEMIC',
      iconName: t.iconName || 'FileText',
      templateType: t.templateType || 'GENERAL',
      templateTypeTh: t.templateTypeTh || (t.category === 'BANK' ? 'BANK_LETTER' : t.category === 'RESIDENCE' ? 'INTERNAL_MEMO' : 'THAI_STANDARD'),
      templateTypeEn: t.templateTypeEn || 'ENG_CERT',
      description: t.description || '',
      descriptionEn: t.descriptionEn || '',
      bodyTemplateTh: t.bodyTemplateTh || '',
      bodyTemplateEn: t.bodyTemplateEn || '',
      isActive: t.isActive !== false ? 'TRUE' : 'FALSE',
    };
    return CERT_TYPE_CSV_HEADERS.map((col) => escapeCsvCell(values[col])).join(',');
  });

  return '\uFEFF' + [headerLine, ...rows].join('\r\n');
}

export function generateCertificateTypesCsvTemplate(): string {
  const sampleRows: CertificateTypeRecord[] = [
    {
      id: 'cert-th-bonafide',
      code: 'TH-01',
      name: 'หนังสือรับรองสถานภาพความเป็นนิสิต (คนไทย)',
      nameEn: 'Student Status Certificate (Thai Student)',
      targetAudience: 'THAI',
      issueLanguage: 'TH',
      badge: 'นิสิตไทย',
      category: 'ACADEMIC',
      iconName: 'GraduationCap',
      templateType: 'THAI_BONAFIDE',
      templateTypeTh: 'THAI_STANDARD',
      templateTypeEn: 'ENG_CERT',
      description: 'รับรองสถานภาพการเป็นนิสิตคณะพุทธศาสตร์ สำหรับนิสิตสัญชาติไทย',
      descriptionEn: 'Official certificate confirming student status for Thai students.',
      bodyTemplateTh: 'โดยหนังสือนี้ขอรับรองว่า {{fullName}} รหัสนิสิต {{studentCode}} เป็นนิสิตระดับ{{degreeLevel}} สาขาวิชา{{major}} คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย เพื่อใช้ประกอบการ {{requestPurpose}}',
      bodyTemplateEn: '',
      isActive: true,
    },
    {
      id: 'cert-int-bonafide-en',
      code: 'INT-04',
      name: 'To Whom It May Concern (English Bonafide Certificate)',
      nameEn: 'To Whom It May Concern (English Bonafide Certificate)',
      targetAudience: 'INTERNATIONAL',
      issueLanguage: 'EN',
      badge: 'International / ต่างชาติ',
      category: 'ACADEMIC',
      iconName: 'FileCheck',
      templateType: 'INT_BONAFIDE_EN',
      templateTypeTh: 'THAI_STANDARD',
      templateTypeEn: 'ENG_CERT',
      description: 'หนังสือรับรองสถานภาพนิสิตฉบับภาษาอังกฤษ ระบุเลขหนังสือเดินทางและสัญชาติ',
      descriptionEn: 'Official English bonafide certificate stating passport number, nationality, and enrollment status.',
      bodyTemplateTh: '',
      bodyTemplateEn: 'This is to certify that {{fullName}}, {{nationality}} Nationality, holding Passport No. {{passportNo}}, Student ID {{studentCode}}, is currently enrolled in {{degreeLevel}} in {{major}}, Faculty of Buddhism, MCU.',
      isActive: true,
    },
    {
      id: '',
      code: 'INT-12',
      name: 'หนังสือรับรองความประพฤติ (ตัวอย่างเพิ่มใหม่ - ออกได้ทั้ง 2 ภาษา)',
      nameEn: 'Certificate of Good Conduct (Sample New - Bilingual)',
      targetAudience: 'INTERNATIONAL',
      issueLanguage: 'BOTH',
      badge: 'International / ต่างชาติ',
      category: 'ACADEMIC',
      iconName: 'ShieldCheck',
      templateType: 'INT_CONDUCT',
      templateTypeTh: 'THAI_STANDARD',
      templateTypeEn: 'ENG_CERT',
      description: 'รับรองความประพฤติเรียบร้อยระหว่างการศึกษา สามารถเลือกออกเป็นภาษาไทยหรือภาษาอังกฤษได้',
      descriptionEn: 'Official certificate of good conduct issued in Thai or English.',
      bodyTemplateTh: 'ขอรับรองว่า {{fullName}} รหัสนิสิต {{studentCode}} เป็นผู้มีความประพฤติเรียบร้อยตลอดระยะเวลาที่ศึกษาในคณะพุทธศาสตร์',
      bodyTemplateEn: 'This is to certify that {{fullName}} (Student ID: {{studentCode}}) has maintained good conduct throughout their studies at the Faculty of Buddhism.',
      isActive: true,
    },
  ];

  return serializeCertificateTypesToCsv(sampleRows);
}

export interface ParsedCertTypeCsvItem {
  rowNumber: number;
  action: 'CREATE' | 'UPDATE';
  matchedId?: string;
  record: Partial<CertificateTypeRecord>;
  errors: string[];
}

export interface CertTypeCsvParseResult {
  items: ParsedCertTypeCsvItem[];
  createCount: number;
  updateCount: number;
  errorCount: number;
  detectedColumns: string[];
  globalError?: string;
}

export function parseCertificateTypesCsv(
  rawText: string,
  existingTypes: CertificateTypeRecord[] = []
): CertTypeCsvParseResult {
  const cleanedText = rawText.replace(/^\uFEFF/, '');
  const lines = splitCSVLines(cleanedText);

  if (lines.length < 2) {
    return {
      items: [],
      createCount: 0,
      updateCount: 0,
      errorCount: 1,
      detectedColumns: [],
      globalError: 'ไฟล์ CSV ต้องมีอย่างน้อย 1 แถวหัวตาราง และ 1 แถวข้อมูล',
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const rawHeaders = parseCSVRow(lines[0], delimiter);
  const mappedHeaders = rawHeaders.map((h) => normalizeHeaderKey(h));
  const detectedColumns = mappedHeaders.filter((h): h is CertTypeCsvHeader => h !== null);

  if (!detectedColumns.includes('name') && !detectedColumns.includes('nameEn')) {
    return {
      items: [],
      createCount: 0,
      updateCount: 0,
      errorCount: 1,
      detectedColumns,
      globalError: 'ไม่พบคอลัมน์ชื่อหนังสือรับรอง (name / nameEn / ชื่อหนังสือรับรอง) ในหัวตาราง CSV',
    };
  }

  const existingById = new Map<string, CertificateTypeRecord>();
  const existingByCode = new Map<string, CertificateTypeRecord>();
  existingTypes.forEach((t) => {
    if (t.id) existingById.set(t.id.trim().toLowerCase(), t);
    if (t.code) existingByCode.set(t.code.trim().toLowerCase(), t);
  });

  const items: ParsedCertTypeCsvItem[] = [];
  let createCount = 0;
  let updateCount = 0;
  let errorCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    const cols = parseCSVRow(line, delimiter);
    const rowData: Partial<Record<CertTypeCsvHeader, string>> = {};

    mappedHeaders.forEach((colKey, idx) => {
      if (!colKey) return;
      const val = cols[idx] !== undefined ? cols[idx].trim() : '';
      rowData[colKey] = val;
    });

    // Skip completely empty rows
    const hasAnyValue = Object.values(rowData).some((v) => v && v.trim() !== '');
    if (!hasAnyValue) continue;

    const errors: string[] = [];
    const nameTh = (rowData.name || '').trim();
    const nameEn = (rowData.nameEn || '').trim();
    const effectiveName = nameTh || nameEn;

    if (!effectiveName) {
      errors.push('ต้องระบุชื่อหนังสือรับรอง (name หรือ nameEn)');
    }

    const rawId = (rowData.id || '').trim();
    const rawCode = (rowData.code || '').trim();

    const matchedExisting =
      (rawId ? existingById.get(rawId.toLowerCase()) : undefined) ||
      (rawCode ? existingByCode.get(rawCode.toLowerCase()) : undefined);

    const action: 'CREATE' | 'UPDATE' = matchedExisting ? 'UPDATE' : 'CREATE';
    const resolvedAudience = rowData.targetAudience
      ? normalizeTargetAudience(rowData.targetAudience)
      : matchedExisting?.targetAudience || 'THAI';

    const resolvedLang = rowData.issueLanguage
      ? normalizeIssueLanguage(rowData.issueLanguage, {
          name: effectiveName,
          templateType: rowData.templateType || matchedExisting?.templateType,
          targetAudience: resolvedAudience,
        })
      : matchedExisting?.issueLanguage ||
        normalizeIssueLanguage(undefined, {
          name: effectiveName,
          templateType: rowData.templateType,
          targetAudience: resolvedAudience,
        });

    const resolvedCode =
      rawCode ||
      matchedExisting?.code ||
      `CERT-${existingTypes.length + items.length + 1}`;

    const record: Partial<CertificateTypeRecord> = {
      id: matchedExisting?.id || rawId || undefined,
      code: resolvedCode,
      name: effectiveName,
      nameEn: nameEn || matchedExisting?.nameEn || '',
      targetAudience: resolvedAudience,
      issueLanguage: resolvedLang,
      badge: rowData.badge || matchedExisting?.badge || defaultBadgeForAudience(resolvedAudience),
      category: (rowData.category || matchedExisting?.category || 'ACADEMIC').toUpperCase(),
      iconName: rowData.iconName || matchedExisting?.iconName || 'FileText',
      templateType: rowData.templateType || matchedExisting?.templateType || 'GENERAL',
      templateTypeTh: rowData.templateTypeTh || matchedExisting?.templateTypeTh || 'THAI_STANDARD',
      templateTypeEn: rowData.templateTypeEn || matchedExisting?.templateTypeEn || 'ENG_CERT',
      description:
        rowData.description !== undefined && rowData.description !== ''
          ? rowData.description
          : matchedExisting?.description || rowData.descriptionEn || '',
      descriptionEn:
        rowData.descriptionEn !== undefined && rowData.descriptionEn !== ''
          ? rowData.descriptionEn
          : matchedExisting?.descriptionEn || '',
      bodyTemplateTh:
        rowData.bodyTemplateTh !== undefined
          ? rowData.bodyTemplateTh
          : matchedExisting?.bodyTemplateTh || '',
      bodyTemplateEn:
        rowData.bodyTemplateEn !== undefined
          ? rowData.bodyTemplateEn
          : matchedExisting?.bodyTemplateEn || '',
      isActive:
        rowData.isActive !== undefined && rowData.isActive !== ''
          ? parseActiveFlag(rowData.isActive)
          : matchedExisting
          ? matchedExisting.isActive !== false
          : true,
    };

    if (errors.length > 0) {
      errorCount++;
    } else if (action === 'UPDATE') {
      updateCount++;
    } else {
      createCount++;
    }

    items.push({
      rowNumber: i + 1,
      action,
      matchedId: matchedExisting?.id,
      record,
      errors,
    });
  }

  return {
    items,
    createCount,
    updateCount,
    errorCount,
    detectedColumns,
  };
}
