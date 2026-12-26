/** One finished day in numbers, for the morning report (plan §13). */
import { dateOf } from './dates';
import { spent } from './ledger';
import { dayResults } from './quests';
import { habitStreak } from './streaks';
import type { LocalDate, State } from './types';

export type DayReport = {
  /** Mandatory daily quests. `open` ones can still be answered until noon. */
  done: number;
  total: number;
  open: number;
  xp: number;
  penaltyPaise: number;
  spentPaise: number;
  /** Running streaks, in days. */
  streaks: { name: string; days: number }[];
};

/** Null when the day had no quests. */
export function dayReport(state: State, date: LocalDate): DayReport | null {
  const day = dayResults(state.instances).find((result) => result.date === date);
  if (!day) return null;
  return {
    done: day.done,
    total: day.done + day.missed + day.open,
    open: day.open,
    xp: state.xpEvents.filter((event) => dateOf(event.at) === date).reduce((sum, event) => sum + event.amount, 0),
    penaltyPaise: state.penalties
      .filter((penalty) => penalty.incurredOn === date && penalty.status !== 'voided' && penalty.status !== 'waived')
      .reduce((sum, penalty) => sum + penalty.amountPaise, 0),
    spentPaise: spent(state, state.budgetCategories.map((category) => category.id), date, date),
    streaks: state.habits
      .filter((habit) => habit.active)
      .map((habit) => ({ name: habit.name, days: habitStreak(habit, state.instances).current }))
      .filter((streak) => streak.days > 0),
  };
}
