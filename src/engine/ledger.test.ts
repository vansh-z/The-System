import { describe, expect, it } from 'vitest';

import { BUDGET_CATEGORIES } from '../config/seed';
import { dailyTarget, peakWealth, savedBetween, spendingBudget, spent, totalTracked, walletBalance, wealth, weeklyTarget } from './ledger';
import { OPENING, state, tx } from './testkit';
import type { Transaction } from './types';

const withTx = (...list: Transaction[]) => state({ transactions: [...OPENING, ...list] });
const limit = (id: string) => BUDGET_CATEGORIES.find((c) => c.id === id)!.defaultPaise;

describe('wallets and Wealth (plan §11.5)', () => {
  it('opens at Wealth ₹1,000 and Spending ₹2,500', () => {
    expect(wealth(state())).toBe(100_000);
    expect(walletBalance(state(), 'spending')).toBe(250_000);
  });

  const move = (type: Transaction['type'], from: string | null, to: string | null) =>
    withTx(tx('t', { type, amountPaise: 10_000, fromWalletId: from, toWalletId: to }));

  it.each([
    ['income into Savings', 'income', null, 'savings', 10_000],
    ['Spending → Savings', 'transfer', 'spending', 'savings', 10_000],
    ['Savings → Spending', 'transfer', 'savings', 'spending', -10_000],
    ['expense from Savings', 'expense', 'savings', null, -10_000],
    ['expense from Spending', 'expense', 'spending', null, 0],
  ] as const)('%s changes Wealth correctly', (_, type, from, to, change) => {
    expect(wealth(move(type, from, to)) - wealth(state())).toBe(change);
  });

  it('never changes total tracked money with a transfer', () => {
    expect(totalTracked(move('transfer', 'spending', 'savings'))).toBe(totalTracked(state()));
  });

  it('cancels a reversed transaction everywhere', () => {
    const expense = { type: 'expense', amountPaise: 5_000, fromWalletId: 'spending', categoryKey: 'diet' } as const;
    const s = withTx(
      tx('e', expense),
      tx('r', { type: 'reversal', amountPaise: 5_000, toWalletId: 'spending', categoryKey: 'diet', reversesId: 'e' }),
    );
    expect(walletBalance(s, 'spending')).toBe(250_000);
    expect(spent(s, ['diet'], '2027-01-01', '2027-01-31')).toBe(0);
  });
});

describe('budget (plan §11.2)', () => {
  it('balances salary to ₹0', () => {
    const out = ['send_home', 'rent', 'home_wifi', 'electricity', 'diet', 'misc', 'salary_savings'];
    expect(out.reduce((left, id) => left - limit(id), limit('salary'))).toBe(0);
  });

  it('targets ₹239.33 a day and ₹1,675.33 a week', () => {
    expect(dailyTarget(state(), '2027-01')).toBe(23_933);
    expect(weeklyTarget(state(), '2027-01')).toBe(167_533);
  });

  it('budgets ₹21,680 of spending in a normal month', () => {
    expect(spendingBudget(state(), '2027-01')).toBe(2_168_000);
  });

  it('uses the single survival line for its own month only', () => {
    const s = state({ budgets: [{ id: 'b', month: '2026-12', categoryKey: 'all', limitPaise: 250_000 }] });
    expect(spendingBudget(s, '2026-12')).toBe(250_000);
    expect(spendingBudget(s, '2027-01')).toBe(2_168_000);
  });

  it('carries an edited category forward', () => {
    const s = state({ budgets: [{ id: 'b', month: '2027-01', categoryKey: 'misc', limitPaise: 150_000 }] });
    expect(spendingBudget(s, '2026-12')).toBe(2_168_000);
    expect(spendingBudget(s, '2027-03')).toBe(2_218_000);
  });
});

describe('savings', () => {
  const saveMonthly = (months: number) =>
    withTx(
      ...Array.from({ length: months }, (_, i) =>
        tx(`m${i}`, {
          amountPaise: 2_502_000,
          toWalletId: 'savings',
          occurredOn: `2027-${String(i + 1).padStart(2, '0')}-01`,
        }),
      ),
    );

  it('measures a month as the change in Wealth', () => {
    expect(savedBetween(saveMonthly(3), '2027-02-01', '2027-02-28')).toBe(2_502_000);
  });

  it('crosses ₹3,00,000 in month 12 at ₹25,020 a month', () => {
    expect(wealth(saveMonthly(11))).toBeLessThan(30_000_000);
    expect(wealth(saveMonthly(12))).toBe(30_124_000);
  });

  it('remembers the peak after money is spent, but not a reversed typo', () => {
    const s = withTx(
      tx('a', { amountPaise: 3_000_000, toWalletId: 'savings' }),
      tx('b', { type: 'expense', amountPaise: 2_000_000, fromWalletId: 'savings' }),
      tx('typo', { amountPaise: 90_000_000, toWalletId: 'savings' }),
      tx('fix', { type: 'reversal', amountPaise: 90_000_000, fromWalletId: 'savings', reversesId: 'typo' }),
    );
    expect(peakWealth(s)).toBe(3_100_000);
  });
});

it('does not count the opening balance as money saved', () => {
  expect(savedBetween(state(), '2027-01-01', '2027-01-31')).toBe(0);
});
