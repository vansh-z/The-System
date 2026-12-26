/** Auto-rules: does a quest's own period meet its goal? (plan §7.7) */
import { addDays, dateOf } from './dates';
import { savedBetween, spent, wealth } from './ledger';
import { adherence, clearRun, dayResults, isClear } from './quests';
import { bestRecord, personalRecords } from './records';
import { questRun } from './streaks';
import type { QuestInstance, Rule, Stamp, State } from './types';

/**
 * `closing` is true once the quest locks. Limits ("spend at most", "adherence at least") look met from the
 * first minute, so they are judged only then.
 */
export function isMet(rule: Rule, quest: QuestInstance, state: State, at: Stamp, closing: boolean): boolean {
  const { periodStart: from, periodEnd: to } = quest;
  const inPeriod = (templateIds: string[]) => questsIn(quest, templateIds, state);

  switch (rule.kind) {
    case 'count_completed':
      return inPeriod(rule.templateIds).filter((q) => q.status === 'COMPLETED').length >= rule.min;
    case 'all_completed': {
      const quests = inPeriod(rule.templateIds);
      return dateOf(at) >= to && quests.length > 0 && quests.every((q) => q.status === 'COMPLETED');
    }
    case 'all_of':
      return rule.rules.every((part) => isMet(part, quest, state, at, closing));
    case 'adherence_at_least':
      return closing && (adherence(dayResults(state.instances), from, to) ?? 0) >= rule.pct;
    case 'wealth_at_least':
      return wealth(state) >= rule.paise;
    case 'savings_at_least':
      return savedBetween(state, from, to) >= rule.paise;
    case 'spend_at_most':
      return closing && spent(state, rule.categoryKeys, from, to) <= rule.paise;
    case 'penalties_at_most':
      return (
        closing &&
        state.penalties.filter((p) => p.status !== 'voided' && p.incurredOn >= from && p.incurredOn <= to).length <=
          rule.count
      );
    case 'todos_planned': {
      const tomorrow = addDays(quest.scheduledDate, 1);
      const planned = state.templates.filter(
        (t) =>
          t.category === 'todo' &&
          t.status === 'active' &&
          t.recurrence.kind === 'once' &&
          t.recurrence.date === tomorrow,
      );
      const moved = state.instances.filter(
        (q) => q.category === 'todo' && q.rescheduledFromId !== null && q.scheduledDate === tomorrow,
      );
      return planned.length + moved.length >= rule.min;
    }
    case 'expense_logged':
      return state.transactions.some(
        (t) =>
          t.type === 'expense' &&
          t.occurredOn === quest.scheduledDate &&
          !state.transactions.some((r) => r.reversesId === t.id),
      );
    case 'export_done':
      return state.auditLog.some((a) => a.action === 'export' && dateOf(a.at) >= from && dateOf(a.at) <= to);
    // Only from the quest's own day, because an earlier count can't close the month.
    case 'reconcile_done':
      return state.auditLog.some((a) => a.action === 'reconcile' && dateOf(a.at) >= quest.scheduledDate);
    case 'daily_clear':
      return dayResults(state.instances).some((day) => day.date === quest.scheduledDate && isClear(day));
    case 'clears_in_a_row':
      return clearRun(dayResults(state.instances).filter((day) => day.date >= quest.scheduledDate)).best >= rule.count;
    case 'run_at_least':
      return questRun([rule.templateId], state.instances).best >= rule.count;
    case 'records_at_least':
      return personalRecords(state.recordTypes, state.recordEntries).length >= rule.count;
    case 'best_at_least': {
      const type = state.recordTypes.find((t) => t.id === rule.recordTypeId);
      const best = type ? bestRecord(type, state.recordEntries) : null;
      return best !== null && best >= rule.value;
    }
    case 'all_baselines':
      return (
        state.recordTypes.some((type) => type.active) &&
        state.recordTypes.every((type) => !type.active || bestRecord(type, state.recordEntries) !== null)
      );
  }
}

const questsIn = ({ periodStart, periodEnd }: QuestInstance, templateIds: string[], state: State) =>
  state.instances.filter(
    (q) =>
      templateIds.includes(q.templateId) &&
      q.scheduledDate >= periodStart &&
      q.scheduledDate <= periodEnd &&
      q.status !== 'RESCHEDULED',
  );

/** How far each counted part of a goal is, for QUEST INFO. Empty for goals that are not a count. */
export function ruleProgress(
  rule: Rule,
  quest: QuestInstance,
  state: State,
): { templateIds: string[]; done: number; goal: number }[] {
  if (rule.kind === 'all_of') return rule.rules.flatMap((part) => ruleProgress(part, quest, state));
  if (rule.kind !== 'count_completed' && rule.kind !== 'all_completed') return [];
  const { templateIds } = rule;
  const quests = questsIn(quest, templateIds, state);
  const done = quests.filter((q) => q.status === 'COMPLETED').length;
  return [{ templateIds, done, goal: rule.kind === 'count_completed' ? rule.min : quests.length }];
}
