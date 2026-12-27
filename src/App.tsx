import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CompletedSessionInfo,
  FocusGridBackup,
  FocusSession,
  HeatmapRange,
  Quote,
  Settings,
  TimerMode,
  TimerState,
  TimerStatus,
  WallpaperRecord,
} from './types';
import { DEFAULT_SETTINGS, completeTimer, isExpired } from './lib/timer';
import { toLocalDateKey } from './lib/dates';
import {
  aggregateDailyFocus,
  buildHeatmapGrid,
  calculateStreaks,
  calculateThisWeekMinutes,
  getAvailableYears,
  getLast7Days,
  getUniqueLabels,
} from './lib/stats';
import { createBackupPayload } from './lib/backup';
import {
  applyAccentPalette,
  buildAccentPalette,
  extractAccentFromBlob,
  extractAccentFromTheme,
  getWallpaperAccentKey,
} from './lib/accent';
import {
  importBackupMerge,
  importBackupReplace,
  loadAppData,
  recordCompletedFocusSession,
  removeWallpaper,
  saveQuotes,
  saveSettings,
  saveTimerState,
  saveWallpaperFile,
} from './db/database';
import { useMusic } from './hooks/useMusic';
import { useAutoBackup } from './hooks/useAutoBackup';
import { Header } from './components/Header';
import { TimerSection } from './components/TimerSection';
import { StatsRow } from './components/StatsRow';
import { Heatmap } from './components/Heatmap';
import { WidgetsPanel } from './components/WidgetsPanel';
import { BackgroundLayer } from './components/BackgroundLayer';
import { Footer } from './components/Footer';

const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const BackupModal = lazy(() =>
  import('./components/BackupModal').then((m) => ({ default: m.BackupModal }))
);

interface AppProps {
  initialSettings: Settings;
  initialTimerState: TimerState;
  initialSessions: FocusSession[];
  initialQuotes: Quote[];
  initialWallpaper: WallpaperRecord | null;
  startupNotice: string | null;
}

