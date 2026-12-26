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

/** Entries that earn a STR point: past the baseline, by at least the minimum step, once per type per week. */
export function personalRecords(types: RecordType[], entries: RecordEntry[]): RecordEntry[] {
  const ordered = entries
    .filter((entry) => !entry.voided)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  return types.flatMap((type) => {
    const sign = type.measure === 'time' ? -1 : 1;
    const paidWeeks = new Set<string>();
    let best: number | null = null;
    return ordered.filter((entry) => {
      const value = entry.recordTypeId === type.id ? recordValue(type, entry) : null;
      if (value === null) return false;
      const gain = best === null ? 0 : (value - best) * sign;
      if (best === null || gain > 0) best = value;
      const week = weekStart(entry.date);
      if (gain < type.minStep || paidWeeks.has(week)) return false;
      paidWeeks.add(week);
      return true;
    });
  });
}

/** What the next STR point needs, or null before the baseline. A week pays each type only once. */
export function nextRecord(
  type: RecordType,
  entries: RecordEntry[],
  today: LocalDate,
): { value: number; paidThisWeek: boolean } | null {
  const best = bestRecord(type, entries);
  if (best === null) return null;
  return {
    value: type.measure === 'time' ? best - type.minStep : best + type.minStep,
    paidThisWeek: personalRecords([type], entries).some((entry) => weekStart(entry.date) === weekStart(today)),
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
