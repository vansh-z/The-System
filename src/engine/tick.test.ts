import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import * as act from './actions';
import { addDays, eachDay } from './dates';
import { addOverride } from './manage';
import { status } from './status';
import { Game, MON_SAT, QUESTS, at, instance, state, template, tx, OPENING } from './testkit';
import { tick } from './tick';
import type { QuestInstance, QuestTemplate, State } from './types';

const MON = '2027-01-04';
const start = (templates: QuestTemplate[], over: Partial<State> = {}) =>
  new Game(state({ templates, ...over }), at(MON, '06:00'));
const history = (id: string, from: string, days: number, over: Partial<QuestInstance> = {}) =>
  Array.from({ length: days }, (_, i) => instance(id, addDays(from, i), over));
const weekly = (id: string, over: Partial<QuestTemplate>) =>
  template(id, { category: 'weekly', recurrence: { kind: 'period', period: 'week' }, ...over });

/** Ticks through each day, completing every open quest the filter accepts. */
function play(game: Game, from: string, to: string, accept: (quest: QuestInstance) => boolean) {
  for (const date of eachDay(from, to)) {
    game.tick(at(date, '20:00'));
    const open = game.state.instances.filter((q) => q.status === 'PENDING' && q.scheduledDate === date && !q.rule);
    for (const quest of open.filter(accept)) game.run((s) => act.completeQuest(s, at(date, '20:00'), quest.id));
  }
  return game;
}

describe('tick', () => {
  it('does nothing the second time', () => {
    const game = start([QUESTS.awaken, QUESTS.lightsOut]);
    expect(tick(game.state, at(MON, '06:00')).effects).toEqual([]);
  });

  it('fails an untouched quest at noon the next day, not before', () => {
    const game = start([QUESTS.awaken]).tick(at('2027-01-05', '11:59'));
    expect(game.quest(`D01:${MON}`).status).toBe('PENDING');
    game.tick(at('2027-01-05', '12:00'));
    expect(game.quest(`D01:${MON}`)).toMatchObject({ status: 'FAILED', statusReason: 'locked' });
  });

  it('gives the same result for one 9-day catch-up as for opening the app every hour', () => {
    const quests = [QUESTS.awaken, QUESTS.lightsOut, weekly('W01', { penaltyPaise: 10_000, rule: { kind: 'count_completed', templateIds: ['D01'], min: 3 } })];
    const away = start(quests).tick(at('2027-01-13', '13:00'));
    const active = start(quests);
    for (const date of eachDay(MON, '2027-01-13')) {
      for (let hour = 0; hour < 24; hour++) {
        const time = `${String(hour).padStart(2, '0')}:00`;
        if (`${date}T${time}` <= '2027-01-13T13:00') active.tick(at(date, time));
      }
    }
    expect(away.state).toEqual(active.state);
    expect(away.state.penalties.filter((p) => p.amountPaise > 0)).toHaveLength(5);
  });

  it('ignores a phone clock that moves backwards', () => {
    const game = start([QUESTS.awaken]).tick(at('2027-01-06', '13:00'));
    expect(tick(game.state, at(MON, '06:00')).effects).toEqual([]);
  });

  it('excuses mandatory quests inside an override, and only those', () => {
    const sick = { id: 'o', startDate: MON, endDate: '2027-01-05', kind: 'sick' as const };
    const game = start([QUESTS.awaken]).run((s) => addOverride(s, at(MON, '07:00'), sick));
    game.tick(at('2027-01-06', '08:00'));
    expect(game.quest(`D01:${MON}`).status).toBe('EXCUSED');
    expect(game.quest('D01:2027-01-05').status).toBe('EXCUSED');
    expect(game.quest('D01:2027-01-06').status).toBe('PENDING');
  });
});

