/** The only place that turns an instant into a local date/time. Everything else works on 'YYYY-MM-DD' / 'HH:MM' strings. */

// ponytail: fixed +05:30 (Asia/Kolkata has no DST). Switch to Intl timeZone once the timezone is configurable (e.g. Germany, which has DST).
const IST_OFFSET_MS = 330 * 60_000;

export type LocalTime = { date: string; time: string };

export function localTime(instant: Date): LocalTime {
  const iso = new Date(instant.getTime() + IST_OFFSET_MS).toISOString(); // throws RangeError on an invalid date
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** The other way round: '2027-01-04T06:00' → the instant. */
export const instantOf = (stamp: string): Date => new Date(Date.parse(`${stamp}:00Z`) - IST_OFFSET_MS);

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2027-01-04' → 'Mon 4 Jan'. */
export function formatDate(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAYS[day.getUTCDay()]} ${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}`;
}

/** '2027-01' → 'Jan 2027'. */
export const formatMonth = (month: string): string => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
