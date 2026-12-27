import { describe, expect, it } from 'vitest';

import { FEATS_PER_DAY, VERDICTS } from '../config/rules';
import * as act from './actions';
import { timeline } from './log';
import { xpToNext } from './progression';
import { questsOn } from './quests';
import { status } from './status';
import { at, Game, state } from './testkit';
import type { State } from './types';

const MON = '2027-01-04';
const chess: act.FeatInput = { id: 'a', title: 'Rated 1000 on chess.com', details: 'After 3 months', rank: 'C', stats: ['INT'], reason: 'Steady work.' };
const report = (over: Partial<act.FeatInput> = {}, date = MON) => (s: State) => act.recordFeat(s, at(date), { ...chess, ...over });
const iceCream: Partial<act.FeatInput> = { id: 'ice', title: 'Ate an ice cream', rank: 'MINOR', stats: ['DET', 'HP'], reason: 'Sugar.' };

describe('feats', () => {
  it('pays the XP of the rank, also to the stat, once', () => {
    const game = new Game(state(), at(MON)).run(report()).run(report());
    expect(status(game.state)).toMatchObject({ totalXp: VERDICTS.C.xp });
    expect(game.state.statEvents).toMatchObject([{ stat: 'INT', amount: VERDICTS.C.xp }]);
    expect(game.quest('FEAT:a')).toMatchObject({ name: chess.title, description: chess.details, status: 'COMPLETED', note: 'Rank C. Steady work.' });
    expect(questsOn(game.state.instances, MON)).toHaveLength(1);
    expect(game.last.effects).toEqual([]);
  });

  it('shares the XP between two stats, also STR and DET', () => {
    const game = new Game(state(), at(MON)).run(report({ rank: 'E', stats: ['INT', 'STR'] }));
    expect(status(game.state)).toMatchObject({ totalXp: 10, statXp: { INT: 5, STR: 5 } });
    game.run(report({ id: 'b', rank: 'D', stats: ['HP', 'DET'] }));
    expect(status(game.state)).toMatchObject({ totalXp: 35, statXp: { HP: 13, DET: 12 } });
  });

  it('gives nothing for ordinary life, and announces nothing', () => {
    const game = new Game(state(), at(MON)).run(report({ rank: 'NOTHING', stats: [] }));
    expect(game.quest('FEAT:a')).toMatchObject({ status: 'COMPLETED', note: 'No reward. Steady work.' });
    expect(game.state.xpEvents).toEqual([]);
    expect(game.last.notices).toEqual([]);
  });

  it('takes XP and stat progress for a lapse, most of it from the first stat', () => {
    const game = new Game(state(), at(MON)).run(report({ rank: 'C', stats: ['HP', 'DET'] })).run(report(iceCream));
    expect(status(game.state)).toMatchObject({ totalXp: 39, statXp: { HP: 24, DET: 15 } });
    expect(game.quest('FEAT:ice').note).toBe('Minor lapse. Sugar.');
    expect(game.last.notices).toEqual([{ kind: 'lapse', name: 'Ate an ice cream', xp: -11 }]);
    game.run(report({ id: 'b', rank: 'MINOR', stats: ['DET'] }));
    expect(status(game.state)).toMatchObject({ totalXp: 29, statXp: { HP: 24, DET: 5 } });
  });

  it('lowers a stat when a lapse takes more than its progress, and says so', () => {
    const point = { id: 'p', at: '2027-01-03T10:00', stat: 'DET' as const, kind: 'point' as const, amount: 1, source: 'streak:x:3', reason: 'Streak' };
    const game = new Game(state({ statEvents: [point] }), at(MON));
    expect(status(game.state).stats.DET).toBe(2);
    game.run(report(iceCream));
    expect(status(game.state)).toMatchObject({ stats: { DET: 1 }, statXp: { DET: 490 } });
    expect(game.last.notices).toContainEqual({ kind: 'stat_down', stat: 'DET', from: 2, to: 1 });
  });

  it('never shows less than level 1 and stat 1, but the debt has to be earned back', () => {
    const game = new Game(state(), at(MON)).run(report(iceCream));
    expect(status(game.state)).toMatchObject({ level: 1, xpInLevel: 0, stats: { HP: 1, DET: 1 }, statXp: { HP: 0, DET: 0 } });
    game.run(report({ rank: 'D', stats: ['HP'] }));
    expect(status(game.state)).toMatchObject({ xpInLevel: 14, statXp: { HP: 24 } });
  });

  it('shows a lapse once in the Log, and its undo as one line', () => {
    const game = new Game(state({ transactions: [] }), at(MON, '10:00')).run((s) => act.recordFeat(s, at(MON, '10:00'), { ...chess, ...iceCream }));
    const lines = () => timeline(game.state).filter((entry) => entry.kind !== 'unlock');
    expect(lines()).toMatchObject([{ kind: 'gain', xp: -11 }]);
    game.run((s) => act.undoQuest(s, at(MON, '11:00'), 'FEAT:ice'));
    expect(lines()).toMatchObject([{ kind: 'gain', xp: 11 }, { kind: 'gain', xp: -11 }]);
    expect(status(game.state).totalXp).toBe(0);
  });

  it('refuses what is not a verdict', () => {
    const { state: s } = new Game(state(), at(MON));
    expect(() => report({ title: ' ' })(s)).toThrow('name_required');
    expect(() => report({ rank: 'Z' as 'S' })(s)).toThrow('bad_xp');
    expect(() => report({ stats: ['LUCK' as 'HP'] })(s)).toThrow('bad_stat');
    expect(() => report({ stats: ['HP', 'HP'] })(s)).toThrow('bad_stat');
    expect(() => report({ stats: ['HP', 'INT', 'CHA'] })(s)).toThrow('bad_stat');
    expect(() => report({ stats: [] })(s)).toThrow('bad_stat');
    expect(() => report({ rank: 'NOTHING' })(s)).toThrow('bad_stat');
  });

  it('has a limit per day, and taking one back does not free a place', () => {
    const game = new Game(state(), at(MON));
    for (let i = 0; i < FEATS_PER_DAY; i++) game.run(report({ id: `f${i}` }));
    game.run((s) => act.undoQuest(s, at(MON), 'FEAT:f0'));
    expect(status(game.state).totalXp).toBe((FEATS_PER_DAY - 1) * VERDICTS.C.xp);
    expect(act.featsLeft(game.state, MON)).toBe(0);
    expect(() => report({ id: 'more' })(game.state)).toThrow('feat_limit');
    expect(() => game.run(report({ id: 'next' }, '2027-01-05'))).not.toThrow();
  });

  it('does not move, and one taken back is gone for good, so it is never paid twice', () => {
    const game = new Game(state(), at(MON)).run(report());
    expect(act.canReschedule(game.quest('FEAT:a'))).toBe(false);
    game.run((s) => act.undoQuest(s, at(MON), 'FEAT:a'));
    expect(game.quest('FEAT:a')).toMatchObject({ status: 'EXCUSED', note: 'Rank C. Steady work.' });
    expect(questsOn(game.state.instances, MON)).toEqual([]);
    game.run(report({ id: 'again' }));
    expect(() => act.completeQuest(game.state, at(MON), 'FEAT:a')).toThrow('not_pending');
    expect(status(game.state).totalXp).toBe(VERDICTS.C.xp);
  });

  it('announces a STR or DET that it raises, and a level that a lapse takes', () => {
    const near = { id: 'n', at: '2027-01-03T10:00', stat: 'STR' as const, kind: 'attr_xp' as const, amount: 495, source: 'quest:x', reason: 'x' };
    const xp = { id: 'x', at: '2027-01-03T10:00', amount: xpToNext(1) + 10, source: 'quest:x', reason: 'x' };
    const game = new Game(state({ statEvents: [near], xpEvents: [xp] }), at(MON));
    expect(status(game.state).level).toBe(2);
    game.run(report(iceCream));
    expect(game.last.notices).toContainEqual({ kind: 'level_down', from: 2, to: 1 });
    game.run(report({ id: 'b', rank: 'E', stats: ['STR'] }));
    expect(game.last.notices).toContainEqual({ kind: 'stat_up', stat: 'STR', from: 1, to: 2 });
  });

  it('does not count a lapse as a completed quest', () => {
    const game = new Game(state(), at(MON)).run(report({ ...iceCream }));
    expect(game.state.unlocks.map(({ id }) => id)).not.toContain('FIRST_STEP');
  });
});
