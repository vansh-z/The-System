import { describe, expect, it } from 'vitest';

import { addDays, daysBetween, eachDay, monthEnd, noonAfter, weekStart, weekday } from './dates';

describe('dates', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('numbers weekdays from Monday = 1 to Sunday = 7', () => {
    expect(weekday('2027-01-04')).toBe(1);
    expect(weekday('2027-01-10')).toBe(7);
  });

  it('starts the week on Monday', () => {
    expect(weekStart('2027-01-10')).toBe('2027-01-04');
    expect(weekStart('2027-01-04')).toBe('2027-01-04');
  });

  it('finds the last day of a month', () => {
    expect(monthEnd('2027-02-10')).toBe('2027-02-28');
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
  });

  it('counts and lists days', () => {
    expect(daysBetween('2027-01-30', '2027-02-02')).toBe(3);
    expect(eachDay('2027-01-30', '2027-02-01')).toEqual(['2027-01-30', '2027-01-31', '2027-02-01']);
  });

  it('locks a day at noon on the next day', () => {
    expect(noonAfter('2027-01-31')).toBe('2027-02-01T12:00');
  });

  it('rejects an invalid date', () => {
    expect(() => addDays('2027-13-01', 1)).toThrow(RangeError);
  });
});
