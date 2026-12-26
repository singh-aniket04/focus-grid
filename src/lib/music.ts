import type { MusicLoopMode } from '../types';

export function stripAudioExtension(filename: string): string {
  return filename.replace(/\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i, '').trim() || filename;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

export function getNextTrackIndex(
  currentIndex: number,
  totalTracks: number,
  loopMode: MusicLoopMode,
  manualSkip: boolean
): number {
  if (totalTracks <= 0) return -1;
  if (!manualSkip && loopMode === 'one') {
    return currentIndex >= 0 && currentIndex < totalTracks ? currentIndex : 0;
  }
  if (currentIndex < 0) return 0;
  return (currentIndex + 1) % totalTracks;
}
