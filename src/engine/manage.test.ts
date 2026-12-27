import { describe, expect, it } from 'vitest';

import { QUEST_TEMPLATES } from '../config/seed';
import { completeQuest, correctQuest, failQuest, rescheduleQuest, undoQuest } from './actions';
import { addOverride, endOverride, goalsCounting, saveTemplate, setTemplateStatus } from './manage';
import { BLANK_TEMPLATE, chainProgress, questsIn, scheduleOn, urgentSoon } from './quests';
import { isMet, ruleLimits, ruleProgress, withLimits } from './rules';
import { Game, QUESTS, at, state, template } from './testkit';
import { correctionProblem } from './tick';
import type { DayOverride, QuestTemplate, Rule, State } from './types';

const MON = '2027-01-04';
const TUE = '2027-01-05';
const WED = '2027-01-06';
const start = (templates: QuestTemplate[], over: Partial<State> = {}) =>
  new Game(state({ templates, ...over }), at(MON, '06:00'));

const once = { recurrence: { kind: 'once' }, mandatory: false } as const;
const milestone = (id: string, over: Partial<QuestTemplate> = {}) => template(id, { ...once, category: 'main', chain: 'germany', ...over });
const urgent = (over: Partial<QuestTemplate> = {}) =>
  template('U1', { ...once, mandatory: true, category: 'urgent', name: 'Course fee', xp: 20, deadlineAt: `${WED}T17:00`, penaltyPaise: 10_000, ...over });
const weekGoal = (id: string, over: Partial<QuestTemplate> = {}) =>
  template(id, { category: 'weekly', recurrence: { kind: 'period', period: 'week' }, ...over });
const save = (t: QuestTemplate, date = MON, time = '09:00') => (s: State) => saveTemplate(s, at(date, time), t);
const ids = (game: Game) => game.state.instances.map((quest) => quest.id);
const templateOf = (game: Game, id: string) => game.state.templates.find((t) => t.id === id)!;

