import { expect, it } from 'vitest';

import { monthDayText, parseMonthDay, scheduleText } from './schedule';

it.each([
  [{ kind: 'weekly', days: [1, 2, 3, 4, 5, 6, 7] }, 'Every day'],
  [{ kind: 'weekly', days: [1, 2, 3, 4, 5] }, 'Mon–Fri'],
  [{ kind: 'weekly', days: [5, 1, 3] }, 'Mon, Wed, Fri'],
  [{ kind: 'weekly', days: [6, 7] }, 'Sat, Sun'],
  [{ kind: 'period', period: 'week' }, 'Every week'],
  [{ kind: 'period', period: 'month' }, 'Every month'],
  [{ kind: 'monthly', day: 5 }, 'Monthly, day 5'],
  [{ kind: 'monthly', day: 'lastSunday' }, 'Monthly, last Sunday'],
  [{ kind: 'everyNWeeks', n: 2, anchor: '2027-01-04', day: 7 }, 'Every 2 weeks on Sun'],
  [{ kind: 'everyNDays', n: 2, anchor: '2027-01-01' }, 'Every 2 days'],
  [{ kind: 'once' }, 'Once'],
] as const)('%o reads %s', (recurrence, text) => {
  expect(scheduleText(structuredClone(recurrence) as Parameters<typeof scheduleText>[0])).toBe(text);
});

it.each([
  ['5', 5],
  [' last ', 'last'],
  ['Last Sunday', 'lastSunday'],
  ['', 0],
  ['fifth', 0],
] as const)('day of the month %o is %o', (input, day) => expect(parseMonthDay(input)).toBe(day));

it('writes a day of the month so that it can be read again', () => {
  for (const day of [1, 31, 'last', 'lastSunday'] as const) expect(parseMonthDay(monthDayText(day))).toBe(day);
});
