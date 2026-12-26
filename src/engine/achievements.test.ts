import { describe, expect, it } from 'vitest';

import { ACHIEVEMENTS, titleOf } from '../config/achievements';
import { WEALTH_LADDER } from '../config/rules';
import { achievementList, jobProgress, rankProgress, skillList } from './achievements';
import { equipTitle } from './actions';
import { addDays, eachDay } from './dates';
import { RANKS, xpToNext } from './progression';
import { ruleProgress } from './rules';
import { status } from './status';
import { at, Game, instance, state, template, tx } from './testkit';
import type { State } from './types';

const MON = '2027-01-04';
const wake = (days: number, from = '2027-01-01') => eachDay(from, addDays(from, days - 1)).map((date) => instance('D01', date));
const levelXp = (level: number) => Array.from({ length: level - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0);
const atLevel = (level: number, over: Partial<State> = {}) =>
  state({ xpEvents: [{ id: 'xp', at: '2027-01-01T00:00', amount: levelXp(level), source: 'test', reason: 'test' }], ...over });

describe('titles', () => {
  it('has a name for every unlock, including Wealth steps, ranks and repeats', () => {
    const ids = [...WEALTH_LADDER.map((step) => `WEALTH_${step.paise / 100}`), ...RANKS.map((rank) => `${rank}_RANK`)];
    for (const id of ids) expect(titleOf(id), id).toBeTruthy();
    expect(titleOf('CLEAN_MONTH#3')).toBe('Clean Month');
    expect(titleOf('nonsense')).toBeNull();
  });

  it('uses each id and title once, and explains each', () => {
    expect(new Set(ACHIEVEMENTS.map(({ id }) => id)).size).toBe(ACHIEVEMENTS.length);
    expect(new Set(ACHIEVEMENTS.map(({ title }) => title)).size).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.every(({ how }) => how.length > 0)).toBe(true);
  });

  it('wears The Awakened until another unlocked title is chosen', () => {
    const unlocks = ['AWAKENED', 'SPARK'].map((id) => ({ id, at: `${MON}T08:00` }));
    const game = new Game(state({ unlocks }), at(MON));
    expect(status(game.state).title).toBe('The Awakened');
    game.run((s) => equipTitle(s, at(MON), 'SPARK'));
    expect(status(game.state).title).toBe('Spark');
    expect(() => equipTitle(game.state, at(MON), 'EMBER')).toThrow('not_unlocked');
  });
});

describe('achievement list', () => {
  const find = (s: State, id: string) => achievementList(s).find((entry) => entry.id === id)!;

  it('shows how far each one is', () => {
    const s = state({ instances: wake(12) });
    expect(find(s, 'EARLY_RISER')).toMatchObject({ value: 12, goal: 30, unlockedAt: null });
    expect(find(s, 'ADMITTED')).toMatchObject({ value: null, unlockedAt: null });
  });

  it('counts the running streak, because that is the one that can reach the goal', () => {
    const broken = [...wake(12), instance('D01', '2027-01-13', { status: 'FAILED' }), instance('D01', '2027-01-14')];
    expect(find(state({ instances: broken }), 'EARLY_RISER').value).toBe(1);
  });

  it('keeps a locked hidden one secret, and tells it once unlocked', () => {
    expect(find(state(), 'MAGNETIC')).toMatchObject({ title: '???', how: 'Hidden quest.', value: null });
    const unlocks = [{ id: 'MAGNETIC', at: `${MON}T09:00` }];
    expect(find(state({ unlocks }), 'MAGNETIC')).toMatchObject({ title: 'Magnetic', unlockedAt: `${MON}T09:00` });
  });

  it('counts repeats', () => {
    const unlocks = [1, 2].map((n) => ({ id: `CLEAN_MONTH#${n}`, at: `2027-0${n + 1}-01T12:00` }));
    expect(find(state({ unlocks }), 'CLEAN_MONTH')).toMatchObject({ times: 2, unlockedAt: '2027-03-01T12:00', wearId: 'CLEAN_MONTH#1' });
  });

  it('unlocks a Wealth title when the step is reached', () => {
    const rich = tx('t', { amountPaise: 2_400_000, toWalletId: 'savings' });
    const game = new Game(state({ transactions: [...state().transactions, rich] }), at(MON));
    expect(find(game.state, 'WEALTH_25000')).toMatchObject({ title: 'First Reserve', value: 2_500_000, goal: 2_500_000 });
    expect(find(game.state, 'WEALTH_25000').unlockedAt).not.toBeNull();
    expect(find(game.state, 'WEALTH_40000').unlockedAt).toBeNull();
  });
});

