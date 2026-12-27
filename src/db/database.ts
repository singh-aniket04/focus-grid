import Dexie, { type Table } from 'dexie';
import type {
  BackupConfigRecord,
  CompletedSessionInfo,
  FocusGridBackup,
  FocusSession,
  MusicTrack,
  MusicTrackMeta,
  Quote,
  Settings,
  StoredSettings,
  StoredTimerState,
  TimerState,
  WallpaperRecord,
} from '../types';
import { DEFAULT_SETTINGS, createInitialTimerState } from '../lib/timer';
import { DEFAULT_QUOTES } from '../lib/quotes';
import { toLocalDateKey } from '../lib/dates';
import { summarizeMerge } from '../lib/backup';
import { stripAudioExtension } from '../lib/music';

class FocusGridDatabase extends Dexie {
  sessions!: Table<FocusSession, string>;
  settings!: Table<StoredSettings, 'default'>;
  timerState!: Table<StoredTimerState, 'active'>;
  musicTracks!: Table<MusicTrack, string>;
  quotes!: Table<Quote, string>;
  wallpapers!: Table<WallpaperRecord, 'active'>;
  backupConfig!: Table<BackupConfigRecord, 'primary'>;

  constructor() {
    super('focus-grid-db');
    this.version(1).stores({
      sessions: 'id, localDate, completedAt, mode',
      settings: 'id',
      timerState: 'id',
    });
    this.version(2).stores({
      sessions: 'id, localDate, completedAt, mode',
      settings: 'id',
      timerState: 'id',
      musicTracks: 'id, addedAt, name',
    });
    this.version(3).stores({
      sessions: 'id, localDate, completedAt, mode',
      settings: 'id',
      timerState: 'id',
      musicTracks: 'id, addedAt, name',
      quotes: 'id',
      wallpapers: 'id',
    });
    this.version(4).stores({
      sessions: 'id, localDate, completedAt, mode',
      settings: 'id',
      timerState: 'id',
      musicTracks: 'id, addedAt, name',
      quotes: 'id',
      wallpapers: 'id',
      backupConfig: 'id',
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
  quotes: Quote[];
  wallpaper: WallpaperRecord | null;
}

export async function loadAppData(): Promise<LoadedAppData> {
  const [storedSettings, storedTimer, sessions, storedQuotes, wallpaper] = await Promise.all([
    db.settings.get('default'),
    db.timerState.get('active'),
    db.sessions.toArray(),
    db.quotes.toArray(),
    db.wallpapers.get('active'),
  ]);

  const settings = storedSettings ? stripSettingsId(storedSettings) : { ...DEFAULT_SETTINGS };
  const timerState = storedTimer
    ? stripTimerId(storedTimer)
    : createInitialTimerState(settings);

  let quotes = storedQuotes;
  if (quotes.length === 0) {
    quotes = DEFAULT_QUOTES.map((q) => ({ ...q }));
    await db.quotes.bulkPut(quotes);
  }

  return {
    settings,
    timerState,
    sessions: sessions.filter((s) => s.mode === 'focus'),
    quotes,
    wallpaper: wallpaper ?? null,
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
): Promise<{ added: number; skipped: number; sessions: FocusSession[]; quotes?: Quote[] }> {
  return db.transaction('rw', db.sessions, db.quotes, async () => {
    const existing = await db.sessions.toArray();
    const { toAdd, skippedCount } = summarizeMerge(existing, backup.sessions);
    if (toAdd.length > 0) {
      await db.sessions.bulkPut(toAdd);
    }
    const merged = toAdd.length > 0 ? [...existing, ...toAdd] : existing;

    let mergedQuotes: Quote[] | undefined;
    if (backup.quotes && backup.quotes.length > 0) {
      const existingQuotes = await db.quotes.toArray();
      const existingQuoteIds = new Set(existingQuotes.map((q) => q.id));
      const newQuotes = backup.quotes.filter((q) => !existingQuoteIds.has(q.id));
      if (newQuotes.length > 0) {
        await db.quotes.bulkPut(newQuotes);
        mergedQuotes = [...existingQuotes, ...newQuotes];
      }
    }

    return { added: toAdd.length, skipped: skippedCount, sessions: merged, quotes: mergedQuotes };
  });
}

/**
 * Replaces all local sessions, settings, and (if present) quotes with the validated backup.
 * Keeps music tracks and custom wallpapers untouched. Only invoke after explicit confirmation.
 */
export async function importBackupReplace(
  backup: FocusGridBackup
): Promise<{ sessions: FocusSession[]; settings: Settings; quotes?: Quote[] }> {
  return db.transaction('rw', db.sessions, db.settings, db.quotes, async () => {
    await db.sessions.clear();
    if (backup.sessions.length > 0) {
      await db.sessions.bulkPut(backup.sessions);
    }
    const mergedSettings: Settings = { ...DEFAULT_SETTINGS, ...backup.settings };
    await db.settings.put({ id: 'default', ...mergedSettings });

    let nextQuotes: Quote[] | undefined;
    if (backup.quotes !== undefined) {
      await db.quotes.clear();
      nextQuotes = backup.quotes.length > 0 ? backup.quotes : DEFAULT_QUOTES.map((q) => ({ ...q }));
      await db.quotes.bulkPut(nextQuotes);
    }

    return { sessions: backup.sessions, settings: mergedSettings, quotes: nextQuotes };
  });
}

export async function saveQuotes(quotes: Quote[]): Promise<void> {
  await db.transaction('rw', db.quotes, async () => {
    await db.quotes.clear();
    if (quotes.length > 0) {
      await db.quotes.bulkPut(quotes);
    }
  });
}

export async function saveWallpaperFile(file: File): Promise<WallpaperRecord> {
  const record: WallpaperRecord = {
    id: 'active',
    mimeType: file.type || 'image/jpeg',
    name: file.name,
    size: file.size,
    updatedAt: Date.now(),
    blob: file,
  };
  await db.wallpapers.put(record);
  return record;
}

export async function removeWallpaper(): Promise<void> {
  await db.wallpapers.delete('active');
}

export async function listMusicTracks(): Promise<MusicTrackMeta[]> {
  const rows = await db.musicTracks.orderBy('addedAt').toArray();
  return rows.map(({ id, name, mimeType, size, addedAt }) => ({
    id,
    name,
    mimeType,
    size,
    addedAt,
  }));
}

export async function getMusicTrack(id: string): Promise<MusicTrack | undefined> {
  return db.musicTracks.get(id);
}

export async function addMusicFiles(files: FileList | File[]): Promise<MusicTrackMeta[]> {
  const list = Array.from(files);
  const now = Date.now();
  const records: MusicTrack[] = list.map((file, idx) => ({
    id: generateSessionId(),
    name: stripAudioExtension(file.name),
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    addedAt: now + idx,
    blob: file,
  }));
  if (records.length > 0) {
    await db.musicTracks.bulkPut(records);
  }
  return records.map(({ id, name, mimeType, size, addedAt }) => ({
    id,
    name,
    mimeType,
    size,
    addedAt,
  }));
}

export async function removeMusicTrack(id: string): Promise<void> {
  await db.musicTracks.delete(id);
}

export const EMPTY_BACKUP_CONFIG: BackupConfigRecord = {
  id: 'primary',
  folderName: null,
  handle: null,
  lastBackupAt: null,
  lastBackupDateKey: null,
  lastManualExportAt: null,
  lastReminderDismissedAt: null,
};

export async function loadBackupConfig(): Promise<BackupConfigRecord> {
  const row = await db.backupConfig.get('primary');
  return row ? { ...EMPTY_BACKUP_CONFIG, ...row } : { ...EMPTY_BACKUP_CONFIG };
}

export async function saveBackupConfig(config: BackupConfigRecord): Promise<void> {
  await db.backupConfig.put({ ...config, id: 'primary' });
}