describe('Daily Quest clear', () => {
  it('pays 20 XP when every mandatory quest is done, and takes it back on undo', () => {
    const game = start([template('A'), template('B'), template('C', { mandatory: false })]);
    game.run((s) => act.completeQuest(s, at(MON), `A:${MON}`));
    expect(status(game.state).totalXp).toBe(10);
    game.run((s) => act.completeQuest(s, at(MON), `B:${MON}`));
    expect(status(game.state).totalXp).toBe(40);
    expect(game.last.notices).toContainEqual({ kind: 'daily_clear', date: MON });
    game.run((s) => act.undoQuest(s, at(MON), `B:${MON}`));
    expect(status(game.state).totalXp).toBe(10);
  });

  it('allows excused quests, but needs at least one completed', () => {
    const excused = (game: Game) => ({
      ...game.state,
      instances: game.state.instances.map((q) => (q.templateId === 'A' ? { ...q, status: 'EXCUSED' as const, statusReason: 'travel' } : q)),
    });
    const game = new Game(excused(start([template('A'), template('B')])));
    game.run((s) => act.completeQuest(s, at(MON), `B:${MON}`));
    expect(status(game.state).totalXp).toBe(30);
    const idle = new Game(excused(start([template('A')])), at(MON));
    expect(status(idle.state).totalXp).toBe(0);
  });
});

describe('streaks → DET', () => {
  const wakes = (instances: QuestInstance[]) => new Game(state({ instances }), at('2027-06-01'));

  it('gives 4 points and 80 XP for 21 days', () => {
    const { stats } = status(wakes(history('D01', MON, 21)).state);
    expect(stats.DET).toBe(5);
  });

  it('does not pay again after a break until the best streak is passed', () => {
    const broken = [...history('D01', MON, 10), instance('D01', '2027-01-14', { status: 'FAILED' })];
    const again = (days: number) => status(wakes([...broken, ...history('D01', '2027-01-15', days)]).state).stats.DET;
    expect(again(0)).toBe(4);
    expect(again(10)).toBe(4);
    expect(again(21)).toBe(5);
  });
});

describe('habits edited later', () => {
  it('keep the DET they earned', () => {
    const game = new Game(state({ instances: history('D01', MON, 7) }), at('2027-01-12'));
    expect(status(game.state).stats.DET).toBe(3);
    game.state = { ...game.state, habits: [] };
    game.tick(at('2027-01-20'));
    expect(status(game.state).stats.DET).toBe(3);
  });

  it('keep it when they are switched off and something else is undone', () => {
    const game = start([QUESTS.awaken, QUESTS.lightsOut], { instances: history('D01', '2027-01-01', 2) });
    game.run((s) => act.completeQuest(s, at(MON), `D01:${MON}`)).run((s) => act.completeQuest(s, at(MON), `D16:${MON}`));
    game.run((s) => act.saveHabit(s, at(MON), { ...s.habits.find((h) => h.id === 'wake')!, active: false }));
    game.run((s) => act.undoQuest(s, at(MON), `D16:${MON}`));
    expect(status(game.state).stats.DET).toBe(2);
  });

  it('announce each milestone by name', () => {
    const game = start([QUESTS.awaken], { instances: history('D01', '2027-01-01', 2) });
    game.run((s) => act.completeQuest(s, at(MON), `D01:${MON}`));
    expect(game.last.notices).toContainEqual({ kind: 'streak', name: 'Wake at 06:00', days: 3 });
    expect(game.last.notices.filter((n) => n.kind === 'stat_up')).toEqual([{ kind: 'stat_up', stat: 'DET', from: 1, to: 2 }]);
  });

  it('give back a milestone when the day that earned it is undone', () => {
    const game = start([QUESTS.awaken], { instances: history('D01', '2027-01-01', 2) });
    game.run((s) => act.completeQuest(s, at(MON), `D01:${MON}`));
    expect(status(game.state).stats.DET).toBe(2);
    game.run((s) => act.undoQuest(s, at('2027-01-05', '08:00'), `D01:${MON}`));
    expect(status(game.state).stats.DET).toBe(1);
  });
});

