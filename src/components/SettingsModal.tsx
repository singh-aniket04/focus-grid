import { useEffect, useState } from 'react';
import type { Settings } from '../types';
import { getNotificationPermission, requestNotificationPermission } from '../lib/notifications';
import { playCompletionSound, unlockAudio } from '../lib/sound';

interface SettingsModalProps {
  settings: Settings;
  onSave: (next: Settings) => void;
  onClose: () => void;
}

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function SettingsModal({ settings, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState<Settings>(settings);
  const [permission, setPermission] = useState(() => getNotificationPermission());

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
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="settings-title" className="modal-title">
            Timer Settings
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit}>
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

          <div style={{ marginTop: 16 }}>
            <div className="toggle-row">
              <div className="toggle-label">
                <span>Completion sound</span>
                <small>Play a soft chime when a session ends</small>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    unlockAudio();
                    playCompletionSound(true);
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
