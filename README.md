# Focus Grid

A private, offline-first Pomodoro timer with a GitHub-style 53-week focus heatmap. No backend, accounts, analytics, ads, CDNs, or external fonts.

## Progress

- [x] **Part 1:** Scaffold + Timer (Web Worker tick + end-timestamp countdown, editable durations, labels, shortcuts, Web Audio chime, desktop notifications, fixed port `5173`, unit tests)
- [x] **Part 2:** Local storage (Dexie/IndexedDB persistence, timer restore + overdue completion on reopen, local dates, streak logic, JSON backup export/import with validation & duplicate-skipping merge, unit tests)
- [x] **Part 3:** Restyled UI, stats & 53-week GitHub-style heatmap (circular timer ring, `S` skip shortcut, 4 stat cards, year dropdown, month/weekday labels, tooltip, Less–More legend, footer shortcuts)
- [x] **Part 4:** Offline PWA (manifest, local SVG/PNG icons, Workbox precaching service worker, `"Offline Ready"` badge)

## Run Locally

Requires Node.js 20+.

```bash
npm install
npm run dev      # Dev server at http://localhost:5173 (strictPort)
npm test         # Run unit tests (timer, dates, streaks, backup validation)
npm run build    # Type-check + production build with service worker
npm run preview  # Serve production build at http://localhost:5173 (strictPort)
```

Both `dev` and `preview` use fixed port `5173` with `strictPort: true` so your IndexedDB data always stays on one origin (`http://localhost:5173`).

## Install as a PWA

1. Build and serve the production app (`npm run build` then `npm run preview`).
2. Open `http://localhost:5173` in Chrome, Edge, or Safari.
3. Once assets finish caching, the **Offline Ready** badge appears next to the title.
4. Click the browser's **Install** icon in the address bar (or **Share → Add to Home Screen** on iOS / **Menu → Install app** on Android).
5. The installed app works fully offline — timer, Web Worker ticks, sound chime, IndexedDB history, stats, and heatmap all run locally.

> Note: Service workers run on the production build (`npm run preview` or static hosting over HTTPS/`localhost`), not during `npm run dev`.

## Keyboard Shortcuts

- `Space` — Start / Pause
- `R` — Reset current session
- `S` — Skip to next session

## Backup & Restore

All sessions and settings live in your browser's IndexedDB (`focus-grid-db`). No data leaves your device.

- **Export:** Click **Export** in the header to download a versioned JSON backup (`focus-grid-backup-YYYY-MM-DD.json`) containing your settings and completed focus sessions.
- **Import:** Click **Import**, pick a backup JSON file, review the validation and preview counts, and choose:
  - **Merge** — adds only new sessions and skips any existing session ID (importing the same file twice creates no duplicates).
  - **Replace All** — requires explicit confirmation before overwriting all local sessions and settings.
- Invalid files are rejected with clear validation errors and never modify your data.
