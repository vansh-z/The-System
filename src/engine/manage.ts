/** Changing the quests themselves: the editor, pause and archive, and days off (plan §7.6, §7.10). */
import { CHAINS, MAX_QUEST_XP, MAX_TRANSACTION_PAISE } from '../config/rules';
import { addDays, dateOf, isDate, isStamp, isTime } from './dates';
import { voidPenalty } from './penalties';
import { createInstance, firstDay, isSingleDay, NOT_NEEDED, occurrence } from './quests';
import { mentions, ruleLimits } from './rules';
import { EngineError, need, type Tx } from './store';
import { act, correctionProblem, overrideReason } from './tick';
import type { Category, DayOverride, LocalDate, Now, QuestTemplate, Recurrence, Result, Stamp, State } from './types';

const KINDS: Record<Category, Recurrence['kind'][]> = {
  daily: ['weekly', 'everyNDays'],
  weekly: ['period'],
  monthly: ['monthly', 'period', 'everyNWeeks'],
  side: ['period', 'weekly'],
  main: ['once'],
  urgent: ['once'],
  todo: ['once'],
  system: [],
};
const MANDATORY: Category[] = ['daily', 'weekly', 'monthly', 'urgent'];
/** Money and review quests never cost money (plan §10.5). */
const PENALIZED: Category[] = ['daily', 'weekly', 'urgent'];

const isDay = (day: number, last: number) => Number.isInteger(day) && day >= 1 && day <= last;
const isAmount = (value: number, max: number) => Number.isSafeInteger(value) && value >= 0 && value <= max;

function check(quest: QuestTemplate, at: Stamp): void {
  const { category, recurrence, mandatory, penaltyPaise, deadlineAt } = quest;
  need(quest.name.trim() !== '', 'name_required');
  need(quest.stat === null || ['HP', 'INT', 'CHA'].includes(quest.stat), 'bad_stat');
  need(isAmount(quest.xp, MAX_QUEST_XP), 'bad_xp');
  need([quest.timeStart, quest.timeEnd].every((time) => time === null || isTime(time)), 'bad_time');

  need(KINDS[category].includes(recurrence.kind), 'bad_recurrence');
  if (recurrence.kind === 'weekly') need(recurrence.days.length > 0 && recurrence.days.every((d) => isDay(d, 7)), 'days_required');
  if (recurrence.kind === 'everyNDays') need(isDay(recurrence.n, 365) && isDate(recurrence.anchor), 'bad_recurrence');
  if (recurrence.kind === 'monthly') need(typeof recurrence.day === 'string' || isDay(recurrence.day, 31), 'bad_month_day');

  need(!mandatory || MANDATORY.includes(category), 'bad_penalty');
  need(isAmount(penaltyPaise, MAX_TRANSACTION_PAISE), 'bad_amount');
  need(penaltyPaise === 0 || (mandatory && PENALIZED.includes(category)), 'bad_penalty');

  need(category !== 'main' || CHAINS.some(({ id }) => id === quest.chain), 'bad_chain');
  need(quest.dueDate === null || isDate(quest.dueDate), 'bad_date');
  need(category !== 'urgent' || (deadlineAt !== null && isStamp(deadlineAt)), 'deadline_required');
  need(category !== 'urgent' || deadlineAt! > at, 'past_deadline');

  const limits = quest.rule ? ruleLimits(quest.rule) : [];
  need(limits.every(({ value, min, max }) => Number.isSafeInteger(value) && value >= min && value <= max), 'bad_limit');
  need(!quest.moneyAction || isAmount(quest.moneyAction.amountPaise, MAX_TRANSACTION_PAISE), 'bad_amount');
}

/** The first day a new or resumed quest is listed, never earlier than a start that was already planned. */
function startOf(quest: QuestTemplate, planned: LocalDate | null, at: Stamp): LocalDate {
  const first = firstDay(quest, { date: dateOf(at), time: at.slice(11) });
  return planned !== null && planned > first ? planned : first;
}

/**
 * A milestone or urgent quest has one instance and no later one, so an edit, pause or archive must reach it.
 * One that already has an answer is history and stays as it was.
 */
function syncOnce(tx: Tx, id: string, at: Stamp): void {
  const template = tx.get('templates', id)!;
  const quest = tx.get('instances', `${id}:once`);
  if (template.recurrence.kind !== 'once' || !quest) return;
  if (quest.status !== 'PENDING' && quest.statusReason !== NOT_NEEDED) return;
  const active = template.status === 'active';
  const when = occurrence({ ...template, status: 'active', startDate: null, endDate: null }, dateOf(at));
  if (!when) return; // a to-do of an earlier day
  const fresh = createInstance(template, when, tx.state.settings);
  tx.update('instances', quest.id, {
    ...fresh,
    rescheduledFromId: quest.rescheduledFromId,
    scheduledDate: template.deadlineAt ? fresh.scheduledDate : quest.scheduledDate,
    status: active ? 'PENDING' : 'EXCUSED',
    statusReason: active ? null : NOT_NEEDED,
    resolvedAt: active ? null : at,
  });
}

