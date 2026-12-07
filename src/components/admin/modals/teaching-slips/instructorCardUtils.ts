import type { UserAccount } from '@/types';

export type InstructorIdCardLayout = 'SIX_PER_PAGE' | 'FOUR_PER_PAGE';

export type InstructorCardRoleFilter =
  | 'ALL'
  | 'INSTRUCTOR'
  | 'ADMIN'
  | 'OFFICER_STAFF'
  | 'VIPASSANA_MASTER';

export interface InstructorIdCardLayoutConfig {
  id: InstructorIdCardLayout;
  ratioLabel: '6:1' | '4:1';
  shortLabel: string;
  badgeText: string;
  cardsPerPage: number;
  gridClassName: string;
  cardMinHeightMm: number;
}

export const INSTRUCTOR_ID_CARD_LAYOUTS: Record<
  InstructorIdCardLayout,
  InstructorIdCardLayoutConfig
> = {
  SIX_PER_PAGE: {
    id: 'SIX_PER_PAGE',
    ratioLabel: '6:1',
    shortLabel: '6:1 (6 บัตร / A4)',
    badgeText: 'บัตรมาตรฐาน',
    cardsPerPage: 6,
    gridClassName: 'grid-cols-2 grid-rows-3',
    cardMinHeightMm: 82,
  },
  FOUR_PER_PAGE: {
    id: 'FOUR_PER_PAGE',
    ratioLabel: '4:1',
    shortLabel: '4:1 (4 บัตร / A4)',
    badgeText: 'ป้ายคล้องคอ',
    cardsPerPage: 4,
    gridClassName: 'grid-cols-2 grid-rows-2',
    cardMinHeightMm: 126,
  },
};

export function chunkUsersIntoIdCardPages(
  users: UserAccount[],
  layout: InstructorIdCardLayout
): UserAccount[][] {
  const perPage = INSTRUCTOR_ID_CARD_LAYOUTS[layout].cardsPerPage;
  const pages: UserAccount[][] = [];
  for (let i = 0; i < users.length; i += perPage) {
    pages.push(users.slice(i, i + perPage));
  }
  return pages;
}

export function filterUsersForIdCards(
  users: UserAccount[],
  roleFilter: InstructorCardRoleFilter,
  deptFilter: string,
  search: string
): UserAccount[] {
  const q = search.trim().toLowerCase();
  return users.filter((u) => {
    const role = String(u.role || 'INSTRUCTOR').toUpperCase();
    const isActing = Boolean(u.isActingOfficer);

    if (roleFilter === 'INSTRUCTOR' && role !== 'INSTRUCTOR') return false;
    if (roleFilter === 'ADMIN' && role !== 'ADMIN' && role !== 'SUPER_ADMIN' && !u.isSuperAdmin) {
      return false;
    }
    if (
      roleFilter === 'OFFICER_STAFF' &&
      role !== 'OFFICER' &&
      role !== 'STAFF' &&
      !isActing
    ) {
      return false;
    }
    if (roleFilter === 'VIPASSANA_MASTER' && role !== 'VIPASSANA_MASTER') return false;

    if (deptFilter !== 'ALL' && (u.department || '') !== deptFilter) {
      return false;
    }

    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.nameEn || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.gmail || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q) ||
      (u.instructorType || '').toLowerCase().includes(q) ||
      (u.ecclesiasticalTitle || '').toLowerCase().includes(q) ||
      (u.phoneNumber || '').toLowerCase().includes(q)
    );
  });
}

