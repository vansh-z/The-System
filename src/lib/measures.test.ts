import { describe, expect, it } from 'vitest';

import { formatKm, formatMeasure, measureInput, parseKm, parseMeasure, parseWhole } from './measures';

it.each([
  ['10', 10_000],
  ['21.097', 21_097],
  ['1.5', 1_500],
  ['0', null],
  ['10 km', null],
  ['', null],
] as const)('reads "%s" km as %o metres', (input, metres) => {
  expect(parseKm(input)).toBe(metres);
  if (metres) expect(formatKm(metres)).toBe(`${input} km`);
});

describe('reading a value', () => {
  it.each([
    ['e1rm', '102.5', 102_500],
    ['e1rm', '100', 100_000],
    ['e1rm', '1.25', 1_250],
    ['reps', '9', 9],
    ['distance', '1,050', 1_050],
    ['time', '48.5', 4_850],
    ['time', '48.05', 4_805],
    ['time', '1:05', 6_500],
    ['time', '7:32.10', 45_210],
  ] as const)('%s "%s" is %i', (measure, input, value) => expect(parseMeasure(measure, input)).toBe(value));

  it.each([
    ['e1rm', ''],
    ['e1rm', '0'],
    ['e1rm', '-5'],
    ['e1rm', '10kg'],
    ['e1rm', '1.2345'],
    ['reps', '8.5'],
    ['distance', '50.5'],
    ['time', '1:65'],
    ['time', '1:5'],
    ['time', '0:00'],
  ] as const)('refuses %s "%s"', (measure, input) => expect(parseMeasure(measure, input)).toBeNull());
});

it('reads whole numbers only', () => {
  expect(parseWhole(' 12 ')).toBe(12);
  expect(parseWhole('1.5')).toBeNull();
});

it.each([
  ['e1rm', 102_500, '102.5 kg'],
  ['e1rm', 116_667, '116.67 kg'],
  ['e1rm', 100_000, '100 kg'],
  ['e1rm', 61_250, '61.25 kg'],
  ['reps', 1, '1 rep'],
  ['reps', 9, '9 reps'],
  ['distance', 1_050, '1050 m'],
  ['time', 4_805, '48.05 s'],
  ['time', 100, '1 s'],
  ['time', 45_210, '7:32.10'],
  ['time', 6_500, '1:05.00'],
] as const)('shows %s %i as %s', (measure, value, shown) => expect(formatMeasure(measure, value)).toBe(shown));

it.each([
  ['e1rm', 2_500, '2.5'],
  ['reps', 1, '1'],
  ['distance', 50, '50'],
  ['time', 100, '1'],
] as const)('fills a %s field so that it reads back the same', (measure, value, input) => {
  expect(measureInput(measure, value)).toBe(input);
  expect(parseMeasure(measure, input)).toBe(value);
});
