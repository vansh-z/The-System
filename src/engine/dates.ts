/** Calendar arithmetic on 'YYYY-MM-DD' strings. UTC is used only as a neutral calendar, never to read the clock. */
import type { LocalDate, Now, Stamp } from './types';

const DAY_MS = 86_400_000;
const toMs = (date: LocalDate) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(toMs(date) + days * DAY_MS).toISOString().slice(0, 10); // throws RangeError on an invalid date
}

/** True for a real calendar date written as 'YYYY-MM-DD'. Dates are compared as text, which breaks after the year 9999. */
export function isDate(text: string): boolean {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(text) ? toMs(text) : Number.NaN;
  return !Number.isNaN(ms) && text < '2200' && new Date(ms).toISOString().slice(0, 10) === text;
}

/** 'HH:MM' on a 24-hour clock. */
export const isTime = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
export const isStamp = (text: string) => isDate(text.slice(0, 10)) && text[10] === 'T' && isTime(text.slice(11));

export const daysBetween = (from: LocalDate, to: LocalDate) => (toMs(to) - toMs(from)) / DAY_MS;

/** Monday = 1 … Sunday = 7. */
export const weekday = (date: LocalDate) => new Date(toMs(date)).getUTCDay() || 7;
export const weekStart = (date: LocalDate) => addDays(date, 1 - weekday(date));

export const monthOf = (date: LocalDate) => date.slice(0, 7);
export const monthStart = (date: LocalDate) => `${monthOf(date)}-01`;
export const monthEnd = (date: LocalDate) => addDays(monthStart(addDays(monthStart(date), 31)), -1);

export function eachDay(from: LocalDate, to: LocalDate): LocalDate[] {
  const days: LocalDate[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

export const stamp = (now: Now): Stamp => `${now.date}T${now.time}`;
export const hoursBefore = (at: Stamp, hours: number): Stamp =>
  new Date(Date.parse(`${at}:00Z`) - hours * 3_600_000).toISOString().slice(0, 16);
export const dateOf = (at: Stamp): LocalDate => at.slice(0, 10);
/** When a day locks: noon on the day after (plan §4.2). */
export const noonAfter = (date: LocalDate): Stamp => `${addDays(date, 1)}T12:00`;
