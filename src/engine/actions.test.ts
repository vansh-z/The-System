import { describe, expect, it } from 'vitest';

import * as act from './actions';
import { eachDay } from './dates';
import { saveTemplate } from './manage';
import { paidRecords } from './records';
import { status } from './status';
import { OPENING, QUESTS, Game, at, state, template, tx } from './testkit';
import type { QuestTemplate, State } from './types';
import { walletBalance, wealth } from './ledger';

// Monday 4 January 2027
const MON = '2027-01-04';
const TUE = '2027-01-05';
const start = (templates: QuestTemplate[], over: Partial<State> = {}) =>
  new Game(state({ templates, ...over }), at(MON, '06:00'));
const xp = (game: Game) => status(game.state).totalXp;

describe('COMPLETE', () => {
  it('gives global XP and the same attribute XP to the quest stat', () => {
    const game = start([template('Q', { xp: 499, stat: 'HP' }), template('R', { xp: 1, stat: 'HP' })]);
    game.run((s) => act.completeQuest(s, at(MON), `Q:${MON}`));
    expect(xp(game)).toBe(499);
    expect(status(game.state).stats.HP).toBe(1);
    game.run((s) => act.completeQuest(s, at(MON), `R:${MON}`));
    expect(status(game.state).stats.HP).toBe(2);
    expect(game.last.notices).toContainEqual({ kind: 'stat_up', stat: 'HP', from: 1, to: 2 });
  });

  it('gives global XP only when the quest has no stat', () => {
    const game = start([template('Q', { xp: 600, mandatory: false })]);
    game.run((s) => act.completeQuest(s, at(MON), `Q:${MON}`));
    expect(xp(game)).toBe(600);
    expect(game.state.statEvents).toEqual([]);
  });

  it('pays once for a double tap, both after and during the first write', () => {
    const game = start([template('Q', { mandatory: false })]);
    const complete = (s: State) => act.completeQuest(s, at(MON), `Q:${MON}`);
    const racing = complete(game.state).effects;
    game.run(complete);
    expect(complete(game.state).effects).toEqual([]);
    game.run(() => ({ effects: racing, notices: [] }));
    expect(xp(game)).toBe(10);
  });

  it('announces a level-up', () => {
    const game = start([template('Q', { xp: 1810, mandatory: false })]);
    game.run((s) => act.completeQuest(s, at(MON), `Q:${MON}`));
    expect(game.last.notices).toContainEqual({ kind: 'level_up', from: 1, to: 2 });
  });

  it('needs a note when the quest asks for one', () => {
    const game = start([template('Q', { notePrompt: 'What shipped?' })]);
    expect(() => act.completeQuest(game.state, at(MON), `Q:${MON}`, { note: '  ' })).toThrow('note_required');
  });

  it('refuses a quest whose day has not come', () => {
    const game = start([template('Q')]);
    game.run((s) => act.rescheduleQuest(s, at(MON), `Q:${MON}`, '2027-01-08'));
    expect(() => act.completeQuest(game.state, at(MON), 'Q:2027-01-08-moved')).toThrow('not_yet');
  });

  it('cannot hand-complete a quest that a rule decides', () => {
    const game = start([template('Q', { rule: { kind: 'todos_planned', min: 3 } })]);
    expect(() => act.completeQuest(game.state, at(MON), `Q:${MON}`)).toThrow('auto_rule');
  });
});

describe('Morning DSA', () => {
  const solve = (input: act.CompleteInput) =>
    start([QUESTS.dsa]).run((s) => act.completeQuest(s, at(MON), `D02:${MON}`, { note: 'two pointers', ...input }));

  const intXp = (game: Game) => game.state.statEvents.reduce((sum, event) => sum + event.amount, 0);

  it.each([
    [{ easy: 1, medium: 0, hard: 0 }, 5],
    [{ easy: 0, medium: 1, hard: 0 }, 10],
    [{ easy: 0, medium: 0, hard: 1 }, 30],
    [{ easy: 1, medium: 1, hard: 0 }, 15],
  ])('%o pays %i XP', (tiers, expected) => {
    expect(intXp(solve({ tiers }))).toBe(expected);
  });

  it('pays 5 for a revision-only session', () => expect(intXp(solve({ revisionOnly: true }))).toBe(5));

  it.each([undefined, { easy: 0, medium: 0, hard: 0 }, { easy: -1, medium: 1, hard: 0 }, { easy: 0.5, medium: 0, hard: 0 }])(
    'rejects %o',
    (tiers) => expect(() => solve({ tiers })).toThrow('problems_required'),
  );
});

