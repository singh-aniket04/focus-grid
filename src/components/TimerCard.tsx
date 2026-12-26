import type { TimerMode, TimerState } from '../types';
import { formatRemaining, getModeLabel } from '../lib/timer';

interface TimerCardProps {
  state: TimerState;
  remainingMs: number;
  longBreakInterval: number;
  notice: string | null;
  onToggleStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSwitchMode: (mode: TimerMode) => void;
  onLabelChange: (label: string) => void;
}

const MODES: TimerMode[] = ['focus', 'shortBreak', 'longBreak'];

export function TimerCard({
  state,
  remainingMs,
  longBreakInterval,
  notice,
  onToggleStartPause,
  onReset,
  onSkip,
  onSwitchMode,
  onLabelChange,
}: TimerCardProps) {
  const progress =
    state.durationMs > 0
      ? Math.min(100, Math.max(0, ((state.durationMs - remainingMs) / state.durationMs) * 100))
      : 0;

  const isRunning = state.status === 'running';
  const startLabel = isRunning ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start';
  const dots = Array.from({ length: Math.max(1, longBreakInterval) });

  return (
    <section className="card timer-card" aria-label="Pomodoro timer">
      <div className="mode-tabs" role="group" aria-label="Session mode">
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            className="mode-tab"
            aria-pressed={state.mode === mode}
            onClick={() => onSwitchMode(mode)}
          >
            {getModeLabel(mode)}
          </button>
        ))}
      </div>

      <div
        className="timer-display"
        role="timer"
        aria-live="off"
        aria-label={`${getModeLabel(state.mode)} time remaining ${formatRemaining(remainingMs)}`}
      >
        {formatRemaining(remainingMs)}
      </div>

      <div className="progress-track" aria-hidden="true">
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="label-row">
        <label htmlFor="session-label" className="sr-only">
          Session label (optional)
        </label>
        <input
          id="session-label"
          type="text"
          className="label-input"
          placeholder="Label (optional, e.g. Maths, Coding)"
          value={state.label}
          maxLength={48}
          onChange={(e) => onLabelChange(e.target.value)}
        />
      </div>

      <div className="timer-controls">
        <button type="button" className="btn btn-primary" onClick={onToggleStartPause}>
          {startLabel}
        </button>
        <button type="button" className="btn" onClick={onReset} disabled={state.status === 'idle'}>
          Reset
        </button>
        <button type="button" className="btn btn-ghost" onClick={onSkip}>
          Skip
        </button>
      </div>

      {notice && (
        <div className="status-banner" role="status" aria-live="polite">
          {notice}
        </div>
      )}

      <div className="timer-meta">
        <div className="cycle-dots" aria-label={`${state.completedFocusInCycle} of ${longBreakInterval} focus sessions before long break`}>
          {dots.map((_, idx) => (
            <span
              key={idx}
              className={`cycle-dot${idx < state.completedFocusInCycle ? ' filled' : ''}`}
            />
          ))}
          <span style={{ marginLeft: 4 }}>
            {state.completedFocusInCycle}/{longBreakInterval} to long break
          </span>
        </div>
        <span>
          <kbd className="kbd">Space</kbd> start/pause · <kbd className="kbd">R</kbd> reset
        </span>
      </div>
    </section>
  );
}
