import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import * as act from '../engine/actions';
import { timeline } from '../engine/log';
import { at, Game, QUESTS, state } from '../engine/testkit';
import { logLine, transactionText } from './logText';

const MON = '2027-01-04';
const lines = (game: Game) => timeline(game.state).map((entry) => logLine(entry, game.state));

describe('Log lines', () => {
  it('tells what raised a stat', () => {
    const game = new Game(state(), at(MON))
      .run((s) => act.logRecord(s, at(MON, '18:00'), { id: 'a', recordTypeId: 'deadlift', weightG: 100_000, reps: 1 }))
      .run((s) => act.logRecord(s, at('2027-01-12', '18:00'), { id: 'b', recordTypeId: 'deadlift', weightG: 102_500, reps: 1 }));
    expect(lines(game)).toContainEqual({ title: 'New record: Deadlift 102.5 kg', detail: 'STR 1 → 2', value: '+20 XP' });
    game.run((s) => act.voidRecord(s, at('2027-01-12', '18:05'), 'b'));
    expect(lines(game)).toContainEqual({ title: 'Taken back: New record: Deadlift 102.5 kg', detail: 'STR 2 → 1', value: '−20 XP' });
  });

  it('words a missed quest, its penalty and the waive', () => {
    const quest = { ...QUESTS.awaken, name: 'Awaken' };
    const game = new Game(state({ templates: [quest] }), at(MON)).tick(at('2027-01-05', '12:30'));
    expect(lines(game)).toContainEqual({ title: 'Awaken', detail: 'Failed · no answer in time', danger: true });
    expect(lines(game)).toContainEqual({ title: 'Penalty: Awaken', detail: 'Waiting for you', value: '₹100', danger: true });
    game.run((s) => act.waivePenalty(s, at('2027-01-05', '12:31'), `penalty:D01:${MON}`, 'wrong_status'));
    expect(lines(game)).toContainEqual({ title: 'Penalty waived', detail: 'Awaken · wrong status' });
  });

  it('names a budget change and signs money', () => {
    const game = new Game(state(), at(MON)).run((s) => act.setBudget(s, at(MON), { categoryKey: 'diet', limitPaise: 600_000 }));
    expect(lines(game)).toContainEqual({ title: 'Budget changed', detail: 'Diet · ₹6,000' });
    const [opening] = game.state.transactions;
    expect(transactionText(opening, game.state)).toEqual({ title: 'Opening balance', amount: '+₹1,000' });
    expect(transactionText({ ...opening, type: 'transfer', fromWalletId: 'spending' }, game.state)).toEqual({ title: 'Spending → Savings', amount: '₹1,000' });
  });

  it('adds no detail when there is nothing to add', () => {
    const game = new Game(state(), at(MON)).run((s) => act.recordExport(s, at(MON)));
    expect(lines(game)).toContainEqual({ title: 'Backup exported', detail: undefined });
  });

  it('has words for every change the engine records', () => {
    const source = readdirSync('src/engine').filter((file) => /^(actions|manage)\.ts$/.test(file)).map((file) => readFileSync(`src/engine/${file}`, 'utf8')).join();
    const recorded = [...source.matchAll(/audit\(at, '(\w+)', .+?, '(\w+)', /g)].map(([, entity, action]) => ({ entity, action }));
    expect(recorded.length).toBeGreaterThan(8);
    for (const { entity, action } of recorded) {
      const entry = { id: 'x', at: `${MON}T09:00`, entity, entityId: 'x', action, reason: null };
      expect(logLine({ kind: 'change', id: 'x', at: entry.at, entry }, state()).title, `${entity}:${action}`).not.toBe('Change');
    }
  });
});
