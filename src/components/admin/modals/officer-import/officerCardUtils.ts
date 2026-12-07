import type { UserAccount } from '@/types';

export type OfficerCardLayout = 'SIX_PER_PAGE' | 'FOUR_PER_PAGE';

export type OfficerRoleFilter = 'ALL' | 'OFFICER' | 'ACTING' | 'STAFF';

export interface OfficerCardLayoutConfig {
  id: OfficerCardLayout;
  ratioLabel: '6:1' | '4:1';
  shortLabel: string;
  description: string;
  cardsPerPage: number;
  gridClassName: string;
  cardMinHeightMm: number;
}

export const OFFICER_CARD_LAYOUTS: Record<OfficerCardLayout, OfficerCardLayoutConfig> = {
  SIX_PER_PAGE: {
    id: 'SIX_PER_PAGE',
    ratioLabel: '6:1',
    shortLabel: '6:1 (6 บัตร / A4)',
    description: 'บัตรมาตรฐานพกพา (แนะนำ)',
    cardsPerPage: 6,
    gridClassName: 'grid-cols-2 grid-rows-3',
    cardMinHeightMm: 82,
  },
  FOUR_PER_PAGE: {
    id: 'FOUR_PER_PAGE',
    ratioLabel: '4:1',
    shortLabel: '4:1 (4 บัตร / A4)',
    description: 'ป้ายคล้องคอ / ตัวอักษรใหญ่ชัดเจน',
    cardsPerPage: 4,
    gridClassName: 'grid-cols-2 grid-rows-2',
    cardMinHeightMm: 126,
  },
};

export function getOfficerCardsPerPage(layout: OfficerCardLayout): number {
  return OFFICER_CARD_LAYOUTS[layout].cardsPerPage;
}

export function chunkOfficersIntoPages(
  officers: UserAccount[],
  layout: OfficerCardLayout
): UserAccount[][] {
  const perPage = getOfficerCardsPerPage(layout);
  const pages: UserAccount[][] = [];
  for (let i = 0; i < officers.length; i += perPage) {
    pages.push(officers.slice(i, i + perPage));
  }
  return pages;
}

export function filterOfficersForCards(
  officers: UserAccount[],
  roleFilter: OfficerRoleFilter,
  search: string
): UserAccount[] {
  const q = search.trim().toLowerCase();
  return officers.filter((u) => {
    const isActing = Boolean(u.isActingOfficer);
    if (roleFilter === 'OFFICER' && u.role !== 'OFFICER') return false;
    if (roleFilter === 'ACTING' && !isActing) return false;
    if (roleFilter === 'STAFF' && u.role !== 'STAFF') return false;

    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.nameEn || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q) ||
      (u.instructorType || '').toLowerCase().includes(q) ||
      (u.phoneNumber || '').toLowerCase().includes(q)
    );
  });
}

export function buildOfficerLoginQrUrl(origin: string, email?: string): string {
  const cleanOrigin = (origin || 'https://ne-ser-fb.vercel.app').replace(/\/+$/, '');
  const cleanEmail = (email || '').trim();
  const params = new URLSearchParams();
  if (cleanEmail) {
    params.set('email', cleanEmail);
  }
  params.set('redirect', '/admin');
  return `${cleanOrigin}/login?${params.toString()}`;
}

export function resolveOfficerDisplayPassword(user: UserAccount): string {
  const rawPassword = typeof user.password === 'string' ? user.password.trim() : '';
  const isBcryptHash = rawPassword.startsWith('$2') && rawPassword.length > 25;
  if (user.defaultPassword && user.defaultPassword.trim()) {
    return user.defaultPassword.trim();
  }
  if (rawPassword && !isBcryptHash) {
    return rawPassword;
  }
  return 'Fb8323mcu';
}

export interface OfficerRoleDisplay {
  badgeLabel: string;
  codePrefix: string;
  dutyTitle: string;
  dutyDetail: string;
}

export function getOfficerRoleDisplay(user: UserAccount): OfficerRoleDisplay {
  const isActing = Boolean(user.isActingOfficer);
  if (user.role === 'OFFICER') {
    return {
      badgeLabel: user.instructorType || 'เจ้าหน้าที่หลักสูตร (OFFICER)',
      codePrefix: 'OFF',
      dutyTitle: 'ภาระหน้าที่: เจ้าหน้าที่หลักสูตรและบริการการศึกษา',
      dutyDetail: 'บริหารจัดการทะเบียนนิสิต ตารางสอน หนังสือรับรอง และกิจกรรมคณะพุทธศาสตร์',
    };
  }
  if (isActing) {
    return {
      badgeLabel: user.instructorType || 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)',
      codePrefix: 'ACT',
      dutyTitle: 'ภาระหน้าที่: ผู้ช่วยเจ้าหน้าที่หลักสูตร',
      dutyDetail: 'สนับสนุนงานทะเบียนนิสิต ตรวจเอกสารคำร้อง และประสานงานบริการการศึกษา',
    };
  }
  return {
    badgeLabel: user.instructorType || 'เจ้าหน้าที่สายสนับสนุน (STAFF)',
    codePrefix: 'STF',
    dutyTitle: 'ภาระหน้าที่: เจ้าหน้าที่สนับสนุนวิชาการและธุรการ',
    dutyDetail: 'สนับสนุนการดำเนินงานด้านเอกสาร โครงการ และบริการการศึกษาคณะพุทธศาสตร์',
  };
}

export function formatOfficerCardCode(user: UserAccount, index: number): string {
  const { codePrefix } = getOfficerRoleDisplay(user);
  return `#${codePrefix}-${String(index + 1).padStart(2, '0')}`;
}