describe('weekly rules', () => {
  const minimum = weekly('W01', {
    xp: 20,
    penaltyPaise: 10_000,
    rule: { kind: 'count_completed', templateIds: ['D01'], min: 3 },
  });
  const noFine = { ...QUESTS.awaken, penaltyPaise: 0 };

  it('completes as soon as the minimum is met', () => {
    const game = play(start([noFine, minimum]), MON, '2027-01-06', () => true);
    expect(game.quest(`W01:week-${MON}`)).toMatchObject({ status: 'COMPLETED', statusReason: 'auto' });
  });

  it('reopens if an undo drops the week below the minimum', () => {
    const game = play(start([noFine, minimum]), MON, '2027-01-06', () => true);
    game.run((s) => act.undoQuest(s, at('2027-01-06', '21:00'), 'D01:2027-01-06'));
    expect(game.quest(`W01:week-${MON}`).status).toBe('PENDING');
  });

  it('fails on Monday at noon with a penalty dated Sunday', () => {
    const game = play(start([noFine, minimum]), MON, '2027-01-05', () => true).tick(at('2027-01-11', '12:00'));
    expect(game.quest(`W01:week-${MON}`).status).toBe('FAILED');
    expect(game.state.penalties).toMatchObject([{ incurredOn: '2027-01-10', amountPaise: 10_000 }]);
  });

  it('judges spending and adherence only when the week closes', () => {
    const budget = weekly('W14', { rule: { kind: 'spend_at_most', categoryKeys: ['diet'], paise: 167_533 } });
    const line = weekly('W08', { rule: { kind: 'adherence_at_least', pct: 85 } });
    const spend = (amountPaise: number) => [
      ...OPENING,
      tx('e', { type: 'expense', amountPaise, fromWalletId: 'spending', categoryKey: 'diet', occurredOn: '2027-01-08' }),
    ];
    const run = (amount: number, days: string[]) => {
      const game = start([noFine, budget, line], { transactions: spend(amount) });
      play(game, MON, '2027-01-10', (q) => days.includes(q.scheduledDate));
      expect(game.quest(`W14:week-${MON}`).status).toBe('PENDING');
      game.tick(at('2027-01-11', '12:00'));
      return [game.quest(`W14:week-${MON}`).status, game.quest(`W08:week-${MON}`).status];
    };
    expect(run(167_533, eachDay(MON, '2027-01-09'))).toEqual(['COMPLETED', 'COMPLETED']);
    expect(run(167_534, eachDay(MON, '2027-01-08'))).toEqual(['FAILED', 'FAILED']); // 5 of 6 = 83%
  });

  it('completes Seal the Records on export', () => {
    const game = start([weekly('W11', { rule: { kind: 'export_done' } })]);
    game.run((s) => act.recordExport(s, at(MON)));
    expect(game.quest(`W11:week-${MON}`).status).toBe('COMPLETED');
  });
});

describe('milestone rules', () => {
  const goal = (rule: QuestTemplate['rule'], over: Partial<QuestTemplate> = {}) =>
    template('G', { category: 'main', recurrence: { kind: 'once' }, mandatory: false, rule, ...over });
  const lift = (id: string, date: string, recordTypeId: string, weightG: number) => ({
    id, recordTypeId, date, createdAt: `${date}T18:00`, weightG, reps: 1, distanceM: null, timeCs: null, voided: false,
  });
  const done = (rule: QuestTemplate['rule'], over: Partial<State>) =>
    start([goal(rule)], over).quest('G:once').status === 'COMPLETED';

  it('counts qualifying records', () => {
    const recordEntries = [lift('a', '2026-12-01', 'squat', 100_000), lift('b', '2026-12-10', 'squat', 105_000)];
    const paid = { id: 'point:STR:record:b:0', at: '2026-12-10T18:00', source: 'record:b', stat: 'STR', kind: 'point', amount: 1, reason: '' } as const;
    expect(done({ kind: 'records_at_least', count: 1 }, { recordEntries, statEvents: [paid] })).toBe(true);
    expect(done({ kind: 'records_at_least', count: 2 }, { recordEntries, statEvents: [paid] })).toBe(false);
  });

  it('checks the best value of one record', () => {
    const recordEntries = [lift('a', '2026-12-01', 'deadlift', 120_000)];
    expect(done({ kind: 'best_at_least', recordTypeId: 'deadlift', value: 120_000 }, { recordEntries })).toBe(true);
    expect(done({ kind: 'best_at_least', recordTypeId: 'deadlift', value: 120_001 }, { recordEntries })).toBe(false);
    expect(done({ kind: 'best_at_least', recordTypeId: 'squat', value: 1 }, { recordEntries })).toBe(false);
  });

  it('needs a first entry for every record type', () => {
    const recordTypes = state().recordTypes.filter((type) => ['squat', 'bench'].includes(type.id));
    const squat = lift('a', '2026-12-01', 'squat', 100_000);
    const rule = { kind: 'all_baselines' } as const;
    expect(done(rule, { recordTypes, recordEntries: [squat] })).toBe(false);
    expect(done(rule, { recordTypes, recordEntries: [squat, lift('b', '2026-12-01', 'bench', 60_000)] })).toBe(true);
    const oneArchived = recordTypes.map((type) => ({ ...type, active: type.id === 'squat' }));
    expect(done(rule, { recordTypes: oneArchived, recordEntries: [squat] })).toBe(true);
    expect(done(rule, { recordTypes: recordTypes.map((type) => ({ ...type, active: false })) })).toBe(false);
  });

  it('needs an unbroken run', () => {
    const rule = { kind: 'run_at_least', templateId: 'W04', count: 3 } as const;
    expect(done(rule, { instances: history('W04', '2026-12-01', 3) })).toBe(true);
    const broken = [...history('W04', '2026-12-01', 2), instance('W04', '2026-12-03', { status: 'FAILED' }), instance('W04', '2026-12-04')];
    expect(done(rule, { instances: broken })).toBe(false);
  });

  it('never fails a milestone past its due date', () => {
    const game = start([goal(null, { dueDate: '2027-01-05' })]).tick(at('2027-01-20'));
    expect(game.quest('G:once')).toMatchObject({ status: 'PENDING', dueDate: '2027-01-05' });
  });
});

