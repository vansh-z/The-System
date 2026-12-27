/** The System tick (plan §4.1): brings the world up to `now`. Idempotent, and the same however often it runs. */
import {
  CORRECTION_MAX_DAYS,
  DAILY_CLEAR_XP,
  JOB_CHANGE,
  JOURNEY_START,
  PENALTY_ZONE,
  RECORD_XP,
  STREAK_XP,
  TODO_XP_PER_DAY,
  WEALTH_LADDER,
  XP,
} from '../config/rules';
import { unlockEarned } from './achievements';
import { addDays, dateOf, daysBetween, eachDay, noonAfter, stamp } from './dates';
import { peakWealth } from './ledger';
import { chargePenalty, opensPenaltyZone } from './penalties';
import { BLANK_TEMPLATE, createInstance, dayResults, FEAT, firstDay, isClear, isRestDay, isSingleDay, NOT_NEEDED, occurrence, questXp, type DayResult } from './quests';
import { paidRecords, personalRecords, recordValue } from './records';
import { isMet } from './rules';
import { status } from './status';
import { EngineError, Tx, type Reward } from './store';
import { habitStreak, milestonesUpTo } from './streaks';
import type { DayOverride, LocalDate, Notice, Now, QuestInstance, QuestTemplate, Result, Stamp, State, Stat } from './types';

const AUTO = 'auto';
/** Links an excused quest to the days off behind it, so ending them can give it back. */
export const overrideReason = ({ id }: DayOverride) => `override:${id}`;

const pending = (state: State) => state.instances.filter((quest) => quest.status === 'PENDING');

export function complete(tx: Tx, quest: QuestInstance, at: Stamp, reason: string | null): void {
  const todosPaid = tx.state.instances.filter(
    (q) => q.category === 'todo' && q.scheduledDate === quest.scheduledDate && tx.paidXp(`quest:${q.id}`) > 0,
  ).length;
  const xp = quest.category === 'todo' && todosPaid >= TODO_XP_PER_DAY ? 0 : questXp(quest);
  tx.setReward(`quest:${quest.id}`, { xp, attrs: quest.statXp ?? (quest.stat ? { [quest.stat]: xp } : {}), point: quest.bonusPoint }, at, quest.name);
  tx.update('instances', quest.id, { status: 'COMPLETED', statusReason: reason, resolvedAt: at });
}

export function fail(tx: Tx, quest: QuestInstance, at: Stamp, reason: string): void {
  tx.update('instances', quest.id, { status: 'FAILED', statusReason: reason, resolvedAt: at });
  chargePenalty(tx, quest);
}

/** Call this before the change that takes something back. */
export function startUndo(tx: Tx, at: Stamp): void {
  tx.undoing ??= new Set(
    tx.state.instances
      .filter((quest) => isUndoable(quest, at) && isMet(quest.rule!, quest, tx.state, at, false))
      .map(({ id }) => id),
  );
}

/** Completed by its rule, and an undo can still reach it. */
const isUndoable = (quest: QuestInstance, at: Stamp) =>
  quest.rule !== null && quest.status === 'COMPLETED' && quest.statusReason === AUTO && at < undoUntil(quest);

export function reopen(tx: Tx, quest: QuestInstance, at: Stamp): void {
  startUndo(tx, at);
  if (quest.mandatory && quest.category === 'daily') tx.reopened.add(quest.scheduledDate);
  tx.reopenedTemplates.add(quest.templateId);
  tx.setReward(`quest:${quest.id}`, {}, at, `${quest.name} (reversed)`);
  tx.update('instances', quest.id, { status: 'PENDING', statusReason: null, resolvedAt: null, tierCounts: null, distanceM: null });
}

function generate(tx: Tx, date: LocalDate): void {
  for (const template of tx.state.templates) {
    const when = occurrence(template, date);
    if (when) tx.insert('instances', createInstance(template, when, tx.state.settings));
  }
}

function applyOverrides(tx: Tx, at: Stamp): void {
  for (const quest of pending(tx.state)) {
    const override = tx.state.overrides.find((o) => o.startDate <= quest.periodStart && o.endDate >= quest.periodEnd);
    if (!override || !(quest.mandatory || quest.category === 'system')) continue;
    // A real deadline doesn't wait for a day off, so the quest can still be done until then.
    if (quest.category === 'urgent' && at < quest.lockAt!) continue;
    tx.update('instances', quest.id, { status: 'EXCUSED', statusReason: overrideReason(override), resolvedAt: at });
  }
}