describe('FAIL, UNDO, excuse and reschedule', () => {
  it('creates the penalty at once, and undo voids it', () => {
    const game = start([QUESTS.awaken]).run((s) => act.failQuest(s, at(MON), `D01:${MON}`));
    expect(game.state.penalties).toMatchObject([{ amountPaise: 10_000, status: 'pending', incurredOn: MON }]);
    game.run((s) => act.undoQuest(s, at(MON), `D01:${MON}`));
    expect(game.quest(`D01:${MON}`).status).toBe('PENDING');
    expect(game.state.penalties[0].status).toBe('voided');
  });

  it('reopens the same penalty when the quest is failed again', () => {
    const game = start([QUESTS.awaken]);
    game.run((s) => act.failQuest(s, at(MON), `D01:${MON}`));
    game.run((s) => act.undoQuest(s, at(MON), `D01:${MON}`));
    game.run((s) => act.failQuest(s, at(MON), `D01:${MON}`));
    expect(game.state.penalties).toMatchObject([{ status: 'pending', amountPaise: 10_000 }]);
  });

  it('undo reverses XP, and completing again pays once more', () => {
    const game = start([QUESTS.awaken]);
    const complete = (s: State) => act.completeQuest(s, at(MON), `D01:${MON}`);
    game.run(complete).run((s) => act.undoQuest(s, at(MON), `D01:${MON}`));
    expect(xp(game)).toBe(0);
    game.run(complete);
    expect(xp(game)).toBe(30); // 10 + 20 for clearing the one-quest Daily Quest
  });

  it('cannot undo after the lock', () => {
    const game = start([QUESTS.awaken]).run((s) => act.completeQuest(s, at(MON), `D01:${MON}`));
    expect(() => act.undoQuest(game.state, at(TUE, '12:00'), `D01:${MON}`)).toThrow('locked');
  });

  it('excuses with a reason, at no cost', () => {
    const game = start([QUESTS.awaken]);
    expect(() => act.excuseQuest(game.state, at(MON), `D01:${MON}`, '')).toThrow('reason_required');
    game.run((s) => act.excuseQuest(s, at(MON), `D01:${MON}`, 'fever')).tick(at(TUE, '13:00'));
    expect(game.quest(`D01:${MON}`).status).toBe('EXCUSED');
    expect(game.state.penalties).toEqual([]);
  });

  it('reschedules once, at most 7 days ahead', () => {
    const game = start([template('Q')]);
    const move = (id: string, to: string) => (s: State) => act.rescheduleQuest(s, at(MON), id, to);
    expect(() => move(`Q:${MON}`, '2027-01-12')(game.state)).toThrow('bad_date');
    expect(() => move(`Q:${MON}`, MON)(game.state)).toThrow('bad_date');
    game.run(move(`Q:${MON}`, '2027-01-08'));
    expect(game.quest(`Q:${MON}`).status).toBe('RESCHEDULED');
    expect(() => move('Q:2027-01-08-moved', '2027-01-09')(game.state)).toThrow('cannot_reschedule');
  });

  it('corrects a failed quest for 7 days after the lock, with a reason', () => {
    const game = start([QUESTS.awaken]).tick(at(TUE, '12:00'));
    const fix = (date: string, reason = 'forgot to tap') => (s: State) =>
      act.correctQuest(s, at(date, '12:30'), `D01:${MON}`, { to: 'COMPLETED', reason });
    expect(game.quest(`D01:${MON}`).status).toBe('FAILED');
    expect(() => fix(TUE, '')(game.state)).toThrow('reason_required');
    expect(() => fix('2027-01-13')(game.state)).toThrow('too_late');
    game.run(fix(TUE));
    expect(game.quest(`D01:${MON}`).status).toBe('COMPLETED');
    expect(game.state.penalties.find((p) => p.instanceId === `D01:${MON}`)?.status).toBe('voided');
    expect(game.state.auditLog).toMatchObject([{ action: 'correct', reason: 'forgot to tap' }]);
  });
});

