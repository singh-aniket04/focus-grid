# Focus Grid

A private, offline-first Pomodoro timer with a GitHub-style 53-week focus heatmap. No backend, accounts, analytics, ads, CDNs, or external fonts.

## Progress

- [x] **Part 1:** Scaffold + Timer (Web Worker tick + end-timestamp countdown, editable durations, labels, shortcuts, Web Audio chime, desktop notifications, fixed port `5173`, unit tests)
- [x] **Part 2:** Local storage (Dexie/IndexedDB persistence, timer restore + overdue completion on reopen, local dates, streak logic, JSON backup export/import with validation & duplicate-skipping merge, unit tests)
- [x] **Part 3:** Restyled UI, stats & 53-week GitHub-style heatmap (circular timer ring, `S` skip shortcut, 4 stat cards, year dropdown, month/weekday labels, tooltip, Less–More legend, footer shortcuts)
- [ ] **Part 4:** Offline PWA (manifest, icons, service worker)

## Commands

```bash
npm install
npm run dev      # http://localhost:5173 (strictPort)
npm test
npm run build
npm run preview  # http://localhost:5173 (strictPort)
```

## Keyboard Shortcuts

- `Space` — Start / Pause
- `R` — Reset current session
- `S` — Skip to next session

## Backup & Restore

- Click **Export** in the header to download a versioned JSON backup (`settings` + completed focus `sessions`).
- Click **Import** to validate a backup file and preview changes before choosing:
  - **Merge** — adds only new sessions and skips any existing ID (importing twice creates no duplicates).
  - **Replace All** — requires explicit confirmation before overwriting local data.
