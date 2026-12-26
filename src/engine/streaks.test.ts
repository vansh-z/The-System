import { describe, expect, it } from 'vitest';

import { addDays } from './dates';
import { habitStreak, milestonesUpTo, nextMilestone, runs, type Outcome } from './streaks';
import { instance } from './testkit';
import type { QuestInstance, StreakHabit } from './types';

const list = (text: string): Outcome[] =>
  [...text].map((c) => (c === '+' ? 'done' : c === '-' ? 'missed' : c === '?' ? 'open' : 'skip'));

describe('runs', () => {
  it.each([
    ['', 0, 0],
    ['+++', 3, 3],
    ['+++-+', 1, 3],
    ['++..+', 3, 3],
    ['+++-', 0, 3],
    ['++?++', 2, 2],
  ])('%j → current %i, best %i', (text, current, best) => {
    expect(runs(list(text))).toEqual({ current, best });
  });
});

describe('milestones (plan §5.5)', () => {
  it('pays 3, 7, 10 and 21 for a 21-day streak', () => expect(milestonesUpTo(21)).toEqual([3, 7, 10, 21]));
  it('continues every 30 days after 90', () => expect(milestonesUpTo(150).slice(-3)).toEqual([90, 120, 150]));
  it('pays nothing below 3', () => expect(milestonesUpTo(2)).toEqual([]));
});

describe('habit streak', () => {
  const wake: StreakHabit = { id: 'wake', name: 'Wake', templateIds: ['D01'], active: true };
  const care: StreakHabit = { id: 'care', name: 'Care', templateIds: ['C01', 'C02'], active: true };
  const days = (n: number, over: Partial<QuestInstance> = {}) =>
    Array.from({ length: n }, (_, i) => instance('D01', addDays('2027-01-04', i), over));

  it('counts scheduled days only, so an unscheduled Sunday does not break it', () => {
    const week = [...days(6), instance('D01', '2027-01-11')];
    expect(habitStreak(wake, week).current).toBe(7);
  });

  it('skips excused and rescheduled days', () => {
    const history = [
      ...days(2),
      instance('D01', '2027-01-06', { status: 'EXCUSED' }),
      instance('D01', '2027-01-07', { status: 'RESCHEDULED' }),
      instance('D01', '2027-01-08'),
    ];
    expect(habitStreak(wake, history).current).toBe(3);
  });

  it('resets on a failed day, even when history is out of order', () => {
    const history = [instance('D01', '2027-01-07'), instance('D01', '2027-01-06', { status: 'FAILED' }), ...days(2)];
    expect(habitStreak(wake, history)).toEqual({ current: 1, best: 2 });
  });

  it('needs every quest of a set', () => {
    const both = [instance('C01', '2027-01-04'), instance('C02', '2027-01-04')];
    const half = [instance('C01', '2027-01-05'), instance('C02', '2027-01-05', { status: 'FAILED' })];
    expect(habitStreak(care, both).current).toBe(1);
    expect(habitStreak(care, [...both, ...half]).current).toBe(0);
  });

  it('does not count a rescheduled copy', () => {
    const moved = instance('D01', '2027-01-06', { rescheduledFromId: 'D01:2027-01-05', status: 'FAILED' });
    expect(habitStreak(wake, [...days(2), moved]).current).toBe(2);
  });
});

it('names the next milestone that still pays', () => {
  expect([0, 2, 3, 21, 90, 119, 120].map(nextMilestone)).toEqual([3, 3, 7, 30, 120, 120, 150]);
});
