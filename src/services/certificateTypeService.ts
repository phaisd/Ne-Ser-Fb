import type { CertIssueLanguage } from '@/types';
import { getErrorMessage } from '@/lib/utils/error';
import {
  normalizeIssueLanguage,
  normalizeTargetAudience,
} from '@/lib/certificates/certTemplateHelpers';
import { readLocalJson, writeLocalJson, getSheetsClient } from './storageHelper';

export interface StoredCertificateType {
  id: string;
  code: string;
  name: string;
  nameEn?: string;
  targetAudience: string;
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

export type CertificateTypeInput = Partial<StoredCertificateType>;

const CERT_TYPES_SHEET_NAME = 'CertificateTypes';
const CERT_TYPES_SHEET_HEADERS = [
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
];

function serializeCertTypeRow(t: StoredCertificateType): string[] {
  return [
    t.id || '',
    t.code || '',
    t.name || '',
    t.nameEn || '',
    t.targetAudience || 'THAI',
    normalizeIssueLanguage(t.issueLanguage, t),
    t.badge || '',
    t.category || 'ACADEMIC',
    t.iconName || 'FileText',
    t.templateType || 'GENERAL',
    t.templateTypeTh || 'THAI_STANDARD',
    t.templateTypeEn || 'ENG_CERT',
    t.description || '',
    t.descriptionEn || '',
    t.bodyTemplateTh || '',
    t.bodyTemplateEn || '',
    t.isActive !== false ? 'TRUE' : 'FALSE',
  ];
}

function parseCertTypeRow(row: string[]): StoredCertificateType | null {
  const id = String(row[0] || '').trim();
  const code = String(row[1] || '').trim();
  const name = String(row[2] || '').trim();
  const nameEn = String(row[3] || '').trim();
  if (!id && !name && !nameEn) return null;

  const targetAudience = normalizeTargetAudience(row[4]);
  const templateType = String(row[9] || 'GENERAL').trim() || 'GENERAL';
  const issueLanguage = normalizeIssueLanguage(row[5], {
    name: name || nameEn,
    templateType,
    targetAudience,
  });
  const activeRaw = String(row[16] ?? 'TRUE').trim().toLowerCase();
  const isActive = !['false', '0', 'no', 'off', 'inactive', 'ปิด'].includes(activeRaw);

  return {
    id:
      id ||
      `cert-${targetAudience.toLowerCase().slice(0, 4)}-${
        code.toLowerCase().replace(/[^a-z0-9]+/g, '-') || Date.now().toString(36)
      }`,
    code: code || id,
    name: name || nameEn,
    nameEn,
    targetAudience,
    issueLanguage,
    badge:
      String(row[6] || '').trim() ||
      (targetAudience === 'INTERNATIONAL'
        ? 'International / ต่างชาติ'
        : targetAudience === 'STAFF'
        ? 'อาจารย์/บุคลากร'
        : targetAudience === 'CANDIDATE'
        ? 'ผู้ผ่านการคัดเลือก'
        : 'นิสิตไทย'),
    category: String(row[7] || 'ACADEMIC').trim() || 'ACADEMIC',
    iconName: String(row[8] || 'FileText').trim() || 'FileText',
    templateType,
    templateTypeTh: String(row[10] || '').trim() || 'THAI_STANDARD',
    templateTypeEn: String(row[11] || '').trim() || 'ENG_CERT',
    description: String(row[12] || '').trim(),
    descriptionEn: String(row[13] || '').trim(),
    bodyTemplateTh: String(row[14] || '').trim(),
    bodyTemplateEn: String(row[15] || '').trim(),
    isActive,
  };
}

function buildNormalizedCertType(
  data: CertificateTypeInput,
  fallbackIndex: number,
  existing?: StoredCertificateType
): StoredCertificateType {
  const audience = data.targetAudience
    ? normalizeTargetAudience(data.targetAudience)
    : existing?.targetAudience || 'THAI';
  const prefix = audience.toLowerCase().slice(0, 4);
  const id =
    existing?.id || data.id?.trim() || `cert-${prefix}-${Date.now().toString(36)}-${fallbackIndex}`;
  const effectiveName =
    (data.name ?? existing?.name ?? data.nameEn ?? '').trim() || 'หนังสือรับรองใหม่';
  const templateType = (data.templateType ?? existing?.templateType ?? 'GENERAL').trim() || 'GENERAL';
  const issueLanguage = normalizeIssueLanguage(data.issueLanguage ?? existing?.issueLanguage, {
    name: effectiveName,
    templateType,
    targetAudience: audience,
  });

  return {
    id,
    code: (data.code ?? existing?.code ?? `CERT-${fallbackIndex + 1}`).trim(),
    name: effectiveName,
    nameEn: (data.nameEn ?? existing?.nameEn ?? '').trim(),
    targetAudience: audience,
    issueLanguage,
    badge:
      (data.badge ?? existing?.badge ?? '').trim() ||
      (audience === 'INTERNATIONAL'
        ? 'International / ต่างชาติ'
        : audience === 'STAFF'
        ? 'อาจารย์/บุคลากร'
        : audience === 'CANDIDATE'
        ? 'ผู้ผ่านการคัดเลือก'
        : 'นิสิตไทย'),
    category: (data.category ?? existing?.category ?? 'ACADEMIC').trim() || 'ACADEMIC',
    iconName: (data.iconName ?? existing?.iconName ?? 'FileText').trim() || 'FileText',
    description: (data.description ?? existing?.description ?? '').trim(),
    descriptionEn: (data.descriptionEn ?? existing?.descriptionEn ?? '').trim(),
    templateType,
    templateTypeTh:
      (data.templateTypeTh ?? existing?.templateTypeTh ?? 'THAI_STANDARD').trim() ||
      'THAI_STANDARD',
    templateTypeEn: (data.templateTypeEn ?? existing?.templateTypeEn ?? 'ENG_CERT').trim() || 'ENG_CERT',
    bodyTemplateTh: (data.bodyTemplateTh ?? existing?.bodyTemplateTh ?? '').trim(),
    bodyTemplateEn: (data.bodyTemplateEn ?? existing?.bodyTemplateEn ?? '').trim(),
    isActive:
      data.isActive !== undefined
        ? data.isActive !== false
        : existing
        ? existing.isActive !== false
        : true,
  };
}

export async function syncCertificateTypesToSheets(
  items?: StoredCertificateType[]
): Promise<{ success: boolean; count: number; error?: string }> {
  const gClient = getSheetsClient();
  if (!gClient) {
    return { success: false, count: 0, error: 'ยังไม่ได้ตั้งค่า Google Sheets API' };
  }

  const list = items || readLocalJson<StoredCertificateType[]>('certificate_types.json', []);
  try {
    await gClient.ensureSheetsExist([CERT_TYPES_SHEET_NAME]);
    try {
      await gClient.clearValues(`${CERT_TYPES_SHEET_NAME}!A2:Q1000`);
    } catch {
      // ignore if empty
    }
    const rows = list.map(serializeCertTypeRow);
    await gClient.updateValues(`${CERT_TYPES_SHEET_NAME}!A1`, [CERT_TYPES_SHEET_HEADERS, ...rows]);
    return { success: true, count: rows.length };
  } catch (err: unknown) {
    console.warn('syncCertificateTypesToSheets error:', getErrorMessage(err));
    return { success: false, count: 0, error: getErrorMessage(err) };
  }
}

export async function getCertificateTypes(): Promise<StoredCertificateType[]> {
  const localTypes = readLocalJson<StoredCertificateType[]>('certificate_types.json', []);
  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues(`${CERT_TYPES_SHEET_NAME}!A2:Q`);
      if (rows && rows.length > 0) {
        const parsed = rows
          .map((r) =>
            parseCertTypeRow(
              r.map((cell) => (cell === undefined || cell === null ? '' : String(cell)))
            )
          )
          .filter((item): item is StoredCertificateType => item !== null);
        if (parsed.length > 0) {
          writeLocalJson('certificate_types.json', parsed);
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Google Sheets read error for CertificateTypes, falling back to local file:', err);
    }
  }
  return localTypes;
}

export async function createCertificateType(
  data: CertificateTypeInput
): Promise<StoredCertificateType> {
  const types = await getCertificateTypes();
  const newType = buildNormalizedCertType(data, types.length);

  types.push(newType);
  writeLocalJson('certificate_types.json', types);
  await syncCertificateTypesToSheets(types).catch(() => {});
  return newType;
}

export async function updateCertificateType(
  id: string,
  updates: CertificateTypeInput
): Promise<StoredCertificateType | null> {
  const types = await getCertificateTypes();
  const idx = types.findIndex((t) => t.id === id);
  if (idx === -1) return null;

  types[idx] = {
    ...types[idx],
    ...updates,
    id,
  };

  writeLocalJson('certificate_types.json', types);
  await syncCertificateTypesToSheets(types).catch(() => {});
  return types[idx];
}

export async function bulkUpsertCertificateTypes(
  inputs: CertificateTypeInput[]
): Promise<{
  created: number;
  updated: number;
  total: number;
  data: StoredCertificateType[];
  syncedToSheets: boolean;
}> {
  const types = [...(await getCertificateTypes())];
  let created = 0;
  let updated = 0;

  for (let i = 0; i < inputs.length; i++) {
    const raw = inputs[i];
    const cleanId = (raw.id || '').trim().toLowerCase();
    const cleanCode = (raw.code || '').trim().toLowerCase();

    let matchIdx = -1;
    if (cleanId) {
      matchIdx = types.findIndex((t) => (t.id || '').trim().toLowerCase() === cleanId);
    }
    if (matchIdx === -1 && cleanCode) {
      matchIdx = types.findIndex((t) => (t.code || '').trim().toLowerCase() === cleanCode);
    }

    if (matchIdx !== -1) {
      types[matchIdx] = buildNormalizedCertType(raw, matchIdx, types[matchIdx]);
      updated++;
    } else {
      types.push(buildNormalizedCertType(raw, types.length));
      created++;
    }
  }

  writeLocalJson('certificate_types.json', types);
  const syncRes = await syncCertificateTypesToSheets(types).catch(() => ({
    success: false,
    count: 0,
  }));

  return {
    created,
    updated,
    total: types.length,
    data: types,
    syncedToSheets: Boolean(syncRes.success),
  };
}

export async function deleteCertificateType(id: string): Promise<boolean> {
  const types = await getCertificateTypes();
  const filtered = types.filter((t) => t.id !== id);
  if (filtered.length === types.length) return false;

  writeLocalJson('certificate_types.json', filtered);
  await syncCertificateTypesToSheets(filtered).catch(() => {});
  return true;
}
