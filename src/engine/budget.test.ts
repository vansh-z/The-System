import { describe, expect, it } from 'vitest';

import { daysSinceBackup, leftover, monthSummary, spentToday, wealthTrack } from './budget';
import { OPENING, state, tx } from './testkit';
import type { Transaction } from './types';

const expense = (id: string, categoryKey: string, rupees: number, occurredOn: string, from = 'spending') =>
  tx(id, { type: 'expense', amountPaise: rupees * 100, fromWalletId: from, categoryKey, occurredOn });
const withTx = (...list: Transaction[]) => state({ transactions: [...OPENING, ...list] });

describe('the month so far (plan §11.3)', () => {
  // 10 of 31 days: the pace is ₹1,993.54 for Diet and ₹322.58 for Misc.
  const s = withTx(
    expense('a', 'diet', 1_500, '2027-01-03'),
    expense('b', 'misc', 400, '2027-01-10'),
    expense('c', 'rent', 4_000, '2027-01-05'),
    expense('d', 'education', 900, '2027-01-06', 'savings'),
    expense('old', 'diet', 999, '2026-12-31'),
  );
  const month = monthSummary(s, '2027-01-10');
  const category = (id: string) => month.categories.find((c) => c.id === id);

  it('compares each category with its budget and with the pace for today', () => {
    expect(category('diet')).toMatchObject({ name: 'Diet', spentPaise: 150_000, limitPaise: 618_000, pacePaise: 199_354 });
    expect(category('misc')).toMatchObject({ spentPaise: 40_000, limitPaise: 100_000, pacePaise: 32_258 });
  });

  it('lists an unbudgeted category only when it was used, and leaves income out', () => {
    expect(category('education')).toMatchObject({ spentPaise: 90_000, limitPaise: 0 });
    expect(category('other')).toBeUndefined();
    expect(category('salary')).toBeUndefined();
  });

  it('counts what left Spending against the budget, not what left Savings', () => {
    expect(month.leftPaise).toBe(2_168_000 - 150_000 - 40_000 - 400_000);
  });

  it('projects savings: planned ₹25,020, plus or minus how Diet and Misc compare with the pace', () => {
    expect(month.projectedSavingsPaise).toBe(2_502_000 + (199_354 + 32_258) - 190_000);
  });

  it('projects nothing in a survival month', () => {
    const budgets = [{ id: 'b', month: '2027-01', categoryKey: 'all', limitPaise: 250_000 }];
    const survival = monthSummary({ ...s, budgets }, '2027-01-10');
    expect(survival.projectedSavingsPaise).toBeNull();
    expect(survival.leftPaise).toBe(250_000 - 590_000);
  });

  it('offers the unspent Diet and Misc for the sweep, and never less than nothing', () => {
    expect(leftover(s, '2027-01-31')).toBe(718_000 - 190_000);
    expect(leftover(withTx(expense('x', 'diet', 9_000, '2027-01-02')), '2027-01-31')).toBe(0);
  });

  it("adds up today's Diet and Misc only", () => {
    expect(spentToday(s, '2027-01-10')).toBe(40_000);
    expect(spentToday(s, '2027-01-05')).toBe(0);
  });
});

describe('the on-track meter (plan §11.6)', () => {
  const track = (date: string) => wealthTrack(state(), date).map((goal) => goal.expectedPaise);

  it('runs in a straight line from the opening Wealth to each goal at the end of 2027', () => {
    expect(track('2026-12-26')).toEqual([100_000, 100_000]);
    expect(track('2027-01-01')).toEqual([100_000, 100_000]);
    expect(track('2027-07-02')).toEqual([10_050_000, 15_050_000]); // day 182 of 364
    expect(track('2027-12-31')).toEqual([20_000_000, 30_000_000]);
    expect(track('2028-03-01')).toEqual([20_000_000, 30_000_000]);
  });

  it('says how far ahead or behind Wealth is', () => {
    expect(wealthTrack(state(), '2027-07-02')[0].aheadPaise).toBe(100_000 - 10_050_000);
  });
});

it('counts the days since the last backup, starting on day 1', () => {
  const exported = { id: 'audit:0', at: '2027-01-05T20:00', entity: 'backup', entityId: '', action: 'export', reason: null };
  expect(daysSinceBackup(state(), '2026-12-30')).toBe(0);
  expect(daysSinceBackup(state(), '2027-01-08')).toBe(7);
  expect(daysSinceBackup(state({ auditLog: [exported] }), '2027-01-08')).toBe(3);
});
