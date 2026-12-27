import { useEffect, useState } from 'react';
import type { BackgroundTheme, MusicTrackMeta, Quote, Settings } from '../types';
import { getNotificationPermission, requestNotificationPermission } from '../lib/notifications';
import { playCompletionSound, unlockAudio } from '../lib/sound';
import { formatBytes } from '../lib/music';
import { sanitizeQuoteText } from '../lib/quotes';
import { TrashIcon } from './Icons';

type SettingsTab = 'timer' | 'sound' | 'look' | 'goals' | 'backup';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'timer', label: 'Timer' },
  { id: 'sound', label: 'Sound' },
  { id: 'look', label: 'Look' },
  { id: 'goals', label: 'Goals' },
  { id: 'backup', label: 'Backup' },
];

const THEME_OPTIONS: { id: BackgroundTheme; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'crimson-moon', label: 'Crimson Moon' },
  { id: 'grey-fog', label: 'Grey Fog' },
  { id: 'spring-autumn-river', label: 'Spring & Autumn River' },
];

interface AutoBackupModalProps {
  supported: boolean;
  folderName: string | null;
  lastBackupAt: number | null;
  lastManualExportAt: number | null;
  needsReconnect: boolean;
  statusMessage: string | null;
  busy: boolean;
  onChooseFolder: () => void;
  onReconnect: () => void;
  onDisconnect: () => void;
  onManualExport: () => void;
}

interface SettingsModalProps {
  settings: Settings;
  tracks: MusicTrackMeta[];
  quotes: Quote[];
  wallpaperName: string | null;
  autoBackup: AutoBackupModalProps;
  onAddMusic: (files: FileList | File[]) => Promise<void>;
  onRemoveMusic: (id: string) => Promise<void>;
  onUploadWallpaper: (file: File) => Promise<void>;
  onRemoveWallpaper: () => Promise<void>;
  onSaveQuotes: (quotes: Quote[]) => void;
  onSave: (next: Settings) => void;
  onClose: () => void;
}

