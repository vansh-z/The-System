/** Wallets, budget and Wealth, all derived from transactions (plan §11). Integer paise only. */
import type { LocalDate, State, Transaction } from './types';

const DAYS_IN_BUDGET_MONTH = 30;

/** Drops reversed transactions together with their reversals, so a correction leaves no trace in any total. */
export function effective(transactions: Transaction[]): Transaction[] {
  const reversed = new Set(transactions.map((t) => t.reversesId));
  return transactions.filter((t) => t.type !== 'reversal' && !reversed.has(t.id));
}

const change = (t: Transaction, walletIds: Set<string>) =>
  (t.toWalletId !== null && walletIds.has(t.toWalletId) ? t.amountPaise : 0) -
  (t.fromWalletId !== null && walletIds.has(t.fromWalletId) ? t.amountPaise : 0);

const total = (transactions: Transaction[], walletIds: Set<string>) =>
  transactions.reduce((sum, t) => sum + change(t, walletIds), 0);

const savingsIds = (state: State) => new Set(state.wallets.filter((w) => w.kind === 'savings').map((w) => w.id));

export const walletBalance = (state: State, walletId: string) => total(state.transactions, new Set([walletId]));
export const wealth = (state: State) => total(state.transactions, savingsIds(state));
/** Wealth as it was at the end of `date`. */
export const wealthOn = (state: State, date: LocalDate) =>
  total(effective(state.transactions).filter((t) => t.occurredOn <= date), savingsIds(state));
export const totalTracked = (state: State) => total(state.transactions, new Set(state.wallets.map((w) => w.id)));

/** Highest Wealth ever held. Ladder steps use this, so spending later never takes one away. */
export function peakWealth(state: State): number {
  const ids = savingsIds(state);
  let now = 0;
  let peak = 0;
  for (const t of effective(state.transactions).sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))) {
    now += change(t, ids);
    peak = Math.max(peak, now);
  }
  return peak;
}

const inRange = (from: LocalDate, to: LocalDate) => (t: Transaction) => t.occurredOn >= from && t.occurredOn <= to;

/** Change in Wealth over a period. The opening balance was there before, so it is not a saving. */
export const savedBetween = (state: State, from: LocalDate, to: LocalDate) =>
  total(
    effective(state.transactions).filter(inRange(from, to)).filter((t) => t.type !== 'opening'),
    savingsIds(state),
  );

export const spent = (state: State, categoryKeys: string[], from: LocalDate, to: LocalDate) =>
  effective(state.transactions)
    .filter(inRange(from, to))
    .filter((t) => t.type === 'expense' && t.categoryKey !== null && categoryKeys.includes(t.categoryKey))
    .reduce((sum, t) => sum + t.amountPaise, 0);

/** A category's limit: this month's, else the latest earlier edit, else the default. */
export function limitFor(state: State, categoryKey: string, month: string): number {
  const latest = state.budgets
    .filter((b) => b.categoryKey === categoryKey && b.month <= month)
    .sort((a, b) => b.month.localeCompare(a.month))[0];
  return latest?.limitPaise ?? state.budgetCategories.find((c) => c.id === categoryKey)?.defaultPaise ?? 0;
}

export const sumLimits = (state: State, month: string, kinds: string[]) =>
  state.budgetCategories
    .filter((c) => kinds.includes(c.kind))
    .reduce((sum, c) => sum + limitFor(state, c.id, month), 0);

/** Everything planned to leave Spending as an expense. A survival month has one 'all' line instead. */
export function spendingBudget(state: State, month: string): number {
  const survival = state.budgets.find((b) => b.month === month && b.categoryKey === 'all');
  return survival?.limitPaise ?? sumLimits(state, month, ['fixed', 'daily']);
}

const targetFor = (state: State, month: string, days: number) =>
  Math.floor((sumLimits(state, month, ['daily']) * days) / DAYS_IN_BUDGET_MONTH);

export const dailyTarget = (state: State, month: string) => targetFor(state, month, 1);
export const weeklyTarget = (state: State, month: string) => targetFor(state, month, 7);
