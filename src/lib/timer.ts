import type { Settings, TimerMode, TimerState, CompletedSessionInfo } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  showTitleCountdown: true,
  soundEnabled: true,
  chimeVolume: 0.7,
  notificationsEnabled: false,
  musicVolume: 0.5,
  musicLoopMode: 'playlist',
  dailyGoalSessions: 4,
  theme: 'dark',
  wallpaperDim: 0.55,
  wallpaperBlur: 4,
  matchWallpaperAccent: false,
  matchedAccentHex: null,
  matchedAccentKey: null,
  showWidgetQuote: true,
  showWidgetGoal: true,
  showWidgetChart: true,
};

export function getModeLabel(mode: TimerMode): string {
  switch (mode) {
    case 'focus':
      return 'Focus';
    case 'shortBreak':
      return 'Short Break';
    case 'longBreak':
      return 'Long Break';
  }
}

export function getModeDurationMs(mode: TimerMode, settings: Settings): number {
  const minutes =
    mode === 'focus'
      ? settings.focusMinutes
      : mode === 'shortBreak'
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes;
  return Math.max(1, Math.round(minutes)) * 60_000;
}

export function createInitialTimerState(
  settings: Settings = DEFAULT_SETTINGS,
  mode: TimerMode = 'focus',
  completedFocusInCycle = 0,
  label = ''
): TimerState {
  const durationMs = getModeDurationMs(mode, settings);
  return {
    mode,
    status: 'idle',
    startedAt: null,
    endAt: null,
    remainingMs: durationMs,
    durationMs,
    completedFocusInCycle,
    label,
  };
}

export function getRemainingMs(state: TimerState, now: number): number {
  if (state.status === 'running' && state.endAt !== null) {
    return Math.max(0, state.endAt - now);
  }
  return Math.max(0, state.remainingMs);
}

export function isExpired(state: TimerState, now: number): boolean {
  return state.status === 'running' && state.endAt !== null && now >= state.endAt;
}

export function startTimer(state: TimerState, now: number): TimerState {
  if (state.status === 'running') return state;
  const remainingMs = state.remainingMs > 0 ? state.remainingMs : state.durationMs;
  return {
    ...state,
    status: 'running',
    startedAt: state.startedAt ?? now,
    endAt: now + remainingMs,
    remainingMs,
  };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'running') return state;
  const remainingMs = getRemainingMs(state, now);
  return {
    ...state,
    status: 'paused',
    endAt: null,
    remainingMs,
  };
}

export function resetTimer(state: TimerState, settings: Settings): TimerState {
  const durationMs = getModeDurationMs(state.mode, settings);
  return {
    ...state,
    status: 'idle',
    startedAt: null,
    endAt: null,
    remainingMs: durationMs,
    durationMs,
  };
}

export function setTimerLabel(state: TimerState, label: string): TimerState {
  return { ...state, label };
}

export function switchTimerMode(
  state: TimerState,
  mode: TimerMode,
  settings: Settings
): TimerState {
  return createInitialTimerState(settings, mode, state.completedFocusInCycle, state.label);
}

export function getNextModeAfter(
  currentMode: TimerMode,
  completedFocusInCycle: number,
  settings: Settings
): { nextMode: TimerMode; nextCycleCount: number } {
  const interval = Math.max(1, Math.round(settings.longBreakInterval));
  if (currentMode === 'focus') {
    const nextCount = completedFocusInCycle + 1;
    if (nextCount >= interval) {
      return { nextMode: 'longBreak', nextCycleCount: 0 };
    }
    return { nextMode: 'shortBreak', nextCycleCount: nextCount };
  }
  return { nextMode: 'focus', nextCycleCount: completedFocusInCycle };
}

/**
 * Skip moves to the next session without counting the skipped session as completed.
 */
export function skipTimer(state: TimerState, settings: Settings): TimerState {
  const { nextMode, nextCycleCount } =
    state.mode === 'focus'
      ? {
          nextMode:
            state.completedFocusInCycle + 1 >= Math.max(1, Math.round(settings.longBreakInterval))
              ? ('longBreak' as TimerMode)
              : ('shortBreak' as TimerMode),
          nextCycleCount: state.completedFocusInCycle,
        }
      : { nextMode: 'focus' as TimerMode, nextCycleCount: state.completedFocusInCycle };

  return createInitialTimerState(settings, nextMode, nextCycleCount, state.label);
}

/**
 * Complete the active running session and advance to the next mode (idle).
 * Uses `endAt` as `completedAt` so overdue sessions record on their true finish time.
 */
export function completeTimer(
  state: TimerState,
  settings: Settings,
  now: number
): { nextState: TimerState; completed: CompletedSessionInfo } {
  const completedAt = state.endAt ?? now;
  const startedAt = state.startedAt ?? completedAt - state.durationMs;
  const completed: CompletedSessionInfo = {
    mode: state.mode,
    startedAt,
    completedAt,
    durationMs: state.durationMs,
    label: state.label.trim(),
  };
  const { nextMode, nextCycleCount } = getNextModeAfter(
    state.mode,
    state.completedFocusInCycle,
    settings
  );
  const nextState = createInitialTimerState(settings, nextMode, nextCycleCount, state.label);
  return { nextState, completed };
}

/**
 * Apply updated settings cleanly: idle timers adopt the new duration immediately.
 * Running/paused timers keep their current countdown uninterrupted.
 */
export function applySettingsToTimer(state: TimerState, settings: Settings): TimerState {
  if (state.status === 'idle') {
    const durationMs = getModeDurationMs(state.mode, settings);
    return {
      ...state,
      durationMs,
      remainingMs: durationMs,
    };
  }
  return state;
}

export function formatRemaining(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}
