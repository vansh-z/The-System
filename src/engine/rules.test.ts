import { expect, it } from 'vitest';

import { ruleProgress } from './rules';
import { instance, state } from './testkit';
import type { Rule } from './types';

const glowUp: Rule = {
  kind: 'all_of',
  rules: [
    { kind: 'count_completed', templateIds: ['D09'], min: 3 },
    { kind: 'all_completed', templateIds: ['C01', 'C02'] },
  ],
};
const week = instance('W12', '2027-01-10', { periodStart: '2027-01-04', periodEnd: '2027-01-10' });

it('shows how far a weekly goal is, inside its own week only', () => {
  const instances = [
    instance('D09', '2027-01-03'),
    instance('D09', '2027-01-04'),
    instance('D09', '2027-01-05', { status: 'FAILED' }),
    instance('C01', '2027-01-04'),
    instance('C02', '2027-01-04', { status: 'PENDING' }),
  ];
  expect(ruleProgress(glowUp, week, state({ instances }))).toEqual([
    { templateIds: ['D09'], done: 1, goal: 3 },
    { templateIds: ['C01', 'C02'], done: 1, goal: 2 },
  ]);
});

it('stays silent for goals that are not a count', () => {
  expect(ruleProgress({ kind: 'export_done' }, week, state())).toEqual([]);
});