describe('to-dos', () => {
  const todo = (n: number, date: string) => ({ id: `t${n}`, title: `Task ${n}`, date, stat: null });

  it('stops paying after 5 a day', () => {
    const game = start([]);
    for (let n = 1; n <= 6; n++) {
      game.run((s) => act.addTodo(s, at(MON), todo(n, MON)));
      game.run((s) => act.completeQuest(s, at(MON), `t${n}:once`));
    }
    expect(xp(game)).toBe(50);
  });

  it('completes Plan Tomorrow at 3 to-dos for tomorrow', () => {
    const game = start([template('D15', { rule: { kind: 'todos_planned', min: 3 } })]);
    for (let n = 1; n <= 2; n++) game.run((s) => act.addTodo(s, at(MON), todo(n, TUE)));
    expect(game.quest(`D15:${MON}`).status).toBe('PENDING');
    game.run((s) => act.addTodo(s, at(MON), todo(3, TUE)));
    expect(game.quest(`D15:${MON}`).status).toBe('COMPLETED');
  });
});

describe('templates', () => {
  it('never lets a quest feed STR or DET', () => {
    const bad = template('Q', { stat: 'STR' as never });
    expect(() => saveTemplate(state(), at(MON), bad)).toThrow('bad_stat');
  });

  it('changes only future quests when edited', () => {
    const game = start([template('Q', { xp: 10 })]);
    game.run((s) => saveTemplate(s, at(MON), template('Q', { xp: 40 }))).tick(at(TUE, '06:00'));
    expect(game.quest(`Q:${MON}`).xp).toBe(10);
    expect(game.quest(`Q:${TUE}`).xp).toBe(40);
  });

  it('swaps Duolingo for German Practice the day after the course starts', () => {
    const course = template('G01', {
      category: 'main',
      recurrence: { kind: 'once' },
      mandatory: false,
      activates: ['D17'],
      retires: ['D21'],
    });
    const game = start([course, template('D17', { status: 'paused' }), template('D21')]);
    game.run((s) => act.completeQuest(s, at(MON), 'G01:once')).tick(at(TUE, '06:00'));
    const ids = game.state.instances.map((quest) => quest.id);
    expect(ids).toContain(`D21:${MON}`);
    expect(ids).toContain(`D17:${TUE}`);
    expect(ids).not.toContain(`D17:${MON}`);
    expect(ids).not.toContain(`D21:${TUE}`);

    game.run((s) => act.undoQuest(s, at(TUE, '07:00'), 'G01:once'));
    expect(game.quest(`D17:${TUE}`).status).toBe('EXCUSED');
    expect(game.quest(`D21:${TUE}`).status).toBe('PENDING');
  });
});