function formatBackupTime(ts: number | null): string {
  if (!ts) return 'Never';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function makeQuoteId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SettingsModal({
  settings,
  tracks,
  quotes,
  wallpaperName,
  autoBackup,
  onAddMusic,
  onRemoveMusic,
  onUploadWallpaper,
  onRemoveWallpaper,
  onSaveQuotes,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('timer');
  const [draft, setDraft] = useState<Settings>(settings);
  const [draftQuotes, setDraftQuotes] = useState<Quote[]>(quotes);
  const [newQuoteText, setNewQuoteText] = useState('');
  const [permission, setPermission] = useState(() => getNotificationPermission());
  const [addingMusic, setAddingMusic] = useState(false);
  const [uploadingWall, setUploadingWall] = useState(false);

  const handleMusicPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setAddingMusic(true);
    try {
      await onAddMusic(files);
    } finally {
      setAddingMusic(false);
      e.target.value = '';
    }
  };

  const handleWallpaperPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingWall(true);
    try {
      await onUploadWallpaper(file);
      setDraft((prev) => ({ ...prev, theme: 'custom' }));
    } finally {
      setUploadingWall(false);
      e.target.value = '';
    }
  };

  const handleAddQuote = () => {
    const clean = sanitizeQuoteText(newQuoteText);
    if (!clean) return;
    setDraftQuotes((prev) => [...prev, { id: makeQuoteId(), text: clean }]);
    setNewQuoteText('');
  };

  const handleEditQuote = (id: string, text: string) => {
    setDraftQuotes((prev) => prev.map((q) => (q.id === id ? { ...q, text } : q)));
  };

  const handleDeleteQuote = (id: string) => {
    setDraftQuotes((prev) => prev.filter((q) => q.id !== id));
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleToggleNotifications = async () => {
    if (draft.notificationsEnabled) {
      setDraft((prev) => ({ ...prev, notificationsEnabled: false }));
      return;
    }
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      setDraft((prev) => ({ ...prev, notificationsEnabled: true }));
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedQuotes = draftQuotes
      .map((q) => ({ id: q.id, text: sanitizeQuoteText(q.text) }))
      .filter((q) => q.text.length > 0);
    onSaveQuotes(cleanedQuotes);
    onSave(draft);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-settings"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="settings-title" className="modal-title">
            Settings
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className="settings-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="settings-form">
          <div className="settings-body" role="tabpanel">
            {activeTab === 'timer' && (
              <>
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="focus-min">Focus (min)</label>
                    <input
                      id="focus-min"
                      type="number"
                      min={1}
                      max={180}
                      value={draft.focusMinutes}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          focusMinutes: clampInt(e.target.value, 1, 180, prev.focusMinutes),
                        }))
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="short-min">Short break (min)</label>
                    <input
                      id="short-min"
                      type="number"
                      min={1}
                      max={60}
                      value={draft.shortBreakMinutes}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          shortBreakMinutes: clampInt(e.target.value, 1, 60, prev.shortBreakMinutes),
                        }))
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="long-min">Long break (min)</label>
                    <input
                      id="long-min"
                      type="number"
                      min={1}
                      max={90}
                      value={draft.longBreakMinutes}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          longBreakMinutes: clampInt(e.target.value, 1, 90, prev.longBreakMinutes),
                        }))
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="long-interval">Focus sessions / cycle</label>
                    <input
                      id="long-interval"
                      type="number"
                      min={1}
                      max={12}
                      value={draft.longBreakInterval}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          longBreakInterval: clampInt(e.target.value, 1, 12, prev.longBreakInterval),
                        }))
                      }
                    />
                  </div>
                </div>

                <div style={{ marginTop: 12 }}>
                  <div className="toggle-row">
                    <div className="toggle-label">
                      <span>Auto-start breaks</span>
                      <small>Start short or long breaks immediately when focus ends</small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-pressed={draft.autoStartBreaks}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, autoStartBreaks: !prev.autoStartBreaks }))
                      }
                    >
                      {draft.autoStartBreaks ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="toggle-row">
                    <div className="toggle-label">
                      <span>Auto-start focus</span>
                      <small>Begin the next focus session automatically after a break</small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-pressed={draft.autoStartFocus}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, autoStartFocus: !prev.autoStartFocus }))
                      }
                    >
                      {draft.autoStartFocus ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="toggle-row">
                    <div className="toggle-label">
                      <span>Countdown in tab title</span>
                      <small>Show remaining time inside the browser tab title</small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-pressed={draft.showTitleCountdown}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          showTitleCountdown: !prev.showTitleCountdown,
                        }))
                      }
                    >
                      {draft.showTitleCountdown ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'sound' && (
              <>
                <div className="toggle-row" style={{ borderTop: 0, paddingTop: 0 }}>
                  <div className="toggle-label">
                    <span>Completion chime</span>
                    <small>Play a soft tone when a session ends</small>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        unlockAudio();
                        playCompletionSound(true, draft.chimeVolume);
                      }}
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-pressed={draft.soundEnabled}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                      }
                    >
                      {draft.soundEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                <div className="slider-row">
                  <div className="slider-label">
                    <label htmlFor="chime-volume">Chime volume</label>
                    <span>{Math.round(draft.chimeVolume * 100)}%</span>
                  </div>
                  <input
                    id="chime-volume"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    className="settings-slider"
                    value={draft.chimeVolume}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, chimeVolume: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Desktop notifications</span>
                    <small>
                      {permission === 'unsupported'
                        ? 'Not supported in this browser'
                        : permission === 'denied'
                          ? 'Blocked in browser settings'
                          : 'Show a notification when a session ends'}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={permission === 'unsupported' || permission === 'denied'}
                    aria-pressed={draft.notificationsEnabled}
                    onClick={handleToggleNotifications}
                  >
                    {draft.notificationsEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Focus music</span>
                    <small>Stored locally in IndexedDB (never uploaded or committed)</small>
                  </div>
                  <label className="btn btn-sm" style={{ cursor: addingMusic ? 'wait' : 'pointer' }}>
                    {addingMusic ? 'Adding…' : 'Add music'}
                    <input
                      type="file"
                      accept="audio/mpeg,.mp3,audio/*"
                      multiple
                      disabled={addingMusic}
                      onChange={handleMusicPick}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Music loop mode</span>
                    <small>Loop current track or entire playlist</small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        musicLoopMode: prev.musicLoopMode === 'one' ? 'playlist' : 'one',
                      }))
                    }
                  >
                    {draft.musicLoopMode === 'one' ? 'One track' : 'Playlist'}
                  </button>
                </div>

                {tracks.length > 0 && (
                  <ul className="track-list" aria-label="Saved focus music tracks">
                    {tracks.map((track) => (
                      <li key={track.id} className="track-item">
                        <span className="track-item-name" title={track.name}>
                          {track.name}
                        </span>
                        <span className="track-item-size">{formatBytes(track.size)}</span>
                        <button
                          type="button"
                          className="music-icon-btn"
                          aria-label={`Remove ${track.name}`}
                          onClick={() => void onRemoveMusic(track.id)}
                        >
                          <TrashIcon />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            {activeTab === 'look' && (
              <>
                <div className="theme-grid" role="group" aria-label="Background theme">
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`theme-chip preview-${opt.id}`}
                      aria-pressed={draft.theme === opt.id}
                      onClick={() => setDraft((prev) => ({ ...prev, theme: opt.id }))}
                    >
                      <span className="theme-swatch" aria-hidden="true" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>

                <div className="toggle-row" style={{ marginTop: 12 }}>
                  <div className="toggle-label">
                    <span>Custom wallpaper</span>
                    <small>
                      {wallpaperName ? `Saved: ${wallpaperName}` : 'Stored locally in IndexedDB'}
                    </small>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {wallpaperName && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          aria-pressed={draft.theme === 'custom'}
                          onClick={() => setDraft((prev) => ({ ...prev, theme: 'custom' }))}
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label="Remove custom wallpaper"
                          onClick={() => {
                            void onRemoveWallpaper();
                            if (draft.theme === 'custom') {
                              setDraft((prev) => ({ ...prev, theme: 'dark' }));
                            }
                          }}
                        >
                          <TrashIcon />
                        </button>
                      </>
                    )}
                    <label className="btn btn-sm" style={{ cursor: uploadingWall ? 'wait' : 'pointer' }}>
                      {uploadingWall ? 'Saving…' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingWall}
                        onChange={handleWallpaperPick}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {draft.theme === 'custom' && wallpaperName && (
                  <>
                    <div className="slider-row">
                      <div className="slider-label">
                        <label htmlFor="wall-dim">Wallpaper dim</label>
                        <span>{Math.round(draft.wallpaperDim * 100)}%</span>
                      </div>
                      <input
                        id="wall-dim"
                        type="range"
                        min={0}
                        max={0.9}
                        step={0.05}
                        className="settings-slider"
                        value={draft.wallpaperDim}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, wallpaperDim: Number(e.target.value) }))
                        }
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <label htmlFor="wall-blur">Wallpaper blur</label>
                        <span>{draft.wallpaperBlur}px</span>
                      </div>
                      <input
                        id="wall-blur"
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        className="settings-slider"
                        value={draft.wallpaperBlur}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, wallpaperBlur: Number(e.target.value) }))
                        }
                      />
                    </div>
                  </>
                )}

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Match accent to wallpaper</span>
                    <small>
                      {draft.matchWallpaperAccent
                        ? 'Adapts buttons, rings, chart, and heatmap to wallpaper'
                        : 'Uses original green accent'}
                    </small>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {draft.matchWallpaperAccent && settings.matchedAccentHex && (
                      <span
                        className="accent-dot-preview"
                        style={{ backgroundColor: 'var(--accent)' }}
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-pressed={draft.matchWallpaperAccent}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          matchWallpaperAccent: !prev.matchWallpaperAccent,
                        }))
                      }
                    >
                      {draft.matchWallpaperAccent ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Widget: Today&apos;s goal ring</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    aria-pressed={draft.showWidgetGoal}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, showWidgetGoal: !prev.showWidgetGoal }))
                    }
                  >
                    {draft.showWidgetGoal ? 'Shown' : 'Hidden'}
                  </button>
                </div>

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Widget: 7-day bar chart</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    aria-pressed={draft.showWidgetChart}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, showWidgetChart: !prev.showWidgetChart }))
                    }
                  >
                    {draft.showWidgetChart ? 'Shown' : 'Hidden'}
                  </button>
                </div>

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Widget: Session quote</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    aria-pressed={draft.showWidgetQuote}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, showWidgetQuote: !prev.showWidgetQuote }))
                    }
                  >
                    {draft.showWidgetQuote ? 'Shown' : 'Hidden'}
                  </button>
                </div>
              </>
            )}

            {activeTab === 'goals' && (
              <>
                <div className="field">
                  <label htmlFor="daily-goal-sessions">Daily goal (completed focus sessions)</label>
                  <input
                    id="daily-goal-sessions"
                    type="number"
                    min={1}
                    max={24}
                    value={draft.dailyGoalSessions}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        dailyGoalSessions: clampInt(e.target.value, 1, 24, prev.dailyGoalSessions),
                      }))
                    }
                  />
                  <small className="field-hint">
                    Target: {draft.dailyGoalSessions} sessions ({draft.dailyGoalSessions * draft.focusMinutes} min/day at current focus length).
                  </small>
                </div>

                <div className="quotes-manager">
                  <span className="field-section-title">Session quotes</span>
                  <div className="quote-add-row">
                    <input
                      type="text"
                      className="quote-input"
                      placeholder="Add a short quote…"
                      maxLength={180}
                      value={newQuoteText}
                      onChange={(e) => setNewQuoteText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddQuote();
                        }
                      }}
                    />
                    <button type="button" className="btn btn-sm" onClick={handleAddQuote}>
                      Add
                    </button>
                  </div>

                  <ul className="quote-list" aria-label="Saved quotes">
                    {draftQuotes.map((q) => (
                      <li key={q.id} className="quote-row">
                        <input
                          type="text"
                          className="quote-input"
                          value={q.text}
                          maxLength={180}
                          aria-label="Edit quote"
                          onChange={(e) => handleEditQuote(q.id, e.target.value)}
                        />
                        <button
                          type="button"
                          className="music-icon-btn"
                          aria-label="Delete quote"
                          onClick={() => handleDeleteQuote(q.id)}
                        >
                          <TrashIcon />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {activeTab === 'backup' && (
              <div className="backup-panel">
                {autoBackup.supported ? (
                  <>
                    <div className="toggle-row" style={{ borderTop: 0, paddingTop: 0 }}>
                      <div className="toggle-label">
                        <span>Auto-backup folder</span>
                        <small>
                          {autoBackup.folderName
                            ? `Selected: ${autoBackup.folderName}`
                            : 'Writes focus-grid-backup-latest.json + 7 daily copies'}
                        </small>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {autoBackup.folderName && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={autoBackup.busy}
                            onClick={autoBackup.onDisconnect}
                          >
                            Disconnect
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={autoBackup.busy}
                          onClick={autoBackup.onChooseFolder}
                        >
                          {autoBackup.folderName ? 'Change folder' : 'Choose folder'}
                        </button>
                      </div>
                    </div>

                    <div className="import-summary">
                      <div className="summary-row">
                        <span>Last auto backup</span>
                        <strong>{formatBackupTime(autoBackup.lastBackupAt)}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Last manual export</span>
                        <strong>{formatBackupTime(autoBackup.lastManualExportAt)}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Status</span>
                        <strong className={autoBackup.needsReconnect ? 'text-warn' : 'text-accent'}>
                          {!autoBackup.folderName
                            ? 'No folder selected'
                            : autoBackup.needsReconnect
                              ? 'Permission needed'
                              : 'Connected'}
                        </strong>
                      </div>
                    </div>

                    {autoBackup.needsReconnect && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ alignSelf: 'flex-start' }}
                        disabled={autoBackup.busy}
                        onClick={autoBackup.onReconnect}
                      >
                        Reconnect backup
                      </button>
                    )}

                    {autoBackup.statusMessage && (
                      <p className="field-hint">{autoBackup.statusMessage}</p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="modal-copy">
                      Automatic folder backup uses the File System Access API, which is not
                      available in this browser. Use manual Export instead — you&apos;ll get a
                      weekly reminder.
                    </p>
                    <div className="import-summary">
                      <div className="summary-row">
                        <span>Last manual export</span>
                        <strong>{formatBackupTime(autoBackup.lastManualExportAt)}</strong>
                      </div>
                    </div>
                  </>
                )}

                <div className="toggle-row">
                  <div className="toggle-label">
                    <span>Manual JSON backup</span>
                    <small>Includes sessions, quotes, and settings (no music/wallpapers)</small>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={autoBackup.onManualExport}>
                    Export now
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