export function buildUserLoginQrUrl(origin: string, user: UserAccount): string {
  const cleanOrigin = (origin || 'https://ne-ser-fb.vercel.app').replace(/\/+$/, '');
  const loginEmail = (user.email || user.gmail || '').trim();
  const role = String(user.role || 'INSTRUCTOR').toUpperCase();

  const isConsoleRole =
    role === 'SUPER_ADMIN' ||
    role === 'ADMIN' ||
    role === 'OFFICER' ||
    role === 'STAFF' ||
    role === 'VIPASSANA_MASTER' ||
    Boolean(user.isSuperAdmin) ||
    Boolean(user.isActingOfficer);

  const params = new URLSearchParams();
  if (loginEmail) {
    params.set('email', loginEmail);
  }
  params.set('redirect', isConsoleRole ? '/admin' : '/workload');
  return `${cleanOrigin}/login?${params.toString()}`;
}

export function resolveUserDisplayPassword(user: UserAccount): string {
  const rawPassword = typeof user.password === 'string' ? user.password.trim() : '';
  const isBcryptHash = rawPassword.startsWith('$2') && rawPassword.length > 25;
  if (user.defaultPassword && user.defaultPassword.trim()) {
    return user.defaultPassword.trim();
  }
  if (rawPassword && !isBcryptHash) {
    return rawPassword;
  }
  const role = String(user.role || '').toUpperCase();
  if (role === 'OFFICER' || role === 'STAFF' || Boolean(user.isActingOfficer)) {
    return 'Fb8323mcu';
  }
  return 'mcu123456';
}

export interface UserIdCardTheme {
  roleLabel: string;
  codePrefix: string;
  subtitle: string;
  dutyTitle: string;
  dutyDetail: string;
  accentColor: string;
  borderColor: string;
  headerBorderColor: string;
  badgeBg: string;
  badgeText: string;
  cardGradient: string;
  stripeGradient: string;
  boxBg: string;
  boxBorder: string;
  boxText: string;
  qrDarkColor: string;
}