describe('Glow Up → CHA', () => {
  const care = ['C01', 'C02', 'C03', 'C04', 'C05'];
  const quests = [
    ...care.map((id) => template(id, { xp: 5, stat: 'CHA' })),
    template('D09', { recurrence: { kind: 'weekly', days: [1, 2, 3, 4, 5] } }),
    template('D03', { recurrence: { kind: 'weekly', days: MON_SAT } }),
    weekly('C06', { stat: 'CHA' }),
    weekly('W13', { stat: 'CHA', rule: { kind: 'all_completed', templateIds: [...care, 'C06'] } }),
    weekly('W12', {
      stat: 'CHA',
      bonusPoint: 'CHA',
      rule: {
        kind: 'all_of',
        rules: [
          { kind: 'count_completed', templateIds: ['D09'], min: 3 },
          { kind: 'count_completed', templateIds: ['D03'], min: 3 },
          { kind: 'count_completed', templateIds: ['W13'], min: 1 },
        ],
      },
    }),
  ];
  const cha = (accept: (quest: QuestInstance) => boolean) => {
    const game = play(start(quests), MON, '2027-01-10', accept).tick(at('2027-01-11', '12:00'));
    return status(game.state).stats.CHA;
  };

  it('gives +1 CHA, once, for a full week', () => expect(cha(() => true)).toBe(2));
  it('is blocked by one missed Sunday self-care quest', () =>
    expect(cha((q) => q.id !== 'C04:2027-01-10')).toBe(1));
  it('needs 3 gym sessions', () =>
    expect(cha((q) => q.templateId !== 'D09' || q.scheduledDate <= '2027-01-05')).toBe(1));
});

describe('skills → INT', () => {
  it('gives +1 INT once, even if two milestones unlock the same skill', () => {
    const milestone = (id: string) =>
      template(id, { category: 'main', recurrence: { kind: 'once' }, mandatory: false, skill: 'german_a1' });
    const game = start([milestone('G03'), milestone('X')]);
    game.run((s) => act.completeQuest(s, at(MON), 'G03:once'));
    expect(status(game.state).stats.INT).toBe(2);
    game.run((s) => act.completeQuest(s, at(MON), 'X:once'));
    expect(status(game.state).stats.INT).toBe(2);
  });
});