describe('rank and job progress', () => {
  it('lists the level and every part of each trial', () => {
    const [d, c, b, a, s] = rankProgress(atLevel(3, { instances: wake(9) }));
    expect(d).toMatchObject({ rank: 'D', level: 10, reached: false });
    expect(d.parts).toEqual([{ label: '80% days in a row', value: 9, goal: 14 }]);
    expect(c.parts.map(({ value, goal }) => [value, goal])).toEqual([[9, 21], [0, 5]]);
    expect(b.parts[0]).toMatchObject({ money: true, value: 100_000, goal: 10_000_000 });
    expect([a.rank, s.rank]).toEqual(['A', 'S']);
    expect(s.parts).toHaveLength(2);
  });

  it('keeps a passed trial passed after the streak breaks', () => {
    const instances = [...wake(14), instance('D01', '2027-01-15', { status: 'FAILED' })];
    const [d] = rankProgress(atLevel(10, { instances }));
    expect(d.parts[0]).toMatchObject({ value: 14, goal: 14 });
  });

  it('accepts either German B1 or an application for rank S', () => {
    const milestone = (over: object) => instance('G', MON, { category: 'main', mandatory: false, ...over });
    const either = (over: object) => rankProgress(state({ instances: [milestone(over)] }))[4].parts[1].value;
    expect(either({ skill: 'german_b1' })).toBe(1);
    expect(either({ achievement: 'APPLICANT' })).toBe(1);
    expect(either({})).toBe(0);
  });

  it('counts the clears of the Job Change Quest from the day it was issued', () => {
    const quest = template('A', { xp: 0 });
    expect(jobProgress(atLevel(12))).toEqual({ job: null, clears: null });
    const before = eachDay('2026-12-20', '2027-01-03').map((date) => instance('A', date));
    const game = new Game(atLevel(40, { templates: [quest], instances: before }), at(MON));
    expect(jobProgress(game.state)).toEqual({ job: null, clears: { value: 0, goal: 14 } });
    game.run((s) => ({ effects: [{ op: 'update', table: 'instances', id: `A:${MON}`, patch: { status: 'COMPLETED' } }], notices: s ? [] : [] }));
    expect(jobProgress(game.state).clears).toEqual({ value: 1, goal: 14 });
  });

  it('shows a goal that counts days or weeks in a row', () => {
    const goal = instance('P02', MON, { status: 'PENDING', rule: { kind: 'run_at_least', templateId: 'D01', count: 12 } });
    expect(ruleProgress(goal.rule!, goal, state({ instances: wake(5) }))).toEqual([{ templateIds: ['D01'], done: 5, goal: 12 }]);
  });
});

describe('skills', () => {
  it('lists every skill a milestone teaches, with the day it was learnt', () => {
    const milestone = (id: string, name: string, skill: string) => template(id, { name, skill, category: 'main', recurrence: { kind: 'once' }, mandatory: false });
    const templates = [milestone('G03', 'German A1 complete', 'german_a1'), milestone('mine', 'Rust', 'mine')];
    const learnt = instance('mine', MON, { name: 'Rust', skill: 'mine', resolvedAt: `${MON}T10:00` });
    expect(skillList(state({ templates, instances: [learnt] }))).toEqual([
      { id: 'german_a1', name: 'German A1', learntAt: null },
      { id: 'mine', name: 'Rust', learntAt: `${MON}T10:00` },
    ]);
  });
});