export function getUserIdCardTheme(user: UserAccount): UserIdCardTheme {
  const role = String(user.role || 'INSTRUCTOR').toUpperCase();
  const isSuper = role === 'SUPER_ADMIN' || Boolean(user.isSuperAdmin);
  const isActing = Boolean(user.isActingOfficer);

  if (isSuper || role === 'ADMIN') {
    return {
      roleLabel: isSuper ? 'ผู้ดูแลระบบสูงสุด (SUPER ADMIN)' : 'ผู้ดูแลระบบ (ADMIN)',
      codePrefix: 'ADM',
      subtitle: 'บัตรประจำตัวผู้บริหารและผู้ดูแลระบบบริการการศึกษา',
      dutyTitle: 'สิทธิ์การใช้งาน: บริหารจัดการระบบฐานข้อมูลและนโยบายคณะ',
      dutyDetail: 'กำกับดูแลระบบบริการการศึกษา ทะเบียนนิสิต หลักสูตร และสิทธิ์ผู้ใช้งาน',
      accentColor: '#6b21a8',
      borderColor: '#d8b4fe',
      headerBorderColor: '#e9d5ff',
      badgeBg: '#f3e8ff',
      badgeText: '#6b21a8',
      cardGradient: 'linear-gradient(180deg, #faf5ff 0%, #ffffff 50%, #f5f3ff 100%)',
      stripeGradient: 'linear-gradient(90deg, #6b21a8 0%, #4f46e5 65%, #f59e0b 100%)',
      boxBg: '#faf5ff',
      boxBorder: '#e9d5ff',
      boxText: '#581c87',
      qrDarkColor: '#581c87',
    };
  }

  if (role === 'VIPASSANA_MASTER') {
    return {
      roleLabel: user.instructorType || 'พระวิปัสสนาจารย์',
      codePrefix: 'VIP',
      subtitle: 'บัตรประจำตัวพระวิปัสสนาจารย์ • โครงการปฏิบัติวิปัสสนากัมมัฏฐาน',
      dutyTitle: 'ภาระหน้าที่: สอบอารมณ์สติปัฏฐาน ๔ และประเมินผลการปฏิบัติธรรม',
      dutyDetail: 'ตรวจอารมณ์กรรมฐานและบันทึกผลประเมินผ่านระบบออนไลน์คณะพุทธศาสตร์',
      accentColor: '#92400e',
      borderColor: '#fcd34d',
      headerBorderColor: '#fde68a',
      badgeBg: '#fef3c7',
      badgeText: '#92400e',
      cardGradient: 'linear-gradient(180deg, #fffbeb 0%, #ffffff 50%, #fefce8 100%)',
      stripeGradient: 'linear-gradient(90deg, #b45309 0%, #d97706 60%, #7c2d12 100%)',
      boxBg: '#fffbeb',
      boxBorder: '#fde68a',
      boxText: '#78350f',
      qrDarkColor: '#78350f',
    };
  }

  if (role === 'OFFICER' || role === 'STAFF') {
    return {
      roleLabel:
        user.instructorType ||
        (role === 'OFFICER' ? 'เจ้าหน้าที่หลักสูตร (OFFICER)' : 'เจ้าหน้าที่สายสนับสนุน (STAFF)'),
      codePrefix: role === 'OFFICER' ? 'OFF' : 'STF',
      subtitle: 'บัตรประจำตัวเจ้าหน้าที่และบุคลากรบริการการศึกษา',
      dutyTitle: 'ภาระหน้าที่: เจ้าหน้าที่หลักสูตรและบริการการศึกษา',
      dutyDetail: 'บริหารจัดการทะเบียนนิสิต ตารางสอน หนังสือรับรอง และกิจกรรมคณะพุทธศาสตร์',
      accentColor: '#0f766e',
      borderColor: '#5eead4',
      headerBorderColor: '#99f6e4',
      badgeBg: '#ccfbf1',
      badgeText: '#115e59',
      cardGradient: 'linear-gradient(180deg, #f0fdfa 0%, #ffffff 50%, #f0fdf4 100%)',
      stripeGradient: 'linear-gradient(90deg, #0f766e 0%, #059669 60%, #f59e0b 100%)',
      boxBg: '#f0fdfa',
      boxBorder: '#99f6e4',
      boxText: '#134e4a',
      qrDarkColor: '#0f766e',
    };
  }

  // Default: INSTRUCTOR (with optional Acting Officer / Project Coordinator note)
  const label = isActing
    ? `${user.instructorType || 'อาจารย์ผู้สอน'} • ผู้ช่วยเจ้าหน้าที่`
    : user.instructorType || 'อาจารย์ผู้สอน (INSTRUCTOR)';

  return {
    roleLabel: label,
    codePrefix: 'INS',
    subtitle: 'บัตรประจำตัวอาจารย์ผู้สอน • ระบบภาระงานสอน & วัดผลออนไลน์',
    dutyTitle: isActing
      ? 'ภาระหน้าที่: อาจารย์ผู้สอนและผู้ช่วยงานเจ้าหน้าที่หลักสูตร'
      : 'ภาระหน้าที่: อาจารย์ผู้บรรยาย ตรวจเช็คเวลาเรียน และบันทึกผลการศึกษา',
    dutyDetail: 'ตรวจสอบตารางสอนส่วนตัว บันทึกเวลาเรียน กรอกคะแนน และดูแลกิจกรรมนิสิต',
    accentColor: '#3730a3',
    borderColor: '#a5b4fc',
    headerBorderColor: '#c7d2fe',
    badgeBg: '#e0e7ff',
    badgeText: '#3730a3',
    cardGradient: 'linear-gradient(180deg, #eef2ff 0%, #ffffff 50%, #f8fafc 100%)',
    stripeGradient: 'linear-gradient(90deg, #3730a3 0%, #4f46e5 60%, #f59e0b 100%)',
    boxBg: '#eef2ff',
    boxBorder: '#c7d2fe',
    boxText: '#312e81',
    qrDarkColor: '#312e81',
  };
}

export function formatUserIdCardCode(user: UserAccount, index: number): string {
  const { codePrefix } = getUserIdCardTheme(user);
  return `#${codePrefix}-${String(index + 1).padStart(2, '0')}`;
}
