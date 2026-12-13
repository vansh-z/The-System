/** The only place that turns an instant into a local date/time. Everything else works on 'YYYY-MM-DD' / 'HH:MM' strings. */

// ponytail: fixed +05:30 (Asia/Kolkata has no DST). Switch to Intl timeZone once the timezone is configurable (e.g. Germany, which has DST).
const IST_OFFSET_MS = 330 * 60_000;

export type LocalTime = { date: string; time: string };

export function localTime(instant: Date): LocalTime {
  const iso = new Date(instant.getTime() + IST_OFFSET_MS).toISOString(); // throws RangeError on an invalid date
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}
