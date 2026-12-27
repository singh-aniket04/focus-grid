import type { FocusGridBackup } from '../types';
import { isValidLocalDateKey } from './dates';

export const BACKUP_LATEST_FILENAME = 'focus-grid-backup-latest.json';
export const DATED_BACKUP_RETENTION_DAYS = 7;
export const WEEKLY_REMINDER_MS = 7 * 24 * 60 * 60 * 1000;

const DATED_BACKUP_RE = /^focus-grid-backup-(\d{4}-\d{2}-\d{2})\.json$/;

interface DirectoryHandleWithPermissions extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  values?: () => AsyncIterable<FileSystemHandle>;
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
}

export function getDatedBackupFilename(dateKey: string): string {
  return `focus-grid-backup-${dateKey}.json`;
}

export function parseDatedBackupFilename(filename: string): string | null {
  const match = DATED_BACKUP_RE.exec(filename);
  if (!match) return null;
  const dateKey = match[1];
  return isValidLocalDateKey(dateKey) ? dateKey : null;
}

/**
 * Given all filenames inside the backup directory, returns ONLY dated backup files
 * older than the `keepCount` most recent calendar dates. Leaves latest.json and
 * unrelated files completely untouched.
 */
export function getDatedBackupsToDelete(
  filenames: string[],
  keepCount = DATED_BACKUP_RETENTION_DAYS
): string[] {
  const dated: { filename: string; dateKey: string }[] = [];
  for (const filename of filenames) {
    const dateKey = parseDatedBackupFilename(filename);
    if (dateKey) {
      dated.push({ filename, dateKey });
    }
  }
  if (dated.length <= keepCount) return [];
  dated.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return dated.slice(keepCount).map((entry) => entry.filename);
}

/**
 * Protects against overwriting a valid backup containing sessions with empty data.
 */
export function shouldBlockEmptyOverwrite(
  existingJson: string | null,
  incomingSessionCount: number
): boolean {
  if (incomingSessionCount > 0 || !existingJson) return false;
  try {
    const parsed = JSON.parse(existingJson) as { sessions?: unknown };
    return Array.isArray(parsed.sessions) && parsed.sessions.length > 0;
  } catch {
    return false;
  }
}

export function isWeeklyExportReminderDue(params: {
  supported: boolean;
  lastManualExportAt: number | null;
  lastReminderDismissedAt: number | null;
  now: number;
  sessionCount: number;
}): boolean {
  if (params.supported) return false;
  if (params.sessionCount <= 0) return false;
  const lastExport = params.lastManualExportAt ?? 0;
  const lastDismiss = params.lastReminderDismissedAt ?? 0;
  return (
    params.now - lastExport >= WEEKLY_REMINDER_MS &&
    params.now - lastDismiss >= WEEKLY_REMINDER_MS
  );
}

export function isDirectoryPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as WindowWithDirectoryPicker).showDirectoryPicker === 'function';
}

export async function pickBackupDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (!isDirectoryPickerSupported()) return null;
  const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker!;
  try {
    return await picker({ id: 'focus-grid-backups', mode: 'readwrite' });
  } catch (err) {
    // User cancelled picker
    if (err instanceof DOMException && err.name === 'AbortError') return null;
    throw err;
  }
}

export async function queryDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  const h = handle as DirectoryHandleWithPermissions;
  if (typeof h.queryPermission !== 'function') return 'granted';
  try {
    return await h.queryPermission({ mode: 'readwrite' });
  } catch {
    return 'prompt';
  }
}

export async function requestDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  const h = handle as DirectoryHandleWithPermissions;
  if (typeof h.requestPermission !== 'function') return 'granted';
  try {
    return await h.requestPermission({ mode: 'readwrite' });
  } catch {
    return 'denied';
  }
}

async function readExistingText(
  dir: FileSystemDirectoryHandle,
  filename: string
): Promise<string | null> {
  try {
    const fileHandle = await dir.getFileHandle(filename, { create: false });
    const file = await fileHandle.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

async function writeTextFile(
  dir: FileSystemDirectoryHandle,
  filename: string,
  content: string
): Promise<void> {
  const fileHandle = await dir.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export type AutoBackupWriteResult =
  | { ok: true; writtenAt: number; dateKey: string; prunedCount: number }
  | { ok: false; reason: 'blocked-empty' | 'permission' | 'error'; message: string };

export async function writeBackupToDirectory(
  handle: FileSystemDirectoryHandle,
  payload: FocusGridBackup,
  todayKey: string
): Promise<AutoBackupWriteResult> {
  try {
    const perm = await queryDirectoryPermission(handle);
    if (perm !== 'granted') {
      return {
        ok: false,
        reason: 'permission',
        message: 'Permission needed to write to the backup folder.',
      };
    }

    const existingLatest = await readExistingText(handle, BACKUP_LATEST_FILENAME);
    if (shouldBlockEmptyOverwrite(existingLatest, payload.sessions.length)) {
      return {
        ok: false,
        reason: 'blocked-empty',
        message: 'Skipped overwrite: existing backup has sessions, current data is empty.',
      };
    }

    const serialized = JSON.stringify(payload, null, 2);
    await writeTextFile(handle, BACKUP_LATEST_FILENAME, serialized);

    const datedName = getDatedBackupFilename(todayKey);
    const existingDated = await readExistingText(handle, datedName);
    if (!shouldBlockEmptyOverwrite(existingDated, payload.sessions.length)) {
      await writeTextFile(handle, datedName, serialized);
    }

    // Prune dated copies beyond the last 7 days
    let prunedCount = 0;
    const h = handle as DirectoryHandleWithPermissions;
    if (typeof h.values === 'function') {
      const names: string[] = [];
      for await (const entry of h.values()) {
        if (entry.kind === 'file') {
          names.push(entry.name);
        }
      }
      const toDelete = getDatedBackupsToDelete(names, DATED_BACKUP_RETENTION_DAYS);
      for (const name of toDelete) {
        try {
          await handle.removeEntry(name);
          prunedCount += 1;
        } catch {
          // Ignore individual deletion failures
        }
      }
    }

    return {
      ok: true,
      writtenAt: Date.now(),
      dateKey: todayKey,
      prunedCount,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      return {
        ok: false,
        reason: 'permission',
        message: 'Permission needed to write to the backup folder.',
      };
    }
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Failed to write backup file.',
    };
  }
}
