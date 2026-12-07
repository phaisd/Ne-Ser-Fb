import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdmissionApplication } from '@/types';

const memoryStore: Record<string, unknown> = {};

vi.mock('./storageHelper', () => ({
  readLocalJson: vi.fn((file: string, fallback: unknown) =>
    file in memoryStore ? structuredClone(memoryStore[file]) : structuredClone(fallback)
  ),
  writeLocalJson: vi.fn((file: string, data: unknown) => {
    memoryStore[file] = structuredClone(data);
  }),
  getSheetsClient: vi.fn(() => null),
}));

vi.mock('./studentService', () => ({
  getStudents: vi.fn(async () => [{ studentCode: '6901201001' }]),
  batchUpdateStudents: vi.fn(async () => ({ created: 1, updated: 0 })),
}));

vi.mock('./systemSettingsService', () => ({
  getSystemSettings: vi.fn(async () => ({
    admissionAcademicYear: '2570',
    admissionDefaultInterviewDate: '20 พ.ค. 2570',
    admissionDefaultInterviewRoom: 'C301',
  })),
}));

import {
  getAdmissionApplications,
  createAdmissionApplication,
  updateAdmissionApplication,
  confirmAdmissionEnrollment,
  transferAdmissionToStudentRegistry,
  deleteAdmissionApplication,
} from './admissionService';
import { batchUpdateStudents } from './studentService';

describe('admissionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const k of Object.keys(memoryStore)) delete memoryStore[k];
  });

  it('seeds demo applications when local storage is empty and returns newest first', async () => {
    const apps = await getAdmissionApplications();
    expect(apps.length).toBe(3);
    expect(apps[0].id).toBe('adm-demo-2'); // newest createdAt among demos
  });

  it('creates a new application and deduplicates by citizenId in the same academic year', async () => {
    const created = await createAdmissionApplication({
      academicYear: '2570',
      applicantType: 'MONK',
      citizenId: '1-1001-00001-23-4',
      titleName: 'พระ',
      firstName: 'สมชาย',
      lastName: 'สุจิตโต',
      major: 'สาขาวิชาพระพุทธศาสนา',
    });

    expect(created.status).toBe('SUBMITTED');
    expect(created.citizenId).toBe('1100100001234');
    expect(created.applicationCode).toMatch(/^MCU-FB-2570-/);

    // Duplicate submission returns existing application instead of creating a second one
    const duplicate = await createAdmissionApplication({
      academicYear: '2570',
      citizenId: '1100100001234',
      firstName: 'สมชาย',
      lastName: 'สุจิตโต',
    });
    expect(duplicate.id).toBe(created.id);
  });

  it('updates application status while preserving immutable id and applicationCode', async () => {
    const updated = await updateAdmissionApplication('MCU-FB-2570-0002', {
      status: 'INTERVIEW_PASS',
      id: 'hacked-id',
      applicationCode: 'HACKED-CODE',
    } as Partial<AdmissionApplication>);

    expect(updated).not.toBeNull();
    expect(updated?.id).toBe('adm-demo-2');
    expect(updated?.applicationCode).toBe('MCU-FB-2570-0002');
    expect(updated?.status).toBe('INTERVIEW_PASS');
  });

  it('confirms enrollment only for INTERVIEW_PASS applications and blocks DOC_VERIFIED', async () => {
    const blocked = await confirmAdmissionEnrollment('1349900987654'); // adm-demo-2 (DOC_VERIFIED)
    expect(blocked.success).toBe(false);
    expect(blocked.error).toContain('ยังไม่สามารถยืนยันสิทธิ์');

    const ok = await confirmAdmissionEnrollment('1349900123456'); // adm-demo-1 (INTERVIEW_PASS)
    expect(ok.success).toBe(true);
    expect(ok.application?.status).toBe('ENROLLED');
    expect(ok.application?.assignedStudentCode).toBe('6901201001');
  });

  it('transfers an admitted applicant into the student registry and deletes applications', async () => {
    const res = await transferAdmissionToStudentRegistry('adm-demo-1');
    expect(res.success).toBe(true);
    expect(res.studentCode).toBe('6901201001');
    expect(batchUpdateStudents).toHaveBeenCalledTimes(1);

    const created = await createAdmissionApplication({
      academicYear: '2570',
      citizenId: '9999999999999',
      firstName: 'ทดสอบ',
      lastName: 'ลบข้อมูล',
    });
    const deleted = await deleteAdmissionApplication(created.id);
    expect(deleted).toBe(true);
    const remaining = await getAdmissionApplications();
    expect(remaining.find((a) => a.id === created.id)).toBeUndefined();
  });
});
