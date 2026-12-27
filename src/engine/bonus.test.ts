import { describe, expect, it } from 'vitest';

import { BONUS_LEVELS } from '../config/rules';
import { QUEST_TEMPLATES } from '../config/seed';
import { achievementList } from './achievements';
import * as act from './actions';
import { dayResults, questsIn, questsOn, scheduleOn } from './quests';
import { status } from './status';
import { at, Game, state, template } from './testkit';
import type { State } from './types';

const [SAT, SUN, MON] = ['2027-01-09', '2027-01-10', '2027-01-11'];
const RUN = `Q01:${SAT}`;
const bonus = QUEST_TEMPLATES.filter(({ id }) => id in BONUS_LEVELS);
const start = () => new Game(state({ templates: bonus }), at(SAT, '08:00'));
const run = (distanceM?: number) => (s: State) => act.completeQuest(s, at(SAT, '10:00'), RUN, { distanceM });

describe('bonus quests', () => {
  it('are offered on Saturday and Sunday, and never count as mandatory', () => {
    const { state: s } = start();
    expect(questsOn(s.instances, SAT).map(({ id }) => id)).toEqual(bonus.map(({ id }) => `${id}:${SAT}`));
    expect(scheduleOn(s, SUN)).toHaveLength(bonus.length);
    expect(scheduleOn(s, MON)).toEqual([]);
    expect(questsIn(s.instances, 'side', SAT)).toHaveLength(bonus.length);
    expect(dayResults(s.instances)).toEqual([]);
  });

  it.each([
    [10_000, 40],
    [14_999, 40],
    [15_000, 70],
    [20_000, 120],
    [42_195, 120],
  ])('a run of %i m gives %i XP', (metres, xp) => {
    const game = start().run(run(metres));
    expect(game.quest(RUN)).toMatchObject({ status: 'COMPLETED', distanceM: metres });
    expect(status(game.state).totalXp).toBe(xp);
  });

  it('needs a distance that reaches the first level', () => {
    for (const metres of [undefined, 0, 9_999, 10_000.5, 1_000_000]) expect(() => run(metres)(start().state)).toThrow('bad_distance');
  });

  it('unlocks a hidden title at the secret level', () => {
    const find = (game: Game) => achievementList(game.state).filter(({ id }) => id === 'HORIZON_BREAKER');
    const short = start().run(run(19_999));
    expect(find(short)).toMatchObject([{ title: '???', unlockedAt: null }]);
    const far = start().run(run(20_000));
    expect(far.last.notices).toContainEqual({ kind: 'unlock', id: 'HORIZON_BREAKER' });
    expect(find(far)[0].title).not.toBe('???');
  });

  it('takes the XP and the distance back on undo', () => {
    const game = start().run(run(20_000)).run((s) => act.undoQuest(s, at(SAT, '11:00'), RUN));
    expect(game.quest(RUN)).toMatchObject({ status: 'PENDING', distanceM: null });
    expect(status(game.state).totalXp).toBe(0);
    expect(status(game.run(run(10_000)).state).totalXp).toBe(40);
  });

  it('are withdrawn, not failed, when nobody answers', () => {
    const game = start().tick(at(SUN, '12:00'));
    expect(game.quest(RUN).status).toBe('EXCUSED');
    expect(questsOn(game.state.instances, SAT)).toEqual([]);
  });

  it('can move once, and give the same reward there', () => {
    const game = start().run((s) => act.rescheduleQuest(s, at(SAT, '09:00'), RUN, '2027-01-13'));
    const moved = 'Q01:2027-01-13-moved';
    expect(act.canReschedule(game.quest(moved))).toBe(false);
    game.run((s) => act.completeQuest(s, at('2027-01-13'), moved, { distanceM: 15_000 }));
    expect(status(game.state).totalXp).toBe(70);
  });
});

describe('reschedule', () => {
  const milestone = template('G01', { category: 'main', chain: 'germany', recurrence: { kind: 'once' }, mandatory: false, dueDate: '2027-03-31' });
  const move = (to: string) => (s: State) => act.rescheduleQuest(s, at(SAT), 'G01:once', to);

  it('is not possible for a daily quest, mandatory or not', () => {
    const game = new Game(state({ templates: [template('A'), template('B', { mandatory: false })] }), at(SAT));
    for (const id of ['A', 'B']) {
      expect(act.canReschedule(game.quest(`${id}:${SAT}`))).toBe(false);
      expect(() => act.rescheduleQuest(game.state, at(SAT), `${id}:${SAT}`, SUN)).toThrow('cannot_reschedule');
    }
  });

  it('moves the due date of a main quest once, and says so in the log', () => {
    const game = new Game(state({ templates: [milestone] }), at(SAT));
    expect(() => move('2027-01-09')(game.state)).toThrow('bad_date');
    expect(() => move('2027-02-30')(game.state)).toThrow('bad_date');
    expect(() => move('2027-03-31')(game.state)).toThrow('bad_date');
    game.run(move('2027-04-30'));
    expect(game.quest('G01:once')).toMatchObject({ dueDate: '2027-04-30', status: 'PENDING' });
    expect(game.state.templates[0].dueDate).toBe('2027-04-30');
    expect(game.state.auditLog).toMatchObject([{ entity: 'quest', action: 'reschedule' }]);
    expect(() => move('2027-05-31')(game.state)).toThrow('cannot_reschedule');
    game.run((s) => act.completeQuest(s, at(SAT), 'G01:once'));
    expect(game.quest('G01:once').status).toBe('COMPLETED');
  });

  it('needs a due date to move', () => {
    const game = new Game(state({ templates: [{ ...milestone, dueDate: null }] }), at(SAT));
    expect(() => move('2027-04-30')(game.state)).toThrow('cannot_reschedule');
  });
});