describe('the quest editor', () => {
  const gym = template('D09', { timeStart: '17:30', timeEnd: '19:00' });

  it('changes the gym time from the next day, and leaves history untouched', () => {
    const game = start([gym]).run(save({ ...gym, timeStart: '18:00', timeEnd: '19:30' })).tick(at(TUE, '06:00'));
    expect(game.quest(`D09:${MON}`)).toMatchObject({ timeStart: '17:30', timeEnd: '19:00' });
    expect(game.quest(`D09:${TUE}`)).toMatchObject({ timeStart: '18:00', timeEnd: '19:30' });
    expect(game.state.auditLog).toMatchObject([{ entity: 'template', entityId: 'D09', action: 'edit' }]);
  });

  it('adds a quest from today, or from tomorrow when its time has passed', () => {
    const early = template('new1', { timeStart: '07:00' });
    const late = template('new2', { timeStart: '20:00' });
    const game = start([]).run(save(early)).run(save(late));
    expect(ids(game)).toEqual([`new2:${MON}`]);
    expect(ids(game.tick(at(TUE, '06:00')))).toContain(`new1:${TUE}`);
  });

  it('never changes the reward of a quest that exists', () => {
    const reward = { xp: 40, stat: 'HP', bonusPoint: null, xpTiers: null } as const;
    const game = start([{ ...gym, ...reward }]);
    game.run(save({ ...gym, name: 'Lift', xp: 100, stat: 'INT', bonusPoint: 'CHA', xpTiers: { easy: 9, medium: 9, hard: 9 } }));
    expect(templateOf(game, 'D09')).toMatchObject({ name: 'Lift', ...reward });
    const course = start([milestone('G03', { skill: null })]).run(save(milestone('G03', { xp: 200, skill: 'G03' })));
    expect(course.quest('G03:once')).toMatchObject({ xp: 10, skill: null });
  });

  it('moves the nights of an every-2-days quest', () => {
    const marinate = template('D22', { mandatory: false, recurrence: { kind: 'everyNDays', n: 2, anchor: MON } });
    const game = start([marinate]).run(save({ ...marinate, recurrence: { kind: 'everyNDays', n: 2, anchor: TUE } }));
    game.tick(at(TUE, '06:00')).tick(at(WED, '06:00'));
    expect(ids(game)).toEqual([`D22:${MON}`, `D22:${TUE}`]);
  });

  it('puts a new quest after the ones that are there', () => {
    const game = start([{ ...gym, sortOrder: 7 }]).run(save(template('new')));
    expect(templateOf(game, 'new').sortOrder).toBe(8);
  });

  it('starts a new weekly goal with the next full week, but a side quest at once', () => {
    const side = template('S', { ...once, category: 'side', recurrence: { kind: 'period', period: 'month' } });
    const game = start([]).tick(at(TUE, '08:00')).run(save(weekGoal('W'), TUE)).run(save(side, TUE));
    expect(ids(game)).toEqual(['S:month-2027-01']);
    expect(ids(game.tick(at('2027-01-11', '06:00')))).toContain('W:week-2027-01-11');
  });

  it('never changes what kind of quest it is, or whether it is active', () => {
    const game = start([{ ...gym, status: 'paused' }]);
    expect(() => save({ ...gym, category: 'side', mandatory: false })(game.state)).toThrow('bad_category');
    game.run(save({ ...gym, name: 'Lift', status: 'active' }));
    expect(templateOf(game, 'D09')).toMatchObject({ name: 'Lift', status: 'paused' });
  });

  it.each([
    ['name_required', { name: ' ' }],
    ['bad_xp', { xp: 501 }],
    ['bad_xp', { xp: 2.5 }],
    ['bad_time', { timeStart: '7:30' }],
    ['bad_time', { timeEnd: '24:00' }],
    ['days_required', { recurrence: { kind: 'weekly', days: [] } }],
    ['days_required', { recurrence: { kind: 'weekly', days: [8] } }],
    ['bad_recurrence', { recurrence: { kind: 'once' } }],
    ['bad_recurrence', { recurrence: { kind: 'everyNDays', n: 0, anchor: MON } }],
    ['bad_recurrence', { recurrence: { kind: 'everyNDays', n: 2, anchor: 'soon' } }],
    ['bad_month_day', { category: 'monthly', recurrence: { kind: 'monthly', day: 32 } }],
    ['bad_penalty', { mandatory: false, penaltyPaise: 10_000 }],
    ['bad_penalty', { category: 'monthly', recurrence: { kind: 'monthly', day: 5 }, penaltyPaise: 10_000 }],
    ['bad_penalty', { ...once, category: 'main', chain: 'germany', mandatory: true }],
    ['bad_chain', { ...once, category: 'main', chain: 'other' }],
    ['bad_date', { ...once, category: 'main', chain: 'ltm', dueDate: '2027-02-30' }],
    ['deadline_required', { ...once, category: 'urgent' }],
    ['deadline_required', { ...once, category: 'urgent', deadlineAt: '2027-01-06T25:00' }],
    ['past_deadline', { ...once, category: 'urgent', deadlineAt: `${MON}T08:59` }],
    ['bad_limit', { rule: { kind: 'count_completed', templateIds: ['D09'], min: 0 } }],
    ['bad_limit', { rule: { kind: 'adherence_at_least', pct: 101 } }],
  ] as [string, Partial<QuestTemplate>][])('refuses %s: %o', (code, over) => {
    expect(() => save(template('Q', over))(state())).toThrow(code);
  });

  it('accepts every seeded quest as it is', () => {
    const game = new Game(state({ templates: QUEST_TEMPLATES }), at(MON, '06:00'));
    for (const quest of QUEST_TEMPLATES) expect(() => save(quest)(game.state), quest.id).not.toThrow();
  });
});

