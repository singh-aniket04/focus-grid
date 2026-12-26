import type { Quote } from '../types';

export const DEFAULT_QUOTES: Quote[] = [
  { id: 'q-1', text: 'The fog hides the road, not your next step.' },
  { id: 'q-2', text: 'Play the role of one who finishes.' },
  { id: 'q-3', text: 'One cicada waits years, then sings.' },
  { id: 'q-4', text: 'Patience is a weapon that never rusts.' },
  { id: 'q-5', text: 'No fate is rewritten by a skipped session.' },
];

export function pickQuoteIndex(total: number, seed: number): number {
  if (total <= 0) return -1;
  return Math.abs(Math.floor(seed)) % total;
}

export function sanitizeQuoteText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, 180);
}