describe('money', () => {
  const rent = template('M05', {
    category: 'monthly',
    recurrence: { kind: 'monthly', day: 5 },
    moneyAction: { type: 'expense', amountPaise: 400_000, fromWalletId: 'spending', toWalletId: null, categoryKey: 'rent' },
  });

  it('records exactly one transaction for a money quest, and undo reverses it', () => {
    const game = start([rent]);
    const pay = (s: State) => act.completeQuest(s, at(MON), 'M05:month-2027-01', { money: { amountPaise: 410_000 } });
    const racing = pay(game.state).effects;
    game.run(pay).run(pay).run(() => ({ effects: racing, notices: [] }));
    expect(game.state.transactions.filter((t) => t.categoryKey === 'rent')).toHaveLength(1);
    expect(walletBalance(game.state, 'spending')).toBe(-160_000);
    game.run((s) => act.undoQuest(s, at(MON), 'M05:month-2027-01'));
    expect(walletBalance(game.state, 'spending')).toBe(250_000);
  });

  const expense = (over: Partial<act.TransactionInput> = {}): act.TransactionInput => ({
    id: 'e1',
    type: 'expense',
    amountPaise: 12_000,
    fromWalletId: 'spending',
    toWalletId: null,
    categoryKey: 'diet',
    ...over,
  });

  it('completes the Expense Log when an expense is entered, and reopens it on reversal', () => {
    const game = start([template('D14', { rule: { kind: 'expense_logged' } })]);
    game.run((s) => act.addTransaction(s, at(MON), expense()));
    expect(game.quest(`D14:${MON}`).status).toBe('COMPLETED');
    game.run((s) => act.reverseTransaction(s, at(MON), 'e1'));
    expect(game.quest(`D14:${MON}`).status).toBe('PENDING');
    expect(xp(game)).toBe(0);
  });

  it('accepts "No spend" as a manual Expense Log', () => {
    const game = start([template('D14', { rule: { kind: 'expense_logged' } })]);
    game.run((s) => act.completeQuest(s, at(MON), `D14:${MON}`)).tick(at(MON, '10:00'));
    expect(game.quest(`D14:${MON}`).status).toBe('COMPLETED');
  });

  it.each([
    ['a zero amount', { amountPaise: 0 }, 'bad_amount'],
    ['a fraction of a paisa', { amountPaise: 1.5 }, 'bad_amount'],
    ['more than ₹1,00,00,000', { amountPaise: 1_000_000_001 }, 'bad_amount'],
    ['an unknown wallet', { fromWalletId: 'nope' }, 'bad_wallet'],
    ['an expense with no category', { categoryKey: null }, 'bad_category'],
    ['a future date without confirmation', { occurredOn: TUE }, 'future_date'],
    ['a transfer to the same wallet', { type: 'transfer', toWalletId: 'spending' }, 'bad_wallet'],
    ['spending from Savings without a reason', { fromWalletId: 'savings' }, 'reason_required'],
  ] as const)('rejects %s', (_, over, code) => {
    expect(() => act.addTransaction(state(), at(MON), expense(over))).toThrow(code);
  });

  it('only reverses a quest or penalty transaction through its quest', () => {
    const game = start([rent]).run((s) => act.completeQuest(s, at(MON), 'M05:month-2027-01'));
    const id = game.state.transactions.at(-1)!.id;
    expect(() => act.reverseTransaction(game.state, at(MON), id)).toThrow('linked_transaction');
  });

  it('pays each Wealth step once, and takes it back only for a reversed typo', () => {
    const income = (id: string, amountPaise: number) => (s: State) =>
      act.addTransaction(s, at(MON), { id, type: 'income', amountPaise, fromWalletId: null, toWalletId: 'savings', categoryKey: 'startup' });
    const game = start([]).run(income('a', 2_400_000));
    expect(wealth(game.state)).toBe(2_500_000);
    expect(xp(game)).toBe(100);
    const out = { id: 'b', type: 'expense', amountPaise: 1_000_000, fromWalletId: 'savings', toWalletId: null } as const;
    game.run((s) => act.addTransaction(s, at(MON), { ...out, categoryKey: 'education', note: 'course' }));
    game.run(income('c', 1_000_000));
    expect(xp(game)).toBe(100);
    game.run(income('typo', 20_000_000)).run((s) => act.reverseTransaction(s, at(MON), 'typo'));
    expect(xp(game)).toBe(100);
  });
});

describe('penalties (plan §10)', () => {
  const costly = (id: string, over: Partial<QuestTemplate> = {}) => template(id, { penaltyPaise: 10_000, ...over });
  const failAll = (game: Game, date: string, ids: string[]) =>
    ids.forEach((id) => game.run((s) => act.failQuest(s, at(date), `${id}:${date}`)));

  it('caps a day at ₹100 and keeps the second miss visible', () => {
    const game = start([costly('A'), costly('B')]);
    failAll(game, MON, ['A', 'B']);
    expect(game.state.penalties.map((p) => [p.amountPaise, p.status])).toEqual([
      [10_000, 'pending'],
      [0, 'capped'],
    ]);
  });

  const week = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'];
  const failWeek = (over: Partial<State>) => {
    const game = start([costly('A')], over);
    for (const date of week) {
      game.tick(at(date));
      failAll(game, date, ['A']);
    }
    return game.state.penalties.map((p) => p.amountPaise);
  };

  it('caps a normal month at ₹500', () => {
    expect(failWeek({})).toEqual([10_000, 10_000, 10_000, 10_000, 10_000, 0]);
  });

  it('caps a ₹2,500 survival month at ₹250', () => {
    const budgets = [{ id: 'b', month: '2027-01', categoryKey: 'all', limitPaise: 250_000 }];
    expect(failWeek({ budgets })).toEqual([10_000, 10_000, 5_000, 0, 0, 0]);
  });

  it('does not free room when a penalty is waived', () => {
    const game = start([costly('A'), costly('B')]);
    failAll(game, MON, ['A']);
    game.run((s) => act.waivePenalty(s, at(MON), `penalty:A:${MON}`, 'illness'));
    failAll(game, MON, ['B']);
    expect(game.state.penalties.map((p) => p.status)).toEqual(['waived', 'capped']);
  });

  it('moves Spending to Savings only on CONFIRM, keeping the total the same', () => {
    const game = start([costly('A')]);
    failAll(game, MON, ['A']);
    expect(wealth(game.state)).toBe(100_000);
    game.run((s) => act.confirmPenalty(s, at(MON), `penalty:A:${MON}`));
    expect(wealth(game.state)).toBe(110_000);
    expect(walletBalance(game.state, 'spending')).toBe(240_000);
    game.run((s) => act.undoQuest(s, at(MON), `A:${MON}`));
    expect(wealth(game.state)).toBe(100_000);
  });

  it('blocks CONFIRM when Spending is too low', () => {
    const broke = [...OPENING, tx('gone', { type: 'expense', amountPaise: 245_000, fromWalletId: 'spending', categoryKey: 'diet' })];
    const game = start([costly('A')], { transactions: broke });
    failAll(game, MON, ['A']);
    expect(() => act.confirmPenalty(game.state, at(MON), `penalty:A:${MON}`)).toThrow('insufficient_spending');
  });

  it.each([
    ['optional quests', { mandatory: false }, MON],
    ['rest days', {}, '2027-01-10'],
  ])('never charges %s', (_, over, date) => {
    const game = new Game(state({ templates: [costly('A', over)] }), at(date));
    failAll(game, date, ['A']);
    expect(game.state.penalties).toEqual([]);
  });
});

