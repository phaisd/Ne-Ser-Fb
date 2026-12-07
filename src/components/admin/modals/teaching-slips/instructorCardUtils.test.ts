import { describe, it, expect } from 'vitest';
import type { UserAccount } from '@/types';
import {
  chunkUsersIntoIdCardPages,
  filterUsersForIdCards,
  buildUserLoginQrUrl,
  resolveUserDisplayPassword,
  getUserIdCardTheme,
  formatUserIdCardCode,
} from './instructorCardUtils';

const makeUser = (overrides: Partial<UserAccount>): UserAccount => ({
  id: 'u-1',
  name: 'พระมหาสมชาย ปญฺญาธโร',
  email: 'somchai.pan@mcu.ac.th',
  department: 'ภาควิชาพระพุทธศาสนา',
  role: 'INSTRUCTOR',
  ...overrides,
});

describe('instructorCardUtils', () => {
  it('chunks users into A4 pages for 6:1 and 4:1 layouts', () => {
    const users = Array.from({ length: 13 }, (_, idx) =>
      makeUser({ id: `u-${idx + 1}`, email: `t${idx + 1}@mcu.ac.th` })
    );

    const pages6 = chunkUsersIntoIdCardPages(users, 'SIX_PER_PAGE');
    expect(pages6).toHaveLength(3);
    expect(pages6[0]).toHaveLength(6);
    expect(pages6[1]).toHaveLength(6);
    expect(pages6[2]).toHaveLength(1);

    const pages4 = chunkUsersIntoIdCardPages(users, 'FOUR_PER_PAGE');
    expect(pages4).toHaveLength(4);
    expect(pages4[0]).toHaveLength(4);
    expect(pages4[3]).toHaveLength(1);
  });

  it('filters users by role, department, and search query', () => {
    const users: UserAccount[] = [
      makeUser({ id: '1', name: 'ดร.สุภาพรรณ', role: 'INSTRUCTOR', department: 'ปรัชญา' }),
      makeUser({ id: '2', name: 'นางสาวจิตรา', role: 'OFFICER', department: 'พระพุทธศาสนา' }),
      makeUser({ id: '3', name: 'พระมหาไพศาล', role: 'SUPER_ADMIN', department: 'สำนักงานคณบดี' }),
      makeUser({ id: '4', name: 'พระวิปัสสนา', role: 'VIPASSANA_MASTER', department: 'วิปัสสนาธุระ' }),
    ];

    expect(filterUsersForIdCards(users, 'ALL', 'ALL', '')).toHaveLength(4);
    expect(filterUsersForIdCards(users, 'INSTRUCTOR', 'ALL', '')).toHaveLength(1);
    expect(filterUsersForIdCards(users, 'ADMIN', 'ALL', '')).toHaveLength(1);
    expect(filterUsersForIdCards(users, 'OFFICER_STAFF', 'ALL', '')).toHaveLength(1);
    expect(filterUsersForIdCards(users, 'VIPASSANA_MASTER', 'ALL', '')).toHaveLength(1);
    expect(filterUsersForIdCards(users, 'ALL', 'ปรัชญา', '')).toHaveLength(1);
    expect(filterUsersForIdCards(users, 'ALL', 'ALL', 'จิตรา')).toHaveLength(1);
  });

  it('builds role-aware login QR URLs', () => {
    const teacher = makeUser({ role: 'INSTRUCTOR', email: 'teacher@mcu.ac.th' });
    const officer = makeUser({ role: 'OFFICER', email: 'officer01@mcu.ac.th' });
    const acting = makeUser({ role: 'INSTRUCTOR', isActingOfficer: true, email: 'act@mcu.ac.th' });

    expect(buildUserLoginQrUrl('https://ne-ser-fb.vercel.app', teacher)).toBe(
      'https://ne-ser-fb.vercel.app/login?email=teacher%40mcu.ac.th&redirect=%2Fworkload'
    );
    expect(buildUserLoginQrUrl('https://ne-ser-fb.vercel.app/', officer)).toBe(
      'https://ne-ser-fb.vercel.app/login?email=officer01%40mcu.ac.th&redirect=%2Fadmin'
    );
    expect(buildUserLoginQrUrl('https://ne-ser-fb.vercel.app', acting)).toBe(
      'https://ne-ser-fb.vercel.app/login?email=act%40mcu.ac.th&redirect=%2Fadmin'
    );
  });

  it('resolves safe display password without exposing bcrypt hashes', () => {
    const hash = '$2b$10$abcdefghijklmnopqrstuvwxyz1234567890abcdef';
    expect(resolveUserDisplayPassword(makeUser({ role: 'INSTRUCTOR', password: hash }))).toBe(
      'mcu123456'
    );
    expect(resolveUserDisplayPassword(makeUser({ role: 'OFFICER', password: hash }))).toBe(
      'Fb8323mcu'
    );
    expect(
      resolveUserDisplayPassword(makeUser({ role: 'INSTRUCTOR', password: hash, defaultPassword: 'MyInit99' }))
    ).toBe('MyInit99');
  });

  it('returns distinct themes and serial codes per role', () => {
    expect(formatUserIdCardCode(makeUser({ role: 'INSTRUCTOR' }), 0)).toBe('#INS-01');
    expect(formatUserIdCardCode(makeUser({ role: 'ADMIN' }), 2)).toBe('#ADM-03');
    expect(formatUserIdCardCode(makeUser({ role: 'OFFICER' }), 4)).toBe('#OFF-05');
    expect(formatUserIdCardCode(makeUser({ role: 'VIPASSANA_MASTER' }), 9)).toBe('#VIP-10');
    expect(getUserIdCardTheme(makeUser({ role: 'INSTRUCTOR' })).codePrefix).toBe('INS');
  });
});
