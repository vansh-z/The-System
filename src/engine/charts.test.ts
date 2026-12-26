import { describe, expect, it } from 'vitest';

import { dailyXp, monthlySpend, statHistory, wealthByMonth, weeklyAdherence } from './charts';
import { instance, OPENING, state, tx } from './testkit';
import type { StatEvent, XpEvent } from './types';

const xp = (id: string, at: string, amount: number): XpEvent => ({ id, at, amount, source: id, reason: id });
const point = (id: string, at: string): StatEvent => ({ id, at, stat: 'STR', kind: 'point', amount: 1, source: id, reason: id });

describe('charts', () => {
  it('shows adherence per week since day 1, without inventing weeks', () => {
    const instances = [instance('A', '2027-01-04'), instance('A', '2027-01-05', { status: 'FAILED' }), instance('A', '2027-01-20')];
    expect(weeklyAdherence(state({ instances }), '2027-01-20')).toEqual([
      { from: '2026-12-28', pct: null },
      { from: '2027-01-04', pct: 50 },
      { from: '2027-01-11', pct: null },
      { from: '2027-01-18', pct: 100 },
    ]);
    expect(weeklyAdherence(state(), '2027-06-30')).toHaveLength(12);
  });

  it('adds up XP per day, taking an undo off the day it happened', () => {
    const xpEvents = [xp('a', '2027-01-04T08:00', 20), xp('b', '2027-01-04T09:00', 10), xp('c', '2027-01-05T09:00', -10)];
    expect(dailyXp(state({ xpEvents }), '2027-01-05').slice(-2)).toEqual([{ date: '2027-01-04', xp: 30 }, { date: '2027-01-05', xp: -10 }]);
    expect(dailyXp(state(), '2027-01-05')).toHaveLength(5);
    expect(dailyXp(state(), '2027-06-05')).toHaveLength(30);
  });

  it('starts with the trial, when there is one', () => {
    const trial = state();
    trial.settings = { ...trial.settings, onboardedAt: '2026-12-27T18:00', lastTickAt: '2026-12-28T09:00' };
    expect(dailyXp(trial, '2026-12-28').map(({ date }) => date)).toEqual(['2026-12-27', '2026-12-28']);
    expect(weeklyAdherence(trial, '2026-12-28').map(({ from }) => from)).toEqual(['2026-12-21', '2026-12-28']);
    expect(wealthByMonth(trial, '2026-12-28').map(({ month }) => month)).toEqual(['2026-12']);
  });

  it('shows each stat at the end of each week', () => {
    const statEvents = [point('a', '2027-01-05T18:00'), point('b', '2027-01-19T18:00')];
    const history = statHistory(state({ statEvents }), '2027-01-20');
    expect(history.map(({ from }) => from)).toEqual(['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18']);
    expect(history.map(({ stats }) => stats.STR)).toEqual([1, 2, 2, 3]);
    expect(history.at(-1)!.stats).toEqual({ HP: 1, INT: 1, CHA: 1, STR: 3, DET: 1 });
  });

  it('compares Wealth at each month end with both paths', () => {
    const saved = tx('s', { amountPaise: 2_000_000, toWalletId: 'savings', occurredOn: '2027-02-10' });
    const months = wealthByMonth(state({ transactions: [...OPENING, saved] }), '2027-02-15');
    expect(months.map(({ month, wealthPaise }) => [month, wealthPaise])).toEqual([['2027-01', 100_000], ['2027-02', 2_100_000]]);
    const [base, stretch] = months[1].pathsPaise;
    expect(base).toBeGreaterThan(months[0].pathsPaise[0]);
    expect(stretch).toBeGreaterThan(base);
  });

  it('shows spending per category and month, and leaves out unused categories', () => {
    const spend = (id: string, categoryKey: string, amountPaise: number, occurredOn: string) =>
      tx(id, { type: 'expense', categoryKey, amountPaise, fromWalletId: 'spending', occurredOn });
    const transactions = [...OPENING, spend('a', 'diet', 500, '2027-01-05'), spend('b', 'diet', 700, '2027-02-05')];
    expect(monthlySpend(state({ transactions }), '2027-02-15')).toEqual([
      { id: 'diet', name: 'Diet', months: [{ month: '2027-01', paise: 500 }, { month: '2027-02', paise: 700 }] },
    ]);
  });
});
