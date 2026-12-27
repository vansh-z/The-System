/** Record values: grams, reps, metres and centiseconds, as the player types and reads them. */
import type { RecordMeasure } from '@/engine/types';

const clean = (input: string) => input.trim().replace(/,/g, '');
const positive = (value: number): number | null => (value > 0 && Number.isSafeInteger(value) ? value : null);

export const parseWhole = (input: string): number | null => (/^\d+$/.test(clean(input)) ? positive(Number(clean(input))) : null);

/** Digits and up to `places` decimals, as an integer: ("102.5", 3) → 102500. */
function parseDecimal(input: string, places: number): number | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(input);
  const decimals = match?.[2] ?? '';
  return match && decimals.length <= places ? Number(match[1] + decimals.padEnd(places, '0')) : null;
}

/** "102.5" kg → 102500 · "48.5" or "7:32.10" → centiseconds. Null when it can't be read. */
export function parseMeasure(measure: RecordMeasure, input: string): number | null {
  if (measure === 'e1rm') return positive(parseDecimal(clean(input), 3) ?? 0);
  if (measure !== 'time') return parseWhole(input);
  const match = /^(?:(\d+):(?=[0-5]\d(?:\.|$)))?([\d.]+)$/.exec(input.trim());
  const seconds = match && parseDecimal(match[2], 2);
  return typeof seconds === 'number' ? positive(Number(match![1] ?? 0) * 6_000 + seconds) : null;
}

/** "10.5" km → 10500 metres. */
export const parseKm = (input: string): number | null => positive(parseDecimal(clean(input), 3) ?? 0);
export const formatKm = (metres: number): string => `${metres / 1_000} km`;

/** 102500 → "102.5 kg" · 45210 → "7:32.10" · 4805 → "48.05 s". */
export function formatMeasure(measure: RecordMeasure, value: number): string {
  if (measure === 'e1rm') return `${Math.round(value / 10) / 100} kg`;
  if (measure === 'reps') return `${value} ${value === 1 ? 'rep' : 'reps'}`;
  if (measure === 'distance') return `${value} m`;
  if (value < 6_000) return `${value / 100} s`;
  return `${Math.floor(value / 6_000)}:${((value % 6_000) / 100).toFixed(2).padStart(5, '0')}`;
}

/** The value as text for a field, in the unit of `UNITS`. */
export const measureInput = (measure: RecordMeasure, value: number): string =>
  String(measure === 'e1rm' ? value / 1_000 : measure === 'time' ? value / 100 : value);

export const UNITS: Record<RecordMeasure, string> = { e1rm: 'kg', reps: 'reps', distance: 'm', time: 'seconds' };
