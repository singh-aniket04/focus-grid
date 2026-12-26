export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

export type TimerStatus = 'idle' | 'running' | 'paused';

export interface Settings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
}

export interface TimerState {
  mode: TimerMode;
  status: TimerStatus;
  /** Epoch ms when the active session started (used to record completed focus duration). */
  startedAt: number | null;
  /** Epoch ms when the running timer will finish (null when idle or paused). */
  endAt: number | null;
  /** Remaining duration in ms when idle or paused. */
  remainingMs: number;
  /** Total duration in ms for the current session. */
  durationMs: number;
  /** Completed focus sessions since the last long break cycle reset. */
  completedFocusInCycle: number;
  /** Optional label for the current session (e.g. Maths, Coding). */
  label: string;
}

export interface CompletedSessionInfo {
  mode: TimerMode;
  startedAt: number;
  completedAt: number;
  durationMs: number;
  label: string;
}
