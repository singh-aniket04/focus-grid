import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  applySettingsToTimer,
  completeTimer,
  createInitialTimerState,
  formatRemaining,
  getRemainingMs,
  isExpired,
  pauseTimer,
  resetTimer,
  skipTimer,
  startTimer,
  switchTimerMode,
} from '../lib/timer';

const MIN = 60_000;

describe('timer logic', () => {
  it('initializes with default focus duration', () => {
    const state = createInitialTimerState(DEFAULT_SETTINGS);
    expect(state.mode).toBe('focus');
    expect(state.status).toBe('idle');
    expect(state.durationMs).toBe(25 * MIN);
    expect(state.remainingMs).toBe(25 * MIN);
    expect(state.endAt).toBeNull();
  });

  it('computes remaining time from endAt while running', () => {
    const start = 1_000_000;
    const initial = createInitialTimerState(DEFAULT_SETTINGS);
    const running = startTimer(initial, start);

    expect(running.status).toBe('running');
    expect(running.startedAt).toBe(start);
    expect(running.endAt).toBe(start + 25 * MIN);

    // Simulate background tab delay of 12 minutes 30 seconds
    const later = start + 12 * MIN + 30_000;
    expect(getRemainingMs(running, later)).toBe(12 * MIN + 30_000);
    expect(isExpired(running, later)).toBe(false);

    // Past end time clamps to zero and marks expired
    expect(getRemainingMs(running, start + 26 * MIN)).toBe(0);
    expect(isExpired(running, start + 26 * MIN)).toBe(true);
  });

  it('pauses and resumes accurately without drifting', () => {
    const start = 2_000_000;
    const running = startTimer(createInitialTimerState(DEFAULT_SETTINGS), start);
    const paused = pauseTimer(running, start + 5 * MIN);

    expect(paused.status).toBe('paused');
    expect(paused.endAt).toBeNull();
    expect(paused.remainingMs).toBe(20 * MIN);

    const resumed = startTimer(paused, start + 15 * MIN);
    expect(resumed.status).toBe('running');
    expect(resumed.startedAt).toBe(start);
    expect(resumed.endAt).toBe(start + 35 * MIN);
  });

  it('cycles through 4 focus sessions before a long break', () => {
    let state = createInitialTimerState(DEFAULT_SETTINGS);
    const now = 10_000_000;

    for (let i = 1; i <= 3; i++) {
      const running = startTimer(state, now);
      const { nextState, completed } = completeTimer(running, DEFAULT_SETTINGS, now + 25 * MIN);
      expect(completed.mode).toBe('focus');
      expect(nextState.mode).toBe('shortBreak');
      expect(nextState.completedFocusInCycle).toBe(i);

      const breakDone = completeTimer(startTimer(nextState, now), DEFAULT_SETTINGS, now + 5 * MIN);
      expect(breakDone.completed.mode).toBe('shortBreak');
      state = breakDone.nextState;
      expect(state.mode).toBe('focus');
    }

    // 4th completed focus transitions to long break and resets cycle counter
    const fourth = completeTimer(startTimer(state, now), DEFAULT_SETTINGS, now + 25 * MIN);
    expect(fourth.nextState.mode).toBe('longBreak');
    expect(fourth.nextState.completedFocusInCycle).toBe(0);
  });

  it('records overdue completion using endAt timestamp', () => {
    const start = 5_000_000;
    const running = startTimer({ ...createInitialTimerState(DEFAULT_SETTINGS), label: ' Coding ' }, start);
    const reopenTime = start + 120 * MIN;
    const { completed } = completeTimer(running, DEFAULT_SETTINGS, reopenTime);

    expect(completed.completedAt).toBe(start + 25 * MIN);
    expect(completed.startedAt).toBe(start);
    expect(completed.label).toBe('Coding');
  });

  it('skipping does not increment completed focus cycle count', () => {
    const running = startTimer(createInitialTimerState(DEFAULT_SETTINGS), 1_000);
    const skipped = skipTimer(running, DEFAULT_SETTINGS);

    expect(skipped.mode).toBe('shortBreak');
    expect(skipped.status).toBe('idle');
    expect(skipped.completedFocusInCycle).toBe(0);

    // Skipping on 4th focus still previews longBreak without counting it
    const almostLong = createInitialTimerState(DEFAULT_SETTINGS, 'focus', 3);
    const skippedToLong = skipTimer(almostLong, DEFAULT_SETTINGS);
    expect(skippedToLong.mode).toBe('longBreak');
    expect(skippedToLong.completedFocusInCycle).toBe(3);
  });

  it('resets, switches mode, and applies settings cleanly when idle', () => {
    const running = startTimer(createInitialTimerState(DEFAULT_SETTINGS), 1_000);
    const reset = resetTimer(running, DEFAULT_SETTINGS);
    expect(reset.status).toBe('idle');
    expect(reset.remainingMs).toBe(25 * MIN);

    const custom = { ...DEFAULT_SETTINGS, focusMinutes: 50, shortBreakMinutes: 10 };
    expect(applySettingsToTimer(reset, custom).durationMs).toBe(50 * MIN);
    expect(applySettingsToTimer(running, custom).durationMs).toBe(25 * MIN);

    const switched = switchTimerMode(reset, 'shortBreak', custom);
    expect(switched.mode).toBe('shortBreak');
    expect(switched.durationMs).toBe(10 * MIN);
  });

  it('formats remaining milliseconds cleanly', () => {
    expect(formatRemaining(0)).toBe('00:00');
    expect(formatRemaining(1_001)).toBe('00:02');
    expect(formatRemaining(25 * MIN)).toBe('25:00');
    expect(formatRemaining(65 * MIN)).toBe('1:05:00');
  });
});
