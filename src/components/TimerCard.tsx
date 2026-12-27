import type { ReactNode } from 'react';
import type { TimerMode, TimerState } from '../types';
import { formatRemaining, getModeLabel } from '../lib/timer';
import {
  CalendarLinkIcon,
  GeminiLinkIcon,
  KeepLinkIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  SkipIcon,
} from './Icons';

const QUICK_LINKS = [
  { href: 'https://gemini.google.com/', label: 'Open Gemini', Icon: GeminiLinkIcon },
  { href: 'https://calendar.google.com/calendar/', label: 'Open Google Calendar', Icon: CalendarLinkIcon },
  { href: 'https://keep.google.com/', label: 'Open Google Keep', Icon: KeepLinkIcon },
];

interface TimerCardProps {
  state: TimerState;
  remainingMs: number;
  longBreakInterval: number;
  notice: string | null;
  labelSuggestions: string[];
  musicBar?: ReactNode;
  onToggleStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSwitchMode: (mode: TimerMode) => void;
  onLabelChange: (label: string) => void;
}

const MODES: TimerMode[] = ['focus', 'shortBreak', 'longBreak'];
const RING_SIZE = 248;
const RING_STROKE = 8;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function TimerCard({
  state,
  remainingMs,
  longBreakInterval,
  notice,
  labelSuggestions,
  musicBar,
  onToggleStartPause,
  onReset,
  onSkip,
  onSwitchMode,
  onLabelChange,
}: TimerCardProps) {
  const ratio =
    state.durationMs > 0
      ? Math.min(1, Math.max(0, (state.durationMs - remainingMs) / state.durationMs))
      : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio);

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

      <div className="ring-wrapper">
        <svg
          className="ring-svg"
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          aria-hidden="true"
        >
          <circle
            className="ring-track"
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            strokeWidth={RING_STROKE}
          />
          <circle
            className={`ring-progress${state.mode !== 'focus' ? ' is-break' : ''}`}
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            strokeWidth={RING_STROKE}
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>

        <div className="ring-center">
          <div
            className="timer-display"
            role="timer"
            aria-live="off"
            aria-label={`${getModeLabel(state.mode)} time remaining ${formatRemaining(remainingMs)}`}
          >
            {formatRemaining(remainingMs)}
          </div>
          <div
            className="cycle-dots"
            aria-label={`${state.completedFocusInCycle} of ${longBreakInterval} focus sessions before long break`}
          >
            {dots.map((_, idx) => (
              <span
                key={idx}
                className={`cycle-dot${idx < state.completedFocusInCycle ? ' filled' : ''}`}
              />
            ))}
          </div>
          <span className="ring-subtitle">
            {state.status === 'running'
              ? state.mode === 'focus'
                ? 'In focus'
                : 'On break'
              : state.status === 'paused'
                ? 'Paused'
                : `${state.completedFocusInCycle}/${longBreakInterval} to long break`}
          </span>
        </div>
      </div>

      <div className="label-row">
        <label htmlFor="session-label" className="sr-only">
          Session label (optional)
        </label>
        <input
          id="session-label"
          type="text"
          className="label-input"
          list="focus-label-suggestions"
          placeholder="What are you focusing on? (optional)"
          value={state.label}
          maxLength={48}
          onChange={(e) => onLabelChange(e.target.value)}
        />
        {labelSuggestions.length > 0 && (
          <datalist id="focus-label-suggestions">
            {labelSuggestions.map((label) => (
              <option key={label} value={label} />
            ))}
          </datalist>
        )}
      </div>

      <div className="timer-controls">
        <button type="button" className="btn btn-primary" onClick={onToggleStartPause}>
          {isRunning ? <PauseIcon /> : <PlayIcon />}
          <span>{startLabel}</span>
          <kbd className="kbd kbd-on-accent">Space</kbd>
        </button>
        <button type="button" className="btn" onClick={onReset} disabled={state.status === 'idle'}>
          <ResetIcon />
          <span>Reset</span>
          <kbd className="kbd">R</kbd>
        </button>
        <button type="button" className="btn" onClick={onSkip}>
          <SkipIcon />
          <span>Skip</span>
          <kbd className="kbd">S</kbd>
        </button>
      </div>

      {notice && (
        <div className="status-banner" role="status" aria-live="polite">
          {notice}
        </div>
      )}

      {musicBar}

      <nav className="quick-links" aria-label="Quick links">
        {QUICK_LINKS.map(({ href, label, Icon }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="quick-link-btn"
            aria-label={label}
            title={label}
          >
            <Icon />
          </a>
        ))}
      </nav>
    </section>
  );
}
