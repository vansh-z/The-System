/** Quest schedules, daily results and completion rewards (plan §6.5, §7). */
import { BONUS_LEVELS, CHAINS, CORRECTION_MAX_DAYS, JOURNEY_START, REVISION_XP, SYSTEM_STREAK_PCT, URGENT_SOON_DAYS } from '../config/rules';
import { addDays, dateOf, daysBetween, monthEnd, monthOf, monthStart, noonAfter, weekStart, weekday } from './dates';
import { runs, type Outcome, type Run } from './streaks';
import type { Category, LocalDate, Now, QuestInstance, QuestTemplate, Settings, Stamp, State, XpTiers } from './types';

export const ALWAYS = { periodStart: '0000-01-01', periodEnd: '9999-12-31' };

export const BLANK_TEMPLATE: QuestTemplate = {
  id: '',
  name: '',
  description: '',
  category: 'daily',
  chain: null,
  timeStart: null,
  timeEnd: null,
  dueDate: null,
  xp: 10,
  stat: null,
  mandatory: false,
  penaltyPaise: 0,
  notePrompt: null,
  xpTiers: null,
  rule: null,
  moneyAction: null,
  bonusPoint: null,
  skill: null,
  achievement: null,
  sortOrder: 0,
  recurrence: { kind: 'once' },
  startDate: null,
  endDate: null,
  deadlineAt: null,
  activates: [],
  retires: [],
  status: 'active',
};

export type Occurrence = Pick<QuestInstance, 'periodKey' | 'periodStart' | 'periodEnd' | 'scheduledDate' | 'lockAt'>;

const singleDay = (date: LocalDate, periodKey: string = date, lockAt: Stamp = noonAfter(date)): Occurrence => ({
  periodKey,
  periodStart: date,
  periodEnd: date,
  scheduledDate: date,
  lockAt,
});

function monthlyDate(day: number | 'last' | 'lastSunday', date: LocalDate): LocalDate {
  const end = monthEnd(date);
  if (day === 'last') return end;
  if (day === 'lastSunday') return addDays(end, -(weekday(end) % 7));
  const wanted = addDays(monthStart(date), day - 1);
  return wanted < end ? wanted : end;
}

function scheduled(template: QuestTemplate, date: LocalDate): Occurrence | null {
  const rule = template.recurrence;
  switch (rule.kind) {
    case 'once':
      if (template.deadlineAt) return singleDay(dateOf(template.deadlineAt), 'once', template.deadlineAt);
      if (rule.date) return rule.date === date ? singleDay(date, 'once') : null;
      return { ...ALWAYS, periodKey: 'once', scheduledDate: date, lockAt: null };
    case 'weekly':
      return rule.days.includes(weekday(date)) ? singleDay(date) : null;
    case 'everyNDays':
      return daysBetween(rule.anchor, date) % rule.n === 0 ? singleDay(date) : null;
    case 'everyNWeeks': {
      const weeks = daysBetween(weekStart(rule.anchor), weekStart(date)) / 7;
      return weeks >= 0 && weeks % rule.n === 0 && weekday(date) === rule.day ? singleDay(date) : null;
    }
    case 'monthly':
    case 'period': {
      if (rule.kind === 'period' && rule.period === 'week') {
        const start = weekStart(date);
        const end = addDays(start, 6);
        return { periodKey: `week-${start}`, periodStart: start, periodEnd: end, scheduledDate: end, lockAt: noonAfter(end) };
      }
      const end = monthEnd(date);
      return {
        periodKey: `month-${monthOf(date)}`,
        periodStart: monthStart(date),
        periodEnd: end,
        scheduledDate: rule.kind === 'monthly' ? monthlyDate(rule.day, date) : end,
        lockAt: noonAfter(end),
      };
    }
  }
}

/** The quest this template puts on the list on `date`, or null. */
export function occurrence(template: QuestTemplate, date: LocalDate): Occurrence | null {
  const { startDate, endDate, status, recurrence } = template;
  if (status !== 'active' || (startDate && date < startDate) || (endDate && date > endDate)) return null;
  const found = scheduled(template, date);
  if (!found || !startDate) return found;
  // A week or month that was already running when the quest started would be unfair to judge. A side quest can't fail.
  const judged = recurrence.kind === 'period' && template.category !== 'side';
  return (judged ? found.periodStart : found.scheduledDate) < startDate ? null : found;
}

/**
 * Day 1 of this game: the start of the journey, or the day the trial before it began (plan §13).
 * A game that was already played after the start is the real one, even if an older version set it up in December.
 */
