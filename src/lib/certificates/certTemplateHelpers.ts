import type { CertDocumentLanguage, CertIssueLanguage, CertificateRequest } from '@/types';

export interface CertLanguageMeta {
  value: CertIssueLanguage;
  labelTh: string;
  labelEn: string;
  shortLabel: string;
  badgeClass: string;
}

export const CERT_ISSUE_LANGUAGE_META: Record<CertIssueLanguage, CertLanguageMeta> = {
  TH: {
    value: 'TH',
    labelTh: 'เฉพาะภาษาไทย',
    labelEn: 'Thai Only',
    shortLabel: '🇹🇭 ไทยเท่านั้น',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  EN: {
    value: 'EN',
    labelTh: 'เฉพาะภาษาอังกฤษ',
    labelEn: 'English Only',
    shortLabel: '🌐 อังกฤษเท่านั้น',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  BOTH: {
    value: 'BOTH',
    labelTh: 'ออกได้ทั้ง 2 ภาษา (ไทย / อังกฤษ)',
    labelEn: 'Thai & English',
    shortLabel: '🇹🇭🌐 ไทย / อังกฤษ',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export const CERT_BODY_PLACEHOLDERS = [
  { key: '{{fullName}}', label: 'ชื่อ-สกุล (หรือชื่อ-ฉายา)' },
  { key: '{{studentCode}}', label: 'รหัสนิสิต / บุคลากร' },
  { key: '{{age}}', label: 'อายุ' },
  { key: '{{vassa}}', label: 'พรรษา' },
  { key: '{{nationality}}', label: 'สัญชาติ' },
  { key: '{{country}}', label: 'ประเทศ' },
  { key: '{{passportNo}}', label: 'เลขหนังสือเดินทาง' },
  { key: '{{visaType}}', label: 'ประเภทวีซ่า' },
  { key: '{{degreeLevel}}', label: 'ระดับการศึกษา' },
  { key: '{{major}}', label: 'สาขาวิชา' },
  { key: '{{gpa}}', label: 'เกรดเฉลี่ย (GPA)' },
  { key: '{{position}}', label: 'ตำแหน่ง (บุคลากร)' },
  { key: '{{department}}', label: 'สังกัด/หน่วยงาน' },
  { key: '{{requestPurpose}}', label: 'วัตถุประสงค์' },
] as const;

export function normalizeIssueLanguage(
  raw?: unknown,
  fallbackHint?: { name?: string; templateType?: string; targetAudience?: string }
): CertIssueLanguage {
  const val = String(raw ?? '').trim().toUpperCase();

  if (
    val === 'BOTH' ||
    val === 'TH+EN' ||
    val === 'TH/EN' ||
    val === 'TH_EN' ||
    val === 'BILINGUAL' ||
    val === 'ALL' ||
    val.includes('ทั้ง 2') ||
    val.includes('ทั้งสอง') ||
    val.includes('2 ภาษา') ||
    (val.includes('ไทย') && val.includes('อังกฤษ'))
  ) {
    return 'BOTH';
  }

  if (
    val === 'EN' ||
    val === 'ENG' ||
    val === 'ENGLISH' ||
    val.includes('อังกฤษ')
  ) {
    return 'EN';
  }

  if (
    val === 'TH' ||
    val === 'THAI' ||
    val.includes('ไทย')
  ) {
    return 'TH';
  }

  // Heuristic fallback for legacy records without issueLanguage
  const hintName = (fallbackHint?.name || '').toLowerCase();
  const hintTemplate = (fallbackHint?.templateType || '').toUpperCase();
  if (
    hintTemplate.includes('_EN') ||
    hintTemplate === 'ENG_CERT' ||
    hintName.includes('to whom it may concern') ||
    hintName.includes('english bonafide')
  ) {
    return 'EN';
  }

  if (fallbackHint?.targetAudience === 'STAFF') {
    return 'BOTH';
  }

  return 'TH';
}

export function normalizeTargetAudience(
  raw?: unknown
): 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL' {
  const val = String(raw ?? '').trim().toUpperCase();
  if (!val) return 'THAI';

  if (val === 'INTERNATIONAL' || val === 'INTER' || val === 'INT' || val.includes('ต่างชาติ') || val.includes('ต่างประเทศ') || val.includes('นานาชาติ')) {
    return 'INTERNATIONAL';
  }
  if (val === 'STAFF' || val === 'INSTRUCTOR' || val.includes('อาจารย์') || val.includes('บุคลากร') || val.includes('เจ้าหน้าที่')) {
    return 'STAFF';
  }
  if (val === 'CANDIDATE' || val === 'ADMISSION' || val.includes('ผู้ผ่าน') || val.includes('คัดเลือก') || val.includes('สมัคร')) {
    return 'CANDIDATE';
  }
  if (val === 'ALL' || val.includes('ทั้งหมด') || val.includes('ทุกกลุ่ม')) {
    return 'ALL';
  }
  return 'THAI';
}

export function supportsCertLanguage(
  cert: { issueLanguage?: CertIssueLanguage | string; name?: string; templateType?: string; targetAudience?: string },
  lang: CertDocumentLanguage
): boolean {
  const resolved = normalizeIssueLanguage(cert.issueLanguage, cert);
  if (resolved === 'BOTH') return true;
  return resolved === lang;
}

export function getDefaultDocumentLanguage(
  cert: { issueLanguage?: CertIssueLanguage | string; name?: string; templateType?: string; targetAudience?: string }
): CertDocumentLanguage {
  const resolved = normalizeIssueLanguage(cert.issueLanguage, cert);
  return resolved === 'EN' ? 'EN' : 'TH';
}

export function buildCertificateQrUrl(
  origin: string,
  cert: { id?: string; code?: string },
  lang: CertDocumentLanguage
): string {
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (cert.code) {
    params.set('code', cert.code);
  } else if (cert.id) {
    params.set('certId', cert.id);
  }
  params.set('lang', lang);
  return `${cleanOrigin}/certificates?${params.toString()}`;
}

export function buildPortalLanguageQrUrl(
  origin: string,
  lang: CertDocumentLanguage,
  audience?: string
): string {
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('lang', lang);
  if (audience && audience !== 'ALL') {
    params.set('audience', audience);
  }
  return `${cleanOrigin}/certificates?${params.toString()}`;
}

export function interpolateCertBodyTemplate(
  template: string,
  req: Partial<CertificateRequest>,
  options?: {
    fmtNum?: (val: string | number | undefined | null, isThai?: boolean) => string;
    sanitizeName?: (name?: string) => string;
    age?: string;
    vassa?: string;
    isThai?: boolean;
  }
): string {
  if (!template || !template.trim()) return '';
  const isThai = options?.isThai !== false;
  const fmt = options?.fmtNum || ((v) => (v === undefined || v === null ? '' : String(v)));
  const cleanName = options?.sanitizeName || ((n) => (n || '').trim());

  const effectiveAge = (options?.age ?? (req.age !== undefined ? String(req.age) : '')).replace(/\s*ปี$/g, '').trim();
  const effectiveVassa = (options?.vassa ?? (req.vassa !== undefined ? String(req.vassa) : '')).replace(/\s*พรรษา$/g, '').trim();
  const displayName = isThai
    ? cleanName(req.monasticName || req.fullName)
    : cleanName(req.fullName);

  const values: Record<string, string> = {
    fullName: displayName,
    monasticName: cleanName(req.monasticName || req.fullName),
    studentCode: fmt(req.studentCode || '', isThai),
    age: effectiveAge ? fmt(effectiveAge, isThai) : '',
    vassa: effectiveVassa ? fmt(effectiveVassa, isThai) : '',
    nationality: req.nationality || (isThai ? 'ไทย' : 'Thai'),
    country: req.country || 'Thailand',
    passportNo: req.passportNo || '',
    visaType: req.visaType || 'Non-Immigrant Visa',
    degreeLevel: req.degreeLevel || (isThai ? 'ปริญญาตรี' : 'Bachelor of Arts'),
    major: req.major || (isThai ? 'พระพุทธศาสนา' : 'Buddhism'),
    gpa: req.gpa !== undefined && req.gpa !== null ? String(req.gpa) : '',
    position: req.position || '',
    department: req.department || (isThai ? 'คณะพุทธศาสตร์' : 'Faculty of Buddhism'),
    requestPurpose: req.requestPurpose || req.certType || '',
  };

  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    return key in values ? values[key] : match;
  });
}
