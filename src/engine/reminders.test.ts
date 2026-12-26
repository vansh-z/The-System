import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '../config/rules';
import { addTodo, completeQuest, excuseQuest, recordExport, setOptions } from './actions';
import { addOverride, saveTemplate, setTemplateStatus } from './manage';
import { newGame, onboard } from './onboarding';
import { reminders } from './reminders';
import { Game, at, state, template } from './testkit';
import type { LocalDate, State } from './types';

// Monday 4 January 2027
const MON = '2027-01-04';
const TUE = '2027-01-05';
const SUN = '2027-01-10';
const INPUT = { name: 'Player One', savingsPaise: 100_000, spendingPaise: 250_000, salaryDay: 1, startupDay: 1 };
const begin = (date: LocalDate = MON, time = '05:00') => new Game(newGame()).run((s) => onboard(s, at(date, time), INPUT));
/** The reminders of one day, with the time in place of the full stamp. */
const day = (game: Game, date: LocalDate, now = at(MON, '05:00')) =>
  reminders(game.state, now)
    .filter((r) => r.at.startsWith(date))
    .map((r) => ({ ...r, at: r.at.slice(11) }));

describe('reminders', () => {
  it('covers a normal Monday at the times of plan §15', () => {
    expect(day(begin(), MON)).toEqual([
      { at: '06:00', kind: 'arrival' },
      { at: '06:30', kind: 'start', names: ['Morning DSA'] },
      { at: '10:30', kind: 'start', names: ['Startup Execution'] },
      { at: '17:30', kind: 'start', names: ['Strength Training'] },
      { at: '21:30', kind: 'evening', open: 21 },
      { at: '22:15', kind: 'start', names: ['Research Evening'] },
      { at: '22:45', kind: 'start', names: ['Expense Log', 'Plan Tomorrow', 'Hair Oil'] },
      { at: '23:30', kind: 'lights_out', minutes: 30 },
    ]);
  });

  it('plans two weeks ahead, in order, and nothing that has passed', () => {
    const all = reminders(begin().state, at(MON, '06:30')).map((r) => r.at);
    expect(all[0]).toBe(`${MON}T10:30`);
    expect(all.at(-1)).toBe('2027-01-17T23:30');
    expect(all).toEqual([...all].sort());
  });

  it('stays silent about a quest that has its answer', () => {
    const gym = `D09:${MON}`;
    const done = begin().run((s) => completeQuest(s, at(MON, '09:00'), gym));
    expect(day(done, MON).some((r) => r.at === '17:30')).toBe(false);
    expect(day(done, MON)).toContainEqual({ at: '21:30', kind: 'evening', open: 20 });
    expect(day(done, TUE).some((r) => r.at === '17:30')).toBe(true);
    const oil = begin().run((s) => excuseQuest(s, at(MON, '09:00'), `C04:${MON}`, 'Out of oil'));
    expect(day(oil, MON)).toContainEqual({ at: '22:45', kind: 'start', names: ['Expense Log', 'Plan Tomorrow'] });
  });

  it('skips the evening check when every mandatory quest is done', () => {
    const quests = [template('A'), template('B', { mandatory: false })];
    const game = new Game(state({ templates: quests }), at(MON, '06:00')).run((s) => completeQuest(s, at(MON, '09:00'), `A:${MON}`));
    const checks = (s: State) => reminders({ ...s, settings: { ...s.settings, onboardedAt: `${MON}T05:00` } }, at(MON, '09:00'));
    expect(checks(game.state).filter((r) => r.kind === 'evening')[0].at).toBe(`${TUE}T21:30`);
  });

  it('asks for the weekly review on Sunday, and for a backup unless this week has one', () => {
    const game = begin();
    expect(day(game, SUN)).toContainEqual({ at: '19:00', kind: 'review', open: true, backup: true });
    game.run((s) => recordExport(s, at(TUE)));
    expect(day(game, SUN)).toContainEqual({ at: '19:00', kind: 'review', open: true, backup: false });
    expect(day(game, '2027-01-17')).toContainEqual({ at: '19:00', kind: 'review', open: true, backup: true });
  });

  it('reminds of payday, the bills on the 5th and the end of the month', () => {
    const money = (date: LocalDate, now: LocalDate) => day(begin(now), date, at(now, '05:00')).filter((r) => r.kind === 'money');
    expect(money('2027-02-01', '2027-01-25')).toEqual([
      { at: '09:00', kind: 'money', names: ['Payday: Salary', 'Startup Pay Saved', 'Pay Yourself First'] },
    ]);
    expect(money(TUE, MON)).toEqual([
      { at: '09:00', kind: 'money', names: ['Send Home', 'Pay Rent', 'Home & Wi-Fi', 'Electricity Bill'] },
    ]);
    expect(money('2027-01-31', '2027-01-25')).toEqual([
      { at: '20:00', kind: 'money', names: ['Sweep the Leftovers', 'Reconcile'] },
    ]);
  });

  it('warns of a deadline 3 days, 1 day and 3 hours before, also beyond two weeks', () => {
    const fee = template('U1', { category: 'urgent', recurrence: { kind: 'once' }, name: 'Course fee', deadlineAt: '2027-02-10T01:30' });
    const game = begin().run((s) => saveTemplate(s, at(MON), fee));
    const urgent = () => reminders(game.state, at(MON)).filter((r) => r.kind === 'urgent');
    expect(urgent()).toEqual([
      { at: '2027-02-07T01:30', kind: 'urgent', questId: 'U1:once', name: 'Course fee', hours: 72 },
      { at: '2027-02-09T01:30', kind: 'urgent', questId: 'U1:once', name: 'Course fee', hours: 24 },
      { at: '2027-02-09T22:30', kind: 'urgent', questId: 'U1:once', name: 'Course fee', hours: 3 },
    ]);
    game.run((s) => completeQuest(s, at(MON), 'U1:once'));
    expect(urgent()).toEqual([]);
  });

  it('keeps quiet on days off, except for money', () => {
    const off = { id: 'off1', startDate: TUE, endDate: TUE, kind: 'sick' } as const;
    const game = begin().run((s) => addOverride(s, at(MON, '05:00'), off));
    expect(day(game, TUE).map((r) => r.kind)).toEqual(['money']);
    expect(day(game, '2027-01-06').length).toBeGreaterThan(5);
  });

  it('follows the quests the player chose and the times in the editor', () => {
    const swim = begin().run((s) => setOptions(s, at(MON, '05:00'), { reminderQuests: ['D03'] }));
    expect(day(swim, MON).filter((r) => r.kind === 'start')).toEqual([{ at: '07:30', kind: 'start', names: ['Swim'] }]);
    const gym = begin().state.templates.find(({ id }) => id === 'D09')!;
    const later = begin().run((s) => saveTemplate(s, at(MON, '05:00'), { ...gym, timeStart: '18:15', timeEnd: '19:30' }));
    expect(day(later, TUE)).toContainEqual({ at: '18:15', kind: 'start', names: ['Strength Training'] });
  });

  it('counts the minutes to midnight for an earlier Lights Out', () => {
    const sleep = begin().state.templates.find(({ id }) => id === 'D16')!;
    const game = begin().run((s) => saveTemplate(s, at(MON, '05:00'), { ...sleep, timeStart: '22:50' }));
    expect(day(game, TUE)).toContainEqual({ at: '22:50', kind: 'lights_out', minutes: 70 });
  });

  it('reminds during the trial, and plans the new journey from 1 January on', () => {
    const DEC = '2026-12-28';
    const game = begin(DEC).run((s) => setTemplateStatus(s, at(DEC, '05:00'), ['D09'], 'paused'));
    const gym = reminders(game.state, at(DEC, '05:00')).filter((r) => r.kind === 'start' && r.names.includes('Strength Training'));
    // Paused from tomorrow. The new journey brings it back.
    expect(gym.map((r) => r.at).slice(0, 2)).toEqual([`${DEC}T17:30`, '2027-01-01T17:30']);
    expect(day(game, '2026-12-29', at(DEC, '05:00'))[0]).toEqual({ at: '06:00', kind: 'arrival' });
    expect(day(game, '2027-01-01', at(DEC, '05:00'))[0]).toEqual({ at: '06:00', kind: 'arrival' });
  });

  it('is empty before onboarding and when switched off', () => {
    expect(reminders(newGame(), at(MON))).toEqual([]);
    const off = begin().run((s) => setOptions(s, at(MON, '05:00'), { notifications: false }));
    expect(reminders(off.state, at(MON))).toEqual([]);
  });

  it('reminds of a to-do that has a time, and leaves to-dos out of the evening count', () => {
    const todo = { id: 't1', title: 'Post a letter', date: MON, time: '16:00', stat: null };
    const game = begin().run((s) => addTodo(s, at(MON, '05:00'), todo));
    expect(day(game, MON)).toContainEqual({ at: '16:00', kind: 'start', names: ['Post a letter'] });
    expect(day(game, MON)).toContainEqual({ at: '21:30', kind: 'evening', open: 21 });
  });
});

it('is on by default, and the app lock is off', () => {
  expect(DEFAULT_SETTINGS).toMatchObject({ notifications: true, appLock: false });
});