export const startDay = ({ onboardedAt, lastTickAt }: Settings): LocalDate =>
  onboardedAt !== null && onboardedAt < JOURNEY_START && lastTickAt! < JOURNEY_START ? dateOf(onboardedAt) : JOURNEY_START;

/** A quest whose time is over today starts tomorrow, so adding it in the evening can't fail Awaken. */
export function firstDay(quest: QuestTemplate, now: Now): LocalDate {
  const ends = quest.timeEnd ?? quest.timeStart;
  return ends !== null && ends <= now.time ? addDays(now.date, 1) : now.date;
}

export const isRestDay = (settings: Settings, date: LocalDate) => settings.restDays.includes(weekday(date));

/** True for quests tied to one day, as opposed to a week, a month or no date. */
export const isSingleDay = (quest: Occurrence) => quest.periodStart === quest.periodEnd;

export function createInstance(template: QuestTemplate, when: Occurrence, settings: Settings): QuestInstance {
  const { recurrence, startDate, endDate, deadlineAt, activates, retires, status, id, ...snapshot } = template;
  return {
    ...snapshot,
    ...when,
    id: `${id}:${when.periodKey}`,
    templateId: id,
    onRestDay: isSingleDay(when) && isRestDay(settings, when.scheduledDate),
    status: 'PENDING',
    statusReason: null,
    note: null,
    tierCounts: null,
    distanceM: null,
    statXp: null,
    resolvedAt: null,
    rescheduledFromId: null,
    transactionId: null,
  };
}

/** XP for problems solved, or null when nothing valid was entered. */
export function tierXp(tiers: XpTiers, counts: XpTiers): number | null {
  const keys = ['easy', 'medium', 'hard'] as const;
  if (keys.some((key) => !Number.isSafeInteger(counts[key]) || counts[key] < 0)) return null;
  return keys.reduce((sum, key) => sum + tiers[key] * counts[key], 0) || null;
}

/** The level a distance reaches in a bonus quest, or undefined when it is too short. */
const bonusLevel = ({ templateId, distanceM }: QuestInstance) =>
  BONUS_LEVELS[templateId]?.findLast(({ metres }) => metres <= (distanceM ?? 0));

export const questXp = (quest: QuestInstance): number =>
  quest.xpTiers ? ((quest.tierCounts && tierXp(quest.xpTiers, quest.tierCounts)) ?? REVISION_XP) : (bonusLevel(quest)?.xp ?? quest.xp);

/** One day of mandatory quests. */
export type DayResult = {
  date: LocalDate;
  rest: boolean;
  done: number;
  missed: number;
  open: number;
  failedPenaltyQuests: number;
};