/** Completes quests whose rule is now met, and reopens unlocked ones that an undo leaves unmet. */
function applyRules(tx: Tx, at: Stamp): void {
  for (const quest of tx.state.instances) {
    const open = quest.lockAt === null || at < quest.lockAt;
    if (!quest.rule || !open) continue;
    if (quest.status === 'PENDING' && isMet(quest.rule, quest, tx.state, at, false)) complete(tx, quest, at, AUTO);
    // Only an undo takes a reward back, and only one whose rule was still met before it (plan §7.7).
    const undoable = quest.status === 'COMPLETED' && quest.statusReason === AUTO && tx.undoing?.has(quest.id);
    if (undoable && !isMet(quest.rule, quest, tx.state, at, false)) reopen(tx, quest, at);
  }
}

/** Plain quests lock first, then rule quests by day, week and month, because each may depend on the one before. */
function lockStage(quest: QuestInstance): number {
  if (!quest.rule) return 0;
  if (isSingleDay(quest)) return 1;
  return quest.periodKey.startsWith('week') ? 2 : 3;
}

function lockExpired(tx: Tx, at: Stamp): void {
  const expired = pending(tx.state)
    .filter((quest) => quest.lockAt !== null && quest.lockAt <= at)
    .sort(
      (a, b) =>
        a.scheduledDate.localeCompare(b.scheduledDate) || a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
    );
  for (const stage of [0, 1, 2, 3]) {
    let open = expired.filter((quest) => lockStage(quest) === stage);
    for (let before = -1; before !== open.length; ) {
      before = open.length;
      open = open.filter((quest) => {
        if (!quest.rule || !isMet(quest.rule, quest, tx.state, at, true)) return true;
        complete(tx, quest, at, AUTO);
        return false;
      });
    }
    for (const quest of open) {
      // A side quest is an offer. When its month ends it is withdrawn, not failed.
      if (quest.category === 'side') tx.update('instances', quest.id, { status: 'EXCUSED', statusReason: NOT_NEEDED, resolvedAt: at });
      else fail(tx, quest, at, 'locked');
    }
  }
}

/** 'wake:21' → the habit and its days. An id made in the app can hold a colon itself. */
export const splitMilestone = (key: string) => {
  const colon = key.lastIndexOf(':');
  return { habitId: key.slice(0, colon), days: Number(key.slice(colon + 1)) };
};

/** Rewards that follow from history as a whole, so an undo or a voided record takes them back. */
function syncDerivedRewards(tx: Tx, days: DayResult[], at: Stamp): void {
  const { state } = tx;
  const rewards = <T>(items: T[], key: (item: T) => string, reward: (item: T) => Reward) =>
    new Map(items.map((item) => [key(item), reward(item)]));

  const today = dateOf(at);

  // A quest added after a clear, and then missed, must not cost XP. Only an undo takes a clear back.
  tx.syncRewards(
    'clear:',
    rewards(days.filter(isClear), (d) => d.date, () => ({ xp: DAILY_CLEAR_XP })),
    at,
    'Daily Quest clear',
    (date) => tx.reopened.has(date),
  );

  const milestones = state.habits
    .filter((habit) => habit.active)
    .flatMap((habit) => milestonesUpTo(habitStreak(habit, state.instances).best).map((days) => `${habit.id}:${days}`));
  // Habits and record types can be edited, so their rewards are taken back only by an undo that can still reach them.
  tx.syncRewards(
    'streak:',
    rewards(milestones, String, () => ({ xp: STREAK_XP, point: 'DET' })),
    at,
    'Streak milestone',
    (key, paidAt) => {
      const habit = tx.get('habits', splitMilestone(key).habitId);
      return dateOf(paidAt) >= addDays(today, -1) && habit?.active === true && habit.templateIds.some((id) => tx.reopenedTemplates.has(id));
    },
  );

  const known = { paid: paidRecords(state), before: today };
  const records = personalRecords(state.recordTypes, state.recordEntries, known).filter((entry) => entry.date === today);
  tx.syncRewards(
    'record:',
    rewards(records, (r) => r.id, () => ({ xp: RECORD_XP, point: 'STR' })),
    at,
    'Personal record',
    (id) => {
      const entry = tx.get('recordEntries', id);
      return entry?.date === today && entry.recordTypeId === tx.voidedType;
    },
  );

  const skills = state.instances.flatMap((q) => (q.status === 'COMPLETED' && q.skill ? [q.skill] : []));
  tx.syncRewards('skill:', rewards(skills, String, () => ({ point: 'INT' })), at, 'Skill unlocked');

  const peak = peakWealth(state);
  const steps = WEALTH_LADDER.filter((step) => step.paise <= peak);
  tx.syncRewards('wealth:', rewards(steps, (s) => String(s.paise / 100), (s) => ({ xp: s.xp })), at, 'Wealth milestone');
}

const SYSTEM_QUEST: QuestTemplate = { ...BLANK_TEMPLATE, category: 'system' };

