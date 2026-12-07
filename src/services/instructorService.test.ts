import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as instructorService from './instructorService';
import * as storageHelper from './storageHelper';
import * as studentService from './studentService';
import { InstructorAccount, Student } from '@/types';

vi.mock('./storageHelper', () => ({
  readLocalJson: vi.fn(),
  writeLocalJson: vi.fn(),
  getSheetsClient: vi.fn(() => null),
  getLocalFilePath: vi.fn((f: string) => f),
  DATA_DIR: '/mock/data',
}));

vi.mock('./studentService', () => ({
  getStudents: vi.fn(),
}));

vi.mock('./courseService', () => ({
  getTimetables: vi.fn(() => Promise.resolve([])),
}));

describe('instructorService & Authentication', () => {
  const mockInstructors: InstructorAccount[] = [
    {
      id: 'inst-1',
      name: 'พระมหาไพศาล ฐิตปญฺโญ ดร.',
      email: 'phaisal.dis@mcu.ac.th',
      gmail: 'phaisal.thita@gmail.com',
      department: 'ภาควิชาพระพุทธศาสนา',
      role: 'SUPER_ADMIN',
      password: 'mcu123456',
      isActive: true,
      isSuspended: false,
    },
    {
      id: 'inst-2',
      name: 'ผศ.ดร.สมชาย ใจดี',
      email: 'somchai.jai@mcu.ac.th',
      department: 'ภาควิชาปรัชญา',
      role: 'INSTRUCTOR',
      password: 'customPassword123',
      isActive: true,
      isSuspended: false,
    },
    {
      id: 'inst-suspended',
      name: 'นายทดสอบ ระงับ',
      email: 'suspended@mcu.ac.th',
      department: 'ภาควิชาพระพุทธศาสนา',
      role: 'INSTRUCTOR',
      password: 'mcu123456',
      isActive: true,
      isSuspended: true,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(storageHelper.getSheetsClient).mockReturnValue(null);
  });

  it('authenticates valid instructor credentials successfully', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([...mockInstructors]);

    const user = await instructorService.authenticateInstructor('somchai.jai@mcu.ac.th', 'customPassword123');
    expect(user).not.toBeNull();
    expect(user?.name).toBe('ผศ.ดร.สมชาย ใจดี');
    expect((user as any).password).toBeUndefined(); // Password must not be returned
  });

  it('rejects invalid instructor password', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([...mockInstructors]);

    const user = await instructorService.authenticateInstructor('somchai.jai@mcu.ac.th', 'wrongPass');
    expect(user).toBeNull();
  });

  it('throws error when logging in with suspended account', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([...mockInstructors]);

    await expect(
      instructorService.authenticateInstructor('suspended@mcu.ac.th', 'mcu123456')
    ).rejects.toThrow(/ถูกระงับการใช้งานชั่วคราว/);
  });

  it('updates instructor password properly', async () => {
    const list = JSON.parse(JSON.stringify(mockInstructors));
    vi.mocked(storageHelper.readLocalJson).mockReturnValue(list);

    const success = await instructorService.updateInstructorPassword('inst-2', 'BrandNewSecureHash!');
    expect(success).toBe(true);
    expect(list[1].password).toMatch(/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/);
    expect(list[1].hasChangedPassword).toBe(true);
  });

  it('updates instructor profile with new email and gmail, preserving aliases', async () => {
    const list = JSON.parse(JSON.stringify(mockInstructors));
    vi.mocked(storageHelper.readLocalJson).mockReturnValue(list);

    const updated = await instructorService.updateUserProfile('inst-2', {
      name: 'ผศ.ดร.สมชาย ใจดี',
      nameEn: 'Asst. Prof. Dr. Somchai Jaidee',
      email: 'new.somchai@mcu.ac.th',
      gmail: 'somchai.personal@gmail.com',
      department: 'ภาควิชาพระพุทธศาสนา',
      instructorType: 'อาจารย์ประจำ',
    });

    expect(updated).not.toBeNull();
    expect(updated?.email).toBe('new.somchai@mcu.ac.th');
    expect(updated?.gmail).toBe('somchai.personal@gmail.com');
    expect(updated?.nameEn).toBe('Asst. Prof. Dr. Somchai Jaidee');
    // Aliases must contain the old email so old references don't break
    expect(updated?.aliases).toContain('somchai.jai@mcu.ac.th');
    expect(storageHelper.writeLocalJson).toHaveBeenCalledWith('instructors.json', expect.any(Array));
  });

  it('correctly parses 12-column Google Sheets rows in getInstructorAccounts', async () => {
    const mockSheetsClient = {
      getValues: vi.fn().mockResolvedValue([
        [
          'inst-92',
          'อ.ดร.ดวงดี โอฐสู',
          'Dr. Duangdee Aotsoo',
          'duangdee.new@mcu.ac.th',
          'duangdee.new@gmail.com',
          'คณะพุทธศาสตร์ มจร',
          'อาจารย์ประจำ',
          'INSTRUCTOR',
          'TRUE',
          'FALSE',
          'ดวงดี;โอฐสู',
          '2026-11-06T12:00:00Z',
        ],
      ]),
      ensureSheetsExist: vi.fn(),
      updateValues: vi.fn(),
      appendValues: vi.fn(),
    };

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue(mockSheetsClient as any);
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([]);

    const accounts = await instructorService.getInstructorAccounts();
    expect(accounts).toHaveLength(1);
    expect(accounts[0].id).toBe('inst-92');
    expect(accounts[0].name).toBe('อ.ดร.ดวงดี โอฐสู');
    expect(accounts[0].nameEn).toBe('Dr. Duangdee Aotsoo');
    expect(accounts[0].email).toBe('duangdee.new@mcu.ac.th');
    expect(accounts[0].gmail).toBe('duangdee.new@gmail.com');
    expect(accounts[0].instructorType).toBe('อาจารย์ประจำ');
    expect(accounts[0].role).toBe('INSTRUCTOR');
  });

  it('should batch import new instructors and update existing ones', async () => {
    const localStore = [
      {
        id: 'inst-existing',
        name: 'ผศ.ดร.สมชาย ใจดี',
        email: 'somchai.jai@mcu.ac.th',
        department: 'ภาควิชาเดิม',
        instructorType: 'อาจารย์ประจำ',
        role: 'INSTRUCTOR' as const,
        aliases: ['ผศ.ดร.สมชาย ใจดี'],
        isActive: true,
      },
    ];

    vi.mocked(storageHelper.readLocalJson).mockReturnValue(localStore as any);
    const writeSpy = vi.mocked(storageHelper.writeLocalJson);

    const result = await instructorService.batchImportInstructors([
      // 1. Existing instructor to update
      {
        name: 'ผศ.ดร.สมชาย ใจดี',
        department: 'ภาควิชาปรัชญาใหม่',
        instructorType: 'อาจารย์พิเศษ',
      },
      // 2. Brand new instructor
      {
        name: 'พระมหาดวงเด่น ฐิตญาโณ',
        email: 'duangden@mcu.ac.th',
        department: 'ภาควิชาพระพุทธศาสนา',
        instructorType: 'อาจารย์ประจำ',
      },
    ]);

    expect(result.createdCount).toBe(1);
    expect(result.updatedCount).toBe(1);
    expect(result.processed).toHaveLength(2);
    expect(writeSpy).toHaveBeenCalled();
  });

  it('authenticates existing instructors via Google email/gmail/aliases and rejects unknown external emails', async () => {
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([...mockInstructors]);

    const byGmail = await instructorService.authenticateGoogleUser('phaisal.thita@gmail.com');
    expect(byGmail?.id).toBe('inst-1');
    expect((byGmail as any).password).toBeUndefined();

    const byMcuEmail = await instructorService.authenticateGoogleUser('somchai.jai@mcu.ac.th');
    expect(byMcuEmail?.id).toBe('inst-2');

    const stranger = await instructorService.authenticateGoogleUser('stranger.outsider@gmail.com');
    expect(stranger).toBeNull();
    expect(storageHelper.writeLocalJson).not.toHaveBeenCalled();

    await expect(
      instructorService.authenticateGoogleUser('suspended@mcu.ac.th')
    ).rejects.toThrow(/ถูกระงับการใช้งานชั่วคราว/);
  });

  it('keeps VIPASSANA_MASTER and INSTRUCTOR accounts with the same name separate without overwriting or collapsing', async () => {
    const localStore: InstructorAccount[] = [
      {
        id: 'inst-yongyut',
        name: 'พระมหายงยุทธ ธีรธมฺโม, ผศ.ดร.',
        email: 'yongyut.dhi@mcu.ac.th',
        department: 'ภาควิชาพระพุทธศาสนา',
        instructorType: 'อาจารย์ประจำ',
        role: 'INSTRUCTOR',
        aliases: ['พระมหายงยุทธ ธีรธมฺโม, ผศ.ดร.'],
        isActive: true,
      },
    ];

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue(null);
    vi.mocked(storageHelper.readLocalJson).mockReturnValue(localStore);

    const importRes = await instructorService.batchImportInstructors([
      {
        name: 'พระมหายงยุทธ ธีรธมฺโม, ผศ.ดร.',
        email: 'vipassana06@mcu.ac.th',
        password: 'Vp@2569#06',
        instructorType: 'พระวิปัสสนาจารย์',
        department: 'คณะพุทธศาสตร์',
        contactAddress: 'คณะพุทธศาสตร์',
        role: 'VIPASSANA_MASTER',
      },
    ]);

    expect(importRes.createdCount).toBe(1);
    expect(importRes.updatedCount).toBe(0);

    // After reading back via getInstructorAccounts, both accounts must coexist
    const accounts = await instructorService.getInstructorAccounts();
    expect(accounts.filter((a) => a.role === 'INSTRUCTOR')).toHaveLength(1);
    expect(accounts.filter((a) => a.role === 'VIPASSANA_MASTER')).toHaveLength(1);
    expect(accounts.find((a) => a.role === 'VIPASSANA_MASTER')?.email).toBe('vipassana06@mcu.ac.th');
    expect(accounts.find((a) => a.role === 'INSTRUCTOR')?.email).toBe('yongyut.dhi@mcu.ac.th');
  });

  it('updates password and persists hash + hasChangedPassword to Google Sheets when Vipassana Master exists only in Sheets (Vercel cold start)', async () => {
    const sheetRows: string[][] = [
      [
        'vp-yongyut-06',
        'พระมหายงยุทธ ธีรธมฺโม, ผศ.ดร.',
        'Phramaha Yongyut',
        'vipassana06@mcu.ac.th',
        '',
        'คณะพุทธศาสตร์',
        'พระวิปัสสนาจารย์',
        'VIPASSANA_MASTER',
        'TRUE',
        'FALSE',
        'พระมหายงยุทธ ธีรธมฺโม, ผศ.ดร.;vipassana06@mcu.ac.th',
        '2026-12-07T00:00:00Z',
        'FALSE',
        '',
        'คณะพุทธศาสตร์',
        '',
        'Vp@2569#06',
      ],
    ];

    let savedSheetRow: string[] | null = null;
    const mockSheetsClient = {
      ensureSheetsExist: vi.fn().mockResolvedValue(undefined),
      getValues: vi.fn(async (range: string) => {
        if (range.startsWith('Instructors!A1:')) {
          return [['id', 'name']];
        }
        if (range.startsWith('Instructors_Archive!')) {
          return [];
        }
        return savedSheetRow ? [savedSheetRow] : sheetRows;
      }),
      updateValues: vi.fn(async (range: string, values: string[][]) => {
        if (range.startsWith('Instructors!A2:S2') && values?.[0]) {
          savedSheetRow = values[0];
        }
      }),
      appendValues: vi.fn(),
    };

    vi.mocked(storageHelper.getSheetsClient).mockReturnValue(mockSheetsClient as any);
    // Simulate Vercel cold start where bundled instructors.json does NOT contain the newly imported Vipassana Master
    const ephemeralLocal: InstructorAccount[] = [];
    vi.mocked(storageHelper.readLocalJson).mockImplementation((file: string) =>
      file === 'instructors.json' ? ephemeralLocal : ([] as any)
    );

    const ok = await instructorService.updateInstructorPassword('vp-yongyut-06', 'YongyutNew@2569');
    expect(ok).toBe(true);
    expect(savedSheetRow).not.toBeNull();
    expect(savedSheetRow?.[16]).toBe('Vp@2569#06'); // defaultPassword preserved
    expect(savedSheetRow?.[17]).toMatch(/^\$2[aby]\$\d{2}\$/); // persisted bcrypt hash
    expect(savedSheetRow?.[18]).toBe('TRUE'); // hasChangedPassword persisted

    // Simulate brand-new Vercel cold start (empty local JSON) authenticating with the new password
    vi.mocked(storageHelper.readLocalJson).mockReturnValue([] as any);
    const authed = await instructorService.authenticateInstructor(
      'vipassana06@mcu.ac.th',
      'YongyutNew@2569'
    );
    expect(authed).not.toBeNull();
    expect(authed?.id).toBe('vp-yongyut-06');
    expect(authed?.role).toBe('VIPASSANA_MASTER');
    expect(authed?.hasChangedPassword).toBe(true);
  });
});