/** Adds a quest, or edits one. An edit never changes the reward, or a due date that is set. Quests already on the list keep what they had when they appeared. */
export function saveTemplate(state: State, now: Now, quest: QuestTemplate): Result {
  return act(state, now, (tx, at) => {
    const existing = tx.get('templates', quest.id);
    need(!existing || existing.category === quest.category, 'bad_category');
    check(quest, at);
    const next = { ...quest, name: quest.name.trim() };
    if (!existing) {
      // A to-do has its own date.
      if (quest.category !== 'todo') {
        next.startDate = startOf(next, next.startDate, at);
        next.sortOrder = Math.max(-1, ...tx.state.templates.map((t) => t.sortOrder)) + 1;
      }
      tx.insert('templates', next);
      return;
    }
    const { status, endDate, activates, retires, sortOrder, xp, xpTiers, stat, bonusPoint, skill, achievement } = existing;
    const fixed = { status, endDate, activates, retires, sortOrder, xp, xpTiers, stat, bonusPoint, skill, achievement, dueDate: existing.dueDate ?? next.dueDate };
    // An edit starts with the next day, so a weekday added today must not list a quest whose time may be over.
    const today = dateOf(at);
    const added = ['weekly', 'everyNDays'].includes(quest.recurrence.kind) && !occurrence(existing, today) && occurrence({ ...next, status, startDate: existing.startDate, endDate }, today);
    const startDate = added ? addDays(today, 1) : existing.startDate;
    tx.update('templates', quest.id, { ...next, ...fixed, startDate });
    syncOnce(tx, quest.id, at);
    tx.audit(at, 'template', quest.id, 'edit', null);
  });
}

/** True when a milestone switched this quest off for good (Duolingo, once the course starts). */
export const isRetired = (quest: QuestTemplate, today: LocalDate) => quest.endDate !== null && quest.endDate < today;

/** Pauses, archives or resumes quests. The ones already on today's list stay there. */
export function setTemplateStatus(state: State, now: Now, ids: string[], status: QuestTemplate['status']): Result {
  return act(state, now, (tx, at) => {
    for (const id of ids) {
      const quest = tx.get('templates', id);
      if (!quest) throw new EngineError('not_found');
      const resumes = status === 'active';
      if (quest.status === status && !(resumes && isRetired(quest, dateOf(at)))) continue; // a double tap
      need(!resumes || quest.deadlineAt === null || quest.deadlineAt > at, 'past_deadline');
      tx.update('templates', id, resumes ? { status, startDate: startOf(quest, quest.startDate, at), endDate: null } : { status });
      syncOnce(tx, id, at);
      tx.audit(at, 'template', id, status, null);
    }
  });
}

/** Weekly and monthly goals that count this quest. Without it they can't be met. */
export const goalsCounting = (templates: QuestTemplate[], id: string, status: QuestTemplate['status'] = 'active'): QuestTemplate[] =>
  templates.filter(
    (goal) => ['weekly', 'monthly'].includes(goal.category) && goal.status === status && goal.rule !== null && mentions(goal.rule, id),
  );

// ── Days off ────────────────────────────────────────────────────────────────

export function addOverride(state: State, now: Now, override: DayOverride): Result {
  return act(state, now, (tx, at) => {
    const { startDate, endDate } = override;
    need(isDate(startDate) && isDate(endDate), 'bad_date');
    need(startDate <= endDate, 'bad_range');
    if (!tx.insert('overrides', override)) return;
    tx.audit(at, 'override', override.id, 'add', override.kind);
    // Someone who was ill enters the days afterwards. What failed by itself then can still be corrected, so it is excused.
    for (const quest of tx.state.instances) {
      const covered = startDate <= quest.periodStart && endDate >= quest.periodEnd;
      const mandatory = quest.mandatory || quest.category === 'system';
      if (!covered || !mandatory || quest.statusReason !== 'locked' || correctionProblem(quest, at) !== null) continue;
      voidPenalty(tx, quest.id, at);
      tx.update('instances', quest.id, { status: 'EXCUSED', statusReason: overrideReason(override), resolvedAt: at });
    }
  });
}

/** Ends days off from today on. Days already passed stay excused, and so does a week they covered. */
export function endOverride(state: State, now: Now, id: string): Result {
  return act(state, now, (tx, at) => {
    const override = tx.get('overrides', id);
    if (!override) throw new EngineError('not_found');
    const yesterday = addDays(dateOf(at), -1);
    if (override.endDate <= yesterday) return;
    const cancelled = override.startDate > yesterday;
    tx.update('overrides', id, { endDate: yesterday });
    for (const quest of tx.state.instances) {
      if (quest.status !== 'EXCUSED' || quest.statusReason !== overrideReason(override)) continue;
      if (quest.periodEnd <= yesterday || !(cancelled || isSingleDay(quest))) continue;
      tx.update('instances', quest.id, { status: 'PENDING', statusReason: null, resolvedAt: null });
      tx.reopened.add(quest.scheduledDate);
    }
    tx.audit(at, 'override', id, 'end', override.kind);
  });
}