/** Adds a System quest when it is wanted, and withdraws it if its cause was undone. */
function syncSystemQuest(tx: Tx, template: QuestTemplate, wanted: boolean, at: Stamp): void {
  const when = occurrence(template, dateOf(at))!;
  const quest = createInstance(template, when, tx.state.settings);
  const existing = tx.get('instances', quest.id);
  if (wanted && !existing) tx.insert('instances', quest);
  else if (wanted && existing?.statusReason === NOT_NEEDED) {
    tx.update('instances', quest.id, { status: 'PENDING', statusReason: null, resolvedAt: null });
  } else if (!wanted && existing?.status === 'PENDING') {
    tx.update('instances', quest.id, { status: 'EXCUSED', statusReason: NOT_NEEDED, resolvedAt: at });
  }
}

/** The last non-rest day before `date`, or null when every weekday is a rest day. */
function previousActiveDay(state: State, date: LocalDate): LocalDate | null {
  const week = eachDay(addDays(date, -7), addDays(date, -1)).reverse();
  return week.find((day) => !isRestDay(state.settings, day)) ?? null;
}

function issueSystemQuests(tx: Tx, days: DayResult[], at: Stamp): void {
  const today = dateOf(at);
  if (!isRestDay(tx.state.settings, today)) {
    const before = previousActiveDay(tx.state, today);
    const opened = days.some((day) => day.date === before && opensPenaltyZone(day));
    const zone: QuestTemplate = {
      ...SYSTEM_QUEST,
      id: 'X02',
      name: 'Survive the Penalty Zone',
      xp: PENALTY_ZONE.xp,
      rule: { kind: 'daily_clear' },
      recurrence: { kind: 'weekly', days: [1, 2, 3, 4, 5, 6, 7] },
    };
    syncSystemQuest(tx, zone, opened, at);
  }

  for (const quest of tx.state.instances.filter((q) => q.category === 'urgent')) {
    const recovery = { ...SYSTEM_QUEST, id: `X03:${quest.templateId}`, name: `Recovery: ${quest.name}`, xp: XP.normal };
    syncSystemQuest(tx, recovery, quest.status === 'FAILED', at);
  }

  if (status(tx.state).level >= JOB_CHANGE.level) {
    const job: QuestTemplate = {
      ...SYSTEM_QUEST,
      id: JOB_CHANGE.quest,
      name: 'Job Change Quest',
      xp: JOB_CHANGE.xp,
      achievement: 'ASCENDANT',
      rule: { kind: 'clears_in_a_row', count: JOB_CHANGE.clears },
    };
    syncSystemQuest(tx, job, true, at);
  }
}

/** Real chains need 3 or 4 rounds. More means two rules undo each other, and an error beats a frozen app. */
const MAX_ROUNDS = 20;

/**
 * Repeats until nothing changes, because one reward can trigger the next (level 40 → Job Change).
 * ponytail: rescans all history each round, about 12 ms per year of data on a laptop. Keep running totals if phones lag.
 */
function settle(tx: Tx, at: Stamp): void {
  generate(tx, dateOf(at));
  for (let before = -1, round = 0; before !== tx.effects.length; round++) {
    if (round === MAX_ROUNDS) throw new EngineError('did_not_settle');
    before = tx.effects.length;
    applyOverrides(tx, at);
    applyRules(tx, at);
    lockExpired(tx, at);
    const days = dayResults(tx.state.instances);
    syncDerivedRewards(tx, days, at);
    issueSystemQuests(tx, days, at);
    unlockEarned(tx, days, at);
  }
}

/** Days change at midnight and lock at noon, so a catch-up replays both for every day missed, and each urgent deadline. */
function checkpoints(state: State, last: Stamp | null, now: Stamp): Stamp[] {
  if (last === null) return [now];
  const missed = eachDay(dateOf(last), dateOf(now))
    .flatMap((day) => [`${day}T00:00`, `${day}T12:00`])
    .concat(pending(state).flatMap((quest) => (quest.category === 'urgent' ? quest.lockAt! : [])))
    .filter((at) => at > last && at < now);
  return [...[...new Set(missed)].sort(), now];
}

function advance(tx: Tx, now: Now): Stamp {
  const { lastTickAt } = tx.state.settings;
  // Time never runs backwards, even if the phone clock does.
  const at = lastTickAt !== null && lastTickAt > stamp(now) ? lastTickAt : stamp(now);
  // Versions before 0.9 put every quest on hold until the journey starts. The trial needs them now.
  // On its last day that date is simply tomorrow.
  if (dateOf(at) < addDays(JOURNEY_START, -1)) {
    for (const quest of tx.state.templates) {
      const startDate = firstDay(quest, now);
      if (quest.startDate === JOURNEY_START && startDate < JOURNEY_START) tx.update('templates', quest.id, { startDate });
    }
  }
  for (const checkpoint of checkpoints(tx.state, lastTickAt, at)) settle(tx, checkpoint);
  if (at !== lastTickAt) tx.setSettings({ lastTickAt: at });
  return at;
}

