import { memo } from 'react';
import type { BackgroundTheme } from '../types';

interface BackgroundLayerProps {
  theme: BackgroundTheme;
  wallpaperUrl: string | null;
  dim: number;
  blur: number;
}

export const BackgroundLayer = memo(function BackgroundLayer({
  theme,
  wallpaperUrl,
  dim,
  blur,
}: BackgroundLayerProps) {
  const showCustom = theme === 'custom' && wallpaperUrl !== null;

  return (
    <div className={`bg-layer theme-${theme}`} aria-hidden="true">
      {showCustom && (
        <div
          className="bg-wallpaper"
          style={{
            backgroundImage: `url("${wallpaperUrl}")`,
            filter: blur > 0 ? `blur(${blur}px)` : undefined,
            transform: blur > 0 ? 'scale(1.06)' : undefined,
          }}
        />
      )}

      {theme === 'crimson-moon' && (
        <svg className="bg-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
          <defs>
            <radialGradient id="crimson-halo" cx="72%" cy="24%" r="36%">
              <stop offset="0%" stopColor="#d9383a" stopOpacity="0.48" />
              <stop offset="35%" stopColor="#7a1a22" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#120c10" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="crimson-disc" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ff6b63" stopOpacity="0.92" />
              <stop offset="68%" stopColor="#c92a34" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#871923" stopOpacity="0.8" />
            </radialGradient>
          </defs>
          <rect width="1600" height="900" fill="url(#crimson-halo)" />
          <circle cx="1152" cy="212" r="96" fill="url(#crimson-disc)" />
          <path
            d="M0 710 Q210 610 430 675 T890 620 T1320 655 T1600 605 L1600 900 L0 900 Z"
            fill="#1a1216"
            opacity="0.72"
          />
          <path
            d="M0 780 Q280 695 570 755 T1140 705 T1600 745 L1600 900 L0 900 Z"
            fill="#120d10"
            opacity="0.88"
          />
          <path
            d="M0 835 Q360 790 740 828 T1600 795 L1600 900 L0 900 Z"
            fill="#0d0a0c"
          />
        </svg>
      )}

      {theme === 'grey-fog' && (
        <svg className="bg-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="fog-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1b2024" />
              <stop offset="55%" stopColor="#252b30" />
              <stop offset="100%" stopColor="#14171a" />
            </linearGradient>
            <radialGradient id="fog-band-1" cx="28%" cy="40%" r="48%">
              <stop offset="0%" stopColor="#9aa5ae" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#1a1e22" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="fog-band-2" cx="76%" cy="58%" r="46%">
              <stop offset="0%" stopColor="#7c8790" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#1a1e22" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1600" height="900" fill="url(#fog-sky)" />
          <rect width="1600" height="900" fill="url(#fog-band-1)" />
          <rect width="1600" height="900" fill="url(#fog-band-2)" />
          <path
            d="M0 640 Q260 560 540 620 T1090 580 T1600 620 L1600 900 L0 900 Z"
            fill="#1f2529"
            opacity="0.5"
          />
          <path
            d="M0 725 Q320 675 680 715 T1360 680 T1600 710 L1600 900 L0 900 Z"
            fill="#171c20"
            opacity="0.72"
          />
        </svg>
      )}

      {theme === 'spring-autumn-river' && (
        <svg className="bg-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
          <defs>
            <radialGradient id="spring-glow" cx="18%" cy="32%" r="45%">
              <stop offset="0%" stopColor="#2e9e6d" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#121212" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="autumn-glow" cx="84%" cy="30%" r="45%">
              <stop offset="0%" stopColor="#c76d34" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#121212" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="river-sheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1d4d3e" stopOpacity="0.5" />
              <stop offset="50%" stopColor="#283d3b" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#5a3420" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <rect width="1600" height="900" fill="url(#spring-glow)" />
          <rect width="1600" height="900" fill="url(#autumn-glow)" />
          <path
            d="M0 570 Q310 510 640 595 L0 680 Z"
            fill="#14211c"
            opacity="0.78"
          />
          <path
            d="M1600 545 Q1280 515 950 605 L1600 685 Z"
            fill="#241812"
            opacity="0.75"
          />
          <path
            d="M0 680 Q440 620 800 695 T1600 660 L1600 900 L0 900 Z"
            fill="url(#river-sheen)"
          />
          <path
            d="M0 780 Q410 740 820 790 T1600 760 L1600 900 L0 900 Z"
            fill="#0f1514"
            opacity="0.82"
          />
        </svg>
      )}

      {(showCustom || theme !== 'dark') && (
        <div
          className="bg-dim"
          style={{
            opacity: showCustom ? Math.min(0.95, Math.max(0, dim)) : 0.16,
          }}
        />
      )}
    </div>
  );
});
