import { describe, expect, it } from 'vitest';
import type { FocusSession } from '../types';
import {
  aggregateDailyFocus,
  buildHeatmapGrid,
  calculateStreaks,
  calculateThisWeekMinutes,
  getIntensityLevel,
} from '../lib/stats';

function makeSession(
  id: string,
  localDate: string,
  minutes = 25,
  label = ''
): FocusSession {
  const [y, m, d] = localDate.split('-').map(Number);
  const completedAt = new Date(y, m - 1, d, 12, 0, 0).getTime();
  return {
    id,
    mode: 'focus',
    startedAt: completedAt - minutes * 60_000,
    completedAt,
    localDate,
    durationMs: minutes * 60_000,
    label,
  };
}

describe('stats and streak logic', () => {
  it('maps focused minutes to 5 green intensity levels', () => {
    expect(getIntensityLevel(0)).toBe(0);
    expect(getIntensityLevel(1)).toBe(1);
    expect(getIntensityLevel(24)).toBe(1);
    expect(getIntensityLevel(25)).toBe(2);
    expect(getIntensityLevel(49)).toBe(2);
    expect(getIntensityLevel(50)).toBe(3);
    expect(getIntensityLevel(99)).toBe(3);
    expect(getIntensityLevel(100)).toBe(4);
    expect(getIntensityLevel(240)).toBe(4);
  });

  it('returns zero streaks when there are no sessions', () => {
    const map = aggregateDailyFocus([]);
    expect(calculateStreaks(map, '2026-12-27')).toEqual({
      currentStreak: 0,
      bestStreak: 0,
    });
    expect(calculateThisWeekMinutes(map, '2026-12-27')).toBe(0);
  });

  it('keeps current streak alive when last session was yesterday', () => {
    const sessions = [
      makeSession('1', '2026-12-24'),
      makeSession('2', '2026-12-25'),
      makeSession('3', '2026-12-26'),
    ];
    const map = aggregateDailyFocus(sessions);
    expect(calculateStreaks(map, '2026-12-27')).toEqual({
      currentStreak: 3,
      bestStreak: 3,
    });
  });

  it('resets current streak after a gap while preserving best streak', () => {
    const sessions = [
      makeSession('1', '2026-11-01'),
      makeSession('2', '2026-11-02'),
      makeSession('3', '2026-11-03'),
      makeSession('4', '2026-11-04'),
      // gap
      makeSession('5', '2026-12-25'),
    ];
    const map = aggregateDailyFocus(sessions);
    expect(calculateStreaks(map, '2026-12-27')).toEqual({
      currentStreak: 0,
      bestStreak: 4,
    });
  });

  it('counts multiple sessions on the same day as one streak day and spans year boundary', () => {
    const sessions = [
      makeSession('1', '2026-12-30', 25, 'Maths'),
      makeSession('2', '2026-12-30', 25, 'Coding'),
      makeSession('3', '2026-12-31', 25),
      makeSession('4', '2027-01-01', 25),
    ];
    const map = aggregateDailyFocus(sessions);
    expect(map.get('2026-12-30')?.minutes).toBe(50);
    expect(map.get('2026-12-30')?.sessions).toBe(2);
    expect(calculateStreaks(map, '2027-01-01')).toEqual({
      currentStreak: 3,
      bestStreak: 3,
    });
  });

  it('calculates this week minutes using local Sunday-start week', () => {
    const sessions = [
      makeSession('1', '2026-12-26', 50), // Saturday of previous week
      makeSession('2', '2026-12-27', 25), // Sunday (week start)
      makeSession('3', '2026-12-29', 30), // Tuesday
    ];
    const map = aggregateDailyFocus(sessions);
    expect(calculateThisWeekMinutes(map, '2026-12-29')).toBe(55);
  });

  it('builds a 53-week rolling heatmap ending in the current week', () => {
    const sessions = [makeSession('1', '2026-12-27', 75, 'Coding')];
    const map = aggregateDailyFocus(sessions);
    const grid = buildHeatmapGrid(map, '2026-12-27', 'rolling');

    expect(grid.weeks.length).toBe(53);
    expect(grid.totalSessions).toBe(1);
    expect(grid.totalMinutes).toBe(75);
    const lastWeek = grid.weeks[52];
    expect(lastWeek[0].dateKey).toBe('2026-12-27');
    expect(lastWeek[0].level).toBe(3);
  });
});
