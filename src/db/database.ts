import Dexie, { type Table } from 'dexie';
import type {
  CompletedSessionInfo,
  FocusGridBackup,
  FocusSession,
  Settings,
  StoredSettings,
  StoredTimerState,
  TimerState,
} from '../types';
import { DEFAULT_SETTINGS, createInitialTimerState } from '../lib/timer';
import { toLocalDateKey } from '../lib/dates';
import { summarizeMerge } from '../lib/backup';

class FocusGridDatabase extends Dexie {
  sessions!: Table<FocusSession, string>;
  settings!: Table<StoredSettings, 'default'>;
  timerState!: Table<StoredTimerState, 'active'>;

  constructor() {
    super('focus-grid-db');
    this.version(1).stores({
      sessions: 'id, localDate, completedAt, mode',
      settings: 'id',
      timerState: 'id',
    });
  }
}

export const db = new FocusGridDatabase();

function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function stripSettingsId(stored: StoredSettings): Settings {
  const { id: _id, ...rest } = stored;
  return { ...DEFAULT_SETTINGS, ...rest };
}

function stripTimerId(stored: StoredTimerState): TimerState {
  const { id: _id, ...rest } = stored;
  return rest;
}

export interface LoadedAppData {
  settings: Settings;
  timerState: TimerState;
  sessions: FocusSession[];
}

export async function loadAppData(): Promise<LoadedAppData> {
  const [storedSettings, storedTimer, sessions] = await Promise.all([
    db.settings.get('default'),
    db.timerState.get('active'),
    db.sessions.toArray(),
  ]);

  const settings = storedSettings ? stripSettingsId(storedSettings) : { ...DEFAULT_SETTINGS };
  const timerState = storedTimer
    ? stripTimerId(storedTimer)
    : createInitialTimerState(settings);

  return {
    settings,
    timerState,
    sessions: sessions.filter((s) => s.mode === 'focus'),
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await db.settings.put({ id: 'default', ...settings });
}

export async function saveTimerState(state: TimerState): Promise<void> {
  await db.timerState.put({ id: 'active', ...state });
}

export async function recordCompletedFocusSession(
  info: CompletedSessionInfo
): Promise<FocusSession | null> {
  if (info.mode !== 'focus') return null;
  const session: FocusSession = {
    id: generateSessionId(),
    mode: 'focus',
    startedAt: info.startedAt,
    completedAt: info.completedAt,
    localDate: toLocalDateKey(info.completedAt),
    durationMs: info.durationMs,
    label: info.label.trim(),
  };
  await db.sessions.put(session);
  return session;
}

/**
 * Merges incoming sessions by skipping any session whose `id` already exists.
 * Importing the same backup twice produces zero duplicates.
 */
export async function importBackupMerge(
  backup: FocusGridBackup
): Promise<{ added: number; skipped: number; sessions: FocusSession[] }> {
  return db.transaction('rw', db.sessions, async () => {
    const existing = await db.sessions.toArray();
    const { toAdd, skippedCount } = summarizeMerge(existing, backup.sessions);
    if (toAdd.length > 0) {
      await db.sessions.bulkPut(toAdd);
    }
    const merged = toAdd.length > 0 ? [...existing, ...toAdd] : existing;
    return { added: toAdd.length, skipped: skippedCount, sessions: merged };
  });
}

/**
 * Replaces all local sessions and settings with the validated backup inside one transaction.
 * Only invoke after explicit user confirmation.
 */
export async function importBackupReplace(
  backup: FocusGridBackup
): Promise<{ sessions: FocusSession[]; settings: Settings }> {
  return db.transaction('rw', db.sessions, db.settings, async () => {
    await db.sessions.clear();
    if (backup.sessions.length > 0) {
      await db.sessions.bulkPut(backup.sessions);
    }
    await db.settings.put({ id: 'default', ...backup.settings });
    return { sessions: backup.sessions, settings: backup.settings };
  });
}