/** What a STR or DET point was for. */
function pointNotice(tx: Tx, source: string): Notice[] {
  if (source.startsWith('record:')) {
    const entry = tx.get('recordEntries', source.slice('record:'.length))!;
    const type = tx.get('recordTypes', entry.recordTypeId)!;
    return [{ kind: 'record', name: type.name, measure: type.measure, value: recordValue(type, entry)! }];
  }
  if (source.startsWith('streak:')) {
    const { habitId, days } = splitMilestone(source.slice('streak:'.length));
    return [{ kind: 'streak', name: tx.get('habits', habitId)!.name, days }];
  }
  return [];
}

function notices(before: State, tx: Tx): Notice[] {
  const was = status(before);
  const is = status(tx.state);
  const list: Notice[] = [];
  const last = before.settings.lastTickAt;
  const today = dateOf(tx.state.settings.lastTickAt!);
  if (last !== null && dateOf(last) < today) list.push({ kind: 'new_day', date: today });
  const old = new Map(before.instances.map((quest) => [quest.id, quest.status]));
  for (const quest of tx.state.instances) {
    if (quest.status !== 'COMPLETED' || old.get(quest.id) === 'COMPLETED') continue;
    const xp = tx.effects.reduce(
      (sum, e) => (e.op === 'insert' && e.table === 'xpEvents' && e.row.source === `quest:${quest.id}` ? sum + e.row.amount : sum),
      0,
    );
    if (xp < 0) list.push({ kind: 'lapse', name: quest.name, xp });
    else if (quest.templateId !== FEAT || xp > 0) list.push({ kind: 'quest_complete', name: quest.name, xp });
  }
  const lapse = list.some(({ kind }) => kind === 'lapse');
  if (is.level > was.level) list.push({ kind: 'level_up', from: was.level, to: is.level });
  if (is.level < was.level && lapse) list.push({ kind: 'level_down', from: was.level, to: is.level });
  for (const stat of Object.keys(is.stats) as Stat[]) {
    const change = { stat, from: was.stats[stat], to: is.stats[stat] };
    if (change.to > change.from) list.push({ kind: 'stat_up', ...change });
    if (change.to < change.from && lapse) list.push({ kind: 'stat_down', ...change });
  }
  // Compared by status, because failing again after an undo reopens the same penalty.
  const waiting = new Set(before.penalties.filter((penalty) => penalty.status === 'pending').map(({ id }) => id));
  for (const { id, status: now, amountPaise } of tx.state.penalties) {
    if (now === 'pending' && !waiting.has(id)) list.push({ kind: 'penalty', penaltyId: id, amountPaise });
  }
  for (const effect of tx.effects) {
    if (effect.op !== 'insert') continue;
    if (effect.table === 'unlocks') list.push({ kind: 'unlock', id: effect.row.id });
    if (effect.table === 'xpEvents' && effect.row.source.startsWith('clear:') && effect.row.amount > 0) {
      list.push({ kind: 'daily_clear', date: effect.row.source.slice('clear:'.length) });
    }
    if (effect.table === 'statEvents' && effect.row.amount > 0) list.push(...pointNotice(tx, effect.row.source));
    if (effect.table === 'instances' && effect.row.templateId === 'X02') {
      list.push({ kind: 'penalty_zone', date: effect.row.scheduledDate });
    }
  }
  return list;
}

/** Runs one player action between two ticks: locks apply before it, and its consequences after. */
export function act(state: State, now: Now, action: (tx: Tx, at: Stamp) => void): Result {
  const tx = new Tx(state);
  const at = advance(tx, now);
  const before = tx.effects.length;
  action(tx, at);
  if (tx.effects.length > before) settle(tx, at);
  return { effects: tx.effects, notices: notices(state, tx) };
}

export const tick = (state: State, now: Now): Result => act(state, now, () => {});

/** Until when a resolved quest can be undone. Quests that never lock stay open until noon the next day. */
export const undoUntil = (quest: QuestInstance): Stamp => quest.lockAt ?? noonAfter(dateOf(quest.resolvedAt!));

/** Why this quest can't be corrected now, or null when it can. */
export function correctionProblem(quest: QuestInstance, at: Stamp): string | null {
  if (quest.status !== 'FAILED') return 'not_failed';
  if (quest.lockAt === null || at < quest.lockAt) return 'not_locked';
  return daysBetween(dateOf(quest.lockAt), dateOf(at)) <= CORRECTION_MAX_DAYS ? null : 'too_late';
}
