import { describe, it, expect } from 'vitest';
import {
  generateCertificateTypesCsvTemplate,
  parseCertificateTypesCsv,
  serializeCertificateTypesToCsv,
  type CertificateTypeRecord,
} from './certTypeCsv';
import {
  buildCertificateQrUrl,
  interpolateCertBodyTemplate,
  normalizeIssueLanguage,
  supportsCertLanguage,
} from './certTemplateHelpers';

describe('certTemplateHelpers', () => {
  it('normalizes Thai, English, and Bilingual issue languages accurately', () => {
    expect(normalizeIssueLanguage('TH')).toBe('TH');
    expect(normalizeIssueLanguage('เฉพาะภาษาไทย')).toBe('TH');
    expect(normalizeIssueLanguage('EN')).toBe('EN');
    expect(normalizeIssueLanguage('อังกฤษ')).toBe('EN');
    expect(normalizeIssueLanguage('BOTH')).toBe('BOTH');
    expect(normalizeIssueLanguage('ทั้ง 2 ภาษา')).toBe('BOTH');
    expect(normalizeIssueLanguage('TH/EN')).toBe('BOTH');
  });

  it('checks language support and builds separated Thai/English QR URLs', () => {
    const thOnly = { id: 'c1', code: 'TH-01', issueLanguage: 'TH' as const };
    const enOnly = { id: 'c2', code: 'INT-04', issueLanguage: 'EN' as const };
    const both = { id: 'c3', code: 'INT-01', issueLanguage: 'BOTH' as const };

    expect(supportsCertLanguage(thOnly, 'TH')).toBe(true);
    expect(supportsCertLanguage(thOnly, 'EN')).toBe(false);
    expect(supportsCertLanguage(enOnly, 'EN')).toBe(true);
    expect(supportsCertLanguage(enOnly, 'TH')).toBe(false);
    expect(supportsCertLanguage(both, 'TH')).toBe(true);
    expect(supportsCertLanguage(both, 'EN')).toBe(true);

    expect(buildCertificateQrUrl('https://ne-ser-fb.vercel.app', both, 'TH')).toBe(
      'https://ne-ser-fb.vercel.app/certificates?code=INT-01&lang=TH'
    );
    expect(buildCertificateQrUrl('https://ne-ser-fb.vercel.app/', both, 'EN')).toBe(
      'https://ne-ser-fb.vercel.app/certificates?code=INT-01&lang=EN'
    );
  });

  it('interpolates body template placeholders for Thai and English requests', () => {
    const body = interpolateCertBodyTemplate(
      'Certify {{fullName}} ({{studentCode}}), Passport {{passportNo}}, Major {{major}}.',
      {
        fullName: 'Ven. Somchai',
        studentCode: '67010001',
        passportNo: 'AA123456',
        major: 'Buddhism',
      },
      { isThai: false }
    );
    expect(body).toBe('Certify Ven. Somchai (67010001), Passport AA123456, Major Buddhism.');
  });
});

describe('certTypeCsv', () => {
  const existing: CertificateTypeRecord[] = [
    {
      id: 'cert-th-bonafide',
      code: 'TH-01',
      name: 'หนังสือรับรองสถานภาพความเป็นนิสิต (คนไทย)',
      nameEn: 'Student Status Certificate',
      targetAudience: 'THAI',
      issueLanguage: 'TH',
      badge: 'นิสิตไทย',
      category: 'ACADEMIC',
      iconName: 'GraduationCap',
      description: 'รับรองสถานภาพ',
      descriptionEn: 'Enrollment status',
      templateType: 'THAI_BONAFIDE',
      templateTypeTh: 'THAI_STANDARD',
      templateTypeEn: 'ENG_CERT',
      bodyTemplateTh: 'ขอรับรองว่า {{fullName}}, รหัส {{studentCode}}',
      bodyTemplateEn: '',
      isActive: true,
    },
  ];

  it('round-trips CSV export and parse with body templates intact', () => {
    const csv = serializeCertificateTypesToCsv(existing);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const parsed = parseCertificateTypesCsv(csv, existing);
    expect(parsed.globalError).toBeUndefined();
    expect(parsed.errorCount).toBe(0);
    expect(parsed.updateCount).toBe(1);
    expect(parsed.createCount).toBe(0);
    expect(parsed.items[0].record.bodyTemplateTh).toBe('ขอรับรองว่า {{fullName}}, รหัส {{studentCode}}');
    expect(parsed.items[0].record.issueLanguage).toBe('TH');
  });

  it('supports Thai column aliases and differentiates CREATE vs UPDATE', () => {
    const csv = [
      'รหัสเอกสาร,ชื่อหนังสือรับรอง,ชื่อภาษาอังกฤษ,กลุ่มเป้าหมาย,ภาษาที่ออก,ข้อความต้นฉบับไทย,ข้อความต้นฉบับอังกฤษ,เปิดใช้งาน',
      'TH-01,หนังสือรับรองสถานภาพ (แก้ไข),Student Status (Updated),นิสิตไทย,ทั้ง 2 ภาษา,รับรอง {{fullName}},Certify {{fullName}},TRUE',
      'INT-99,หนังสือรับรองพิเศษ,Special Cert,นิสิตต่างชาติ,อังกฤษ,,Special English {{fullName}},TRUE',
    ].join('\n');

    const parsed = parseCertificateTypesCsv(csv, existing);
    expect(parsed.errorCount).toBe(0);
    expect(parsed.updateCount).toBe(1);
    expect(parsed.createCount).toBe(1);

    expect(parsed.items[0].action).toBe('UPDATE');
    expect(parsed.items[0].matchedId).toBe('cert-th-bonafide');
    expect(parsed.items[0].record.issueLanguage).toBe('BOTH');

    expect(parsed.items[1].action).toBe('CREATE');
    expect(parsed.items[1].record.targetAudience).toBe('INTERNATIONAL');
    expect(parsed.items[1].record.issueLanguage).toBe('EN');
    expect(parsed.items[1].record.bodyTemplateEn).toBe('Special English {{fullName}}');
  });

  it('generates a valid downloadable CSV template', () => {
    const tpl = generateCertificateTypesCsvTemplate();
    const parsed = parseCertificateTypesCsv(tpl, existing);
    expect(parsed.globalError).toBeUndefined();
    expect(parsed.errorCount).toBe(0);
    expect(parsed.items.length).toBe(3);
  });
});
