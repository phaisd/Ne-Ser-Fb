import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoredCertificateType } from './certificateTypeService';

let storedTypes: StoredCertificateType[] = [];
const mockSheetsClient = {
  ensureSheetsExist: vi.fn(async () => {}),
  clearValues: vi.fn(async () => {}),
  updateValues: vi.fn(async () => {}),
  getValues: vi.fn(async () => [] as string[][]),
};
let activeSheetsClient: typeof mockSheetsClient | null = null;

vi.mock('./storageHelper', () => ({
  readLocalJson: vi.fn((_file: string, fallback: unknown) =>
    storedTypes.length > 0 ? structuredClone(storedTypes) : structuredClone(fallback)
  ),
  writeLocalJson: vi.fn((_file: string, data: StoredCertificateType[]) => {
    storedTypes = structuredClone(data);
  }),
  getSheetsClient: vi.fn(() => activeSheetsClient),
}));

import {
  getCertificateTypes,
  createCertificateType,
  updateCertificateType,
  bulkUpsertCertificateTypes,
  deleteCertificateType,
  syncCertificateTypesToSheets,
} from './certificateTypeService';

describe('certificateTypeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storedTypes = [];
    activeSheetsClient = null;
  });

  it('creates, updates, and deletes certificate types locally', async () => {
    const created = await createCertificateType({
      code: 'CERT-TH-01',
      name: 'หนังสือรับรองสภาพนิสิต',
      targetAudience: 'THAI',
    });

    expect(created.id).toContain('cert-thai-');
    expect(created.badge).toBe('นิสิตไทย');
    expect(created.isActive).toBe(true);

    const updated = await updateCertificateType(created.id, {
      name: 'หนังสือรับรองสถานภาพนิสิต (ปรับปรุง)',
      isActive: false,
    });
    expect(updated?.name).toBe('หนังสือรับรองสถานภาพนิสิต (ปรับปรุง)');
    expect(updated?.isActive).toBe(false);
    expect(await updateCertificateType('non-existent', { name: 'x' })).toBeNull();

    expect(await deleteCertificateType(created.id)).toBe(true);
    expect(await deleteCertificateType(created.id)).toBe(false);
  });

  it('bulk upserts by matching id or code and counts created vs updated', async () => {
    await createCertificateType({
      id: 'cert-1',
      code: 'VISA-01',
      name: 'Visa Letter',
      targetAudience: 'INTERNATIONAL',
    });

    const result = await bulkUpsertCertificateTypes([
      { code: 'visa-01', name: 'Visa Extension Letter', targetAudience: 'INTERNATIONAL' },
      { code: 'STAFF-01', name: 'หนังสือรับรองบุคลากร', targetAudience: 'STAFF' },
    ]);

    expect(result.updated).toBe(1);
    expect(result.created).toBe(1);
    expect(result.total).toBe(2);
    expect(result.data.find((t) => t.id === 'cert-1')?.name).toBe('Visa Extension Letter');
    expect(result.data.find((t) => t.code === 'STAFF-01')?.badge).toBe('อาจารย์/บุคลากร');
  });

  it('syncs to Google Sheets when configured and parses sheet rows on read', async () => {
    const noClientRes = await syncCertificateTypesToSheets([]);
    expect(noClientRes.success).toBe(false);

    activeSheetsClient = mockSheetsClient;
    mockSheetsClient.getValues.mockResolvedValueOnce([
      [
        'cert-s1',
        'TH-01',
        'รับรองความประพฤติ',
        'Conduct Certificate',
        'THAI',
        'TH',
        'นิสิตไทย',
        'CONDUCT',
        'Shield',
        'GENERAL',
        'THAI_STANDARD',
        'ENG_CERT',
        'desc th',
        'desc en',
        '',
        '',
        'TRUE',
      ],
    ]);

    const loaded = await getCertificateTypes();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('cert-s1');
    expect(loaded[0].isActive).toBe(true);

    const syncRes = await syncCertificateTypesToSheets(loaded);
    expect(syncRes).toEqual({ success: true, count: 1 });
    expect(mockSheetsClient.updateValues).toHaveBeenCalledTimes(1);
  });
});
