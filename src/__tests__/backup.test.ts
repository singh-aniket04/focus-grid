import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../lib/timer';
import { createBackupPayload, summarizeMerge, validateBackupJson } from '../lib/backup';
import type { FocusSession } from '../types';

const sampleSessions: FocusSession[] = [
  {
    id: 'abc-1',
    mode: 'focus',
    startedAt: 1_766_000_000_000,
    completedAt: 1_766_001_500_000,
    localDate: '2026-12-27',
    durationMs: 25 * 60_000,
    label: 'Coding',
  },
];

describe('backup export/import validation', () => {
  it('round-trips a valid backup payload including quotes', () => {
    const quotes = [{ id: 'q1', text: 'Stay steady.' }];
    const payload = createBackupPayload(DEFAULT_SETTINGS, sampleSessions, quotes);
    const json = JSON.stringify(payload);
    const result = validateBackupJson(json);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.duplicateIdsInFile).toBe(0);
      expect(result.backup.sessions).toHaveLength(1);
      expect(result.backup.settings.focusMinutes).toBe(25);
      expect(result.backup.quotes).toEqual(quotes);
    }
  });

  it('rejects malformed JSON and invalid fields', () => {
    expect(validateBackupJson('{not json').ok).toBe(false);

    const bad = JSON.stringify({
      app: 'other-app',
      schemaVersion: 99,
      exportedAt: 'invalid',
      settings: { focusMinutes: 0 },
      sessions: [{ id: '', mode: 'focus' }],
    });
    const result = validateBackupJson(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('rejects invalid localDate values in sessions', () => {
    const payload = createBackupPayload(DEFAULT_SETTINGS, [
      { ...sampleSessions[0], localDate: '2026-02-30' },
    ]);
    const result = validateBackupJson(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('deduplicates duplicate IDs inside an imported file', () => {
    const payload = createBackupPayload(DEFAULT_SETTINGS, [
      sampleSessions[0],
      { ...sampleSessions[0], label: 'Duplicate' },
    ]);
    const result = validateBackupJson(JSON.stringify(payload));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.duplicateIdsInFile).toBe(1);
      expect(result.backup.sessions).toHaveLength(1);
    }
  });

  it('merge skips sessions with existing IDs so double-import creates zero duplicates', () => {
    const newSession: FocusSession = {
      ...sampleSessions[0],
      id: 'abc-2',
      label: 'Maths',
    };
    const incoming = [sampleSessions[0], newSession];

    const first = summarizeMerge(sampleSessions, incoming);
    expect(first.toAdd).toHaveLength(1);
    expect(first.toAdd[0].id).toBe('abc-2');
    expect(first.skippedCount).toBe(1);

    const afterFirstMerge = [...sampleSessions, ...first.toAdd];
    const second = summarizeMerge(afterFirstMerge, incoming);
    expect(second.toAdd).toHaveLength(0);
    expect(second.skippedCount).toBe(2);
  });

  it('still imports older v1 backups missing newer settings fields', () => {
    const legacyJson = JSON.stringify({
      app: 'focus-grid',
      schemaVersion: 1,
      exportedAt: '2026-12-27T00:00:00.000Z',
      settings: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakInterval: 4,
        soundEnabled: true,
        notificationsEnabled: false,
      },
      sessions: sampleSessions,
    });
    const result = validateBackupJson(legacyJson);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.backup.settings.autoStartBreaks).toBe(false);
      expect(result.backup.settings.showTitleCountdown).toBe(true);
      expect(result.backup.settings.chimeVolume).toBe(0.7);
      expect(result.backup.settings.dailyGoalSessions).toBe(4);
    }
  });
});
