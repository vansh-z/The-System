/** What the phone should remind the player of, worked out ahead (plan §15). Nothing here is stored. */
import { JOURNEY_START, LIGHTS_OUT, REMINDERS, WEEKLY_REVIEW } from '../config/rules';
import { addDays, dateOf, eachDay, hoursBefore, stamp, weekStart } from './dates';
import { isSweep } from './budget';
import { isTrial, newJourney } from './onboarding';
import { scheduleOn } from './quests';
import type { LocalDate, Now, QuestInstance, Stamp, State } from './types';

export type Reminder = { at: Stamp } & (
  | { kind: 'arrival' }
  /** Quests that start together share one reminder. */
  | { kind: 'start'; names: string[] }
  | { kind: 'evening'; open: number }
  /** Minutes until midnight. */
  | { kind: 'lights_out'; minutes: number }
  | { kind: 'money'; names: string[] }
  /** Sunday evening: the review while it is `open`, and a backup if the week has none. */
  | { kind: 'review'; open: boolean; backup: boolean }
  | { kind: 'urgent'; questId: string; name: string; hours: number }
);

const names = (quests: QuestInstance[]) => [...new Set(quests.map((quest) => quest.name))];
const isMoney = ({ category, moneyAction, rule }: QuestInstance) =>
  category === 'monthly' && (moneyAction !== null || rule?.kind === 'reconcile_done');

function onDay(state: State, date: LocalDate): Reminder[] {
  const { settings, overrides, auditLog } = state;
  const listed = scheduleOn(state, date);
  const open = listed.filter((quest) => quest.status === 'PENDING');
  const found: Reminder[] = [];

  const closing = (quest: QuestInstance) => quest.moneyAction === null || isSweep(quest.moneyAction);
  for (const [time, quests] of [
    [REMINDERS.money, open.filter((quest) => isMoney(quest) && !closing(quest))],
    [REMINDERS.monthEnd, open.filter((quest) => isMoney(quest) && closing(quest))],
  ] as const) {
    if (quests.length > 0) found.push({ at: `${date}T${time}`, kind: 'money', names: names(quests) });
  }
  // Bills don't wait for a day off. The rest does.
  if (overrides.some(({ startDate, endDate }) => startDate <= date && date <= endDate)) return found;

  const daily = open.filter((quest) => quest.category === 'daily');
  if (daily.length > 0) found.push({ at: `${date}T${REMINDERS.arrival}`, kind: 'arrival' });
  const mandatory = daily.filter((quest) => quest.mandatory).length;
  if (mandatory > 0) found.push({ at: `${date}T${REMINDERS.evening}`, kind: 'evening', open: mandatory });

  const starts = new Map<Stamp, QuestInstance[]>();
  for (const quest of open) {
    const { templateId, category, timeStart } = quest;
    if (timeStart === null || !(category === 'todo' || settings.reminderQuests.includes(templateId))) continue;
    const at = `${date}T${timeStart}`;
    if (templateId === LIGHTS_OUT) {
      found.push({ at, kind: 'lights_out', minutes: 24 * 60 - Number(timeStart.slice(0, 2)) * 60 - Number(timeStart.slice(3)) });
    } else if (templateId !== WEEKLY_REVIEW) starts.set(at, [...(starts.get(at) ?? []), quest]);
  }
  const review = listed.find(({ templateId }) => templateId === WEEKLY_REVIEW);
  if (review?.timeStart && settings.reminderQuests.includes(WEEKLY_REVIEW)) {
    const backup = !auditLog.some((entry) => entry.action === 'export' && weekStart(dateOf(entry.at)) === weekStart(date));
    const pending = review.status === 'PENDING';
    if (pending || backup) found.push({ at: `${date}T${review.timeStart}`, kind: 'review', open: pending, backup });
  }
  for (const [at, quests] of starts) found.push({ at, kind: 'start', names: names(quests) });
  return found;
}

const beforeDeadline = ({ id, name, lockAt }: QuestInstance): Reminder[] =>
  REMINDERS.urgentHours.map((hours) => ({ at: hoursBefore(lockAt!, hours), kind: 'urgent', questId: id, name, hours }));

/** Every reminder still to come: two weeks of days, and all deadlines. */
export function reminders(state: State, now: Now): Reminder[] {
  if (!isTrial(state.settings)) return ahead(state, now);
  // The journey resets the trial, even when the app stays closed that morning.
  return [...ahead(state, now).filter(({ at }) => at < JOURNEY_START), ...ahead(newJourney(state), now)];
}

function ahead(state: State, now: Now): Reminder[] {
  if (state.settings.onboardedAt === null || !state.settings.notifications) return [];
  // This runs after every action, so it leaves out the history first.
  const instances = state.instances.filter((quest) => quest.periodEnd >= now.date);
  const urgent = instances.filter((quest) => quest.category === 'urgent' && quest.status === 'PENDING');
  return [
    ...eachDay(now.date, addDays(now.date, REMINDERS.days - 1)).flatMap((date) => onDay({ ...state, instances }, date)),
    ...urgent.flatMap(beforeDeadline),
  ]
    .filter((reminder) => reminder.at > stamp(now))
    .sort((a, b) => a.at.localeCompare(b.at));
}
