/** Streaks and DET milestones (plan §5.5). */
import { STREAK_MILESTONES, STREAK_MILESTONE_STEP } from '../config/rules';
import type { QuestInstance, QuestStatus, StreakHabit } from './types';

/** 'open' means not decided yet: nothing after it counts until it is. */
export type Outcome = 'done' | 'missed' | 'skip' | 'open';
export type Run = { current: number; best: number };

export function runs(outcomes: Outcome[]): Run {
  let current = 0;
  let best = 0;
  for (const outcome of outcomes) {
    if (outcome === 'open') break;
    if (outcome === 'done') best = Math.max(best, ++current);
    if (outcome === 'missed') current = 0;
  }
  return { current, best };
}

/** How far a run is on the way to `goal`. A goal once reached stays reached; until then only the current run can get there. */
export const towards = ({ current, best }: Run, goal: number) => (best >= goal ? goal : current);

export function milestonesUpTo(days: number): number[] {
  const reached = STREAK_MILESTONES.filter((milestone) => milestone <= days);
  const last = STREAK_MILESTONES[STREAK_MILESTONES.length - 1];
  for (let next = last + STREAK_MILESTONE_STEP; next <= days; next += STREAK_MILESTONE_STEP) reached.push(next);
  return reached;
}

/** The first milestone after `best` days. Milestones pay once, so it depends on the best streak, not the current one. */
export const nextMilestone = (best: number): number =>
  milestonesUpTo(best + STREAK_MILESTONES[STREAK_MILESTONES.length - 1]).find((days) => days > best)!;

function outcomeOf(statuses: QuestStatus[]): Outcome {
  if (statuses.includes('FAILED')) return 'missed';
  if (statuses.includes('PENDING')) return 'open';
  return statuses.every((status) => status === 'COMPLETED') ? 'done' : 'skip';
}

/** Consecutive scheduled dates on which every listed quest was completed. */
export function questRun(templateIds: string[], instances: QuestInstance[]): Run {
  const byDate = new Map<string, QuestStatus[]>();
  for (const quest of instances) {
    if (!templateIds.includes(quest.templateId) || quest.rescheduledFromId !== null) continue;
    byDate.set(quest.scheduledDate, [...(byDate.get(quest.scheduledDate) ?? []), quest.status]);
  }
  return runs([...byDate.keys()].sort().map((date) => outcomeOf(byDate.get(date)!)));
}

/** Days until the closest DET point of any tracked streak, or null when none is tracked. */
export function daysToNextPoint(habits: StreakHabit[], instances: QuestInstance[]): number | null {
  const waits = habits
    .filter((habit) => habit.active)
    .map((habit) => {
      const { current, best } = habitStreak(habit, instances);
      return nextMilestone(best) - current;
    });
  return waits.length === 0 ? null : Math.min(...waits);
}

export const habitStreak = (habit: StreakHabit, instances: QuestInstance[]) => questRun(habit.templateIds, instances);
