const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a Date or epoch ms into a local calendar key (YYYY-MM-DD).
 * Never uses UTC / toISOString().
 */
export function toLocalDateKey(input: Date | number = new Date()): string {
  const d = typeof input === 'number' ? new Date(input) : input;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function isValidLocalDateKey(key: string): boolean {
  const match = DATE_KEY_RE.exec(key);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * Parses YYYY-MM-DD into a Date at local midnight (00:00:00.000).
 */
export function parseLocalDateKey(key: string): Date {
  const match = DATE_KEY_RE.exec(key);
  if (!match) {
    throw new Error(`Invalid local date key: ${key}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Shifts a local YYYY-MM-DD key by whole calendar days, safe across DST transitions.
 */
export function addLocalDays(key: string, days: number): string {
  const d = parseLocalDateKey(key);
  d.setDate(d.getDate() + days);
  return toLocalDateKey(d);
}

/**
 * Returns local weekday index: 0 = Sunday ... 6 = Saturday.
 */
export function getLocalWeekday(key: string): number {
  return parseLocalDateKey(key).getDay();
}

/**
 * Returns the Sunday starting the local week containing `key`.
 */
export function getStartOfLocalWeek(key: string): string {
  return addLocalDays(key, -getLocalWeekday(key));
}

export function getLocalYear(key: string): number {
  return Number(key.slice(0, 4));
}

export function getLocalMonthIndex(key: string): number {
  return Number(key.slice(5, 7)) - 1;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getMonthShortName(monthIndex: number): string {
  return MONTH_SHORT[monthIndex] ?? '';
}

export function formatTooltipDate(key: string): string {
  const d = parseLocalDateKey(key);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDurationCompact(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
