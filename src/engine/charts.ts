/** Numbers over time for the Log's charts (plan §13). Nothing is shown from before the game started. */
import { wealthTrack } from './budget';
import { addDays, dateOf, eachDay, monthEnd, monthOf, monthStart, weekStart } from './dates';
import { spent, wealthOn } from './ledger';
import { adherence, dayResults, startDay } from './quests';
import { status } from './status';
import type { LocalDate, Stat, State } from './types';

const WEEKS = 12;
const DAYS = 30;
const MONTHS = 12;

/** First days of the last 12 weeks. */
function weeks(state: State, today: LocalDate): LocalDate[] {
  const last = weekStart(today);
  const all = Array.from({ length: WEEKS }, (_, i) => addDays(last, (i + 1 - WEEKS) * 7));
  return all.filter((from) => from >= weekStart(startDay(state.settings)));
}

/** First days of the last 12 months. */
function months(state: State, today: LocalDate): LocalDate[] {
  const list = [monthStart(today)];
  while (list.length < MONTHS) list.unshift(monthStart(addDays(list[0], -1)));
  return list.filter((from) => from >= monthStart(startDay(state.settings)));
}

export function weeklyAdherence(state: State, today: LocalDate): { from: LocalDate; pct: number | null }[] {
  const days = dayResults(state.instances);
  return weeks(state, today).map((from) => ({ from, pct: adherence(days, from, addDays(from, 6)) }));
}

export function dailyXp(state: State, today: LocalDate): { date: LocalDate; xp: number }[] {
  const first = startDay(state.settings);
  const start = addDays(today, 1 - DAYS);
  const totals = new Map(eachDay(start < first ? first : start, today).map((date) => [date, 0]));
  for (const { at, amount } of state.xpEvents) {
    const total = totals.get(dateOf(at));
    if (total !== undefined) totals.set(dateOf(at), total + amount);
  }
  return [...totals].map(([date, xp]) => ({ date, xp }));
}

/** The five stats at the end of each week. Wealth has its own chart. */
export function statHistory(state: State, today: LocalDate): { from: LocalDate; stats: Record<Stat, number> }[] {
  return weeks(state, today).map((from) => {
    const next = addDays(from, 7);
    return { from, stats: status({ ...state, statEvents: state.statEvents.filter(({ at }) => at < next) }).stats };
  });
}

/** Wealth at each month end, or today, next to where the paths to the goals are then. */
export function wealthByMonth(state: State, today: LocalDate): { month: string; wealthPaise: number; pathsPaise: number[] }[] {
  return months(state, today).map((from) => {
    const end = monthEnd(from) < today ? monthEnd(from) : today;
    const pathsPaise = wealthTrack(state, end).map(({ expectedPaise }) => expectedPaise);
    return { month: monthOf(from), wealthPaise: wealthOn(state, end), pathsPaise };
  });
}

export type CategorySpend = { id: string; name: string; months: { month: string; paise: number }[] };

export function monthlySpend(state: State, today: LocalDate): CategorySpend[] {
  return state.budgetCategories
    .map(({ id, name }) => ({
      id,
      name,
      months: months(state, today).map((from) => ({ month: monthOf(from), paise: spent(state, [id], from, monthEnd(from)) })),
    }))
    .filter((category) => category.months.some(({ paise }) => paise > 0));
}
