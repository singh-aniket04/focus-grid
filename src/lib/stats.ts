import type {
  DailyFocusSummary,
  FocusSession,
  HeatmapCell,
  HeatmapData,
  HeatmapRange,
  IntensityLevel,
  MonthLabel,
} from '../types';
import {
  addLocalDays,
  getLocalMonthIndex,
  getLocalWeekday,
  getLocalYear,
  getMonthShortName,
  getStartOfLocalWeek,
} from './dates';

/**
 * 5-level green scale thresholds based on focused minutes per day:
 * 0 -> 0, 1–24 -> 1, 25–49 -> 2, 50–99 -> 3, 100+ -> 4
 */
export function getIntensityLevel(minutes: number): IntensityLevel {
  if (minutes <= 0) return 0;
  if (minutes < 25) return 1;
  if (minutes < 50) return 2;
  if (minutes < 100) return 3;
  return 4;
}

export function aggregateDailyFocus(sessions: FocusSession[]): Map<string, DailyFocusSummary> {
  const map = new Map<string, DailyFocusSummary>();
  for (const session of sessions) {
    if (session.mode !== 'focus') continue;
    const minutes = Math.max(0, session.durationMs / 60_000);
    const existing = map.get(session.localDate) ?? {
      dateKey: session.localDate,
      minutes: 0,
      sessions: 0,
      labels: {},
    };
    existing.minutes += minutes;
    existing.sessions += 1;
    const cleanLabel = session.label.trim();
    if (cleanLabel) {
      existing.labels[cleanLabel] = (existing.labels[cleanLabel] ?? 0) + minutes;
    }
    map.set(session.localDate, existing);
  }
  return map;
}

/**
 * Computes current and best consecutive local-day streaks.
 * Current streak stays alive if today OR yesterday has >= 1 completed focus session.
 */
export function calculateStreaks(
  dailyMap: Map<string, DailyFocusSummary>,
  todayKey: string
): { currentStreak: number; bestStreak: number } {
  const activeDates = Array.from(dailyMap.entries())
    .filter(([, summary]) => summary.sessions > 0)
    .map(([dateKey]) => dateKey)
    .sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  // Best streak across all active sorted dates
  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i++) {
    const prev = activeDates[i - 1];
    const curr = activeDates[i];
    if (addLocalDays(prev, 1) === curr) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  // Current streak ending today or yesterday
  const activeSet = new Set(activeDates);
  const yesterdayKey = addLocalDays(todayKey, -1);
  let cursor = activeSet.has(todayKey)
    ? todayKey
    : activeSet.has(yesterdayKey)
      ? yesterdayKey
      : null;

  let currentStreak = 0;
  while (cursor && activeSet.has(cursor)) {
    currentStreak += 1;
    cursor = addLocalDays(cursor, -1);
  }

  return { currentStreak, bestStreak };
}

/**
 * Sums focused minutes in the local week (Sunday..Saturday) containing `todayKey`.
 */
export function calculateThisWeekMinutes(
  dailyMap: Map<string, DailyFocusSummary>,
  todayKey: string
): number {
  const weekStart = getStartOfLocalWeek(todayKey);
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const key = addLocalDays(weekStart, i);
    const entry = dailyMap.get(key);
    if (entry) total += entry.minutes;
  }
  return Math.round(total);
}

export interface Last7DayBar {
  dateKey: string;
  label: string;
  minutes: number;
  sessions: number;
  isToday: boolean;
}

const WEEKDAY_TINY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Returns the trailing 7 local days ending on `todayKey` (oldest -> today).
 */
export function getLast7Days(
  dailyMap: Map<string, DailyFocusSummary>,
  todayKey: string
): Last7DayBar[] {
  const bars: Last7DayBar[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dateKey = addLocalDays(todayKey, offset);
    const summary = dailyMap.get(dateKey);
    bars.push({
      dateKey,
      label: WEEKDAY_TINY[getLocalWeekday(dateKey)] ?? '',
      minutes: summary ? Math.round(summary.minutes) : 0,
      sessions: summary ? summary.sessions : 0,
      isToday: offset === 0,
    });
  }
  return bars;
}