describe('Penalty Zone', () => {
  const two = [template('A', { penaltyPaise: 10_000 }), template('B', { penaltyPaise: 10_000 }), template('C'), template('D')];
  const failBoth = (game: Game, date: string) =>
    ['A', 'B'].forEach((id) => game.run((s) => act.failQuest(s, at(date), `${id}:${date}`)));

  it('opens the day after 2 failed penalty quests, and is survived by a Daily Quest clear', () => {
    const game = start(two);
    failBoth(game, MON);
    game.tick(at('2027-01-05', '06:00'));
    expect(game.last.notices).toContainEqual({ kind: 'penalty_zone', date: '2027-01-05' });
    play(game, '2027-01-05', '2027-01-05', () => true);
    expect(game.quest('X02:2027-01-05').status).toBe('COMPLETED');
    expect(game.state.unlocks.map((u) => u.id)).toContain('COMEBACK');
  });

  it('opens when adherence falls below 50%', () => {
    const plain = ['A', 'B', 'C', 'D'].map((id) => template(id));
    const miss = (n: number) => {
      const game = play(start(plain), MON, MON, (q) => Number(q.templateId.charCodeAt(0) - 65) >= n);
      return game.tick(at('2027-01-05', '12:00')).state.instances.some((q) => q.templateId === 'X02');
    };
    expect(miss(2)).toBe(false);
    expect(miss(3)).toBe(true);
  });

  it('skips the rest day: Saturday failures open the zone on Monday', () => {
    const game = new Game(state({ templates: two }), at('2027-01-09'));
    failBoth(game, '2027-01-09');
    game.tick(at('2027-01-11', '06:00'));
    expect(game.state.instances.filter((q) => q.templateId === 'X02').map((q) => q.id)).toEqual(['X02:2027-01-11']);
  });

  it('charges nothing extra when failed', () => {
    const game = start(two);
    failBoth(game, MON);
    game.tick(at('2027-01-06', '12:00'));
    expect(game.quest('X02:2027-01-05').status).toBe('FAILED');
    expect(game.state.penalties.some((p) => p.instanceId.startsWith('X02'))).toBe(false);
  });
});

describe('urgent quests', () => {
  it('fails at the deadline with a penalty and a recovery quest', () => {
    const fee = template('U1', {
      name: 'Course fee',
      category: 'urgent',
      recurrence: { kind: 'once' },
      deadlineAt: '2027-01-06T17:00',
      penaltyPaise: 10_000,
    });
    const game = start([fee]).tick(at('2027-01-06', '16:59'));
    expect(game.quest('U1:once').status).toBe('PENDING');
    game.tick(at('2027-01-06', '17:00'));
    expect(game.quest('U1:once').status).toBe('FAILED');
    expect(game.state.penalties).toHaveLength(1);
    expect(game.quest('X03:U1:once')).toMatchObject({ name: 'Recovery: Course fee', status: 'PENDING', penaltyPaise: 0 });
  });
});

describe('job and rank', () => {
  const bigXp = [{ id: 'x', at: `${MON}T00:00`, amount: 140_550, source: 'test', reason: 'test' }];

  it('issues the Job Change at level 40 and needs 14 clears in a row from then', () => {
    const game = start([template('A')], { xpEvents: bigXp, instances: history('A', '2026-12-01', 20) });
    expect(status(game.state)).toMatchObject({ level: 40, job: null });
    expect(game.quest('X04:once').status).toBe('PENDING');
    // 14 non-rest days from Monday 4 January end on Tuesday 19 January; Sundays are skipped.
    play(game, MON, '2027-01-18', () => true);
    expect(status(game.state).job).toBeNull();
    play(game, '2027-01-19', '2027-01-19', () => true);
    expect(status(game.state).job).toBe('Ascendant');
  });

  it('reaches D with level 10 and 14 days at 80%, and never drops', () => {
    const days = eachDay('2026-12-14', '2026-12-31').map((date) =>
      instance('A', date, { onRestDay: date === '2026-12-20' || date === '2026-12-27' }),
    );
    const game = start([], { instances: days, xpEvents: [{ ...bigXp[0], amount: 27_760 }] });
    expect(status(game.state).rank).toBe('D');
    const poorer = { ...game.state, xpEvents: [] };
    expect(status(poorer).rank).toBe('D');
  });
});

