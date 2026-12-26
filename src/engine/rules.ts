/** Auto-rules: does a quest's own period meet its goal? (plan §7.7) */
import { MAX_TRANSACTION_PAISE } from '../config/rules';
import { addDays, dateOf } from './dates';
import { savedBetween, spent, wealth } from './ledger';
import { adherence, clearRun, dayResults, isClear } from './quests';
import { bestRecord, paidRecords } from './records';
import { questRun, towards } from './streaks';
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
      const allDone = quests.length > 0 && quests.every((q) => q.status === 'COMPLETED');
      return dateOf(at) >= to && allDone && movedOut(quest, rule.templateIds, state) === 0;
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
      return clearsSince(quest, state).best >= rule.count;
    case 'run_at_least':
      return questRun([rule.templateId], state.instances).best >= rule.count;
    case 'records_at_least':
      return paidRecords(state).size >= rule.count;
    case 'best_at_least': {
      const type = state.recordTypes.find((t) => t.id === rule.recordTypeId);
      const best = type ? bestRecord(type, state.recordEntries) : null;
      return best !== null && best >= rule.value;
    }
    case 'chain_completed': {
      const others = chainQuests(quest, state);
      return others.length > 0 && others.every((q) => q.status === 'COMPLETED');
    }
    case 'all_baselines':
      return (
        state.recordTypes.some((type) => type.active) &&
        state.recordTypes.every((type) => !type.active || bestRecord(type, state.recordEntries) !== null)
      );
  }
}

/** The other milestones of a quest's chain. An archived one is excused and doesn't count. */
const chainQuests = ({ id, chain }: QuestInstance, state: State) =>
  state.instances.filter((q) => q.category === 'main' && q.chain === chain && q.id !== id && q.status !== 'EXCUSED');

/** Daily Quest clears in a row, from the day the quest was issued. */
const clearsSince = ({ scheduledDate }: QuestInstance, state: State) =>
  clearRun(dayResults(state.instances).filter((day) => day.date >= scheduledDate));

const questsIn = ({ periodStart, periodEnd }: QuestInstance, templateIds: string[], state: State) =>
  state.instances.filter(
    (q) =>
      templateIds.includes(q.templateId) &&
      q.scheduledDate >= periodStart &&
      q.scheduledDate <= periodEnd &&
      q.status !== 'RESCHEDULED',
  );

/** Quests of the period that were moved past its end. They are missing from it. */
const movedOut = ({ periodStart, periodEnd }: QuestInstance, templateIds: string[], state: State) =>
  state.instances.filter(
    (q) =>
      q.status === 'RESCHEDULED' &&
      templateIds.includes(q.templateId) &&
      q.scheduledDate >= periodStart &&
      q.scheduledDate <= periodEnd &&
      q.statusReason! > periodEnd,
  ).length;

/** How far each counted part of a goal is, for QUEST INFO. Empty for goals that are not a count. No template ids means days with a clear. */
export function ruleProgress(
  rule: Rule,
  quest: QuestInstance,
  state: State,
): { templateIds: string[]; done: number; goal: number }[] {
  if (rule.kind === 'all_of') return rule.rules.flatMap((part) => ruleProgress(part, quest, state));
  if (rule.kind === 'chain_completed') {
    const others = chainQuests(quest, state);
    const done = others.filter((q) => q.status === 'COMPLETED').length;
    return [{ templateIds: others.map((q) => q.templateId), done, goal: others.length }];
  }
  if (rule.kind === 'clears_in_a_row') return [{ templateIds: [], done: towards(clearsSince(quest, state), rule.count), goal: rule.count }];
  if (rule.kind === 'run_at_least') {
    const { templateId, count } = rule;
    return [{ templateIds: [templateId], done: towards(questRun([templateId], state.instances), count), goal: count }];
  }
  if (rule.kind !== 'count_completed' && rule.kind !== 'all_completed') return [];
  const { templateIds } = rule;
  const quests = questsIn(quest, templateIds, state);
  const done = quests.filter((q) => q.status === 'COMPLETED').length;
  return [{ templateIds, done, goal: rule.kind === 'count_completed' ? rule.min : quests.length + movedOut(quest, templateIds, state) }];
}

/** True when the goal counts this quest. */
export function mentions(rule: Rule, templateId: string): boolean {
  if (rule.kind === 'all_of') return rule.rules.some((part) => mentions(part, templateId));
  if (rule.kind === 'run_at_least') return rule.templateId === templateId;
  return 'templateIds' in rule && rule.templateIds.includes(templateId);
}

/** The numbers of a goal that the player may change, in order. */
export type RuleLimit = { rule: Rule; value: number; min: number; max: number };

/** Rebuilds a goal, asking `change` for each number in it. */
function mapLimits(rule: Rule, change: (limit: RuleLimit) => number): Rule {
  const ask = (value: number, min: number, max: number) => change({ rule, value, min, max });
  switch (rule.kind) {
    case 'all_of':
      return { ...rule, rules: rule.rules.map((part) => mapLimits(part, change)) };
    case 'count_completed':
    case 'todos_planned':
      return { ...rule, min: ask(rule.min, 1, 1_000) };
    case 'adherence_at_least':
      return { ...rule, pct: ask(rule.pct, 1, 100) };
    case 'savings_at_least':
    case 'spend_at_most':
      return { ...rule, paise: ask(rule.paise, 0, MAX_TRANSACTION_PAISE) };
    case 'penalties_at_most':
      return { ...rule, count: ask(rule.count, 0, 1_000) };
    default:
      return rule;
  }
}

export function ruleLimits(rule: Rule): RuleLimit[] {
  const limits: RuleLimit[] = [];
  mapLimits(rule, (limit) => (limits.push(limit), limit.value));
  return limits;
}

/** The same goal with new numbers, in the order of `ruleLimits`. */
export function withLimits(rule: Rule, values: number[]): Rule {
  let next = 0;
  return mapLimits(rule, () => values[next++]);
}
