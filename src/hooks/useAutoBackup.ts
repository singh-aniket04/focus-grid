import { useCallback, useEffect, useRef, useState } from 'react';
import type { BackupConfigRecord, FocusGridBackup } from '../types';
import { EMPTY_BACKUP_CONFIG, loadBackupConfig, saveBackupConfig } from '../db/database';
import { toLocalDateKey } from '../lib/dates';
import {
  isDirectoryPickerSupported,
  isWeeklyExportReminderDue,
  pickBackupDirectory,
  queryDirectoryPermission,
  requestDirectoryPermission,
  writeBackupToDirectory,
} from '../lib/autoBackup';

interface UseAutoBackupOptions {
  sessionCount: number;
}

export function useAutoBackup({ sessionCount }: UseAutoBackupOptions) {
  const supported = isDirectoryPickerSupported();
  const [config, setConfig] = useState<BackupConfigRecord>(EMPTY_BACKUP_CONFIG);
  const [permissionState, setPermissionState] = useState<PermissionState | 'none'>('none');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const configRef = useRef(config);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  configRef.current = config;

  const persistConfig = useCallback((next: BackupConfigRecord) => {
    configRef.current = next;
    setConfig(next);
    void saveBackupConfig(next);
  }, []);

  // Restore saved folder handle & permission state on mount
  useEffect(() => {
    let cancelled = false;
    void loadBackupConfig().then(async (loaded) => {
      if (cancelled) return;
      configRef.current = loaded;
      setConfig(loaded);
      if (supported && loaded.handle) {
        const perm = await queryDirectoryPermission(loaded.handle);
        if (!cancelled) {
          setPermissionState(perm);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [supported]);

  const performWrite = useCallback(
    async (handle: FileSystemDirectoryHandle, payload: FocusGridBackup) => {
      const todayKey = toLocalDateKey();
      const result = await writeBackupToDirectory(handle, payload, todayKey);
      if (result.ok) {
        setPermissionState('granted');
        setStatusMessage(null);
        persistConfig({
          ...configRef.current,
          lastBackupAt: result.writtenAt,
          lastBackupDateKey: result.dateKey,
        });
      } else if (result.reason === 'permission') {
        setPermissionState('prompt');
        setStatusMessage(result.message);
      } else {
        setStatusMessage(result.message);
      }
      return result;
    },
    [persistConfig]
  );

  const triggerAutoBackup = useCallback(
    (payload: FocusGridBackup) => {
      if (!supported) return;
      const handle = configRef.current.handle;
      if (!handle) return;

      writeChainRef.current = writeChainRef.current
        .then(async () => {
          await performWrite(handle, payload);
        })
        .catch(() => {
          // Keep queue alive across unexpected errors
        });
    },
    [supported, performWrite]
  );

  const chooseFolder = useCallback(
    async (payload: FocusGridBackup) => {
      if (!supported) return;
      setBusy(true);
      try {
        const handle = await pickBackupDirectory();
        if (!handle) return;
        const perm = await requestDirectoryPermission(handle);
        const next: BackupConfigRecord = {
          ...configRef.current,
          folderName: handle.name,
          handle,
        };
        persistConfig(next);
        setPermissionState(perm);
        if (perm === 'granted') {
          await performWrite(handle, payload);
        } else {
          setStatusMessage('Permission needed to write to the backup folder.');
        }
      } catch (err) {
        setStatusMessage(
          err instanceof Error ? err.message : 'Could not select backup folder.'
        );
      } finally {
        setBusy(false);
      }
    },
    [supported, persistConfig, performWrite]
  );

  const reconnect = useCallback(
    async (payload: FocusGridBackup) => {
      const handle = configRef.current.handle;
      if (!supported || !handle) return;
      setBusy(true);
      try {
        const perm = await requestDirectoryPermission(handle);
        setPermissionState(perm);
        if (perm === 'granted') {
          await performWrite(handle, payload);
        } else {
          setStatusMessage('Permission was not granted.');
        }
      } finally {
        setBusy(false);
      }
    },
    [supported, performWrite]
  );

  const disconnectFolder = useCallback(() => {
    persistConfig({
      ...configRef.current,
      folderName: null,
      handle: null,
    });
    setPermissionState('none');
    setStatusMessage(null);
  }, [persistConfig]);

  const recordManualExport = useCallback(() => {
    persistConfig({
      ...configRef.current,
      lastManualExportAt: Date.now(),
    });
  }, [persistConfig]);

  const dismissReminder = useCallback(() => {
    persistConfig({
      ...configRef.current,
      lastReminderDismissedAt: Date.now(),
    });
  }, [persistConfig]);

  const needsReconnect = supported && Boolean(config.handle) && permissionState !== 'granted';
  const showWeeklyReminder = isWeeklyExportReminderDue({
    supported,
    lastManualExportAt: config.lastManualExportAt,
    lastReminderDismissedAt: config.lastReminderDismissedAt,
    now: Date.now(),
    sessionCount,
  });

  return {
    supported,
    folderName: config.folderName,
    lastBackupAt: config.lastBackupAt,
    lastManualExportAt: config.lastManualExportAt,
    needsReconnect,
    showWeeklyReminder,
    statusMessage,
    busy,
    chooseFolder,
    reconnect,
    disconnectFolder,
    triggerAutoBackup,
    recordManualExport,
    dismissReminder,
  };
}
