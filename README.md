# Focus Grid

A private, offline-first Pomodoro timer with a GitHub-style 53-week focus heatmap. No backend, accounts, analytics, ads, CDNs, or external fonts.

## Progress

- [x] **Part 1:** Scaffold + Timer (Web Worker tick + end-timestamp countdown, editable durations, labels, shortcuts, Web Audio chime, desktop notifications, fixed port `5173`, unit tests)
- [ ] **Part 2:** Local storage (Dexie/IndexedDB persistence, timer restore, local dates, streak logic, JSON backup export/import with validation)
- [ ] **Part 3:** Stats & 53-week heatmap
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
