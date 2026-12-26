import { describe, expect, it } from 'vitest';
import { clampVolume, formatBytes, getNextTrackIndex, stripAudioExtension } from '../lib/music';

describe('music helpers', () => {
  it('handles playlist looping and single-track looping accurately', () => {
    expect(getNextTrackIndex(0, 0, 'playlist', false)).toBe(-1);
    expect(getNextTrackIndex(0, 3, 'playlist', false)).toBe(1);
    expect(getNextTrackIndex(2, 3, 'playlist', false)).toBe(0);
    expect(getNextTrackIndex(1, 3, 'one', false)).toBe(1);
    // Manual skip still moves to the next track even when loop-one is enabled
    expect(getNextTrackIndex(1, 3, 'one', true)).toBe(2);
    expect(getNextTrackIndex(2, 3, 'one', true)).toBe(0);
  });

  it('strips common audio extensions and formats sizes cleanly', () => {
    expect(stripAudioExtension('Lofi Hip Hop Mix (1 Hour).mp3')).toBe('Lofi Hip Hop Mix (1 Hour)');
    expect(stripAudioExtension('rain.FLAC')).toBe('rain');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });

  it('clamps volume safely between 0 and 1', () => {
    expect(clampVolume(-0.2)).toBe(0);
    expect(clampVolume(1.5)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(0.5);
    expect(clampVolume(0.35)).toBe(0.35);
  });
});