describe('pause and archive', () => {
  const set = (quests: string[], status: QuestTemplate['status'], date = MON, time = '09:00') => (s: State) =>
    setTemplateStatus(s, at(date, time), quests, status);

  it('stops new quests from the next day, and keeps the one on the list', () => {
    const game = start([QUESTS.awaken]).run(set(['D01'], 'paused')).tick(at(TUE, '08:00'));
    expect(ids(game)).toEqual([`D01:${MON}`]);
    expect(game.state.auditLog).toMatchObject([{ action: 'paused' }]);
  });

  it('starts again without the days in between, and not in the middle of a week', () => {
    const game = start([QUESTS.lightsOut, weekGoal('W01')]).run(set(['D16', 'W01'], 'paused'));
    game.tick(at('2027-01-13', '08:00')).run(set(['D16', 'W01'], 'active', '2027-01-13'));
    expect(ids(game).filter((id) => id.startsWith('D16'))).toEqual([`D16:${MON}`, 'D16:2027-01-13']);
    expect(ids(game).filter((id) => id.startsWith('W01'))).toEqual([`W01:week-${MON}`]);
    expect(ids(game.tick(at('2027-01-18', '08:00')))).toContain('W01:week-2027-01-18');
  });

  it('brings back a quest that a milestone retired', () => {
    const game = start([template('D21', { endDate: '2026-12-31' })]).run(set(['D21'], 'active'));
    expect(ids(game)).toEqual([`D21:${MON}`]);
  });

  it('takes an archived milestone off the list, and puts it back', () => {
    const game = start([milestone('G18')]).run(set(['G18'], 'archived'));
    expect(game.quest('G18:once').status).toBe('EXCUSED');
    game.run(set(['G18'], 'active'));
    expect(game.quest('G18:once').status).toBe('PENDING');
  });

  it('leaves no trace of a withdrawn quest in the lists', () => {
    const game = start([milestone('G18'), urgent()]).run(set(['G18', 'U1'], 'archived'));
    const { instances } = game.state;
    expect([questsIn(instances, 'main', MON), questsIn(instances, 'urgent', MON), scheduleOn(game.state, WED)]).toEqual([[], [], []]);
  });

  it('withdraws an urgent quest without a penalty or a recovery', () => {
    const game = start([urgent()]).run(set(['U1'], 'archived')).tick(at('2027-01-07', '12:00'));
    expect(game.quest('U1:once').status).toBe('EXCUSED');
    expect(game.state.penalties).toEqual([]);
    expect(ids(game)).toEqual(['U1:once']);
    expect(() => set(['U1'], 'active', '2027-01-07', '13:00')(game.state)).toThrow('past_deadline');
  });

  it('names the goals that count a quest, because they could no longer be met', () => {
    const count = (id: string): Rule => ({ kind: 'count_completed', templateIds: [id], min: 3 });
    const quests = [
      weekGoal('W04', { rule: count('D09') }),
      weekGoal('W12', { rule: { kind: 'all_of', rules: [count('D09'), count('D03')] } }),
      weekGoal('W07', { rule: count('D03') }),
      weekGoal('W99', { rule: count('D09'), status: 'archived' }),
      milestone('E01', { rule: count('D09') }),
    ];
    expect(goalsCounting(quests, 'D09').map((quest) => quest.id)).toEqual(['W04', 'W12']);
  });
});

describe('main quests', () => {
  it('take a first due date at once, because a milestone never comes again', () => {
    const game = start([milestone('G03')]).run(save(milestone('G03', { dueDate: '2027-09-30' })));
    expect(game.quest('G03:once')).toMatchObject({ dueDate: '2027-09-30', status: 'PENDING', scheduledDate: MON });
  });

  it('move a due date only by a reschedule, and an edit does not give that chance back', () => {
    const dated = milestone('G03', { dueDate: '2027-09-30' });
    const game = start([dated]).run(save({ ...dated, dueDate: '2027-12-31' }));
    expect(game.quest('G03:once').dueDate).toBe('2027-09-30');
    game.run((s) => rescheduleQuest(s, at(MON), 'G03:once', '2027-10-31')).run(save({ ...dated, name: 'A1' }));
    expect(game.quest('G03:once')).toMatchObject({ name: 'A1', dueDate: '2027-10-31' });
    expect(() => rescheduleQuest(game.state, at(MON), 'G03:once', '2027-11-30')).toThrow('cannot_reschedule');
  });

  it('keep what a completed milestone was', () => {
    const game = start([milestone('G03')]).run((s) => completeQuest(s, at(MON), 'G03:once'));
    game.run(save(milestone('G03', { name: 'Other' })));
    expect(game.quest('G03:once').name).toBe('G03');
  });

  it('finish the chain when every milestone in it is done, also ones added later, without archived ones', () => {
    const departure = milestone('G20', { xp: 500, rule: { kind: 'chain_completed' } });
    const game = start([milestone('G01'), milestone('G18'), milestone('E01', { chain: 'engineer' }), departure]);
    game.run(save(milestone('new', { name: 'Apply to one more program' })));
    const done = (id: string) => (s: State) => completeQuest(s, at(MON), `${id}:once`);
    game.run(done('G01'));
    expect(ruleProgress(departure.rule!, game.quest('G20:once'), game.state)).toMatchObject([{ done: 1, goal: 3 }]);
    game.run(done('new'));
    expect(game.quest('G20:once').status).toBe('PENDING');
    game.run((s) => setTemplateStatus(s, at(MON), ['G18'], 'archived'));
    expect(game.quest('G20:once').status).toBe('COMPLETED');
  });

  it('do not finish an empty chain', () => {
    const game = start([milestone('G20', { rule: { kind: 'chain_completed' } })]);
    expect(isMet({ kind: 'chain_completed' }, game.quest('G20:once'), game.state, `${MON}T09:00`, false)).toBe(false);
  });
});

