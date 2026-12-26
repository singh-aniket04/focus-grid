import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ACCENT_PALETTE,
  buildAccentPalette,
  contrastRatio,
  extractDominantAccentFromPixels,
  getWallpaperAccentKey,
  hexToRgb,
} from '../lib/accent';

function makePixels(rgbaList: [number, number, number, number][]): Uint8ClampedArray {
  const arr = new Uint8ClampedArray(rgbaList.length * 4);
  rgbaList.forEach((px, idx) => {
    arr[idx * 4] = px[0];
    arr[idx * 4 + 1] = px[1];
    arr[idx * 4 + 2] = px[2];
    arr[idx * 4 + 3] = px[3];
  });
  return arr;
}

describe('wallpaper accent extraction & palette', () => {
  it('ignores near-black, near-white, grey, and transparent pixels', () => {
    const neutralOnly = makePixels([
      [10, 10, 10, 255], // near black
      [250, 250, 250, 255], // near white
      [128, 128, 128, 255], // grey
      [220, 40, 40, 0], // transparent red
    ]);
    expect(extractDominantAccentFromPixels(neutralOnly)).toBeNull();
    expect(buildAccentPalette(null)).toEqual(DEFAULT_ACCENT_PALETTE);
  });

  it('picks the dominant colorful hue from mixed pixels', () => {
    const pixels = makePixels([
      [15, 15, 15, 255],
      [120, 120, 120, 255],
      [215, 50, 55, 255],
      [210, 48, 52, 255],
      [220, 55, 60, 255],
      [40, 120, 200, 255],
    ]);
    const hex = extractDominantAccentFromPixels(pixels);
    expect(hex).not.toBeNull();
    const rgb = hexToRgb(hex!);
    expect(rgb).not.toBeNull();
    // Red channel should clearly dominate
    expect(rgb![0]).toBeGreaterThan(rgb![1]);
    expect(rgb![0]).toBeGreaterThan(rgb![2]);
  });

  it('adjusts palette lightness so accent stays readable on dark surfaces', () => {
    const darkBlue = '#102566';
    const palette = buildAccentPalette(darkBlue);
    const accentRgb = hexToRgb(palette.accent)!;
    const cardBg: [number, number, number] = [24, 24, 24];

    expect(contrastRatio(accentRgb, cardBg)).toBeGreaterThanOrEqual(4.5);
    expect(palette.levels).toHaveLength(5);
    expect(palette.levels[0]).toBe('#1b2025');
    expect(palette.levels[4]).toBe(palette.accent);
  });

  it('generates distinct cache keys for built-in and uploaded wallpapers', () => {
    expect(getWallpaperAccentKey('crimson-moon', null)).toBe('theme:crimson-moon');
    expect(getWallpaperAccentKey('custom', { updatedAt: 100, size: 2048 })).toBe('custom:100:2048');
    expect(getWallpaperAccentKey('custom', { updatedAt: 101, size: 2048 })).toBe('custom:101:2048');
  });
});
