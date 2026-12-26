/** Personal records → STR (plan §5.4). */
import { weekStart } from './dates';
import type { LocalDate, RecordEntry, RecordType, State } from './types';

/** Estimated one-rep max in grams (Epley). Sets above 10 reps don't count. */
export function e1rm(weightG: number, reps: number): number | null {
  if (reps < 1 || reps > 10) return null;
  return reps === 1 ? weightG : Math.round((weightG * (30 + reps)) / 30);
}

export function recordValue(type: RecordType, entry: RecordEntry): number | null {
  switch (type.measure) {
    case 'e1rm':
      return entry.weightG === null || entry.reps === null ? null : e1rm(entry.weightG, entry.reps);
    case 'reps':
      return entry.reps;
    case 'distance':
      return entry.distanceM;
    case 'time':
      return entry.timeCs;
  }
}

/** Best value so far, or null before the baseline. Lower is better for times. */
export function bestRecord(type: RecordType, entries: RecordEntry[]): number | null {
  const values = entries
    .filter((entry) => entry.recordTypeId === type.id && !entry.voided)
    .map((entry) => recordValue(type, entry))
    .filter((value) => value !== null);
  if (values.length === 0) return null;
  return values.reduce((a, b) => (type.measure === 'time' ? Math.min(a, b) : Math.max(a, b)));
}

/** One type's history, and what the next STR point is measured from. */
function history(type: RecordType, entries: RecordEntry[]) {
  const sign = type.measure === 'time' ? -1 : 1;
  const ordered = entries
    .filter((entry) => entry.recordTypeId === type.id && !entry.voided)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const paid: RecordEntry[] = [];
  let best: number | null = null;
  /** The baseline, then the last record that paid. Small gains add up, because they don't move it. */
  let reference: number | null = null;
  for (const entry of ordered) {
    const value = recordValue(type, entry);
    if (value === null) continue;
    if (best === null || reference === null) {
      best = reference = value;
      continue;
    }
    if ((value - best) * sign <= 0) continue;
    best = value;
    const paidThisWeek = paid.some((earlier) => weekStart(earlier.date) === weekStart(entry.date));
    if (paidThisWeek || (value - reference) * sign < type.minStep) continue;
    paid.push(entry);
    reference = value;
  }
  return { sign, paid, best, reference };
}

/** Entries that earn a STR point: a new best, at least one step past the last paid one, once per type per week. */
export const personalRecords = (types: RecordType[], entries: RecordEntry[]): RecordEntry[] =>
  types.flatMap((type) => history(type, entries).paid);

/**
 * What the next STR point needs, or null before the baseline. A week pays each type only once.
 * `above` means the best already passed the step in a week that had paid, so any new best will do.
 */
export function nextRecord(
  type: RecordType,
  entries: RecordEntry[],
  today: LocalDate,
): { value: number; above: boolean; paidThisWeek: boolean } | null {
  const { sign, paid, best, reference } = history(type, entries);
  if (best === null || reference === null) return null;
  const target = reference + sign * type.minStep;
  const above = (best - target) * sign >= 0;
  return {
    value: above ? best : target,
    above,
    paidThisWeek: paid.some((entry) => weekStart(entry.date) === weekStart(today)),
  };
}

/** Ids of the entries that gave a STR point. Read from what was paid, so editing a type never changes it. */
export function paidRecords(state: State): Set<string> {
  const net = new Map<string, number>();
  for (const { source, amount } of state.statEvents) {
    if (source.startsWith('record:')) net.set(source, (net.get(source) ?? 0) + amount);
  }
  return new Set([...net].filter(([, amount]) => amount > 0).map(([source]) => source.slice('record:'.length)));
}