describe('urgent quests', () => {
  it('appear at once, fail at the deadline, cost a penalty and add a recovery', () => {
    const game = start([]).run(save(urgent()));
    expect(game.quest('U1:once')).toMatchObject({ status: 'PENDING', scheduledDate: WED, lockAt: `${WED}T17:00` });
    game.tick(at(WED, '17:00'));
    expect(game.quest('U1:once').status).toBe('FAILED');
    expect(game.state.penalties).toHaveLength(1);
    expect(game.quest('X03:U1:once').status).toBe('PENDING');
  });

  it('move with their deadline', () => {
    const game = start([urgent()]).run(save(urgent({ deadlineAt: '2027-01-08T10:00' }))).tick(at(WED, '18:00'));
    expect(game.quest('U1:once')).toMatchObject({ status: 'PENDING', scheduledDate: '2027-01-08', lockAt: '2027-01-08T10:00' });
  });

  it('give no recovery once the failure is corrected', () => {
    const game = start([urgent()]).tick(at(WED, '18:00'));
    game.run((s) => correctQuest(s, at(WED, '18:30'), 'U1:once', { reason: 'paid in time' }));
    expect(game.quest('X03:U1:once').status).toBe('EXCUSED');
    expect(game.state.penalties[0].status).toBe('voided');
  });

  it('can still be done during a pause, and are excused only at the deadline', () => {
    const pause: DayOverride = { id: 'p', startDate: MON, endDate: '2027-01-10', kind: 'pause' };
    const game = start([urgent()]).run((s) => addOverride(s, at(MON), pause));
    expect(game.quest('U1:once').status).toBe('PENDING');
    game.tick(at(WED, '17:00'));
    expect(game.quest('U1:once').status).toBe('EXCUSED');
    expect(game.state.penalties).toEqual([]);
  });

  it('stay listed for a week after the deadline', () => {
    const game = start([urgent()]).tick(at(WED, '18:00'));
    expect(questsIn(game.state.instances, 'urgent', '2027-01-13').map((q) => q.id)).toEqual(['U1:once']);
    expect(questsIn(game.state.instances, 'urgent', '2027-01-14')).toEqual([]);
    const early = start([urgent()]).run((s) => completeQuest(s, at(MON), 'U1:once'));
    expect(questsIn(early.state.instances, 'urgent', MON)).toHaveLength(1);
  });
});

describe('what STATUS shows', () => {
  it('is the progress of each chain that has milestones, with the next one to do', () => {
    const quests = [
      milestone('G01', { sortOrder: 1 }),
      milestone('G03', { sortOrder: 2 }),
      milestone('G05', { sortOrder: 3, dueDate: '2027-06-01' }),
      milestone('E01', { chain: 'engineer' }),
    ];
    const game = start(quests).run((s) => completeQuest(s, at(MON), 'E01:once'));
    const progress = () => chainProgress(game.state.instances).map(({ id, done, total, next }) => [id, done, total, next?.templateId]);
    expect(progress()).toEqual([['germany', 0, 3, 'G05'], ['engineer', 1, 1, undefined]]);
    game.run((s) => setTemplateStatus(s, at(MON), ['G05'], 'archived'));
    expect(progress()[0]).toEqual(['germany', 0, 2, 'G01']);
  });

  it('is an urgent quest from 3 days before its deadline, until it has an answer', () => {
    const game = start([urgent({ deadlineAt: '2027-01-08T17:00' })]);
    const soon = (date: string) => urgentSoon(game.state.instances, date).length;
    expect([soon(MON), soon(TUE), soon('2027-01-08')]).toEqual([0, 1, 1]);
    game.run((s) => completeQuest(s, at(MON), 'U1:once'));
    expect(soon(TUE)).toBe(0);
  });
});

describe('days off', () => {
  const week: DayOverride = { id: 'o', startDate: MON, endDate: '2027-01-10', kind: 'travel' };
  const add = (over: Partial<DayOverride> = {}, date = MON) => (s: State) => addOverride(s, at(date), { ...week, ...over });
  const end = (date: string) => (s: State) => endOverride(s, at(date, '09:30'), 'o');

  it('refuse dates that are not real or run backwards', () => {
    expect(() => add({ endDate: '2027-01-03' })(state())).toThrow('bad_range');
    expect(() => add({ startDate: '2027-1-4' })(state())).toThrow('bad_date');
    expect(() => add({ endDate: '2027-02-30' })(state())).toThrow('bad_date');
  });

  it('cancelled on the first day, give everything back', () => {
    const game = start([QUESTS.awaken, weekGoal('W')]).run(add());
    expect(game.state.instances.map((q) => q.status)).toEqual(['EXCUSED', 'EXCUSED']);
    game.run(end(MON));
    expect(game.state.instances.map((q) => q.status)).toEqual(['PENDING', 'PENDING']);
  });

  it('ended early, give today back but keep the week and the days off excused', () => {
    const game = start([QUESTS.awaken, weekGoal('W')]).run(add()).tick(at(WED, '08:00')).run(end(WED));
    const status = (id: string) => game.quest(id).status;
    expect([`D01:${MON}`, `D01:${TUE}`, `D01:${WED}`, `W:week-${MON}`].map(status)).toEqual(['EXCUSED', 'EXCUSED', 'PENDING', 'EXCUSED']);
    expect(ids(game.tick(at('2027-01-07', '08:00')))).toContain('D01:2027-01-07');
    expect(status('D01:2027-01-07')).toBe('PENDING');
  });

  it('leave a quest alone that the player excused', () => {
    const game = start([QUESTS.awaken]);
    game.state.instances[0] = { ...game.state.instances[0], status: 'EXCUSED', statusReason: 'travel' };
    game.run(add()).run(end(MON));
    expect(game.quest(`D01:${MON}`).status).toBe('EXCUSED');
  });
});