describe('personal records → STR', () => {
  const lift = (id: string, date: string, kg: number) => (s: State) =>
    act.logRecord(s, at(date), { id, recordTypeId: 'deadlift', weightG: kg * 1000, reps: 1 });

  it('gives +1 STR and 20 XP for a PR, and voiding it the same day removes both', () => {
    const game = start([]).run(lift('a', MON, 100)).run(lift('b', '2027-01-11', 102.5));
    expect(status(game.state).stats.STR).toBe(2);
    expect(xp(game)).toBe(20);
    expect(() => act.voidRecord(game.state, at('2027-01-12'), 'b')).toThrow('too_late');
    game.run((s) => act.voidRecord(s, at('2027-01-11', '20:00'), 'b'));
    expect(status(game.state).stats.STR).toBe(1);
    expect(xp(game)).toBe(0);
  });

  it('keeps earned STR when the record type is edited later', () => {
    const game = start([]).run(lift('a', MON, 100)).run(lift('b', '2027-01-11', 102.5));
    const stricter = game.state.recordTypes.map((type) => ({ ...type, minStep: 5_000 }));
    game.state = { ...game.state, recordTypes: stricter };
    game.tick(at('2027-01-20'));
    expect(status(game.state).stats.STR).toBe(2);
  });

  it('rejects an entry without its measure', () => {
    const bad = { id: 'x', recordTypeId: 'deadlift', weightG: 100_000 };
    expect(() => act.logRecord(state(), at(MON), bad)).toThrow('bad_record');
  });

  it('rejects a value no person can reach, because a typing mistake would block every later record', () => {
    const typo = { id: 'x', recordTypeId: 'deadlift', weightG: 1_025_000, reps: 1 };
    expect(() => act.logRecord(state(), at(MON), typo)).toThrow('bad_record');
  });

  it('announces a new record by name, once', () => {
    const game = start([]).run(lift('a', MON, 100));
    expect(game.last.notices.filter((n) => n.kind === 'record')).toEqual([]);
    game.run(lift('b', '2027-01-11', 102.5));
    expect(game.last.notices).toContainEqual({ kind: 'record', name: 'Deadlift', measure: 'e1rm', value: 102_500 });
    expect(game.last.notices.filter((n) => n.kind === 'stat_up')).toEqual([]);
    expect(paidRecords(game.state)).toEqual(new Set(['b']));
    game.run((s) => act.voidRecord(s, at('2027-01-11', '20:00'), 'b'));
    expect(paidRecords(game.state)).toEqual(new Set());
  });
});

