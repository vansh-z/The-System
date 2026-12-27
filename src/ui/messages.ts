/** All wording for notices and refused actions (plan §14.3). */
import { titleOf } from '../config/achievements';
import { DAILY_CLEAR_XP } from '../config/rules';
import type { Reminder } from '../engine/reminders';
import { EngineError } from '../engine/store';
import type { Notice, StatXp } from '../engine/types';
import { formatMeasure } from '../lib/measures';

const PROBLEMS: Record<string, string> = {
  name_required: 'Enter a name.',
  bad_amount: 'Enter the amount in rupees, for example 2500 or 2500.50.',
  bad_date: 'Enter a real date as year-month-day, for example 2027-01-15.',
  future_date: 'That date is in the future.',
  before_start: 'That date is before your first day. Your opening balance already includes it.',
  bad_range: 'The last day is before the first day.',
  bad_day: 'Enter each pay date as a day from 1 to 31.',
  bad_time: 'Enter the time as 24-hour HH:MM, for example 18:30.',
  note_required: 'Write the note first.',
  problems_required: 'Enter how many problems you solved, or choose Revision only.',
  feat_limit: 'The System judges 3 feats a day. Come back tomorrow.',
  bad_distance: 'Enter the distance in kilometres. It counts from the first level.',
  cannot_reschedule: 'This quest can not be moved, or it was moved once already.',
  reason_required: 'Write a reason first.',
  not_pending: 'This quest already has an answer.',
  not_yet: 'This quest was moved to a later day.',
  locked: 'This quest is locked and can no longer be undone.',
  not_a_backup: 'This is not a backup from The System.',
  newer_backup: 'This backup comes from a newer version. Update the app first.',
  damaged_backup: 'This backup is damaged. Nothing was changed.',
  bad_record: 'That value can not be right. Check it and try again.',
  not_unlocked: 'This title is still locked.',
  too_late: 'It is too late to change this.',
  days_required: 'Choose at least one day.',
  bad_month_day: 'Enter a day from 1 to 31, last, or last Sunday.',
  deadline_required: 'Enter the deadline as year-month-day and 24-hour time, for example 2027-01-15 and 18:00.',
  past_deadline: 'That deadline has already passed.',
  bad_limit: 'Enter a whole number that the goal can use.',
  bad_step: 'Enter the smallest step that counts as a record.',
  bad_quests: 'Choose at least one quest.',
  already_tracked: 'One of these quests already belongs to a streak.',
  no_screen_lock: 'Set a PIN or a fingerprint in the phone settings first.',
  insufficient_spending: 'Spending does not have enough money for this transfer.',
};

export function problemText(error: unknown): string {
  const code = error instanceof EngineError ? error.code : '';
  return PROBLEMS[code] ?? 'That did not work. Nothing was changed. Try again.';
}

/** A new rank or job is rare, so it opens a window. Rank E comes with the start. */
const isRise = (id: string) => id === 'ASCENDANT' || (id.endsWith('_RANK') && id !== 'E_RANK');

function unlockText(id: string): string {
  if (id.endsWith('_RANK')) return `Rank ${id[0]}.`;
  return `Title unlocked: ${titleOf(id) ?? id}.`;
}

export const signedXp = (xp: number) => `${xp < 0 ? '−' : '+'}${Math.abs(xp)}`;

/** What a feat paid or cost, for example '−11 XP · DET −10 XP · HP −1 XP'. */
export const featReward = (xp: number, statXp: StatXp): string =>
  xp === 0 ? 'No XP' : [`${signedXp(xp)} XP`, ...Object.entries(statXp).map(([stat, amount]) => `${stat} ${signedXp(amount)} XP`)].join(' · ');

/** The banner line for a notice, or null for the ones that open a window instead. */
export function bannerText(notice: Notice): string | null {
  switch (notice.kind) {
    case 'quest_complete':
      return `[QUEST COMPLETE] ${notice.name}. +${notice.xp} XP`;
    case 'lapse':
      return `[LAPSE] ${notice.name}. ${signedXp(notice.xp)} XP`;
    case 'stat_up':
    case 'stat_down':
      return `[NOTIFICATION] ${notice.stat} ${notice.from} → ${notice.to}`;
    case 'level_down':
      return `[NOTIFICATION] Level ${notice.from} → ${notice.to}`;
    // The stat has its own line, because a point that pays off a debt doesn't raise it.
    case 'record':
      return `[NOTIFICATION] New record: ${notice.name} ${formatMeasure(notice.measure, notice.value)}.`;
    case 'streak':
      return `[NOTIFICATION] ${notice.name}: ${notice.days} days.`;
    case 'unlock':
      return isRise(notice.id) ? null : `[NOTIFICATION] ${unlockText(notice.id)}`;
    case 'daily_clear':
      return `[DAILY QUEST CLEAR] +${DAILY_CLEAR_XP} XP`;
    case 'penalty_zone':
      return '[WARNING] Penalty Zone. Clear the Daily Quest to survive.';
    default:
      return null;
  }
}

const timeLeft = (hours: number) => (hours < 24 ? `${hours} hours` : hours === 24 ? '1 day' : `${hours / 24} days`);

/** A phone notification, and the screen a tap on it opens. */
export function reminderText(reminder: Reminder): { title: string; body: string; url: string } {
  const quests = '/quests';
  switch (reminder.kind) {
    case 'arrival':
      return { title: '[NOTIFICATION] The Daily Quest has arrived.', body: 'The day begins.', url: quests };
    case 'start':
      return { title: '[QUEST] It is time.', body: reminder.names.join(' · '), url: quests };
    case 'evening':
      return {
        title: '[NOTIFICATION] Evening check',
        body: `${reminder.open} ${reminder.open === 1 ? 'quest' : 'quests'} pending.`,
        url: quests,
      };
    case 'lights_out':
      return { title: `[WARNING] Lights Out in ${reminder.minutes} minutes`, body: 'In bed with screens off before midnight.', url: quests };
    case 'money':
      return { title: '[NOTIFICATION] Money due today', body: reminder.names.join(' · '), url: quests };
    case 'review':
      if (!reminder.open) return { title: '[NOTIFICATION] Backup', body: 'This week has no backup yet. Export one.', url: '/settings' };
      return reminder.backup
        ? { title: '[NOTIFICATION] Weekly Review', body: 'Review the week. Export a backup too.', url: '/settings' }
        : { title: '[NOTIFICATION] Weekly Review', body: 'Review the week, and set 3 goals for the next one.', url: quests };
    case 'urgent':
      return {
        title: '[WARNING] Urgent quest',
        body: `${reminder.name}: ${timeLeft(reminder.hours)} left.`,
        url: `/quest/${encodeURIComponent(reminder.questId)}`,
      };
  }
}
