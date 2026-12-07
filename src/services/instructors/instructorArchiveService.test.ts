import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InstructorAccount, ArchivedInstructor } from '@/types';

let activeStore: InstructorAccount[] = [];
let archiveStore: ArchivedInstructor[] = [];

vi.mock('../storageHelper', () => ({
  readLocalJson: vi.fn((file: string, fallback: unknown) => {
    if (file === 'instructors.json') return structuredClone(activeStore);
    if (file === 'instructors_archive.json') return structuredClone(archiveStore);
    return structuredClone(fallback);
  }),
  writeLocalJson: vi.fn((file: string, data: unknown) => {
    if (file === 'instructors.json') activeStore = structuredClone(data as InstructorAccount[]);
    if (file === 'instructors_archive.json') archiveStore = structuredClone(data as ArchivedInstructor[]);
  }),
  getSheetsClient: vi.fn(() => null),
}));

vi.mock('./instructorDirectoryService', () => ({
  getInstructorAccounts: vi.fn(async () => structuredClone(activeStore)),
  syncInstructorToSheet: vi.fn(async () => {}),
}));

import {
  archiveInstructors,
  getArchivedInstructors,
  restoreInstructor,
  deleteInstructorPermanent,
} from './instructorArchiveService';

describe('instructorArchiveService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    activeStore = [
      {
        id: 'inst-super',
        name: 'Super Admin',
        email: 'phaisal.dis@mcu.ac.th',
        role: 'ADMIN',
        isSuperAdmin: true,
        isActive: true,
      },
      {
        id: 'inst-1',
        name: 'พระมหาสมชาย',
        email: 'somchai@mcu.ac.th',
        role: 'INSTRUCTOR',
        isActive: true,
        isSuspended: true,
        suspendReason: 'ลาศึกษาต่อ',
      },
    ];
    archiveStore = [];
  });

  it('archives matched instructors while refusing to archive Super Admin', async () => {
    const res = await archiveInstructors(['inst-super', 'inst-1'], 'เกษียณอายุ', 'แอดมิน');

    expect(res.archivedCount).toBe(1);
    expect(res.archivedIds).toEqual(['inst-1']);
    expect(res.remainingCount).toBe(1);
    expect(activeStore.map((i) => i.id)).toEqual(['inst-super']);

    const archived = await getArchivedInstructors();
    expect(archived).toHaveLength(1);
    expect(archived[0].id).toBe('inst-1');
    expect(archived[0].archiveReason).toBe('เกษียณอายุ');
  });

  it('restores an archived instructor back to active status and clears suspension', async () => {
    await archiveInstructors(['inst-1'], 'เกษียณอายุ');

    const restored = await restoreInstructor('inst-1');
    expect(restored).not.toBeNull();
    expect(restored?.isActive).toBe(true);
    expect(restored?.isSuspended).toBe(false);
    expect(restored?.suspendReason).toBe('');
    expect(activeStore.find((i) => i.id === 'inst-1')).toBeDefined();
    expect(archiveStore).toHaveLength(0);
    expect(await restoreInstructor('missing')).toBeNull();
  });

  it('permanently deletes an archived instructor', async () => {
    await archiveInstructors(['inst-1'], 'ลาออก');

    expect(await deleteInstructorPermanent('inst-1')).toBe(true);
    expect(archiveStore).toHaveLength(0);
    expect(await deleteInstructorPermanent('inst-1')).toBe(false);
  });
});