describe('record types', () => {
  const cable = { id: 'cable', name: ' Cable Row ', measure: 'e1rm', minStep: 5_000, active: true } as const;
  const save = (s: State, over = {}) => act.saveRecordType(s, at(MON), { ...cable, ...over });

  it('adds one, renames it, and changes its step', () => {
    const game = start([]).run((s) => save(s));
    expect(game.state.recordTypes.at(-1)).toEqual({ ...cable, name: 'Cable Row' });
    game.run((s) => save(s, { name: 'Seated Row', minStep: 2_500 }));
    expect(game.state.recordTypes.at(-1)).toMatchObject({ name: 'Seated Row', minStep: 2_500 });
    expect(game.state.recordTypes.filter((type) => type.id === 'cable')).toHaveLength(1);
  });

  it('keeps the history of an archived type, but takes no new entry', () => {
    const entry = { id: 'a', recordTypeId: 'cable', weightG: 50_000, reps: 5 };
    const game = start([]).run((s) => save(s)).run((s) => act.logRecord(s, at(MON), entry)).run((s) => save(s, { active: false }));
    expect(game.state.recordEntries).toHaveLength(1);
    expect(() => act.logRecord(game.state, at(MON), { ...entry, id: 'b' })).toThrow('archived');
  });

  it.each([
    [{ name: ' ' }, 'name_required'],
    [{ minStep: 0 }, 'bad_step'],
    [{ minStep: 1.5 }, 'bad_step'],
  ])('refuses %o', (over, code) => expect(() => save(state(), over)).toThrow(code));

  it('never changes what a type measures', () => {
    const game = start([]).run((s) => save(s));
    expect(() => save(game.state, { measure: 'time' })).toThrow('bad_measure');
  });
});

describe('streak habits', () => {
  const swim = template('D03');
  const habit = { id: 'swim', name: 'Swim', templateIds: ['D03'], active: true };
  const save = (s: State, over = {}) => act.saveHabit(s, at(MON), { ...habit, ...over });

  it('tracks any daily quest, and can be renamed and switched off', () => {
    const game = start([swim]).run((s) => save(s)).run((s) => save(s, { name: 'Pool', active: false }));
    expect(game.state.habits.at(-1)).toEqual({ ...habit, name: 'Pool', active: false });
  });

  it('refuses a quest that already has a streak, so one day never pays twice', () => {
    const game = start([swim, QUESTS.awaken]).run((s) => save(s, { active: false }));
    expect(() => save(game.state, { id: 'again' })).toThrow('already_tracked');
    expect(() => save(game.state, { id: 'wake2', templateIds: ['D01'] })).toThrow('already_tracked');
  });

  it('never changes the quests of a streak', () => {
    const game = start([swim, template('D04')]).run((s) => save(s));
    expect(() => save(game.state, { templateIds: ['D04'] })).toThrow('bad_quests');
  });

  it.each([
    [{ name: '' }, 'name_required'],
    [{ templateIds: [] }, 'bad_quests'],
    [{ templateIds: ['nope'] }, 'bad_quests'],
    [{ templateIds: ['W01'] }, 'bad_quests'],
  ])('refuses %o', (over, code) => {
    const weekly = template('W01', { category: 'weekly' });
    expect(() => save(state({ templates: [swim, weekly] }), over)).toThrow(code);
  });
});

describe('what the quest window offers', () => {
  const fresh = () => new Game(state({ templates: [QUESTS.awaken, template('G01', { category: 'main', recurrence: { kind: 'once' } })] }), at('2027-01-04', '06:00'));
  const D01 = 'D01:2027-01-04';

  it('never fails or excuses a quest that has no lock, because nothing could bring it back', () => {
    const { state: s } = fresh();
    expect(() => act.failQuest(s, at('2027-01-04'), 'G01:once')).toThrow('never_fails');
    expect(() => act.excuseQuest(s, at('2027-01-04'), 'G01:once', 'later')).toThrow('never_fails');
  });

  it('offers undo until the lock, and not for a quest that failed at it', () => {
    const game = fresh().run((s) => act.completeQuest(s, at('2027-01-04'), D01));
    expect(act.undoProblem(game.quest(D01), '2027-01-05T11:59')).toBeNull();
    expect(act.undoProblem(game.quest(D01), '2027-01-05T12:00')).toBe('locked');
    const locked = fresh().tick(at('2027-01-05', '12:00'));
    expect(act.undoProblem(locked.quest(D01), '2027-01-05T12:00')).toBe('locked');
    expect(act.undoProblem(fresh().quest(D01), '2027-01-04T09:00')).toBe('not_resolved');
  });

  it('offers the next 7 days for a reschedule, without days already past', () => {
    const quest = fresh().quest(D01);
    expect(act.rescheduleDates(quest, '2027-01-04')).toEqual(eachDay('2027-01-05', '2027-01-11'));
    expect(act.rescheduleDates(quest, '2027-01-06')[0]).toBe('2027-01-06');
    expect(act.rescheduleDates(fresh().quest('G01:once'), '2027-01-04')).toEqual([]);
  });

  it.each(['24:00', '9:00', '10:60', 'noon'])('rejects a to-do at %s', (time) => {
    const todo = { id: 't', title: 'Call', date: '2027-01-04', stat: null, time };
    expect(() => act.addTodo(fresh().state, at('2027-01-04'), todo)).toThrow('bad_time');
  });
});

