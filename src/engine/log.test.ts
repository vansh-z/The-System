import { describe, expect, it } from 'vitest';

import * as act from './actions';
import { timeline, type LogEntry } from './log';
import { at, Game, QUESTS, state, template } from './testkit';
import type { State } from './types';

const MON = '2027-01-04';
const start = (templates: State['templates'], over: Partial<State> = {}) => new Game(state({ templates, ...over }), at(MON, '05:00'));
const kinds = (s: State) => timeline(s).map(({ kind }) => kind);
const gains = (s: State) => timeline(s).filter((entry) => entry.kind === 'gain');

describe('the Log', () => {
  it('shows a completed quest with its XP and the stat it moved', () => {
    const game = start([template('Q', { xp: 620, stat: 'INT', mandatory: false })]).run((s) => act.completeQuest(s, at(MON, '08:00'), `Q:${MON}`));
    expect(gains(game.state)).toEqual([
      expect.objectContaining({ source: `quest:Q:${MON}`, reason: 'Q', xp: 620, stats: [{ stat: 'INT', from: 1, to: 2 }], at: `${MON}T08:00` }),
    ]);
  });

  it('gives every stat change a cause', () => {
    const game = start([QUESTS.awaken]);
    game.run((s) => act.logRecord(s, at(MON, '18:00'), { id: 'a', recordTypeId: 'deadlift', weightG: 100_000, reps: 1 }));
    game.run((s) => act.logRecord(s, at('2027-01-12', '18:00'), { id: 'b', recordTypeId: 'deadlift', weightG: 102_500, reps: 1 }));
    const [str] = gains(game.state).filter((entry) => entry.stats.some(({ stat }) => stat === 'STR'));
    expect(str).toMatchObject({ source: 'record:b', xp: 20, stats: [{ stat: 'STR', from: 1, to: 2 }] });
  });

  it('puts the newest first, and a level-up above what caused it', () => {
    const game = start([template('A', { xp: 500 }), template('B', { xp: 1_400 })])
      .run((s) => act.completeQuest(s, at(MON, '08:00'), `A:${MON}`))
      .run((s) => act.completeQuest(s, at(MON, '09:00'), `B:${MON}`));
    const list = timeline(game.state);
    const times = list.map((entry) => entry.at);
    expect(times).toEqual([...times].sort().reverse());
    const level = list.findIndex((entry) => entry.kind === 'level');
    expect(list[level]).toMatchObject({ from: 1, to: 2 });
    expect(list.findIndex((entry) => entry.kind === 'gain' && entry.source === `quest:B:${MON}`)).toBeGreaterThan(level);
  });

  it('shows an undo once, with the XP it took back', () => {
    const id = `D01:${MON}`;
    const game = start([QUESTS.awaken])
      .run((s) => act.completeQuest(s, at(MON, '06:00'), id))
      .run((s) => act.undoQuest(s, at(MON, '06:05'), id));
    const quest = timeline(game.state).filter((entry) => 'source' in entry && entry.source === `quest:${id}`);
    expect(quest).toMatchObject([{ xp: -10, at: `${MON}T06:05` }, { xp: 10, at: `${MON}T06:00` }]);
    expect(kinds(game.state)).not.toContain('change');
  });

  it('shows an undo and a new completion in the same minute as two lines', () => {
    const id = `D01:${MON}`;
    const game = start([QUESTS.awaken])
      .run((s) => act.completeQuest(s, at(MON, '06:00'), id))
      .run((s) => act.undoQuest(s, at(MON, '06:05'), id))
      .run((s) => act.completeQuest(s, at(MON, '06:05'), id));
    const lines = timeline(game.state).filter((entry) => ['gain', 'quest', 'change'].includes(entry.kind) && JSON.stringify(entry).includes(id));
    expect(lines).toMatchObject([{ xp: 10 }, { xp: -10 }, { xp: 10 }]);
    expect(new Set(lines.map((entry) => entry.id)).size).toBe(3);
  });

  it('keeps an undo that moved no XP', () => {
    const id = `D01:${MON}`;
    const game = start([QUESTS.awaken])
      .run((s) => act.failQuest(s, at(MON, '06:00'), id))
      .run((s) => act.undoQuest(s, at(MON, '06:05'), id));
    expect(timeline(game.state).filter(({ kind }) => ['change', 'quest', 'gain', 'penalty'].includes(kind))).toMatchObject([
      { kind: 'change', entry: { action: 'undo', entityId: id } },
    ]);
  });

  it('shows a failed quest with its penalty, and the transfer once confirmed', () => {
    const id = `D01:${MON}`;
    const game = start([QUESTS.awaken]).run((s) => act.failQuest(s, at(MON, '07:00'), id));
    const of = (kind: LogEntry['kind']) => timeline(game.state).filter((entry) => entry.kind === kind);
    expect(of('quest')).toMatchObject([{ quest: { id, status: 'FAILED' }, at: `${MON}T07:00` }]);
    expect(of('penalty')).toMatchObject([{ penalty: { amountPaise: 10_000 }, at: `${MON}T07:00` }]);
    game.run((s) => act.confirmPenalty(s, at(MON, '07:01'), `penalty:${id}`));
    expect(of('money').find((entry) => entry.at === `${MON}T07:01`)).toMatchObject({ transaction: { type: 'transfer' } });
  });

  it('shows a completed quest that paid nothing, such as the sixth to-do', () => {
    const game = start([template('Q', { xp: 0, mandatory: false })]).run((s) => act.completeQuest(s, at(MON, '08:00'), `Q:${MON}`));
    expect(timeline(game.state).filter((entry) => entry.kind === 'quest')).toMatchObject([{ quest: { status: 'COMPLETED' } }]);
  });

  it('gives every entry its own id', () => {
    const game = start([QUESTS.awaken, QUESTS.lightsOut]);
    for (let day = 4; day < 14; day++) {
      const date = `2027-01-${String(day).padStart(2, '0')}`;
      if (game.tick(at(date, '06:00')).state.instances.some((q) => q.id === `D01:${date}`)) {
        game.run((s) => act.completeQuest(s, at(date, '06:00'), `D01:${date}`));
      }
    }
    const ids = timeline(game.state).map((entry) => entry.id);
    expect(ids.length).toBeGreaterThan(20);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