describe('achievements', () => {
  const unlocked = (game: Game) => game.state.unlocks.map((u) => u.id);

  it('unlocks each once and reports it', () => {
    const game = start([template('A')]).run((s) => act.completeQuest(s, at(MON), `A:${MON}`));
    expect(unlocked(game)).toEqual(expect.arrayContaining(['FIRST_STEP', 'FIRST_CLEAR']));
    expect(game.last.notices).toContainEqual({ kind: 'unlock', id: 'FIRST_STEP' });
    expect(new Set(unlocked(game)).size).toBe(unlocked(game).length);
  });

  it('unlocks the achievement attached to a milestone', () => {
    const paper = template('P', { category: 'main', recurrence: { kind: 'once' }, mandatory: false, achievement: 'DEEP_DIVER' });
    const game = start([paper]).run((s) => act.completeQuest(s, at(MON), 'P:once'));
    expect(unlocked(game)).toContain('DEEP_DIVER');
  });

  it('counts Clean Months separately', () => {
    const month = (m: string) =>
      instance('M13', `2027-${m}-28`, { category: 'monthly', periodStart: `2027-${m}-01`, periodEnd: `2027-${m}-28` });
    const days = [instance('A', '2027-01-15'), instance('A', '2027-02-15'), instance('A', '2027-03-15', { status: 'FAILED' })];
    const game = new Game(state({ instances: [month('01'), month('02'), month('03'), ...days] }), at('2027-04-05'));
    expect(unlocked(game).filter((id) => id.startsWith('CLEAN_MONTH'))).toEqual(['CLEAN_MONTH#1', 'CLEAN_MONTH#2']);
  });
});

describe('purity', () => {
  it('has no clock, React, Expo or app imports in the engine', () => {
    const files = readdirSync('src/engine').filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const source = readFileSync(`src/engine/${file}`, 'utf8');
      expect(source, file).not.toMatch(/Date\.now|new Date\(\)|Math\.random|performance\.now/);
      expect(source, file).not.toMatch(/from '(react|expo|@\/|\.\.\/(?!config\/))/);
    }
  });
});

describe('notices for the screens', () => {
  it('announces each completed quest once, with the XP it paid', () => {
    const game = start([QUESTS.awaken]).run((s) => act.completeQuest(s, at(MON), `D01:${MON}`));
    const done = game.last.notices.filter((notice) => notice.kind === 'quest_complete');
    expect(done).toEqual([{ kind: 'quest_complete', name: 'D01', xp: 10 }]);
    game.run((s) => act.completeQuest(s, at(MON), `D01:${MON}`));
    expect(game.last.notices).toEqual([]);
  });

  it('announces a penalty again when the quest fails a second time after an undo', () => {
    const penalties = (game: Game) => game.last.notices.filter((notice) => notice.kind === 'penalty');
    const failed = (s: State) => act.failQuest(s, at(MON), `D01:${MON}`);
    const game = start([QUESTS.awaken]).run(failed);
    expect(penalties(game)).toHaveLength(1);
    game.run((s) => act.undoQuest(s, at(MON), `D01:${MON}`));
    expect(penalties(game)).toEqual([]);
    expect(penalties(game.run(failed))).toEqual([{ kind: 'penalty', penaltyId: `penalty:D01:${MON}`, amountPaise: 10_000 }]);
  });

  it('announces a new day once, and not on the first launch', () => {
    const isNewDay = (game: Game) => game.last.notices.filter((notice) => notice.kind === 'new_day');
    const game = start([QUESTS.awaken]);
    expect(isNewDay(game)).toEqual([]);
    expect(isNewDay(game.tick(at('2027-01-07', '06:00')))).toEqual([{ kind: 'new_day', date: '2027-01-07' }]);
    expect(isNewDay(game.tick(at('2027-01-07', '06:01')))).toEqual([]);
  });
});

it('shows how far each quest stat is from its next point', () => {
  const game = start([template('Q', { xp: 620, stat: 'INT' })]).run((s) => act.completeQuest(s, at(MON), `Q:${MON}`));
  expect(status(game.state)).toMatchObject({ stats: { INT: 2 }, statXp: { HP: 0, INT: 120, CHA: 0 } });
});
