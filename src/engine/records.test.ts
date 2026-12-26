import { describe, expect, it } from 'vitest';

import { RECORD_TYPES } from '../config/seed';
import { e1rm, nextRecord, personalRecords } from './records';
import type { RecordEntry } from './types';

let n = 0;
const entry = (recordTypeId: string, date: string, value: Partial<RecordEntry>): RecordEntry => ({
  id: `r${++n}`,
  recordTypeId,
  date,
  createdAt: `${date}T18:00`,
  weightG: null,
  reps: null,
  distanceM: null,
  timeCs: null,
  voided: false,
  ...value,
});
const single = (date: string, kg: number) => entry('deadlift', date, { weightG: kg * 1000, reps: 1 });
const prIds = (entries: RecordEntry[]) => personalRecords(RECORD_TYPES, entries).map((e) => e.id);

describe('e1rm (Epley)', () => {
  it('is the weight itself for one rep', () => expect(e1rm(100_000, 1)).toBe(100_000));
  it('grows with reps up to 10', () => expect(e1rm(100_000, 5)).toBe(116_667));
  it('does not count sets above 10 reps', () => expect(e1rm(60_000, 11)).toBeNull());
});

describe('personal records (plan §5.4)', () => {
  it('treats the first entry as a baseline', () => {
    expect(prIds([single('2027-01-04', 100)])).toEqual([]);
  });

  it('needs +2.5 kg on a lift', () => {
    const base = single('2027-01-04', 100);
    const small = single('2027-01-11', 102);
    const big = single('2027-01-11', 102.5);
    expect(prIds([base, small])).toEqual([]);
    expect(prIds([base, big])).toEqual([big.id]);
  });

  it('adds up small gains until they reach the step', () => {
    const [base, small, enough] = [single('2027-01-04', 100), single('2027-01-11', 101.5), single('2027-01-18', 102.5)];
    expect(prIds([base, small, enough])).toEqual([enough.id]);
  });

  it('measures the next step from the record that was paid', () => {
    const paid = single('2027-01-11', 103);
    const short = single('2027-01-18', 105);
    const next = single('2027-01-25', 105.5);
    expect(prIds([single('2027-01-04', 100), paid, short, next])).toEqual([paid.id, next.id]);
  });

  it('adds up small gains for times too', () => {
    const swims = [5000, 4950, 4900].map((timeCs, i) => entry('free_50', `2027-01-${11 + 7 * i}`, { timeCs }));
    expect(prIds(swims)).toEqual([swims[2].id]);
  });

  it('pays only a new best, not a repeat of a gain from a week that was already paid', () => {
    const monday = single('2027-01-11', 105);
    const repeat = single('2027-01-18', 110);
    const better = single('2027-01-19', 111);
    expect(prIds([single('2027-01-04', 100), monday, single('2027-01-13', 110), repeat, better])).toEqual([monday.id, better.id]);
  });

  it.each([
    ['pull_up', { reps: 8 }, { reps: 9 }, true],
    ['pull_up', { reps: 8 }, { reps: 8 }, false],
    ['long_swim', { distanceM: 400 }, { distanceM: 450 }, true],
    ['long_swim', { distanceM: 400 }, { distanceM: 449 }, false],
    ['free_50', { timeCs: 5000 }, { timeCs: 4900 }, true],
    ['free_50', { timeCs: 5000 }, { timeCs: 4901 }, false],
  ])('%s: %o then %o qualifies: %s', (type, first, second, qualifies) => {
    const entries = [entry(type, '2027-01-04', first), entry(type, '2027-01-11', second)];
    expect(prIds(entries)).toHaveLength(qualifies ? 1 : 0);
  });

  it('gives one record per type per week, but counts different types separately', () => {
    const first = single('2027-01-11', 105);
    const pull = entry('pull_up', '2027-01-12', { reps: 9 });
    const ids = prIds([
      single('2027-01-04', 100),
      entry('pull_up', '2027-01-04', { reps: 8 }),
      first,
      single('2027-01-13', 110),
      pull,
    ]);
    expect(ids.sort()).toEqual([first.id, pull.id].sort());
  });

  it('ignores a voided entry', () => {
    const voided = { ...single('2027-01-11', 200), voided: true };
    const next = single('2027-01-18', 105);
    expect(prIds([single('2027-01-04', 100), voided, next])).toEqual([next.id]);
  });
});

describe('the next record', () => {
  const deadlift = RECORD_TYPES.find((type) => type.id === 'deadlift')!;
  const free50 = RECORD_TYPES.find((type) => type.id === 'free_50')!;

  it('has no goal before the baseline', () => expect(nextRecord(deadlift, [], '2027-01-04')).toBeNull());

  it('is one step past the best', () => {
    const entries = [single('2027-01-04', 100), single('2027-01-05', 90)];
    expect(nextRecord(deadlift, entries, '2027-01-06')).toEqual({ value: 102_500, above: false, paidThisWeek: false });
    const swims = [entry('free_50', '2027-01-04', { timeCs: 5000 })];
    expect(nextRecord(free50, swims, '2027-01-06')).toEqual({ value: 4900, above: false, paidThisWeek: false });
  });

  it('says when this week already gave its point', () => {
    const entries = [single('2027-01-04', 100), single('2027-01-12', 105)];
    expect(nextRecord(deadlift, entries, '2027-01-17')).toEqual({ value: 107_500, above: false, paidThisWeek: true });
    expect(nextRecord(deadlift, entries, '2027-01-18')).toEqual({ value: 107_500, above: false, paidThisWeek: false });
  });

  it('stays where it was after a gain too small to pay', () => {
    const entries = [single('2027-01-04', 100), single('2027-01-11', 102)];
    expect(nextRecord(deadlift, entries, '2027-01-12')).toEqual({ value: 102_500, above: false, paidThisWeek: false });
  });

  it('is anything above the best once that already passed the step', () => {
    const entries = [single('2027-01-04', 100), single('2027-01-11', 105), single('2027-01-13', 110)];
    expect(nextRecord(deadlift, entries, '2027-01-18')).toEqual({ value: 110_000, above: true, paidThisWeek: false });
  });
});