describe('wallet actions', () => {
  const now = at('2027-01-31', '20:00');
  const limits = (game: Game) => game.state.budgets.map(({ id, limitPaise }) => [id, limitPaise]);

  it('edits a budget for this month, once per category', () => {
    const edit = (limitPaise: number) => (s: State) => act.setBudget(s, now, { categoryKey: 'misc', limitPaise });
    const game = start([]).run(edit(150_000)).run(edit(120_000));
    expect(limits(game)).toEqual([['2027-01:misc', 120_000]]);
    expect(game.state.auditLog.filter((entry) => entry.entity === 'budget')).toHaveLength(2);
    expect(() => act.setBudget(game.state, now, { categoryKey: 'misc', limitPaise: -1 })).toThrow('bad_amount');
    expect(() => act.setBudget(game.state, now, { categoryKey: 'nope', limitPaise: 1 })).toThrow('bad_category');
    expect(() => act.setBudget(game.state, now, { categoryKey: 'other', limitPaise: 1 })).toThrow('bad_category');
  });

  it('reconciles each wallet with its real balance through adjustments', () => {
    const count = (s: State) => act.reconcile(s, now, { id: 'r1', balances: { spending: 230_000, savings: 105_000 } });
    const game = start([]).run(count);
    expect(walletBalance(game.state, 'spending')).toBe(230_000);
    expect(wealth(game.state)).toBe(105_000);
    expect(game.state.transactions.filter((t) => t.type === 'adjustment')).toHaveLength(2);
    const before = game.state.transactions.length;
    game.run(count); // a double tap
    expect(game.state.transactions).toHaveLength(before);
  });

  it('completes the month-end Reconcile quest, even when nothing was off', () => {
    const quest = template('M12', { category: 'monthly', recurrence: { kind: 'monthly', day: 'last' }, rule: { kind: 'reconcile_done' } });
    const count = (s: State, date: string) =>
      act.reconcile(s, at(date, '20:00'), { id: date, balances: { spending: 250_000, savings: 100_000 } });
    const game = start([quest]).run((s) => count(s, '2027-01-15'));
    expect(game.quest('M12:month-2027-01').status).toBe('PENDING'); // too early to close the month
    game.run((s) => count(s, '2027-01-31'));
    expect(game.quest('M12:month-2027-01').status).toBe('COMPLETED');
  });

  it.each<Record<string, number>>([{ spending: -1 }, { spending: 1.5 }, { nope: 1 }])('refuses to reconcile %o', (balances) => {
    expect(() => act.reconcile(start([]).state, now, { id: 'r', balances })).toThrow();
  });

  it.each(['2027-02-30', '31-01-2027', ''])('refuses the date "%s"', (occurredOn) => {
    const input = { id: 'e', type: 'expense', amountPaise: 100, fromWalletId: 'spending', toWalletId: null, categoryKey: 'diet', occurredOn } as const;
    expect(() => act.addTransaction(start([]).state, now, input)).toThrow('bad_date');
  });
});

it('switches the sounds, the notifications and the app lock', () => {
  const game = new Game(state(), at(MON));
  expect(game.state.settings).toMatchObject({ sounds: true, notifications: true, appLock: false });
  game.run((s) => act.setOptions(s, at(MON), { sounds: false })).run((s) => act.setOptions(s, at(MON), { appLock: true }));
  expect(game.state.settings).toMatchObject({ sounds: false, notifications: true, appLock: true });
});
