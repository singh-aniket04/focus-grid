import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  formatDurationCompact,
  getLocalWeekday,
  getStartOfLocalWeek,
  isValidLocalDateKey,
  toLocalDateKey,
} from '../lib/dates';

describe('local date utilities', () => {
  it('formats local calendar dates without using UTC', () => {
    // 00:15 local time — in positive UTC offsets this is the previous day in UTC
    const localEarlyMorning = new Date(2026, 11, 27, 0, 15, 0);
    expect(toLocalDateKey(localEarlyMorning)).toBe('2026-12-27');

    // 23:59 local time — in negative UTC offsets this is the next day in UTC
    const localLateNight = new Date(2026, 0, 1, 23, 59, 59);
    expect(toLocalDateKey(localLateNight)).toBe('2026-01-01');
  });

  it('validates real calendar dates strictly', () => {
    expect(isValidLocalDateKey('2026-12-27')).toBe(true);
    expect(isValidLocalDateKey('2024-02-29')).toBe(true); // leap year
    expect(isValidLocalDateKey('2026-02-29')).toBe(false); // non-leap year
    expect(isValidLocalDateKey('2026-13-01')).toBe(false);
    expect(isValidLocalDateKey('2026-1-5')).toBe(false);
    expect(isValidLocalDateKey('not-a-date')).toBe(false);
  });

  it('adds days cleanly across month, year, and leap boundaries', () => {
    expect(addLocalDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addLocalDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addLocalDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addLocalDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addLocalDays('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('computes Sunday-start local week correctly', () => {
    // 2026-12-27 is a Sunday
    expect(getLocalWeekday('2026-12-27')).toBe(0);
    expect(getStartOfLocalWeek('2026-12-27')).toBe('2026-12-27');
    expect(getStartOfLocalWeek('2026-12-30')).toBe('2026-12-27'); // Wednesday
    expect(getStartOfLocalWeek('2027-01-02')).toBe('2026-12-27'); // Saturday
  });

  it('formats compact durations nicely', () => {
    expect(formatDurationCompact(0)).toBe('0m');
    expect(formatDurationCompact(25)).toBe('25m');
    expect(formatDurationCompact(60)).toBe('1h');
    expect(formatDurationCompact(135)).toBe('2h 15m');
  });
});
