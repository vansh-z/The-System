import { describe, expect, it } from 'vitest';

import { formatINR, parseBalance, parseRupees } from './money';

describe('formatINR (paise → Indian grouping)', () => {
  it.each([
    [0, '₹0'],
    [5, '₹0.05'],
    [10000, '₹100'],
    [23933, '₹239.33'],
    [23930, '₹239.30'],
    [2670000, '₹26,700'],
    [10000000, '₹1,00,000'],
    [31024000, '₹3,10,240'],
    [1000000000, '₹1,00,00,000'],
    [-10000, '-₹100'],
  ])('%i → %s', (paise, expected) => {
    expect(formatINR(paise)).toBe(expected);
  });

  it('rejects non-integer paise', () => {
    expect(() => formatINR(1.5)).toThrow(RangeError);
  });
});

describe('parseRupees (user input → paise)', () => {
  it.each([
    ['239.33', 23933],
    ['100', 10000],
    ['0.5', 50],
    ['1,00,000', 10000000],
    ['100,000.5', 10000050],
    [' 26700 ', 2670000],
  ])('%j → %i', (input, expected) => {
    expect(parseRupees(input)).toBe(expected);
  });

  it.each(['', 'abc', '-5', '1.234', '0', '0.00', '1e3', '12.3.4', '₹100', '12,50', '1,5', '1,,200', ',100'])('rejects %j', (input) => {
    expect(parseRupees(input)).toBeNull();
  });
});

it('reads a balance, where zero is allowed', () => {
  expect(['0', '0.00', '1,000', '12.5'].map(parseBalance)).toEqual([0, 0, 100_000, 1_250]);
  expect(['', 'abc', '-5'].map(parseBalance)).toEqual([NaN, NaN, NaN]);
});
