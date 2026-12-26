import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSignedSessionToken } from '@/lib/auth-security';
import { GET, POST, PATCH } from './route';

vi.mock('@/lib/session-manager', () => ({
  validateUserSession: vi.fn(() => ({ valid: true, conflict: false })),
}));

const mockStore: Record<string, unknown> = {
  'advising_appointments.json': [],
  'advisor_assignments.json': [
    {
      id: 'asgn-1',
      title: 'ป.ตรี ปรัชญา ปี 1',
      mode: 'FIXED_YEAR',
      roleType: 'PRIMARY',
      advisorIds: ['inst-1'],
      criteria: { degreeCategory: 'BACHELOR', majorKey: 'PHILOSOPHY', yearLevel: 1 },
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
  ],
  'instructors.json': [
    {
      id: 'inst-1',
      name: 'อาจารย์หนึ่ง',
      email: 'inst1@mcu.ac.th',
      role: 'INSTRUCTOR',
      isActive: true,
    },
    {
      id: 'inst-other',
      name: 'อาจารย์อื่น',
      email: 'other@mcu.ac.th',
      role: 'INSTRUCTOR',
      isActive: true,
    },
  ],
  'system_settings.json': {},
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

describe('/api/advisors/appointments Booking & Authorization', () => {
  beforeEach(() => {
    mockStore['advising_appointments.json'] = [];
    vi.clearAllMocks();
  });

  it('allows student to book only their assigned advisor and allows that advisor to confirm', async () => {
    const stuToken = createSignedSessionToken({
      id: '6801501001',
      studentCode: '6801501001',
      name: 'สมชาย',
      email: '6801501001@mcu.ac.th',
      role: 'STUDENT',
    });

    // Cannot book unrelated instructor
    const badBook = await POST(
      new Request('http://localhost/api/advisors/appointments', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(stuToken)}` },
        body: JSON.stringify({
          advisorId: 'inst-other',
          preferredDate: '2026-06-20',
          preferredTimeSlot: '13:00 - 14:00 น.',
          message: 'ขอปรึกษาครับ',
        }),
      })
    );
    expect(badBook.status).toBe(403);

    // Can book own assigned advisor
    const okBook = await POST(
      new Request('http://localhost/api/advisors/appointments', {
        method: 'POST',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(stuToken)}` },
        body: JSON.stringify({
          advisorId: 'inst-1',
          preferredDate: '2026-06-20',
          preferredTimeSlot: '13:00 - 14:00 น.',
          channel: 'IN_PERSON',
          message: 'ปรึกษาแผนการลงทะเบียน',
        }),
      })
    );
    expect(okBook.status).toBe(201);
    const created = await okBook.json();
    const apptId = created.data.id;

    // Student cannot self-confirm (403)
    const selfConfirm = await PATCH(
      new Request('http://localhost/api/advisors/appointments', {
        method: 'PATCH',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(stuToken)}` },
        body: JSON.stringify({ id: apptId, status: 'CONFIRMED' }),
      })
    );
    expect(selfConfirm.status).toBe(403);

    // Assigned advisor sees and confirms the appointment
    const instToken = createSignedSessionToken({
      id: 'inst-1',
      name: 'อาจารย์หนึ่ง',
      email: 'inst1@mcu.ac.th',
      role: 'INSTRUCTOR',
    });
    const instGet = await GET(
      new Request('http://localhost/api/advisors/appointments', {
        headers: { cookie: `mcu_session_token=${encodeURIComponent(instToken)}` },
      })
    );
    expect(instGet.status).toBe(200);
    const instList = await instGet.json();
    expect(instList.data).toHaveLength(1);

    const confirmRes = await PATCH(
      new Request('http://localhost/api/advisors/appointments', {
        method: 'PATCH',
        headers: { cookie: `mcu_session_token=${encodeURIComponent(instToken)}` },
        body: JSON.stringify({
          id: apptId,
          status: 'CONFIRMED',
          meetingLocationOrLink: 'ห้องพักอาจารย์ชั้น 2',
          advisorReply: 'ยินดีครับ พบกันตามนัด',
        }),
      })
    );
    expect(confirmRes.status).toBe(200);
    const confirmedJson = await confirmRes.json();
    expect(confirmedJson.data.status).toBe('CONFIRMED');
    expect(confirmedJson.data.meetingLocationOrLink).toBe('ห้องพักอาจารย์ชั้น 2');
  });
});