export function getAvailableYears(sessions: FocusSession[], todayKey: string): number[] {
  const currentYear = getLocalYear(todayKey);
  const years = new Set<number>([currentYear]);
  for (const s of sessions) {
    if (s.mode === 'focus') {
      years.add(getLocalYear(s.localDate));
    }
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function getUniqueLabels(sessions: FocusSession[]): string[] {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    const clean = s.label.trim();
    if (!clean) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label]) => label);
}

/**
 * Builds a Sunday-to-Saturday heatmap grid.
 * - `'rolling'`: 53 week columns ending in the week containing `todayKey`.
 * - `number` (calendar year): full year Jan 1–Dec 31 padded to full weeks.
 */
export function buildHeatmapGrid(
  dailyMap: Map<string, DailyFocusSummary>,
  todayKey: string,
  range: HeatmapRange = 'rolling'
): HeatmapData {
  let rangeStart: string;
  let rangeEnd: string;
  let gridStart: string;
  let gridEnd: string;

  if (range === 'rolling') {
    const currentWeekStart = getStartOfLocalWeek(todayKey);
    gridStart = addLocalDays(currentWeekStart, -52 * 7);
    gridEnd = addLocalDays(currentWeekStart, 6);
    rangeStart = gridStart;
    rangeEnd = todayKey;
  } else {
    rangeStart = `${range}-01-01`;
    rangeEnd = `${range}-12-31`;
    gridStart = getStartOfLocalWeek(rangeStart);
    const endWeekday = getLocalWeekday(rangeEnd);
    gridEnd = addLocalDays(rangeEnd, 6 - endWeekday);
  }

  const weeks: HeatmapCell[][] = [];
  const monthLabels: MonthLabel[] = [];
  let totalSessions = 0;
  let totalMinutes = 0;

  let cursor = gridStart;
  let weekIndex = 0;
  let lastLabeledMonth = -1;

  while (cursor <= gridEnd) {
    const week: HeatmapCell[] = [];
    for (let day = 0; day < 7; day++) {
      const dateKey = cursor;
      const inRange = dateKey >= rangeStart && dateKey <= rangeEnd;
      const isFuture = dateKey > todayKey;
      const summary = dailyMap.get(dateKey);
      const minutes = inRange && summary ? Math.round(summary.minutes) : 0;
      const sessions = inRange && summary ? summary.sessions : 0;
      const labels = inRange && summary ? summary.labels : {};

      if (inRange) {
        totalSessions += sessions;
        totalMinutes += summary ? summary.minutes : 0;
      }

      week.push({
        dateKey,
        inRange,
        isFuture,
        minutes,
        sessions,
        level: inRange ? getIntensityLevel(minutes) : 0,
        labels,
      });

      cursor = addLocalDays(cursor, 1);
    }

    // Place month label on the week containing the 1st of a month (or first in-range week)
    const firstInRangeCell = week.find((c) => c.inRange);
    const monthStartCell = week.find((c) => c.inRange && c.dateKey.endsWith('-01'));
    const labelCell = monthStartCell ?? (weekIndex === 0 ? firstInRangeCell : undefined);

    if (labelCell) {
      const monthIdx = getLocalMonthIndex(labelCell.dateKey);
      if (monthIdx !== lastLabeledMonth) {
        // Avoid crowded label right next to previous one
        const prev = monthLabels[monthLabels.length - 1];
        if (!prev || weekIndex - prev.weekIndex >= 2) {
          monthLabels.push({
            label: getMonthShortName(monthIdx),
            weekIndex,
          });
          lastLabeledMonth = monthIdx;
        }
      }
    }

    weeks.push(week);
    weekIndex += 1;
  }

  return {
    weeks,
    monthLabels,
    totalSessions,
    totalMinutes: Math.round(totalMinutes),
  };
}
