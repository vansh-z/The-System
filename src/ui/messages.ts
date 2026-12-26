/** All wording for notices and refused actions (plan §14.3). */
import { titleOf } from '../config/achievements';
import { DAILY_CLEAR_XP } from '../config/rules';
import { EngineError } from '../engine/store';
import type { Notice } from '../engine/types';
import { formatMeasure } from '../lib/measures';

const PROBLEMS: Record<string, string> = {
  name_required: 'Enter a name.',
  bad_amount: 'Enter the amount in rupees, for example 2500 or 2500.50.',
  bad_date: 'Enter a real date as year-month-day, for example 2027-01-15.',
  future_date: 'That date is in the future.',
  bad_day: 'Enter each pay date as a day from 1 to 31.',
  bad_time: 'Enter the time as 24-hour HH:MM, for example 18:30.',
  note_required: 'Write the note first.',
  problems_required: 'Enter how many problems you solved, or choose Revision only.',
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

/** The banner line for a notice, or null for the ones that open a window instead. */
export function bannerText(notice: Notice): string | null {
  switch (notice.kind) {
    case 'quest_complete':
      return `[QUEST COMPLETE] ${notice.name}. +${notice.xp} XP`;
    case 'stat_up':
      return `[NOTIFICATION] ${notice.stat} ${notice.from} → ${notice.to}`;
    case 'record':
      return `[NOTIFICATION] New record: ${notice.name} ${formatMeasure(notice.measure, notice.value)}. STR +1`;
    case 'streak':
      return `[NOTIFICATION] ${notice.name}: ${notice.days} days. DET +1`;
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
