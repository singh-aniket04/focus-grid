# Focus Grid

A private, offline-first Pomodoro timer with a GitHub-style 53-week focus heatmap. No backend, accounts, analytics, ads, CDNs, or external fonts — everything stays in your browser.

## Features

- **Timer:** Editable focus, short break, and long break durations (long break after 4 sessions by default). Runs off an end timestamp inside a Web Worker so background tabs stay accurate and end sounds/notifications fire on time. Restores running/paused timers across refreshes and reopens.
- **Session options:** Optional labels with local suggestions, auto-start breaks and focus, countdown in tab title, completion chime with volume control and test button, and desktop notifications.
- **Focus music:** Add local MP3/audio files stored as Blobs in IndexedDB. Plays during running focus sessions, pauses on pause and breaks with smooth fade-in/out, and supports single-track or playlist looping.
- **Progress & heatmap:** 53-week scaling GitHub-style heatmap (with year dropdown, aligned month/weekday labels, tooltips, and legend), current/best streak, weekly focus time, and total sessions — all calculated using your local date and counting completed focus sessions only.
- **Themes & widgets:** Four built-in CSS/SVG backgrounds (**Dark**, **Crimson Moon**, **Grey Fog**, **Spring & Autumn River**), custom wallpaper upload with dim/blur sliders, optional **Match accent to wallpaper** color extraction, and toggleable Goal Ring, 7-Day Chart, and editable Quotes widgets.
- **Offline PWA:** Installable as a standalone app with precached assets and an **Offline Ready** indicator.

## Run Locally

Requires Node.js 20+.

```bash
npm install
npm run dev      # Dev server at http://localhost:5173 (strictPort)
npm test         # Run unit tests
npm run build    # Type-check + production build with service worker
npm run preview  # Serve production build at http://localhost:5173 (strictPort)
```

Both `dev` and `preview` use fixed port `5173` (`strictPort: true`) so your IndexedDB data stays on one origin (`http://localhost:5173`).

## Install as a PWA

1. Run `npm run build` followed by `npm run preview`.
2. Open `http://localhost:5173` in Chrome, Edge, or Safari.
3. Wait for the **Offline Ready** badge next to the title.
4. Use your browser's **Install** icon in the address bar (or **Share → Add to Home Screen** on iOS / **Menu → Install app** on Android).

> Service workers run on the production build (`npm run preview` or static HTTPS hosting), not during `npm run dev`.

## Keyboard Shortcuts

- `Space` — Start / Pause
- `R` — Reset current session
- `S` — Skip to next session
- `M` — Play / Pause focus music

## Data & Backups

All data lives locally in your browser's IndexedDB (`focus-grid-db`).

- **Auto backup (File System Access API):** Choose a folder in **Settings → Backup**. After each completed focus session, settings edit, or quote edit, Focus Grid writes `focus-grid-backup-latest.json` plus one dated copy per day (keeps the last 7 days) and refuses to overwrite a good backup with empty data. If folder permission expires, click **Reconnect backup**.
- **Manual Export:** Downloads a versioned JSON backup containing your sessions, quotes, and settings (music and wallpapers are excluded). When auto backup isn't supported by your browser, a weekly export reminder is shown.
- **Import:** Validates the file first and previews changes before letting you **Merge** (skips existing session IDs to avoid duplicates) or **Replace All** (requires confirmation; preserves music, wallpapers, and backup folder settings).
