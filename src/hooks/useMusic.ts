import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicLoopMode, MusicTrackMeta, TimerMode, TimerStatus } from '../types';
import {
  addMusicFiles,
  getMusicTrack,
  listMusicTracks,
  removeMusicTrack,
} from '../db/database';
import { clampVolume, getNextTrackIndex } from '../lib/music';

interface UseMusicOptions {
  timerMode: TimerMode;
  timerStatus: TimerStatus;
  volume: number;
  loopMode: MusicLoopMode;
  onVolumeChange: (volume: number) => void;
  onLoopModeChange: (mode: MusicLoopMode) => void;
}

const FADE_MS = 420;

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

export function useMusic({
  timerMode,
  timerStatus,
  volume,
  loopMode,
  onVolumeChange,
  onLoopModeChange,
}: UseMusicOptions) {
  const [tracks, setTracks] = useState<MusicTrackMeta[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedTrackIdRef = useRef<string | null>(null);
  const fadeFrameRef = useRef<number | null>(null);
  const userPausedRef = useRef(false);
  const prevShouldPlayRef = useRef(false);

  const tracksRef = useRef(tracks);
  const currentTrackIdRef = useRef(currentTrackId);
  const volumeRef = useRef(clampVolume(volume));
  const loopModeRef = useRef(loopMode);
  const isPlayingRef = useRef(isPlaying);

  tracksRef.current = tracks;
  currentTrackIdRef.current = currentTrackId;
  volumeRef.current = clampVolume(volume);
  loopModeRef.current = loopMode;
  isPlayingRef.current = isPlaying;

  const cancelFade = useCallback(() => {
    if (fadeFrameRef.current !== null) {
      cancelAnimationFrame(fadeFrameRef.current);
      fadeFrameRef.current = null;
    }
  }, []);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    loadedTrackIdRef.current = null;
  }, []);

  const ensureAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const fadeVolume = useCallback(
    (target: number, durationMs: number, onDone?: () => void) => {
      const audio = audioRef.current;
      if (!audio) {
        onDone?.();
        return;
      }
      cancelFade();
      const startVol = audio.volume;
      const clampedTarget = clampVolume(target);
      if (Math.abs(clampedTarget - startVol) < 0.005 || durationMs <= 0) {
        audio.volume = clampedTarget;
        onDone?.();
        return;
      }
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        audio.volume = clampVolume(startVol + (clampedTarget - startVol) * eased);
        if (t < 1) {
          fadeFrameRef.current = requestAnimationFrame(step);
        } else {
          fadeFrameRef.current = null;
          onDone?.();
        }
      };
      fadeFrameRef.current = requestAnimationFrame(step);
    },
    [cancelFade]
  );

  const loadTrack = useCallback(
    async (trackId: string): Promise<boolean> => {
      if (loadedTrackIdRef.current === trackId && objectUrlRef.current) {
        return true;
      }
      const record = await getMusicTrack(trackId);
      if (!record) return false;

      const audio = ensureAudio();
      revokeObjectUrl();
      const url = URL.createObjectURL(record.blob);
      objectUrlRef.current = url;
      loadedTrackIdRef.current = trackId;
      audio.src = url;
      audio.load();
      setCurrentTrackId(trackId);
      return true;
    },
    [ensureAudio, revokeObjectUrl]
  );

  const playTrackById = useCallback(
    async (trackId: string) => {
      const ok = await loadTrack(trackId);
      if (!ok) return;
      const audio = ensureAudio();
      cancelFade();
      audio.volume = 0;
      try {
        await audio.play();
        setIsPlaying(true);
        setAutoplayBlocked(false);
        fadeVolume(volumeRef.current, FADE_MS);
      } catch {
        setIsPlaying(false);
        setAutoplayBlocked(true);
      }
    },
    [cancelFade, ensureAudio, fadeVolume, loadTrack]
  );

  const pauseWithFade = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audio.paused) {
      setIsPlaying(false);
      return;
    }
    fadeVolume(0, FADE_MS, () => {
      audio.pause();
      setIsPlaying(false);
    });
  }, [fadeVolume]);

  const advanceTrack = useCallback(
    (manualSkip: boolean) => {
      const list = tracksRef.current;
      if (list.length === 0) return;
      const currentIdx = list.findIndex((t) => t.id === currentTrackIdRef.current);
      const nextIdx = getNextTrackIndex(currentIdx, list.length, loopModeRef.current, manualSkip);
      if (nextIdx < 0) return;
      const nextTrack = list[nextIdx];

      if (!manualSkip && loopModeRef.current === 'one' && loadedTrackIdRef.current === nextTrack.id) {
        const audio = ensureAudio();
        audio.currentTime = 0;
        void audio.play().catch(() => setAutoplayBlocked(true));
        return;
      }

      if (manualSkip && !isPlayingRef.current) {
        setCurrentTrackId(nextTrack.id);
        void loadTrack(nextTrack.id);
        return;
      }
      void playTrackById(nextTrack.id);
    },
    [ensureAudio, loadTrack, playTrackById]
  );

  // Load saved track metadata on mount and clean up audio resources on unmount
  useEffect(() => {
    let cancelled = false;
    void listMusicTracks().then((list) => {
      if (cancelled) return;
      setTracks(list);
      if (list.length > 0) {
        setCurrentTrackId(list[0].id);
      }
    });

    const audio = ensureAudio();
    const onEnded = () => advanceTrack(false);
    audio.addEventListener('ended', onEnded);

    return () => {
      cancelled = true;
      audio.removeEventListener('ended', onEnded);
      cancelFade();
      audio.pause();
      audio.removeAttribute('src');
      revokeObjectUrl();
    };
  }, [advanceTrack, cancelFade, ensureAudio, revokeObjectUrl]);

  // Apply live volume slider changes smoothly when not fading out
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isPlaying || fadeFrameRef.current !== null) return;
    audio.volume = clampVolume(volume);
  }, [volume, isPlaying]);

  // Sync playback to running focus sessions: play on focus start/resume, pause on pause/breaks
  useEffect(() => {
    const shouldPlay = timerMode === 'focus' && timerStatus === 'running';
    const wasShouldPlay = prevShouldPlayRef.current;
    prevShouldPlayRef.current = shouldPlay;

    if (shouldPlay && !wasShouldPlay) {
      userPausedRef.current = false;
      if (tracksRef.current.length > 0) {
        const targetId = currentTrackIdRef.current ?? tracksRef.current[0].id;
        void playTrackById(targetId);
      }
    } else if (!shouldPlay && wasShouldPlay) {
      setAutoplayBlocked(false);
      pauseWithFade();
    }
  }, [timerMode, timerStatus, pauseWithFade, playTrackById]);

  const togglePlayPause = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    if (isPlayingRef.current) {
      userPausedRef.current = true;
      setAutoplayBlocked(false);
      pauseWithFade();
    } else {
      userPausedRef.current = false;
      const targetId = currentTrackIdRef.current ?? list[0].id;
      void playTrackById(targetId);
    }
  }, [pauseWithFade, playTrackById]);

  const resumeAfterBlock = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    userPausedRef.current = false;
    setAutoplayBlocked(false);
    const targetId = currentTrackIdRef.current ?? list[0].id;
    void playTrackById(targetId);
  }, [playTrackById]);

  const nextTrack = useCallback(() => {
    advanceTrack(true);
  }, [advanceTrack]);

  const handleAddFiles = useCallback(async (files: FileList | File[]) => {
    const added = await addMusicFiles(files);
    if (added.length === 0) return;
    setTracks((prev) => {
      const next = [...prev, ...added];
      if (!currentTrackIdRef.current && next.length > 0) {
        setCurrentTrackId(next[0].id);
      }
      return next;
    });
  }, []);

  const handleRemoveTrack = useCallback(
    async (id: string) => {
      await removeMusicTrack(id);
      setTracks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (currentTrackIdRef.current === id) {
          cancelFade();
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.removeAttribute('src');
          }
          revokeObjectUrl();
          setIsPlaying(false);
          setAutoplayBlocked(false);
          setCurrentTrackId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [cancelFade, revokeObjectUrl]
  );

  const toggleLoopMode = useCallback(() => {
    onLoopModeChange(loopModeRef.current === 'one' ? 'playlist' : 'one');
  }, [onLoopModeChange]);

  // Keyboard shortcut: M toggles music
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause]);

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? null;

  return {
    tracks,
    currentTrack,
    isPlaying,
    autoplayBlocked,
    volume,
    loopMode,
    togglePlayPause,
    resumeAfterBlock,
    nextTrack,
    setVolume: (v: number) => onVolumeChange(clampVolume(v)),
    setLoopMode: onLoopModeChange,
    toggleLoopMode,
    addFiles: handleAddFiles,
    removeTrack: handleRemoveTrack,
  };
}
