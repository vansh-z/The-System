import { describe, expect, it } from 'vitest';

import { formatDate, formatMonth, instantOf, localTime } from './clock';

describe('localTime (instant → Asia/Kolkata date and time)', () => {
  it.each([
    ['1970-01-01T00:00:00Z', '1970-01-01', '05:30'],
    ['2026-12-13T18:29:00Z', '2026-12-13', '23:59'],
    ['2026-12-13T18:30:00Z', '2026-12-14', '00:00'],
    ['2026-12-31T18:30:00Z', '2027-01-01', '00:00'],
    ['2027-01-05T00:30:00Z', '2027-01-05', '06:00'],
  ])('%s → %s %s', (iso, date, time) => {
    expect(localTime(new Date(iso))).toEqual({ date, time });
  });

  it('rejects an invalid date', () => {
    expect(() => localTime(new Date(Number.NaN))).toThrow(RangeError);
  });
});

it('writes a date the short way', () => {
  expect(formatDate('2027-01-01')).toBe('Fri 1 Jan');
  expect(formatDate('2027-01-31')).toBe('Sun 31 Jan');
});

it('writes a month in words', () => {
  expect(formatMonth('2027-01')).toBe('Jan 2027');
  expect(formatMonth('2028-12')).toBe('Dec 2028');
});

it('turns a local date and time back into the instant', () => {
  expect(instantOf('2027-01-05T06:00').toISOString()).toBe('2027-01-05T00:30:00.000Z');
  expect(localTime(instantOf('2027-01-01T00:00'))).toEqual({ date: '2027-01-01', time: '00:00' });
});
