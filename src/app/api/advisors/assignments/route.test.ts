import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSignedSessionToken } from '@/lib/auth-security';
import { GET, POST, DELETE } from './route';

vi.mock('@/lib/session-manager', () => ({
  validateUserSession: vi.fn(() => ({ valid: true, conflict: false })),
}));

const mockStore: Record<string, unknown> = {
  'advisor_assignments.json': [],
  'students.json': [
    {
      studentCode: '6801501001',
      firstName: 'สมชาย',
      lastName: 'ใจดี',
      degree: 'ปริญญาตรี',
      major: 'ปรัชญา',
      yearLevel: 1,
      programType: 'THAI',
      studyStatus: 'ปกติ',
    },
  ],
  'instructors.json': [
    {
      id: 'inst-1',
      name: 'พระมหาสมชาย',
      email: 'somchai@mcu.ac.th',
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

describe('/api/advisors/assignments Auth & CRUD', () => {
  beforeEach(() => {
    mockStore['advisor_assignments.json'] = [];
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests with 401 and student requests with 403', async () => {
    const unauth = await GET(new Request('http://localhost/api/advisors/assignments'));
    expect(unauth.status).toBe(401);

    const stuToken = createSignedSessionToken({
      id: '6801501001',
      name: 'Student',
      email: '6801501001@mcu.ac.th',
      role: 'STUDENT',
    });
    const stuRes = await GET(
      new Request('http://localhost/api/advisors/assignments', {
        headers: { cookie: `mcu_session_token=${encodeURIComponent(stuToken)}` },
      })
    );
    expect(stuRes.status).toBe(403);
  });

  it('allows Admin to preview, create FIXED_YEAR assignment, and blocks officer from DELETE', async () => {
    const adminToken = createSignedSessionToken({
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@mcu.ac.th',
      role: 'ADMIN',
    });
    const officerToken = createSignedSessionToken({
      id: 'officer-1',
      name: 'Officer',
      email: 'officer@mcu.ac.th',
      role: 'OFFICER',
    });

    // Live Preview
    const previewRes = await POST(
      new Request('http://localhost/api/advisors/assignments', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(adminToken)}` },
        body: JSON.stringify({
          action: 'preview',
          assignment: {
            mode: 'FIXED_YEAR',
            criteria: { degreeCategory: 'BACHELOR', majorKey: 'PHILOSOPHY', yearLevel: 1 },
          },
        }),
      })
    );
    expect(previewRes.status).toBe(200);
    const previewJson = await previewRes.json();
    expect(previewJson.preview.effectiveMatchedCount).toBe(1);

    // Create assignment
    const createRes = await POST(
      new Request('http://localhost/api/advisors/assignments', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(adminToken)}` },
        body: JSON.stringify({
          title: 'ป.ตรี ปรัชญา ปี 1 (ประจำชั้นปี)',
          mode: 'FIXED_YEAR',
          roleType: 'PRIMARY',
          advisorIds: ['inst-1'],
          criteria: { degreeCategory: 'BACHELOR', majorKey: 'PHILOSOPHY', yearLevel: 1 },
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    const createdId = createdJson.data.id;

    // Officer cannot DELETE (403)
    const officerDel = await DELETE(
      new Request(`http://localhost/api/advisors/assignments?id=${createdId}`, {
        method: 'DELETE',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(officerToken)}` },
      })
    );
    expect(officerDel.status).toBe(403);

    // Admin can DELETE (200)
    const adminDel = await DELETE(
      new Request(`http://localhost/api/advisors/assignments?id=${createdId}`, {
        method: 'DELETE',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(adminToken)}` },
      })
    );
    expect(adminDel.status).toBe(200);
  });
});