function FocusGridWorkspace({
  initialSettings,
  initialTimerState,
  initialSessions,
  initialQuotes,
  initialWallpaper,
  startupNotice,
}: AppProps) {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [sessions, setSessions] = useState<FocusSession[]>(initialSessions);
  const [quotes, setQuotes] = useState<Quote[]>(initialQuotes);
  const [wallpaper, setWallpaper] = useState<WallpaperRecord | null>(initialWallpaper);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [quoteSeed, setQuoteSeed] = useState(() => Math.floor(Date.now() / 60_000));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [heatmapRange, setHeatmapRange] = useState<HeatmapRange>('rolling');
  const [toast, setToast] = useState<string | null>(startupNotice);
  const [todayKey, setTodayKey] = useState(() => toLocalDateKey());

  const [playbackSignal, setPlaybackSignal] = useState<{ mode: TimerMode; status: TimerStatus }>({
    mode: initialTimerState.mode,
    status: initialTimerState.status,
  });

  const latestRef = useRef({ settings, sessions, quotes });
  latestRef.current = { settings, sessions, quotes };

  const autoBackup = useAutoBackup({ sessionCount: sessions.length });
  const triggerAutoBackupRef = useRef(autoBackup.triggerAutoBackup);
  triggerAutoBackupRef.current = autoBackup.triggerAutoBackup;

  const scheduleAutoBackup = useCallback(
    (overrides?: { settings?: Settings; sessions?: FocusSession[]; quotes?: Quote[] }) => {
      const curr = latestRef.current;
      const payload = createBackupPayload(
        overrides?.settings ?? curr.settings,
        overrides?.sessions ?? curr.sessions,
        overrides?.quotes ?? curr.quotes
      );
      triggerAutoBackupRef.current(payload);
    },
    []
  );

  // Manage custom wallpaper object URL; release it immediately when switching away from custom theme
  useEffect(() => {
    if (settings.theme !== 'custom' || !wallpaper) {
      setWallpaperUrl(null);
      return;
    }
    const url = URL.createObjectURL(wallpaper.blob);
    setWallpaperUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [settings.theme, wallpaper]);

  // Apply or extract wallpaper-matched accent color once per wallpaper change
  useEffect(() => {
    if (!settings.matchWallpaperAccent) {
      applyAccentPalette(null);
      return;
    }

    const currentKey = getWallpaperAccentKey(settings.theme, wallpaper);
    if (settings.matchedAccentKey === currentKey && settings.matchedAccentHex) {
      applyAccentPalette(buildAccentPalette(settings.matchedAccentHex));
      return;
    }

    let cancelled = false;
    const extract =
      settings.theme === 'custom' && wallpaper
        ? extractAccentFromBlob(wallpaper.blob)
        : extractAccentFromTheme(settings.theme);

    void extract.then((hex) => {
      if (cancelled) return;
      applyAccentPalette(buildAccentPalette(hex));
      setSettings((prev) => {
        if (!prev.matchWallpaperAccent) return prev;
        if (prev.matchedAccentKey === currentKey && prev.matchedAccentHex === hex) return prev;
        const next: Settings = {
          ...prev,
          matchedAccentHex: hex,
          matchedAccentKey: currentKey,
        };
        void saveSettings(next);
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    settings.matchWallpaperAccent,
    settings.theme,
    settings.matchedAccentKey,
    settings.matchedAccentHex,
    wallpaper,
  ]);

  // Keep local date fresh if the app stays open past midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = toLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-dismiss transient toast messages
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // "Offline Ready" badge shows only when an active service worker controls this page
  // or Workbox confirms all assets are precached for offline use.
  const [offlineReady, setOfflineReady] = useState(
    () => typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller)
  );
  useEffect(() => {
    const onOfflineReady = () => setOfflineReady(true);
    window.addEventListener('focus-grid:offline-ready', onOfflineReady);

    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
    const onControllerChange = () => {
      setOfflineReady(Boolean(sw?.controller));
    };
    sw?.addEventListener('controllerchange', onControllerChange);

    return () => {
      window.removeEventListener('focus-grid:offline-ready', onOfflineReady);
      sw?.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const handleSessionComplete = useCallback((info: CompletedSessionInfo) => {
    setQuoteSeed((prev) => prev + 1);
    if (info.mode !== 'focus') return;
    void recordCompletedFocusSession(info).then((saved) => {
      if (saved) {
        const nextSessions = [...latestRef.current.sessions, saved];
        latestRef.current = { ...latestRef.current, sessions: nextSessions };
        setSessions(nextSessions);
        setTodayKey(toLocalDateKey());
        scheduleAutoBackup({ sessions: nextSessions });
      }
    });
  }, [scheduleAutoBackup]);

  const handleTimerStateChange = useCallback((next: TimerState) => {
    void saveTimerState(next);
  }, []);

  const handlePlaybackSignal = useCallback((mode: TimerMode, status: TimerStatus) => {
    setPlaybackSignal((prev) =>
      prev.mode === mode && prev.status === status ? prev : { mode, status }
    );
  }, []);

  const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
  const handleCloseSettings = useCallback(() => setSettingsOpen(false), []);
  const handleOpenImport = useCallback(() => setImportOpen(true), []);
  const handleCloseImport = useCallback(() => setImportOpen(false), []);

  const handleSaveSettings = useCallback((next: Settings) => {
    latestRef.current = { ...latestRef.current, settings: next };
    setSettings(next);
    void saveSettings(next);
    scheduleAutoBackup({ settings: next });
  }, [scheduleAutoBackup]);

  const handleVolumeChange = useCallback((musicVolume: number) => {
    setSettings((prev) => {
      const next = { ...prev, musicVolume };
      latestRef.current = { ...latestRef.current, settings: next };
      void saveSettings(next);
      scheduleAutoBackup({ settings: next });
      return next;
    });
  }, [scheduleAutoBackup]);

  const handleLoopModeChange = useCallback((musicLoopMode: Settings['musicLoopMode']) => {
    setSettings((prev) => {
      const next = { ...prev, musicLoopMode };
      latestRef.current = { ...latestRef.current, settings: next };
      void saveSettings(next);
      scheduleAutoBackup({ settings: next });
      return next;
    });
  }, [scheduleAutoBackup]);

  const music = useMusic({
    timerMode: playbackSignal.mode,
    timerStatus: playbackSignal.status,
    volume: settings.musicVolume,
    loopMode: settings.musicLoopMode,
    onVolumeChange: handleVolumeChange,
    onLoopModeChange: handleLoopModeChange,
  });

  const handleSaveQuotes = useCallback((nextQuotes: Quote[]) => {
    latestRef.current = { ...latestRef.current, quotes: nextQuotes };
    setQuotes(nextQuotes);
    void saveQuotes(nextQuotes);
    scheduleAutoBackup({ quotes: nextQuotes });
  }, [scheduleAutoBackup]);

  const handleUploadWallpaper = useCallback(async (file: File) => {
    const saved = await saveWallpaperFile(file);
    setWallpaper(saved);
  }, []);

  const handleRemoveWallpaper = useCallback(async () => {
    await removeWallpaper();
    setWallpaper(null);
  }, []);

  const handleExport = useCallback(() => {
    const curr = latestRef.current;
    const payload = createBackupPayload(curr.settings, curr.sessions, curr.quotes);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focus-grid-backup-${toLocalDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    autoBackup.recordManualExport();
    setToast(`Exported ${payload.sessions.length} sessions and ${curr.quotes.length} quotes.`);
  }, [autoBackup.recordManualExport]);

  const handleChooseBackupFolder = useCallback(() => {
    const curr = latestRef.current;
    void autoBackup.chooseFolder(createBackupPayload(curr.settings, curr.sessions, curr.quotes));
  }, [autoBackup.chooseFolder]);

  const handleReconnectBackup = useCallback(() => {
    const curr = latestRef.current;
    void autoBackup.reconnect(createBackupPayload(curr.settings, curr.sessions, curr.quotes));
  }, [autoBackup.reconnect]);

  const handleImportMerge = useCallback(async (backup: FocusGridBackup) => {
    const result = await importBackupMerge(backup);
    setSessions(result.sessions);
    if (result.quotes) {
      setQuotes(result.quotes);
    }
    setToast(
      `Merged ${result.added} new session${result.added === 1 ? '' : 's'} (${result.skipped} skipped).`
    );
  }, []);

  const handleImportReplace = useCallback(async (backup: FocusGridBackup) => {
    const result = await importBackupReplace(backup);
    setSessions(result.sessions);
    setSettings(result.settings);
    if (result.quotes) {
      setQuotes(result.quotes);
    }
    setToast(
      `Replaced local data with ${result.sessions.length} session${result.sessions.length === 1 ? '' : 's'}.`
    );
  }, []);

  const dailyMap = useMemo(() => aggregateDailyFocus(sessions), [sessions]);
  const { currentStreak, bestStreak } = useMemo(
    () => calculateStreaks(dailyMap, todayKey),
    [dailyMap, todayKey]
  );
  const thisWeekMinutes = useMemo(
    () => calculateThisWeekMinutes(dailyMap, todayKey),
    [dailyMap, todayKey]
  );
  const todaySummary = dailyMap.get(todayKey);
  const todaySessions = todaySummary?.sessions ?? 0;
  const todayMinutes = todaySummary ? Math.round(todaySummary.minutes) : 0;
  const last7Days = useMemo(() => getLast7Days(dailyMap, todayKey), [dailyMap, todayKey]);
  const availableYears = useMemo(
    () => getAvailableYears(sessions, todayKey),
    [sessions, todayKey]
  );
  const heatmapData = useMemo(
    () => buildHeatmapGrid(dailyMap, todayKey, heatmapRange),
    [dailyMap, todayKey, heatmapRange]
  );
  const labelSuggestions = useMemo(() => getUniqueLabels(sessions), [sessions]);

  return (
    <>
      <BackgroundLayer
        theme={settings.theme}
        wallpaperUrl={wallpaperUrl}
        dim={settings.wallpaperDim}
        blur={settings.wallpaperBlur}
      />

      <div className="app-shell">
        <Header
          offlineReady={offlineReady}
          needsBackupReconnect={autoBackup.needsReconnect}
          onReconnectBackup={handleReconnectBackup}
          onExport={handleExport}
          onOpenImport={handleOpenImport}
          onOpenSettings={handleOpenSettings}
        />

        {toast && (
          <div className="toast-banner" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        {autoBackup.showWeeklyReminder && (
          <div className="reminder-banner" role="status" aria-live="polite">
            <span>Weekly reminder: export a backup of your Focus Grid data.</span>
            <button type="button" className="btn btn-primary btn-sm" style={{ minWidth: 0 }} onClick={handleExport}>
              Export
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={autoBackup.dismissReminder}>
              Later
            </button>
          </div>
        )}

        <main className="main-grid">
          <div className="top-row">
            <TimerSection
              settings={settings}
              initialTimerState={initialTimerState}
              labelSuggestions={labelSuggestions}
              currentTrack={music.currentTrack}
              trackCount={music.tracks.length}
              isPlaying={music.isPlaying}
              autoplayBlocked={music.autoplayBlocked}
              musicVolume={music.volume}
              musicLoopMode={music.loopMode}
              onSessionComplete={handleSessionComplete}
              onTimerStateChange={handleTimerStateChange}
              onPlaybackSignal={handlePlaybackSignal}
              onToggleMusic={music.togglePlayPause}
              onNextTrack={music.nextTrack}
              onMusicVolumeChange={music.setVolume}
              onToggleLoop={music.toggleLoopMode}
              onResumeBlocked={music.resumeAfterBlock}
              onOpenSettings={handleOpenSettings}
            />

            <div className="right-column">
              <StatsRow
                currentStreak={currentStreak}
                bestStreak={bestStreak}
                thisWeekMinutes={thisWeekMinutes}
                totalSessions={sessions.length}
              />
              <WidgetsPanel
                quotes={quotes}
                quoteSeed={quoteSeed}
                todaySessions={todaySessions}
                todayMinutes={todayMinutes}
                dailyGoalSessions={settings.dailyGoalSessions}
                last7Days={last7Days}
                showQuote={settings.showWidgetQuote}
                showGoal={settings.showWidgetGoal}
                showChart={settings.showWidgetChart}
              />
            </div>
          </div>

          <Heatmap
            data={heatmapData}
            range={heatmapRange}
            availableYears={availableYears}
            onRangeChange={setHeatmapRange}
          />
        </main>

        <Footer />

        {settingsOpen && (
          <Suspense fallback={<div className="modal-backdrop"><div className="modal"><p className="placeholder-note">Loading settings…</p></div></div>}>
            <SettingsModal
              settings={settings}
              tracks={music.tracks}
              quotes={quotes}
              wallpaperName={wallpaper?.name ?? null}
              autoBackup={{
                supported: autoBackup.supported,
                folderName: autoBackup.folderName,
                lastBackupAt: autoBackup.lastBackupAt,
                lastManualExportAt: autoBackup.lastManualExportAt,
                needsReconnect: autoBackup.needsReconnect,
                statusMessage: autoBackup.statusMessage,
                busy: autoBackup.busy,
                onChooseFolder: handleChooseBackupFolder,
                onReconnect: handleReconnectBackup,
                onDisconnect: autoBackup.disconnectFolder,
                onManualExport: handleExport,
              }}
              onAddMusic={music.addFiles}
              onRemoveMusic={music.removeTrack}
              onUploadWallpaper={handleUploadWallpaper}
              onRemoveWallpaper={handleRemoveWallpaper}
              onSaveQuotes={handleSaveQuotes}
              onSave={handleSaveSettings}
              onClose={handleCloseSettings}
            />
          </Suspense>
        )}

        {importOpen && (
          <Suspense fallback={<div className="modal-backdrop"><div className="modal"><p className="placeholder-note">Loading backup…</p></div></div>}>
            <BackupModal
              existingSessions={sessions}
              onMerge={handleImportMerge}
              onReplace={handleImportReplace}
              onClose={handleCloseImport}
            />
          </Suspense>
        )}
      </div>
    </>
  );
}

export function App() {
  const [loaded, setLoaded] = useState<AppProps | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const data = await loadAppData();
        let nextTimer = data.timerState;
        let nextSessions = data.sessions;
        let startupNotice: string | null = null;

        // If a running timer expired while the tab/app was closed, record it once under its endAt date.
        const now = Date.now();
        if (isExpired(nextTimer, now)) {
          const { nextState, completed } = completeTimer(nextTimer, data.settings, now);
          nextTimer = nextState;
          await saveTimerState(nextTimer);
          if (completed.mode === 'focus') {
            const saved = await recordCompletedFocusSession(completed);
            if (saved) {
              nextSessions = [...nextSessions, saved];
              startupNotice = `Completed focus session saved from while you were away (${saved.localDate}).`;
            }
          } else {
            startupNotice = 'Your break finished while you were away.';
          }
        }

        if (!cancelled) {
          setLoaded({
            initialSettings: data.settings ?? DEFAULT_SETTINGS,
            initialTimerState: nextTimer,
            initialSessions: nextSessions,
            initialQuotes: data.quotes,
            initialWallpaper: data.wallpaper,
            startupNotice,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load local database.');
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="app-shell">
        <div className="card">
          <h1 className="brand-title">Focus Grid</h1>
          <p className="modal-copy" style={{ marginTop: 8 }}>
            Could not open local storage (IndexedDB): {error}
          </p>
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="app-shell">
        <div className="card">
          <p className="placeholder-note">Loading local data…</p>
        </div>
      </div>
    );
  }

  return <FocusGridWorkspace {...loaded} />;
}
