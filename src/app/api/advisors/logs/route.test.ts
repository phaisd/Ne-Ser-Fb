import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSignedSessionToken } from '@/lib/auth-security';
import { GET, POST } from './route';

vi.mock('@/lib/session-manager', () => ({
  validateUserSession: vi.fn(() => ({ valid: true, conflict: false })),
}));

const mockStore: Record<string, unknown> = {
  'advising_logs.json': [],
  'advisor_assignments.json': [
    {
      id: 'asgn-1',
      title: 'ป.ตรี รุ่น 68',
      mode: 'COHORT_UNTIL_GRAD',
      roleType: 'PRIMARY',
      advisorIds: ['inst-1'],
      criteria: { cohortStrategy: 'CODE_PREFIX', cohortCodePrefixes: ['68'] },
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      createdBy: 'admin',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ],
  'students.json': [
    {
      studentCode: '6801501001',
      firstName: 'สมชาย',
      lastName: 'ใจดี',
      degree: 'ปริญญาตรี',
      major: 'ปรัชญา',
      yearLevel: 1,
      studyStatus: 'ปกติ',
    },
    {
      studentCode: '6701501099',
      firstName: 'คนละกลุ่ม',
      lastName: 'ทดสอบ',
      degree: 'ปริญญาตรี',
      major: 'ปรัชญา',
      yearLevel: 2,
      studyStatus: 'ปกติ',
    },
  ],
  'instructors.json': [
    {
      id: 'inst-1',
      name: 'อาจารย์หนึ่ง',
      email: 'inst1@mcu.ac.th',
      role: 'INSTRUCTOR',
      isActive: true,
    },
  ],
};

vi.mock('@/services/storageHelper', () => ({
  getSheetsClient: vi.fn(() => null),
  readLocalJson: vi.fn((file: string, fallback: unknown) => {
    return file in mockStore ? structuredClone(mockStore[file]) : fallback;
  }),
  writeLocalJson: vi.fn((file: string, data: unknown) => {
    mockStore[file] = structuredClone(data);
  }),
}));

describe('/api/advisors/logs Confidentiality & Authorization', () => {
  beforeEach(() => {
    mockStore['advising_logs.json'] = [];
    vi.clearAllMocks();
  });

  it('prevents instructor from logging for a student outside their advisement and hides ADVISOR_ONLY from student', async () => {
    const instToken = createSignedSessionToken({
      id: 'inst-1',
      name: 'อาจารย์หนึ่ง',
      email: 'inst1@mcu.ac.th',
      role: 'INSTRUCTOR',
    });

    // Forbidden for student outside advisement
    const forbiddenRes = await POST(
      new Request('http://localhost/api/advisors/logs', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(instToken)}` },
        body: JSON.stringify({
          studentCode: '6701501099',
          topic: 'ทดสอบ',
          summary: 'ไม่อยู่ในความดูแล',
        }),
      })
    );
    expect(forbiddenRes.status).toBe(403);

    // Allowed for own advisee: one ADVISOR_ONLY + one SHARED_WITH_STUDENT
    const privRes = await POST(
      new Request('http://localhost/api/advisors/logs', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(instToken)}` },
        body: JSON.stringify({
          studentCode: '6801501001',
          topic: 'บันทึกความลับ',
          summary: 'เนื้อหาลับเฉพาะอาจารย์',
          visibility: 'ADVISOR_ONLY',
        }),
      })
    );
    expect(privRes.status).toBe(201);

    const sharedRes = await POST(
      new Request('http://localhost/api/advisors/logs', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(instToken)}` },
        body: JSON.stringify({
          studentCode: '6801501001',
          topic: 'แผนการเรียน',
          summary: 'แนะนำวิชาเลือก',
          visibility: 'SHARED_WITH_STUDENT',
        }),
      })
    );
    expect(sharedRes.status).toBe(201);

    // Student only sees SHARED_WITH_STUDENT
    const stuToken = createSignedSessionToken({
      id: '6801501001',
      studentCode: '6801501001',
      name: 'สมชาย',
      email: '6801501001@mcu.ac.th',
      role: 'STUDENT',
    });
    const stuGet = await GET(
      new Request('http://localhost/api/advisors/logs', {
        headers: { cookie: `mcu_session_token=${encodeURIComponent(stuToken)}` },
      })
    );
    expect(stuGet.status).toBe(200);
    const stuJson = await stuGet.json();
    expect(stuJson.data).toHaveLength(1);
    expect(stuJson.data[0].topic).toBe('แผนการเรียน');
  });
});
