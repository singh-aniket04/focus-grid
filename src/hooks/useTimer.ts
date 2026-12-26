import { useCallback, useEffect, useRef, useState } from 'react';
import type { CompletedSessionInfo, Settings, TimerMode, TimerState } from '../types';
import {
  applySettingsToTimer,
  completeTimer,
  createInitialTimerState,
  formatRemaining,
  getModeLabel,
  getRemainingMs,
  isExpired,
  pauseTimer,
  resetTimer,
  setTimerLabel,
  skipTimer,
  startTimer,
  switchTimerMode,
} from '../lib/timer';
import { playCompletionSound, unlockAudio } from '../lib/sound';
import { sendDesktopNotification } from '../lib/notifications';

interface UseTimerOptions {
  settings: Settings;
  onSessionComplete?: (session: CompletedSessionInfo) => void;
  onTimerStateChange?: (state: TimerState) => void;
  initialState?: TimerState | null;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.getAttribute('role') === 'textbox'
  );
}

export function useTimer({
  settings,
  onSessionComplete,
  onTimerStateChange,
  initialState,
}: UseTimerOptions) {
  const [state, setState] = useState<TimerState>(() =>
    initialState ?? createInitialTimerState(settings)
  );
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    getRemainingMs(initialState ?? createInitialTimerState(settings), Date.now())
  );
  const [notice, setNotice] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  const stateRef = useRef(state);
  const onCompleteRef = useRef(onSessionComplete);
  const onChangeRef = useRef(onTimerStateChange);

  settingsRef.current = settings;
  stateRef.current = state;
  onCompleteRef.current = onSessionComplete;
  onChangeRef.current = onTimerStateChange;

  const commitState = useCallback((next: TimerState) => {
    stateRef.current = next;
    setState(next);
    setRemainingMs(getRemainingMs(next, Date.now()));
    onChangeRef.current?.(next);
  }, []);

  const finishSession = useCallback(
    (current: TimerState, now: number) => {
      const { nextState: idleNext, completed } = completeTimer(current, settingsRef.current, now);
      const shouldAutoStart =
        idleNext.mode === 'focus'
          ? settingsRef.current.autoStartFocus
          : settingsRef.current.autoStartBreaks;
      const nextState = shouldAutoStart ? startTimer(idleNext, now) : idleNext;
      commitState(nextState);

      const isFocusDone = completed.mode === 'focus';
      const nextLabel = getModeLabel(nextState.mode);
      const message = isFocusDone
        ? `Focus complete${completed.label ? ` (${completed.label})` : ''}. ${shouldAutoStart ? `Starting ${nextLabel}.` : `Ready for ${nextLabel}.`}`
        : `${getModeLabel(completed.mode)} complete. ${shouldAutoStart ? 'Starting Focus.' : 'Ready to focus.'}`;

      setNotice(message);
      onCompleteRef.current?.(completed);

      if (settingsRef.current.soundEnabled) {
        playCompletionSound(isFocusDone, settingsRef.current.chimeVolume);
      }
      if (settingsRef.current.notificationsEnabled) {
        sendDesktopNotification(isFocusDone ? 'Focus complete' : 'Break over', message);
      }
    },
    [commitState]
  );

  // Apply duration edits when idle
  useEffect(() => {
    const next = applySettingsToTimer(stateRef.current, settings);
    if (next !== stateRef.current) {
      commitState(next);
    }
  }, [settings, commitState]);

  // Tick loop driven by a Web Worker and synced to `endAt` timestamp so
  // background tab throttling does not delay completion sound or notifications.
  useEffect(() => {
    if (state.status !== 'running' || state.endAt === null) {
      setRemainingMs(getRemainingMs(state, Date.now()));
      return;
    }

    const sync = (now = Date.now()) => {
      const current = stateRef.current;
      if (current.status !== 'running') return;
      if (isExpired(current, now)) {
        finishSession(current, now);
      } else {
        setRemainingMs(getRemainingMs(current, now));
      }
    };

    let worker: Worker | null = null;
    let fallbackInterval: number | null = null;

    if (typeof Worker !== 'undefined') {
      worker = new Worker(new URL('../workers/timerWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<{ type: 'tick' | 'done'; now: number }>) => {
        sync(event.data.now);
      };
      worker.postMessage({ type: 'start', endAt: state.endAt });
    } else {
      sync();
      fallbackInterval = window.setInterval(() => sync(), 250);
    }

    const onVisibilityOrFocus = () => sync();
    window.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);

    return () => {
      if (worker) {
        worker.postMessage({ type: 'stop' });
        worker.terminate();
      }
      if (fallbackInterval !== null) {
        window.clearInterval(fallbackInterval);
      }
      window.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
    };
  }, [state.status, state.endAt, finishSession]);

  // Update document title while running or paused when enabled
  useEffect(() => {
    if (!settings.showTitleCountdown || state.status === 'idle') {
      document.title = 'Focus Grid';
    } else {
      document.title = `${formatRemaining(remainingMs)} · ${getModeLabel(state.mode)} · Focus Grid`;
    }
  }, [settings.showTitleCountdown, state.status, state.mode, remainingMs]);

  const toggleStartPause = useCallback(() => {
    setNotice(null);
    const now = Date.now();
    const current = stateRef.current;
    if (current.status === 'running') {
      commitState(pauseTimer(current, now));
    } else {
      unlockAudio();
      commitState(startTimer(current, now));
    }
  }, [commitState]);

  const reset = useCallback(() => {
    setNotice(null);
    commitState(resetTimer(stateRef.current, settingsRef.current));
  }, [commitState]);

  const skip = useCallback(() => {
    setNotice(null);
    commitState(skipTimer(stateRef.current, settingsRef.current));
  }, [commitState]);

  const switchMode = useCallback(
    (mode: TimerMode) => {
      setNotice(null);
      commitState(switchTimerMode(stateRef.current, mode, settingsRef.current));
    },
    [commitState]
  );

  const updateLabel = useCallback(
    (label: string) => {
      commitState(setTimerLabel(stateRef.current, label));
    },
    [commitState]
  );

  // Keyboard shortcuts: Space = start/pause, R = reset, S = skip
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;
      if (document.querySelector('[role="dialog"]')) return;

      if (event.code === 'Space') {
        event.preventDefault();
        toggleStartPause();
      } else if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        reset();
      } else if (event.key.toLowerCase() === 's') {
        event.preventDefault();
        skip();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleStartPause, reset, skip]);

  return {
    state,
    remainingMs,
    notice,
    toggleStartPause,
    reset,
    skip,
    switchMode,
    updateLabel,
    clearNotice: () => setNotice(null),
  };
}
