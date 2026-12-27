import { describe, expect, it } from 'vitest';

import { FEAT_XP, FEATS_PER_DAY } from '../config/rules';
import * as act from './actions';
import { questsOn } from './quests';
import { status } from './status';
import { at, Game, state } from './testkit';
import type { State } from './types';

const MON = '2027-01-04';
const chess: act.FeatInput = { id: 'a', title: 'Rated 1000 on chess.com', details: 'After 3 months', rank: 'C', stat: 'INT', reason: 'Steady work.' };
const report = (over: Partial<act.FeatInput> = {}, date = MON) => (s: State) => act.recordFeat(s, at(date), { ...chess, ...over });

describe('feats', () => {
  it('pays the XP of the rank, also to the stat, once', () => {
    const game = new Game(state(), at(MON)).run(report()).run(report());
    expect(status(game.state)).toMatchObject({ totalXp: FEAT_XP.C });
    expect(game.state.statEvents).toMatchObject([{ stat: 'INT', amount: FEAT_XP.C }]);
    expect(game.quest('FEAT:a')).toMatchObject({ name: chess.title, description: chess.details, status: 'COMPLETED', note: 'Rank C. Steady work.' });
    expect(questsOn(game.state.instances, MON)).toHaveLength(1);
    expect(game.last.effects).toEqual([]);
  });

  it('can be worth XP without a stat', () => {
    const game = new Game(state(), at(MON)).run(report({ rank: 'S', stat: null }));
    expect(status(game.state).totalXp).toBe(FEAT_XP.S);
    expect(game.state.statEvents).toEqual([]);
  });

  it('refuses what is not a verdict', () => {
    const { state: s } = new Game(state(), at(MON));
    expect(() => report({ title: ' ' })(s)).toThrow('name_required');
    expect(() => report({ rank: 'Z' as 'S' })(s)).toThrow('bad_xp');
    expect(() => report({ stat: 'STR' as 'HP' })(s)).toThrow('bad_stat');
  });

  it('has a limit per day, and taking one back does not free a place', () => {
    const game = new Game(state(), at(MON));
    for (let i = 0; i < FEATS_PER_DAY; i++) game.run(report({ id: `f${i}` }));
    game.run((s) => act.undoQuest(s, at(MON), 'FEAT:f0'));
    expect(status(game.state).totalXp).toBe((FEATS_PER_DAY - 1) * FEAT_XP.C);
    expect(act.featsLeft(game.state, MON)).toBe(0);
    expect(() => report({ id: 'more' })(game.state)).toThrow('feat_limit');
    expect(() => game.run(report({ id: 'next' }, '2027-01-05'))).not.toThrow();
  });

  it('does not move, and one taken back disappears at its lock', () => {
    const game = new Game(state(), at(MON)).run(report()).run((s) => act.undoQuest(s, at(MON), 'FEAT:a'));
    expect(act.canReschedule(game.quest('FEAT:a'))).toBe(false);
    game.tick(at('2027-01-05', '12:00'));
    expect(game.quest('FEAT:a').status).toBe('EXCUSED');
    expect(questsOn(game.state.instances, MON)).toEqual([]);
  });
});
