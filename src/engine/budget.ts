/** Budget and savings figures for the Wallet and STATUS, all derived from transactions (plan §11). */
import { JOURNEY_START, WEALTH_GOALS, WEALTH_GOAL_END } from '../config/rules';
import { dateOf, daysBetween, monthEnd, monthOf, monthStart } from './dates';
import { effective, limitFor, spendingBudget, spent, sumLimits, wealth } from './ledger';
import type { LocalDate, MoneyAction, State } from './types';

export type CategoryBudget = {
  id: string;
  name: string;
  spentPaise: number;
  /** False for a category that never has a budget. A budget can also be ₹0. */
  budgeted: boolean;
  limitPaise: number;
  /** What the budget allows by today, spread evenly over the month. */
  pacePaise: number;
};

export type MonthSummary = {
  categories: CategoryBudget[];
  /** The whole Spending budget minus what was paid from Spending. */
  leftPaise: number;
  /** Null in a survival month, which has no savings plan. */
  projectedSavingsPaise: number | null;
};

const dailyKeys = (state: State) => state.budgetCategories.filter((c) => c.kind === 'daily').map((c) => c.id);

export function monthSummary(state: State, date: LocalDate): MonthSummary {
  const month = monthOf(date);
  const [from, to] = [monthStart(date), monthEnd(date)];
  const pace = (limitPaise: number) =>
    Math.floor((limitPaise * (daysBetween(from, date) + 1)) / (daysBetween(from, to) + 1));

  const categories = state.budgetCategories
    .filter((category) => ['fixed', 'daily', 'unbudgeted'].includes(category.kind))
    .map(({ id, name, kind }) => {
      const limitPaise = limitFor(state, id, month);
      return { id, name, kind, limitPaise, spentPaise: spent(state, [id], from, to), pacePaise: pace(limitPaise) };
    })
    .filter((category) => category.kind !== 'unbudgeted' || category.spentPaise > 0);

  const spendingIds = state.wallets.filter((wallet) => wallet.kind === 'spending').map((wallet) => wallet.id);
  const paid = effective(state.transactions)
    .filter((t) => t.type === 'expense' && t.occurredOn >= from && t.occurredOn <= to)
    .filter((t) => t.fromWalletId !== null && spendingIds.includes(t.fromWalletId))
    .reduce((sum, t) => sum + t.amountPaise, 0);

  const survival = state.budgets.some((budget) => budget.month === month && budget.categoryKey === 'all');
  const planned = sumLimits(state, month, ['transfer']) + limitFor(state, 'startup', month);
  const underPace = categories
    .filter((category) => category.kind === 'daily')
    .reduce((sum, category) => sum + category.pacePaise - category.spentPaise, 0);

  return {
    categories: categories.map(({ kind, ...category }) => ({ ...category, budgeted: kind !== 'unbudgeted' })),
    leftPaise: spendingBudget(state, month) - paid,
    projectedSavingsPaise: survival ? null : planned + underPace,
  };
}

/** Diet + Misc on one day, for the daily target. */
export const spentToday = (state: State, date: LocalDate) => spent(state, dailyKeys(state), date, date);

/** The month-end sweep has no usual amount and no category: it moves what is left. */
export const isSweep = ({ type, categoryKey }: MoneyAction) => type === 'transfer' && categoryKey === null;

/** Unspent Diet + Misc this month, for Sweep the Leftovers. A survival month has one budget for everything. */
export function leftover(state: State, date: LocalDate): number {
  const { projectedSavingsPaise, leftPaise } = monthSummary(state, date);
  if (projectedSavingsPaise === null) return Math.max(0, leftPaise);
  return Math.max(0, sumLimits(state, monthOf(date), ['daily']) - spent(state, dailyKeys(state), monthStart(date), monthEnd(date)));
}

export type GoalTrack = { name: string; goalPaise: number; expectedPaise: number; aheadPaise: number };

/** Where Wealth should be on `date` on a straight line to each goal. */
export function wealthTrack(state: State, date: LocalDate): GoalTrack[] {
  const savings = new Set(state.wallets.filter((wallet) => wallet.kind === 'savings').map((wallet) => wallet.id));
  const opening = effective(state.transactions)
    .filter((t) => t.type === 'opening' && t.toWalletId !== null && savings.has(t.toWalletId))
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const total = daysBetween(JOURNEY_START, WEALTH_GOAL_END);
  const elapsed = Math.min(total, Math.max(0, daysBetween(JOURNEY_START, date)));
  return WEALTH_GOALS.map(({ name, paise }) => {
    const expectedPaise = opening + Math.floor(((paise - opening) * elapsed) / total);
    return { name, goalPaise: paise, expectedPaise, aheadPaise: wealth(state) - expectedPaise };
  });
}

export function daysSinceBackup(state: State, today: LocalDate): number {
  const last = state.auditLog.findLast((entry) => entry.action === 'export');
  return Math.max(0, daysBetween(last ? dateOf(last.at) : JOURNEY_START, today));
}