export function dayResults(instances: QuestInstance[]): DayResult[] {
  const days = new Map<LocalDate, DayResult>();
  for (const quest of instances) {
    if (!quest.mandatory || !isSingleDay(quest)) continue;
    const date = quest.scheduledDate;
    const day = days.get(date) ?? { date, rest: quest.onRestDay, done: 0, missed: 0, open: 0, failedPenaltyQuests: 0 };
    days.set(date, day);
    if (quest.status === 'FAILED' && quest.penaltyPaise > 0) day.failedPenaltyQuests++;
    if (quest.category !== 'daily') continue;
    if (quest.status === 'COMPLETED') day.done++;
    if (quest.status === 'FAILED') day.missed++;
    if (quest.status === 'PENDING') day.open++;
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const isClear = (day: DayResult) => day.done > 0 && day.missed === 0 && day.open === 0;

/** Rest days are skipped in every "days in a row" count: they neither add to a run nor break it. */
function clearOutcome(day: DayResult): Outcome {
  if (day.rest) return 'skip';
  if (day.missed > 0) return 'missed';
  if (day.open > 0) return 'open';
  return day.done > 0 ? 'done' : 'skip';
}

function systemOutcome(day: DayResult): Outcome {
  if (day.rest) return 'skip';
  if (day.open > 0) return 'open';
  if (day.done + day.missed === 0) return 'skip';
  return day.done * 100 >= SYSTEM_STREAK_PCT * (day.done + day.missed) ? 'done' : 'missed';
}

export const clearRun = (days: DayResult[]): Run => runs(days.map(clearOutcome));
/** Days in a row with at least 80% of mandatory quests done. */
export const systemStreak = (days: DayResult[]): Run => runs(days.map(systemOutcome));

/** Percent of mandatory daily quests done, ignoring rest days and excused quests. Null when nothing counted. */
export function adherence(days: DayResult[], from: LocalDate, to: LocalDate): number | null {
  const counted = days.filter((day) => !day.rest && day.date >= from && day.date <= to);
  const done = counted.reduce((sum, day) => sum + day.done, 0);
  const missed = counted.reduce((sum, day) => sum + day.missed, 0);
  return done + missed === 0 ? null : (done * 100) / (done + missed);
}

/** The reason on a quest that was withdrawn: its cause was undone, or the player archived it. The lists leave it out. */
export const NOT_NEEDED = 'not_needed';
const isListed = (quest: QuestInstance) => quest.statusReason !== NOT_NEEDED;

/** The template id of every feat: something the player did that no quest asked for. */
export const FEAT = 'FEAT';

const TODAY_CATEGORIES: Category[] = ['daily', 'todo', 'monthly', 'urgent', 'system'];
/** A side quest of one day is a bonus quest. The others are open all month, and have their own list. */
export const isBonus = (quest: QuestInstance) => quest.category === 'side' && isSingleDay(quest);
const isForToday = (quest: QuestInstance) => TODAY_CATEGORIES.includes(quest.category) || isBonus(quest);

/** What the Today list shows for a date: timed quests in order, then the rest. */
export const questsOn = (instances: QuestInstance[], date: LocalDate): QuestInstance[] =>
  instances
    .filter((quest) => quest.scheduledDate === date && isForToday(quest) && isListed(quest))
    .sort((a, b) => (a.timeStart ?? '99:99').localeCompare(b.timeStart ?? '99:99') || a.sortOrder - b.sortOrder);

/** The list for any date. Days ahead are worked out from the templates and never stored (plan §7.5). */
export function scheduleOn(state: State, date: LocalDate): QuestInstance[] {
  const { instances, templates, settings } = state;
  if (date <= dateOf(settings.lastTickAt!)) return questsOn(instances, date);
  const stored = new Set(instances.map((quest) => quest.id));
  const ahead = templates.flatMap((template) => {
    const when = occurrence(template, date);
    return when && !stored.has(`${template.id}:${when.periodKey}`) ? [createInstance(template, when, settings)] : [];
  });
  return questsOn([...instances, ...ahead], date);
}

/**
 * Quests from earlier dates that still need an answer: last night's until noon, and money tasks until the month ends.
 * One answered today stays on the list, so a mis-tap can be undone.
 */
export const stillOpen = (instances: QuestInstance[], at: Stamp): QuestInstance[] =>
  instances.filter(
    (quest) =>
      quest.scheduledDate < dateOf(at) &&
      isListed(quest) &&
      isForToday(quest) &&
      (quest.status === 'PENDING' ||
        (quest.resolvedAt !== null &&
          dateOf(quest.resolvedAt) === dateOf(at) &&
          (quest.lockAt === null || quest.resolvedAt < quest.lockAt))),
  );

/** One category for the week or month around `date`, plus what is still open from the last one. */
export const questsIn = (instances: QuestInstance[], category: Category, date: LocalDate): QuestInstance[] =>
  instances
    .filter((quest) => quest.category === category && isListed(quest))
    .filter((quest) => {
      if (quest.status === 'PENDING') return true;
      // An urgent quest stays as long as it can be corrected.
      if (category === 'urgent') return daysBetween(quest.scheduledDate, date) <= CORRECTION_MAX_DAYS;
      return quest.periodStart <= date && date <= quest.periodEnd;
    })
    .sort((a, b) => (category === 'urgent' ? a.scheduledDate.localeCompare(b.scheduledDate) : 0) || a.sortOrder - b.sortOrder);

/** Each main quest line that has milestones. `next` is the closest due date, or else the first in the list. */
export function chainProgress(instances: QuestInstance[]) {
  return CHAINS.flatMap(({ id, title }) => {
    const quests = instances.filter((quest) => quest.category === 'main' && quest.chain === id && quest.status !== 'EXCUSED');
    const [next = null] = quests
      .filter((quest) => quest.status === 'PENDING')
      .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.sortOrder - b.sortOrder);
    const done = quests.filter((quest) => quest.status === 'COMPLETED').length;
    return quests.length > 0 ? [{ id, title, done, total: quests.length, next }] : [];
  });
}

/** Urgent quests without an answer whose deadline is close. */
export const urgentSoon = (instances: QuestInstance[], today: LocalDate): QuestInstance[] =>
  questsIn(instances, 'urgent', today).filter(
    (quest) => quest.status === 'PENDING' && daysBetween(today, quest.scheduledDate) <= URGENT_SOON_DAYS,
  );

export const DAY_PARTS = ['Morning', 'Midday', 'Evening', 'Night', 'Anytime'] as const;

export function partOfDay(time: string | null): (typeof DAY_PARTS)[number] {
  if (time === null) return 'Anytime';
  if (time < '12:00') return 'Morning';
  if (time < '17:00') return 'Midday';
  return time < '21:00' ? 'Evening' : 'Night';
}
