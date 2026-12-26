import { useEffect, useState } from 'react';
import type { MusicTrackMeta, Settings } from '../types';
import { getNotificationPermission, requestNotificationPermission } from '../lib/notifications';
import { playCompletionSound, unlockAudio } from '../lib/sound';
import { formatBytes } from '../lib/music';
import { TrashIcon } from './Icons';

type SettingsTab = 'timer' | 'sound' | 'look' | 'goals';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'timer', label: 'Timer' },
  { id: 'sound', label: 'Sound' },
  { id: 'look', label: 'Look' },
  { id: 'goals', label: 'Goals' },
];

interface SettingsModalProps {
  settings: Settings;
  tracks: MusicTrackMeta[];
  onAddMusic: (files: FileList | File[]) => Promise<void>;
  onRemoveMusic: (id: string) => Promise<void>;
  onSave: (next: Settings) => void;
  onClose: () => void;
}

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function SettingsModal({
  settings,
  tracks,
  onAddMusic,
  onRemoveMusic,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('timer');
  const [draft, setDraft] = useState<Settings>(settings);
  const [permission, setPermission] = useState(() => getNotificationPermission());
  const [addingMusic, setAddingMusic] = useState(false);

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
              <p className="modal-copy">
                Background themes, custom wallpaper upload, dim/blur sliders, and widget visibility
                options will be added in Part 4.
              </p>
            )}

            {activeTab === 'goals' && (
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
