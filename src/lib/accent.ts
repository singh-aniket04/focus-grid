import type { BackgroundTheme } from '../types';

export interface AccentPalette {
  baseHex: string;
  accent: string;
  accentStrong: string;
  accentHover: string;
  accentSoft: string;
  accentBorder: string;
  accentFg: string;
  levels: [string, string, string, string, string];
}

export const DEFAULT_ACCENT_HEX = '#39d353';

export const DEFAULT_ACCENT_PALETTE: AccentPalette = {
  baseHex: DEFAULT_ACCENT_HEX,
  accent: '#39d353',
  accentStrong: '#26a641',
  accentHover: '#2ea043',
  accentSoft: 'rgba(57, 211, 83, 0.14)',
  accentBorder: 'rgba(57, 211, 83, 0.28)',
  accentFg: '#ffffff',
  levels: ['#1b2025', '#0e4429', '#006d32', '#26a641', '#39d353'],
};

const CANVAS_W = 48;
const CANVAS_H = 27;
const HUE_BINS = 24;

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) / 6;
  } else {
    h = ((rn - gn) / d + 4) / 6;
  }
  return [h * 360, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sc = Math.min(1, Math.max(0, s));
  const lc = Math.min(1, Math.max(0, l));

  if (sc === 0) {
    const v = Math.round(lc * 255);
    return [v, v, v];
  }

  const q = lc < 0.5 ? lc * (1 + sc) : lc + sc - lc * sc;
  const p = 2 * lc - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const int = Number.parseInt(match[1], 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(rgbA: [number, number, number], rgbB: [number, number, number]): number {
  const l1 = relativeLuminance(...rgbA);
  const l2 = relativeLuminance(...rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks the dominant colorful hue from raw RGBA canvas pixels.
 * Ignores transparent, near-black, near-white, and grey pixels.
 * Returns null if no usable color pixels remain.
 */
export function extractDominantAccentFromPixels(data: Uint8ClampedArray | number[]): string | null {
  const weights = new Float64Array(HUE_BINS);
  const sumSin = new Float64Array(HUE_BINS);
  const sumCos = new Float64Array(HUE_BINS);
  const sumS = new Float64Array(HUE_BINS);
  const sumL = new Float64Array(HUE_BINS);

  for (let i = 0; i + 3 < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;

    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    // Ignore near-black, near-white, and grey/desaturated pixels
    if (l < 0.12 || l > 0.88 || s < 0.18) continue;

    const weight = s * (1 - Math.abs(l - 0.5) * 1.25);
    if (weight <= 0) continue;

    const bin = Math.floor((h / 360) * HUE_BINS) % HUE_BINS;
    const rad = (h * Math.PI) / 180;
    weights[bin] += weight;
    sumSin[bin] += Math.sin(rad) * weight;
    sumCos[bin] += Math.cos(rad) * weight;
    sumS[bin] += s * weight;
    sumL[bin] += l * weight;
  }

  let bestBin = -1;
  let bestWeight = 0;
  for (let b = 0; b < HUE_BINS; b++) {
    if (weights[b] > bestWeight) {
      bestWeight = weights[b];
      bestBin = b;
    }
  }

  if (bestBin < 0 || bestWeight <= 0) return null;

  const avgHue = ((Math.atan2(sumSin[bestBin], sumCos[bestBin]) * 180) / Math.PI + 360) % 360;
  const avgS = sumS[bestBin] / bestWeight;
  const avgL = sumL[bestBin] / bestWeight;
  const [r, g, b] = hslToRgb(avgHue, avgS, avgL);
  return rgbToHex(r, g, b);
}

/**
 * Generates an accessible dark-theme accent palette and 5-level heatmap scale from a hex color.
 * Falls back to the original green palette when `hex` is null or invalid.
 */
export function buildAccentPalette(hex: string | null): AccentPalette {
  if (!hex) return DEFAULT_ACCENT_PALETTE;
  const rgb = hexToRgb(hex);
  if (!rgb) return DEFAULT_ACCENT_PALETTE;

  const [h, sRaw] = rgbToHsl(...rgb);
  if (sRaw < 0.15) return DEFAULT_ACCENT_PALETTE;

  const s = Math.min(0.84, Math.max(0.54, sRaw));

  // Ensure bright text accent reaches >= 4.5:1 contrast on dark card surface (#181818)
  const cardBg: [number, number, number] = [24, 24, 24];
  let accentL = 0.58;
  let accentRgb = hslToRgb(h, s, accentL);
  while (contrastRatio(accentRgb, cardBg) < 4.5 && accentL < 0.82) {
    accentL += 0.02;
    accentRgb = hslToRgb(h, s, accentL);
  }

  const level1 = rgbToHex(...hslToRgb(h, s * 0.72, 0.22));
  const level2 = rgbToHex(...hslToRgb(h, s * 0.86, 0.34));
  const strongRgb = hslToRgb(h, s * 0.94, 0.43);
  const accentStrong = rgbToHex(...strongRgb);
  const accentHover = rgbToHex(...hslToRgb(h, s, 0.49));
  const accent = rgbToHex(...accentRgb);

  const whiteContrast = contrastRatio(strongRgb, [255, 255, 255]);
  const darkContrast = contrastRatio(strongRgb, [18, 18, 18]);
  const accentFg = whiteContrast >= darkContrast ? '#ffffff' : '#121212';

  return {
    baseHex: hex,
    accent,
    accentStrong,
    accentHover,
    accentSoft: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.15)`,
    accentBorder: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.32)`,
    accentFg,
    levels: ['#1b2025', level1, level2, accentStrong, accent],
  };
}

/**
 * Applies an accent palette to document root CSS variables, or clears overrides to default green.
 */
export function applyAccentPalette(palette: AccentPalette | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  const props = [
    '--accent',
    '--accent-strong',
    '--accent-hover',
    '--accent-soft',
    '--accent-border',
    '--accent-fg',
    '--green-0',
    '--green-1',
    '--green-2',
    '--green-3',
    '--green-4',
  ];

  if (!palette) {
    for (const p of props) root.removeProperty(p);
    return;
  }

  root.setProperty('--accent', palette.accent);
  root.setProperty('--accent-strong', palette.accentStrong);
  root.setProperty('--accent-hover', palette.accentHover);
  root.setProperty('--accent-soft', palette.accentSoft);
  root.setProperty('--accent-border', palette.accentBorder);
  root.setProperty('--accent-fg', palette.accentFg);
  palette.levels.forEach((color, idx) => {
    root.setProperty(`--green-${idx}`, color);
  });
}

function getBuiltInSampleSvg(theme: BackgroundTheme): string | null {
  switch (theme) {
    case 'crimson-moon':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
        <rect width="160" height="90" fill="#180e12"/>
        <circle cx="115" cy="24" r="18" fill="#d9383a"/>
        <path d="M0 70 L160 65 L160 90 L0 90Z" fill="#120d10"/>
      </svg>`;
    case 'grey-fog':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
        <rect width="160" height="90" fill="#23292e"/>
        <rect x="0" y="30" width="160" height="60" fill="#1a1f24"/>
      </svg>`;
    case 'spring-autumn-river':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
        <rect width="80" height="90" fill="#1f6e50"/>
        <rect x="80" y="0" width="80" height="90" fill="#9e5228"/>
        <rect x="0" y="62" width="160" height="28" fill="#213b39"/>
      </svg>`;
    default:
      return null;
  }
}

async function sampleImageSource(src: string): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return DEFAULT_ACCENT_HEX;
  }
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = CANVAS_W;
        canvas.height = CANVAS_H;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(DEFAULT_ACCENT_HEX);
          return;
        }
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        const pixels = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
        resolve(extractDominantAccentFromPixels(pixels) ?? DEFAULT_ACCENT_HEX);
      } catch {
        resolve(DEFAULT_ACCENT_HEX);
      }
    };
    img.onerror = () => resolve(DEFAULT_ACCENT_HEX);
    img.src = src;
  });
}

export async function extractAccentFromBlob(blob: Blob): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    return await sampleImageSource(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractAccentFromTheme(theme: BackgroundTheme): Promise<string> {
  const svg = getBuiltInSampleSvg(theme);
  if (!svg) return DEFAULT_ACCENT_HEX;
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return sampleImageSource(dataUrl);
}

export function getWallpaperAccentKey(
  theme: BackgroundTheme,
  wallpaperMeta: { updatedAt: number; size: number } | null
): string {
  if (theme === 'custom' && wallpaperMeta) {
    return `custom:${wallpaperMeta.updatedAt}:${wallpaperMeta.size}`;
  }
  return `theme:${theme}`;
}
