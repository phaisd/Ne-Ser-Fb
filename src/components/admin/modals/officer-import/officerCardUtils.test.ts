import { describe, it, expect } from 'vitest';
import type { UserAccount } from '@/types';
import {
  chunkOfficersIntoPages,
  filterOfficersForCards,
  buildOfficerLoginQrUrl,
  resolveOfficerDisplayPassword,
  getOfficerRoleDisplay,
  formatOfficerCardCode,
  getOfficerCardsPerPage,
} from './officerCardUtils';

const makeOfficer = (overrides: Partial<UserAccount>): UserAccount => ({
  id: 'off-1',
  name: 'นางสาวจิตรา ศิริสุข',
  email: 'officer01@mcu.ac.th',
  department: 'ภาควิชาพระพุทธศาสนา',
  role: 'OFFICER',
  ...overrides,
});

describe('officerCardUtils', () => {
  it('chunks officers accurately for 6:1 and 4:1 layouts', () => {
    const officers = Array.from({ length: 10 }, (_, idx) =>
      makeOfficer({ id: `off-${idx + 1}`, email: `officer${idx + 1}@mcu.ac.th` })
    );

    expect(getOfficerCardsPerPage('SIX_PER_PAGE')).toBe(6);
    expect(getOfficerCardsPerPage('FOUR_PER_PAGE')).toBe(4);

    const pages6 = chunkOfficersIntoPages(officers, 'SIX_PER_PAGE');
    expect(pages6).toHaveLength(2);
    expect(pages6[0]).toHaveLength(6);
    expect(pages6[1]).toHaveLength(4);

    const pages4 = chunkOfficersIntoPages(officers, 'FOUR_PER_PAGE');
    expect(pages4).toHaveLength(3);
    expect(pages4[0]).toHaveLength(4);
    expect(pages4[1]).toHaveLength(4);
    expect(pages4[2]).toHaveLength(2);
  });

  it('filters officers by role and search term', () => {
    const officers: UserAccount[] = [
      makeOfficer({ id: '1', name: 'นางสาวจิตรา', role: 'OFFICER', department: 'พระพุทธศาสนา' }),
      makeOfficer({
        id: '2',
        name: 'ดร.สมเกียรติ',
        role: 'INSTRUCTOR',
        isActingOfficer: true,
        department: 'ปรัชญา',
      }),
      makeOfficer({ id: '3', name: 'นายกิตติศักดิ์', role: 'STAFF', phoneNumber: '086-555-1234' }),
    ];

    expect(filterOfficersForCards(officers, 'ALL', '')).toHaveLength(3);
    expect(filterOfficersForCards(officers, 'OFFICER', '')).toHaveLength(1);
    expect(filterOfficersForCards(officers, 'ACTING', '')).toHaveLength(1);
    expect(filterOfficersForCards(officers, 'STAFF', '')).toHaveLength(1);
    expect(filterOfficersForCards(officers, 'ALL', '086-555')).toHaveLength(1);
    expect(filterOfficersForCards(officers, 'ALL', 'ปรัชญา')).toHaveLength(1);
  });

  it('builds login QR URL pointing to /login with email and /admin redirect', () => {
    const url = buildOfficerLoginQrUrl('https://ne-ser-fb.vercel.app/', 'officer01@mcu.ac.th');
    expect(url).toBe('https://ne-ser-fb.vercel.app/login?email=officer01%40mcu.ac.th&redirect=%2Fadmin');
  });

  it('never leaks bcrypt hash in card password display', () => {
    const hashed = makeOfficer({
      password: '$2b$10$abcdef1234567890abcdef1234567890abcdef1234567890',
      defaultPassword: undefined,
    });
    expect(resolveOfficerDisplayPassword(hashed)).toBe('Fb8323mcu');

    const withDefault = makeOfficer({
      password: '$2b$10$abcdef1234567890abcdef1234567890abcdef1234567890',
      defaultPassword: 'CustomPass99',
    });
    expect(resolveOfficerDisplayPassword(withDefault)).toBe('CustomPass99');
  });

  it('formats role badges and card codes properly', () => {
    const off = makeOfficer({ role: 'OFFICER' });
    const act = makeOfficer({ role: 'INSTRUCTOR', isActingOfficer: true });
    const stf = makeOfficer({ role: 'STAFF' });

    expect(formatOfficerCardCode(off, 0)).toBe('#OFF-01');
    expect(formatOfficerCardCode(act, 4)).toBe('#ACT-05');
    expect(formatOfficerCardCode(stf, 11)).toBe('#STF-12');
    expect(getOfficerRoleDisplay(off).dutyTitle).toContain('เจ้าหน้าที่หลักสูตร');
  });
});
