/** How a quest's schedule reads on screen, and how a day of the month is typed in. */
import type { Recurrence } from '../engine/types';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type MonthDay = Extract<Recurrence, { kind: 'monthly' }>['day'];

export const monthDayText = (day: MonthDay): string => (day === 'lastSunday' ? 'last Sunday' : String(day));

/** Unreadable text becomes 0, which the engine refuses. */
export function parseMonthDay(input: string): MonthDay {
  const text = input.trim().toLowerCase();
  if (text === 'last') return 'last';
  if (text === 'last sunday') return 'lastSunday';
  return /^\d{1,2}$/.test(text) ? Number(text) : 0;
}

function daysText(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  const name = (day: number) => WEEKDAYS[day - 1];
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  if (sorted.length === 7) return 'Every day';
  if (sorted.length > 2 && last - first === sorted.length - 1) return `${name(first)}–${name(last)}`;
  return sorted.map(name).join(', ');
}

export function scheduleText(recurrence: Recurrence): string {
  switch (recurrence.kind) {
    case 'once':
      return 'Once';
    case 'weekly':
      return daysText(recurrence.days);
    case 'everyNDays':
      return `Every ${recurrence.n} days`;
    case 'everyNWeeks':
      return `Every ${recurrence.n} weeks on ${WEEKDAYS[recurrence.day - 1]}`;
    case 'monthly':
      return `Monthly, ${typeof recurrence.day === 'number' ? 'day ' : ''}${monthDayText(recurrence.day)}`;
    case 'period':
      return `Every ${recurrence.period}`;
  }
}
