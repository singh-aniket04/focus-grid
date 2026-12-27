import { describe, expect, it } from 'vitest';
import {
  WEEKLY_REMINDER_MS,
  getDatedBackupFilename,
  getDatedBackupsToDelete,
  isWeeklyExportReminderDue,
  parseDatedBackupFilename,
  shouldBlockEmptyOverwrite,
} from '../lib/autoBackup';

describe('auto backup helpers', () => {
  it('parses only valid dated backup filenames', () => {
    expect(getDatedBackupFilename('2026-12-27')).toBe('focus-grid-backup-2026-12-27.json');
    expect(parseDatedBackupFilename('focus-grid-backup-2026-12-27.json')).toBe('2026-12-27');
    expect(parseDatedBackupFilename('focus-grid-backup-latest.json')).toBeNull();
    expect(parseDatedBackupFilename('focus-grid-backup-2026-02-30.json')).toBeNull();
    expect(parseDatedBackupFilename('notes.json')).toBeNull();
  });

  it('prunes only dated copies older than the last 7 days', () => {
    const files = [
      'focus-grid-backup-latest.json',
      'unrelated.txt',
      'focus-grid-backup-2026-12-20.json',
      'focus-grid-backup-2026-12-21.json',
      'focus-grid-backup-2026-12-22.json',
      'focus-grid-backup-2026-12-23.json',
      'focus-grid-backup-2026-12-24.json',
      'focus-grid-backup-2026-12-25.json',
      'focus-grid-backup-2026-12-26.json',
      'focus-grid-backup-2026-12-27.json',
      'focus-grid-backup-2026-12-19.json',
    ];
    expect(getDatedBackupsToDelete(files, 7).sort()).toEqual([
      'focus-grid-backup-2026-12-19.json',
      'focus-grid-backup-2026-12-20.json',
    ]);
  });

  it('blocks overwriting a good backup with empty data', () => {
    const goodBackup = JSON.stringify({ sessions: [{ id: '1' }] });
    const emptyBackup = JSON.stringify({ sessions: [] });

    expect(shouldBlockEmptyOverwrite(goodBackup, 0)).toBe(true);
    expect(shouldBlockEmptyOverwrite(goodBackup, 1)).toBe(false);
    expect(shouldBlockEmptyOverwrite(emptyBackup, 0)).toBe(false);
    expect(shouldBlockEmptyOverwrite(null, 0)).toBe(false);
    expect(shouldBlockEmptyOverwrite('{bad json', 0)).toBe(false);
  });

  it('triggers weekly export reminder only when API is unavailable and overdue', () => {
    const now = 1_800_000_000_000;
    expect(
      isWeeklyExportReminderDue({
        supported: true,
        lastManualExportAt: null,
        lastReminderDismissedAt: null,
        now,
        sessionCount: 5,
      })
    ).toBe(false);

    expect(
      isWeeklyExportReminderDue({
        supported: false,
        lastManualExportAt: null,
        lastReminderDismissedAt: null,
        now,
        sessionCount: 0,
      })
    ).toBe(false);

    expect(
      isWeeklyExportReminderDue({
        supported: false,
        lastManualExportAt: null,
        lastReminderDismissedAt: null,
        now,
        sessionCount: 3,
      })
    ).toBe(true);

    expect(
      isWeeklyExportReminderDue({
        supported: false,
        lastManualExportAt: now - WEEKLY_REMINDER_MS + 1000,
        lastReminderDismissedAt: null,
        now,
        sessionCount: 3,
      })
    ).toBe(false);

    expect(
      isWeeklyExportReminderDue({
        supported: false,
        lastManualExportAt: null,
        lastReminderDismissedAt: now - 1000,
        now,
        sessionCount: 3,
      })
    ).toBe(false);
  });
});