describe('the week schedule', () => {
  it('shows what is stored up to today, and works out the days ahead without storing them', () => {
    const quests = [
      QUESTS.awaken,
      template('D20', { recurrence: { kind: 'weekly', days: [7] }, timeStart: '19:00' }),
      template('M04', { category: 'monthly', recurrence: { kind: 'monthly', day: 5 }, sortOrder: 9 }),
      template('D17', { status: 'paused' }),
      weekGoal('W'),
      milestone('G03'),
      urgent({ sortOrder: 9 }),
    ];
    const game = start(quests);
    const on = (date: string) => scheduleOn(game.state, date).map((quest) => quest.id);
    expect(on(MON)).toEqual([`D01:${MON}`]);
    expect(on(TUE)).toEqual([`D01:${TUE}`, 'M04:month-2027-01']);
    expect(on(WED)).toEqual([`D01:${WED}`, 'U1:once']);
    expect(on('2027-01-10')).toEqual(['D20:2027-01-10']);
    expect(on('2027-02-05')).toEqual(['D01:2027-02-05', 'M04:month-2027-02']);
    expect(on('2027-01-03')).toEqual([]);
    expect(ids(game)).not.toContain(`D01:${TUE}`);
  });

  it('shows a moved quest on its new day', () => {
    const moved = { ...start([QUESTS.awaken]).quest(`D01:${MON}`), id: `D01:${WED}-moved`, scheduledDate: WED };
    const game = start([QUESTS.awaken]);
    game.state.instances.push(moved);
    expect(scheduleOn(game.state, WED).map((q) => q.id).sort()).toEqual([`D01:${WED}`, `D01:${WED}-moved`]);
  });
});

describe('the limits of a goal', () => {
  const rule = {
    kind: 'all_of',
    rules: [
      { kind: 'spend_at_most', categoryKeys: ['diet'], paise: 618_000 },
      { kind: 'count_completed', templateIds: ['D09'], min: 3 },
      { kind: 'export_done' },
    ],
  } as const;
  const copy = () => structuredClone(rule) as unknown as Parameters<typeof ruleLimits>[0];

  it('can be read and changed one by one', () => {
    expect(ruleLimits(copy()).map((limit) => limit.value)).toEqual([618_000, 3]);
    expect(ruleLimits(withLimits(copy(), [700_000, 4])).map((limit) => limit.value)).toEqual([700_000, 4]);
    expect(withLimits(copy(), [618_000, 3])).toEqual(rule);
  });
  it('are empty for a goal without numbers', () => expect(ruleLimits({ kind: 'export_done' })).toEqual([]));
});

describe('corrections', () => {
  it('are offered from the lock until 7 days later, and only for a failed quest', () => {
    const game = start([QUESTS.awaken]).run((s) => failQuest(s, at(MON), `D01:${MON}`));
    const problem = (stamp: string) => correctionProblem(game.quest(`D01:${MON}`), stamp);
    expect(problem(`${TUE}T11:59`)).toBe('not_locked');
    expect(problem(`${TUE}T12:00`)).toBeNull();
    expect(problem('2027-01-12T23:59')).toBeNull();
    expect(problem('2027-01-13T00:00')).toBe('too_late');
    game.run((s) => undoQuest(s, at(MON), `D01:${MON}`));
    expect(problem(`${TUE}T12:00`)).toBe('not_failed');
  });
});

it('has a blank template that only needs a name', () => {
  expect(() => save({ ...BLANK_TEMPLATE, id: 'x', name: 'X', recurrence: { kind: 'weekly', days: [1] } })(state())).not.toThrow();
});
