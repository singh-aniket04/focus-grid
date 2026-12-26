import type { BackgroundTheme, FocusGridBackup, FocusSession, Quote, Settings } from '../types';
import { isValidLocalDateKey } from './dates';

const VALID_THEMES = new Set<BackgroundTheme>([
  'dark',
  'crimson-moon',
  'grey-fog',
  'spring-autumn-river',
  'custom',
]);

export type BackupValidationResult =
  | { ok: true; backup: FocusGridBackup; duplicateIdsInFile: number }
  | { ok: false; errors: string[] };

export function createBackupPayload(
  settings: Settings,
  sessions: FocusSession[],
  quotes: Quote[] = [],
  now = new Date()
): FocusGridBackup {
  return {
    app: 'focus-grid',
    schemaVersion: 1,
    exportedAt: now.toISOString(),
    settings: {
      focusMinutes: settings.focusMinutes,
      shortBreakMinutes: settings.shortBreakMinutes,
      longBreakMinutes: settings.longBreakMinutes,
      longBreakInterval: settings.longBreakInterval,
      autoStartBreaks: settings.autoStartBreaks,
      autoStartFocus: settings.autoStartFocus,
      showTitleCountdown: settings.showTitleCountdown,
      soundEnabled: settings.soundEnabled,
      chimeVolume: settings.chimeVolume,
      notificationsEnabled: settings.notificationsEnabled,
      musicVolume: settings.musicVolume,
      musicLoopMode: settings.musicLoopMode,
      dailyGoalSessions: settings.dailyGoalSessions,
      theme: settings.theme,
      wallpaperDim: settings.wallpaperDim,
      wallpaperBlur: settings.wallpaperBlur,
      matchWallpaperAccent: settings.matchWallpaperAccent,
      matchedAccentHex: settings.matchedAccentHex,
      matchedAccentKey: settings.matchedAccentKey,
      showWidgetQuote: settings.showWidgetQuote,
      showWidgetGoal: settings.showWidgetGoal,
      showWidgetChart: settings.showWidgetChart,
    },
    sessions: sessions
      .filter((s) => s.mode === 'focus')
      .map((s) => ({
        id: s.id,
        mode: 'focus' as const,
        startedAt: s.startedAt,
        completedAt: s.completedAt,
        localDate: s.localDate,
        durationMs: s.durationMs,
        label: s.label,
      })),
    quotes: quotes.map((q) => ({ id: q.id, text: q.text })),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, errors: ['File is not valid JSON.'] };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, errors: ['Backup root must be a JSON object.'] };
  }

  const errors: string[] = [];

  if (parsed.app !== 'focus-grid') {
    errors.push('Invalid backup source (expected app: "focus-grid").');
  }
  if (parsed.schemaVersion !== 1) {
    errors.push(`Unsupported schemaVersion (expected 1, got ${String(parsed.schemaVersion)}).`);
  }
  if (typeof parsed.exportedAt !== 'string' || Number.isNaN(Date.parse(parsed.exportedAt))) {
    errors.push('Invalid or missing exportedAt timestamp.');
  }

  let settings: Settings | null = null;
  if (!isPlainObject(parsed.settings)) {
    errors.push('Missing or invalid settings object.');
  } else {
    const s = parsed.settings;
    if (!isIntInRange(s.focusMinutes, 1, 180)) {
      errors.push('settings.focusMinutes must be an integer between 1 and 180.');
    }
    if (!isIntInRange(s.shortBreakMinutes, 1, 60)) {
      errors.push('settings.shortBreakMinutes must be an integer between 1 and 60.');
    }
    if (!isIntInRange(s.longBreakMinutes, 1, 90)) {
      errors.push('settings.longBreakMinutes must be an integer between 1 and 90.');
    }
    if (!isIntInRange(s.longBreakInterval, 1, 12)) {
      errors.push('settings.longBreakInterval must be an integer between 1 and 12.');
    }
    if (typeof s.soundEnabled !== 'boolean') {
      errors.push('settings.soundEnabled must be a boolean.');
    }
    if (typeof s.notificationsEnabled !== 'boolean') {
      errors.push('settings.notificationsEnabled must be a boolean.');
    }
    if (
      s.autoStartBreaks !== undefined &&
      typeof s.autoStartBreaks !== 'boolean'
    ) {
      errors.push('settings.autoStartBreaks must be a boolean.');
    }
    if (
      s.autoStartFocus !== undefined &&
      typeof s.autoStartFocus !== 'boolean'
    ) {
      errors.push('settings.autoStartFocus must be a boolean.');
    }
    if (
      s.showTitleCountdown !== undefined &&
      typeof s.showTitleCountdown !== 'boolean'
    ) {
      errors.push('settings.showTitleCountdown must be a boolean.');
    }
    if (
      s.chimeVolume !== undefined &&
      (typeof s.chimeVolume !== 'number' || !Number.isFinite(s.chimeVolume) || s.chimeVolume < 0 || s.chimeVolume > 1)
    ) {
      errors.push('settings.chimeVolume must be a number between 0 and 1.');
    }
    if (
      s.dailyGoalSessions !== undefined &&
      !isIntInRange(s.dailyGoalSessions, 1, 24)
    ) {
      errors.push('settings.dailyGoalSessions must be an integer between 1 and 24.');
    }
    if (
      s.theme !== undefined &&
      (typeof s.theme !== 'string' || !VALID_THEMES.has(s.theme as BackgroundTheme))
    ) {
      errors.push('settings.theme is not a recognized background theme.');
    }
    if (
      s.wallpaperDim !== undefined &&
      (typeof s.wallpaperDim !== 'number' || !Number.isFinite(s.wallpaperDim) || s.wallpaperDim < 0 || s.wallpaperDim > 0.95)
    ) {
      errors.push('settings.wallpaperDim must be between 0 and 0.95.');
    }
    if (
      s.wallpaperBlur !== undefined &&
      (typeof s.wallpaperBlur !== 'number' || !Number.isFinite(s.wallpaperBlur) || s.wallpaperBlur < 0 || s.wallpaperBlur > 30)
    ) {
      errors.push('settings.wallpaperBlur must be between 0 and 30.');
    }
    if (s.matchWallpaperAccent !== undefined && typeof s.matchWallpaperAccent !== 'boolean') {
      errors.push('settings.matchWallpaperAccent must be a boolean.');
    }
    if (
      s.matchedAccentHex !== undefined &&
      s.matchedAccentHex !== null &&
      (typeof s.matchedAccentHex !== 'string' || !/^#[0-9a-f]{6}$/i.test(s.matchedAccentHex))
    ) {
      errors.push('settings.matchedAccentHex must be a #rrggbb hex color or null.');
    }
    if (
      s.matchedAccentKey !== undefined &&
      s.matchedAccentKey !== null &&
      typeof s.matchedAccentKey !== 'string'
    ) {
      errors.push('settings.matchedAccentKey must be a string or null.');
    }
    if (s.showWidgetQuote !== undefined && typeof s.showWidgetQuote !== 'boolean') {
      errors.push('settings.showWidgetQuote must be a boolean.');
    }
    if (s.showWidgetGoal !== undefined && typeof s.showWidgetGoal !== 'boolean') {
      errors.push('settings.showWidgetGoal must be a boolean.');
    }
    if (s.showWidgetChart !== undefined && typeof s.showWidgetChart !== 'boolean') {
      errors.push('settings.showWidgetChart must be a boolean.');
    }
    if (
      s.musicVolume !== undefined &&
      (typeof s.musicVolume !== 'number' || !Number.isFinite(s.musicVolume) || s.musicVolume < 0 || s.musicVolume > 1)
    ) {
      errors.push('settings.musicVolume must be a number between 0 and 1.');
    }
    if (
      s.musicLoopMode !== undefined &&
      s.musicLoopMode !== 'playlist' &&
      s.musicLoopMode !== 'one'
    ) {
      errors.push('settings.musicLoopMode must be "playlist" or "one".');
    }
    if (errors.length === 0) {
      settings = {
        focusMinutes: s.focusMinutes as number,
        shortBreakMinutes: s.shortBreakMinutes as number,
        longBreakMinutes: s.longBreakMinutes as number,
        longBreakInterval: s.longBreakInterval as number,
        autoStartBreaks: (s.autoStartBreaks as boolean | undefined) ?? false,
        autoStartFocus: (s.autoStartFocus as boolean | undefined) ?? false,
        showTitleCountdown: (s.showTitleCountdown as boolean | undefined) ?? true,
        soundEnabled: s.soundEnabled as boolean,
        chimeVolume: (s.chimeVolume as number | undefined) ?? 0.7,
        notificationsEnabled: s.notificationsEnabled as boolean,
        musicVolume: (s.musicVolume as number | undefined) ?? 0.5,
        musicLoopMode: (s.musicLoopMode as 'playlist' | 'one' | undefined) ?? 'playlist',
        dailyGoalSessions: (s.dailyGoalSessions as number | undefined) ?? 4,
        theme: (s.theme as BackgroundTheme | undefined) ?? 'dark',
        wallpaperDim: (s.wallpaperDim as number | undefined) ?? 0.55,
        wallpaperBlur: (s.wallpaperBlur as number | undefined) ?? 4,
        matchWallpaperAccent: (s.matchWallpaperAccent as boolean | undefined) ?? false,
        matchedAccentHex: (s.matchedAccentHex as string | null | undefined) ?? null,
        matchedAccentKey: (s.matchedAccentKey as string | null | undefined) ?? null,
        showWidgetQuote: (s.showWidgetQuote as boolean | undefined) ?? true,
        showWidgetGoal: (s.showWidgetGoal as boolean | undefined) ?? true,
        showWidgetChart: (s.showWidgetChart as boolean | undefined) ?? true,
      };
    }
  }

  const sessions: FocusSession[] = [];
  const seenIds = new Set<string>();
  let duplicateIdsInFile = 0;

  if (!Array.isArray(parsed.sessions)) {
    errors.push('Missing or invalid sessions array.');
  } else {
    parsed.sessions.forEach((item, index) => {
      if (!isPlainObject(item)) {
        errors.push(`sessions[${index}] must be an object.`);
        return;
      }
      if (typeof item.id !== 'string' || item.id.trim().length === 0) {
        errors.push(`sessions[${index}].id must be a non-empty string.`);
        return;
      }
      if (item.mode !== 'focus') {
        errors.push(`sessions[${index}].mode must be "focus".`);
        return;
      }
      if (
        typeof item.startedAt !== 'number' ||
        !Number.isFinite(item.startedAt) ||
        item.startedAt <= 0
      ) {
        errors.push(`sessions[${index}].startedAt must be a positive timestamp.`);
        return;
      }
      if (
        typeof item.completedAt !== 'number' ||
        !Number.isFinite(item.completedAt) ||
        item.completedAt < item.startedAt
      ) {
        errors.push(`sessions[${index}].completedAt must be >= startedAt.`);
        return;
      }
      if (typeof item.localDate !== 'string' || !isValidLocalDateKey(item.localDate)) {
        errors.push(`sessions[${index}].localDate must be a valid YYYY-MM-DD date.`);
        return;
      }
      if (
        typeof item.durationMs !== 'number' ||
        !Number.isFinite(item.durationMs) ||
        item.durationMs <= 0
      ) {
        errors.push(`sessions[${index}].durationMs must be a positive number.`);
        return;
      }
      if (typeof item.label !== 'string') {
        errors.push(`sessions[${index}].label must be a string.`);
        return;
      }

      if (seenIds.has(item.id)) {
        duplicateIdsInFile += 1;
        return;
      }
      seenIds.add(item.id);
      sessions.push({
        id: item.id,
        mode: 'focus',
        startedAt: item.startedAt,
        completedAt: item.completedAt,
        localDate: item.localDate,
        durationMs: item.durationMs,
        label: item.label.slice(0, 48),
      });
    });
  }

  let quotes: Quote[] | undefined;
  if (parsed.quotes !== undefined) {
    if (!Array.isArray(parsed.quotes)) {
      errors.push('quotes must be an array.');
    } else {
      const validQuotes: Quote[] = [];
      const seenQuoteIds = new Set<string>();
      parsed.quotes.forEach((item, index) => {
        if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id.trim() || typeof item.text !== 'string' || !item.text.trim()) {
          errors.push(`quotes[${index}] must have non-empty id and text.`);
          return;
        }
        if (seenQuoteIds.has(item.id)) return;
        seenQuoteIds.add(item.id);
        validQuotes.push({ id: item.id, text: item.text.trim().slice(0, 180) });
      });
      quotes = validQuotes;
    }
  }

  if (errors.length > 0 || !settings) {
    return { ok: false, errors: errors.slice(0, 12) };
  }

  return {
    ok: true,
    duplicateIdsInFile,
    backup: {
      app: 'focus-grid',
      schemaVersion: 1,
      exportedAt: parsed.exportedAt as string,
      settings,
      sessions,
      ...(quotes !== undefined ? { quotes } : {}),
    },
  };
}

export function summarizeMerge(
  existingSessions: FocusSession[],
  incomingSessions: FocusSession[]
): { toAdd: FocusSession[]; skippedCount: number } {
  const existingIds = new Set(existingSessions.map((s) => s.id));
  const toAdd: FocusSession[] = [];
  let skippedCount = 0;

  for (const session of incomingSessions) {
    if (existingIds.has(session.id)) {
      skippedCount += 1;
    } else {
      existingIds.add(session.id);
      toAdd.push(session);
    }
  }

  return { toAdd, skippedCount };
}
