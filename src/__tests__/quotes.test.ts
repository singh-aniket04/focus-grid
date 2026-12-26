import { describe, expect, it } from 'vitest';
import { DEFAULT_QUOTES, pickQuoteIndex, sanitizeQuoteText } from '../lib/quotes';
import { aggregateDailyFocus, getLast7Days } from '../lib/stats';
import type { FocusSession } from '../types';

describe('quotes and 7-day bar chart', () => {
  it('ships the 5 starting quotes', () => {
    expect(DEFAULT_QUOTES.map((q) => q.text)).toEqual([
      'The fog hides the road, not your next step.',
      'Play the role of one who finishes.',
      'One cicada waits years, then sings.',
      'Patience is a weapon that never rusts.',
      'No fate is rewritten by a skipped session.',
    ]);
  });

  it('picks and sanitizes quotes safely', () => {
    expect(pickQuoteIndex(0, 5)).toBe(-1);
    expect(pickQuoteIndex(5, 7)).toBe(2);
    expect(pickQuoteIndex(5, -1)).toBe(1);
    expect(sanitizeQuoteText('  hello   world \n ')).toBe('hello world');
  });

  it('builds 7 trailing local day bars ending on today', () => {
    const sessions: FocusSession[] = [
      {
        id: 's1',
        mode: 'focus',
        startedAt: new Date(2026, 11, 27, 9, 0).getTime(),
        completedAt: new Date(2026, 11, 27, 9, 25).getTime(),
        localDate: '2026-12-27',
        durationMs: 25 * 60_000,
        label: 'Coding',
      },
      {
        id: 's2',
        mode: 'focus',
        startedAt: new Date(2026, 11, 21, 9, 0).getTime(),
        completedAt: new Date(2026, 11, 21, 9, 50).getTime(),
        localDate: '2026-12-21',
        durationMs: 50 * 60_000,
        label: 'Maths',
      },
    ];
    const dailyMap = aggregateDailyFocus(sessions);
    const bars = getLast7Days(dailyMap, '2026-12-27');

    expect(bars).toHaveLength(7);
    expect(bars[0].dateKey).toBe('2026-12-21');
    expect(bars[0].minutes).toBe(50);
    expect(bars[6].dateKey).toBe('2026-12-27');
    expect(bars[6].minutes).toBe(25);
    expect(bars[6].isToday).toBe(true);
    expect(bars[5].minutes).toBe(0);
  });
});
