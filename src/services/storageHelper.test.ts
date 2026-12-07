import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('storageHelper (atomic JSON persistence & backup engine)', () => {
  let tmpRoot: string;
  let origVercel: string | undefined;

  beforeEach(() => {
    origVercel = process.env.VERCEL;
    delete process.env.VERCEL;
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-storage-test-'));
    fs.mkdirSync(path.join(tmpRoot, 'data'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmpRoot);
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (origVercel !== undefined) process.env.VERCEL = origVercel;
    else delete process.env.VERCEL;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('returns defaultValue when JSON file is missing, empty, or corrupted', async () => {
    const { readLocalJson } = await import('./storageHelper');

    expect(readLocalJson('missing.json', { ok: false })).toEqual({ ok: false });

    fs.writeFileSync(path.join(tmpRoot, 'data', 'empty.json'), '   ', 'utf8');
    expect(readLocalJson('empty.json', ['fallback'])).toEqual(['fallback']);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    fs.writeFileSync(path.join(tmpRoot, 'data', 'broken.json'), '{bad json', 'utf8');
    expect(readLocalJson('broken.json', 42)).toBe(42);
    expect(errSpy).toHaveBeenCalled();
  });

  it('atomically writes and reads JSON without leaving leftover .tmp files', async () => {
    const { writeLocalJson, readLocalJson } = await import('./storageHelper');

    const payload = [{ id: '1', name: 'คณะพุทธศาสตร์' }];
    writeLocalJson('sample.json', payload);

    expect(readLocalJson('sample.json', [])).toEqual(payload);

    const remainingFiles = fs.readdirSync(path.join(tmpRoot, 'data'));
    expect(remainingFiles).toEqual(['sample.json']);
  });

  it('creates timestamped snapshot backups and prunes expired backup folders', async () => {
    const { writeLocalJson, createDataBackup, BACKUP_DIR } = await import('./storageHelper');

    writeLocalJson('students.json', [{ code: '6701' }]);
    writeLocalJson('events.json', [{ id: 'ev-1' }]);
    writeLocalJson('manual_backup.json', { skip: true });

    // Create an old backup folder (> 30 days old)
    const oldFolder = path.join(BACKUP_DIR, 'snapshot_2020-01-01T00-00-00');
    fs.mkdirSync(oldFolder, { recursive: true });
    const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
    fs.utimesSync(oldFolder, oldDate, oldDate);

    const result = createDataBackup(30);
    expect(result.success).toBe(true);
    expect(result.filesBackedUp).toBe(2);
    expect(fs.existsSync(path.join(result.backupFolder, 'students.json'))).toBe(true);
    expect(fs.existsSync(path.join(result.backupFolder, 'events.json'))).toBe(true);
    expect(fs.existsSync(path.join(result.backupFolder, 'manual_backup.json'))).toBe(false);
    expect(fs.existsSync(oldFolder)).toBe(false);
  });
});
