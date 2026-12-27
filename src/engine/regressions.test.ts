/** One test per bug found in the audit before the 1.0 release. */
import { describe, expect, it } from 'vitest';

import {
  addTodo,
  addTransaction,
  completeQuest,
  correctQuest,
  logRecord,
  recordExport,
  rescheduleQuest,
  reverseTransaction,
  saveRecordType,
  setBudget,
  undoQuest,
  voidRecord,
} from './actions';
import { leftover, monthSummary } from './budget';
import { limitFor, walletBalance } from './ledger';
import { timeline } from './log';
import { addOverride, endOverride, saveTemplate, setTemplateStatus } from './manage';
import { newGame, newJourney, onboard } from './onboarding';
import { reminders } from './reminders';
import { status } from './status';
import { at, Game, state, template } from './testkit';
import type { State } from './types';

const start = (date: string, salaryDay = 1) =>
  new Game(newGame()).run((s) =>
    onboard(s, at(date, '00:00'), { name: 'Player', savingsPaise: 100_000, spendingPaise: 250_000, salaryDay, startupDay: 1 }),
  );

describe('money', () => {
  it('reverses the payment of a quest once the quest can no longer be undone', () => {
    const NOW = at('2027-02-02', '08:00');
    const game = start('2027-01-01').tick(at('2027-02-01', '12:00'));
    const before = walletBalance(game.state, 'spending');
    game.run((s) => correctQuest(s, NOW, 'M05:month-2027-01', { reason: 'paid', money: { amountPaise: 4_000_000 } }));
    game.run((s) => reverseTransaction(s, NOW, game.quest('M05:month-2027-01').transactionId!));
    expect(walletBalance(game.state, 'spending')).toBe(before);
    expect(game.quest('M05:month-2027-01').status).toBe('COMPLETED');
  });

  it('still asks for an undo while that works, so quest and money stay together', () => {
    const NOW = at('2027-01-04', '08:00');
    const game = start('2027-01-01').run((s) => completeQuest(s, NOW, 'M05:month-2027-01'));
    const { transactionId } = game.quest('M05:month-2027-01');
    expect(() => reverseTransaction(game.state, NOW, transactionId!)).toThrow('linked_transaction');
    expect(() => undoQuest(game.state, NOW, 'M05:month-2027-01')).not.toThrow();
  });

  it('keeps a budget of ₹0 editable', () => {
    const game = start('2027-01-01').run((s) => setBudget(s, at('2027-01-15'), { categoryKey: 'misc', limitPaise: 0 }));
    expect(monthSummary(game.state, '2027-01-15').categories.find((c) => c.id === 'misc')).toMatchObject({ limitPaise: 0, budgeted: true });
    game.run((s) => setBudget(s, at('2027-01-16'), { categoryKey: 'misc', limitPaise: 5_000 }));
    expect(limitFor(game.state, 'misc', '2027-02')).toBe(5_000);
  });

  it('sweeps only what a survival month really has left', () => {
    const game = start('2027-01-10').run((s) =>
      addTransaction(s, at('2027-01-12'), { id: 'a', type: 'expense', amountPaise: 200_000, fromWalletId: 'spending', toWalletId: null, categoryKey: 'diet' }),
    );
    expect(leftover(game.state, '2027-01-31')).toBe(50_000);
  });

  it.each(['last', 'lastSunday'] as const)('keeps a pay date of "%s" when the trial ends', (day) => {
    const game = start('2026-12-28');
    const salary = game.state.templates.find(({ id }) => id === 'M01')!;
    game.run((s) => saveTemplate(s, at('2026-12-28', '06:00'), { ...salary, recurrence: { kind: 'monthly', day } }));
    const journey = new Game(newJourney(game.state)).tick(at('2027-01-01', '05:00'));
    expect(journey.quest('M01:month-2027-01').scheduledDate).toBe('2027-01-31');
  });
});

describe('limits', () => {
  it('refuses an opening balance that later sums could not hold', () => {
    const huge = { name: 'P', savingsPaise: Number.MAX_SAFE_INTEGER, spendingPaise: 0, salaryDay: 1, startupDay: 1 };
    expect(() => onboard(newGame(), at('2027-01-01'), huge)).toThrow('bad_amount');
  });

  it('refuses money from before the first day, which no month would show', () => {
    const snack = { id: 'a', type: 'expense', amountPaise: 100, fromWalletId: 'spending', toWalletId: null, categoryKey: 'misc' } as const;
    const game = start('2027-01-01');
    expect(() => addTransaction(game.state, at('2027-01-01'), { ...snack, occurredOn: '2026-12-31' })).toThrow('before_start');
    const trial = start('2026-12-28');
    expect(() => addTransaction(trial.state, at('2026-12-29'), { ...snack, occurredOn: '2026-12-28' })).not.toThrow();
  });

  it('tells days off in the wrong order from an unreadable date', () => {
    const off = { id: 'o', kind: 'sick', startDate: '2027-01-05', endDate: '2027-01-02' } as const;
    expect(() => addOverride(start('2027-01-01').state, at('2027-01-01'), off)).toThrow('bad_range');
  });

  it('logs only what a record finally gave when two are entered in one minute', () => {
    const NOW = at('2027-01-11');
    const lift = (recordTypeId: string, weightG: number, id: string) => (s: State) => logRecord(s, NOW, { id, recordTypeId, weightG, reps: 1 });
    const game = start('2027-01-04').tick(at('2027-01-04'));
    for (const id of ['squat', 'bench']) game.run((s) => logRecord(s, at('2027-01-04'), { id: `${id}0`, recordTypeId: id, weightG: 50_000, reps: 1 }));
    game.tick(NOW).run(lift('squat', 60_000, 'squat1')).run(lift('bench', 60_000, 'bench1')).run((s) => voidRecord(s, NOW, 'squat1'));
    const told = timeline(game.state).flatMap((entry) => (entry.kind === 'gain' && entry.stats.some(({ stat }) => stat === 'STR') ? [entry.source] : []));
    expect(told).toEqual(['record:bench1']);
  });
});

describe('quests', () => {
  const [MON, TUE, SAT] = ['2027-01-04', '2027-01-05', '2027-01-09'];
  const xpOf = ({ xpEvents }: State, source: string) =>
    xpEvents.filter((event) => event.source.startsWith(source)).reduce((sum, { amount }) => sum + amount, 0);

  it('keeps both quests when two days move to the same date', () => {
    const offer = template('S', { category: 'side', mandatory: false });
    const game = new Game(state({ templates: [offer] }), at(MON)).run((s) => rescheduleQuest(s, at(MON), `S:${MON}`, SAT));
    game.tick(at(TUE)).run((s) => rescheduleQuest(s, at(TUE), `S:${TUE}`, SAT));
    expect(game.state.instances.filter((q) => q.rescheduledFromId !== null && q.scheduledDate === SAT)).toHaveLength(2);
  });

  it('does not count a week as complete when one of its quests moved out of it', () => {
    const SUN = '2027-01-10';
    const game = new Game(state({ templates: [template('A', { category: 'side', mandatory: false }), template('W', { category: 'weekly', recurrence: { kind: 'period', period: 'week' }, rule: { kind: 'all_completed', templateIds: ['A'] } })] }));
    for (const day of ['04', '05', '06', '07', '08', '09']) {
      game.tick(at(`2027-01-${day}`)).run((s) => completeQuest(s, at(`2027-01-${day}`), `A:2027-01-${day}`));
    }
    game.tick(at(SUN)).run((s) => rescheduleQuest(s, at(SUN), `A:${SUN}`, '2027-01-11'));
    game.tick(at('2027-01-11', '12:00'));
    expect(game.quest('W:week-2027-01-04').status).toBe('FAILED');
  });

  it('pays five to-dos a day, also after an undo', () => {
    const game = start(MON);
    const ids = ['t1', 't2', 't3', 't4', 't5', 't6'];
    for (const id of ids) game.run((s) => addTodo(s, at(MON), { id, title: id, date: MON, stat: null }));
    for (const id of ids) game.run((s) => completeQuest(s, at(MON), `${id}:once`));
    game.run((s) => undoQuest(s, at(MON), 't1:once')).run((s) => completeQuest(s, at(MON), 't1:once'));
    expect(xpOf(game.state, 'quest:t')).toBe(50);
  });

  it('takes back a milestone that a voided record had completed', () => {
    const game = start(MON).run((s) => logRecord(s, at(MON), { id: 'r1', recordTypeId: 'long_swim', distanceM: 5_000 }));
    expect(game.quest('P07:once').status).toBe('COMPLETED');
    game.run((s) => voidRecord(s, at(MON), 'r1'));
    expect(game.quest('P07:once').status).toBe('PENDING');
    expect(xpOf(game.state, 'quest:P0')).toBe(0);
  });

  it('takes back a milestone that a wrong amount had completed', () => {
    const rich = template('M', { category: 'main', mandatory: false, recurrence: { kind: 'once' }, rule: { kind: 'wealth_at_least', paise: 500_000 } });
    const game = new Game(state({ templates: [rich] })).run((s) =>
      addTransaction(s, at(MON), { id: 'typo', type: 'income', amountPaise: 30_000_000, fromWalletId: null, toWalletId: 'savings' }),
    );
    expect(game.quest('M:once').status).toBe('COMPLETED');
    game.run((s) => reverseTransaction(s, at(MON), 'typo'));
    expect(game.quest('M:once').status).toBe('PENDING');
  });

  it('unlocks the titles of the ranks below, too', () => {
    const game = start(MON);
    game.state = { ...game.state, xpEvents: [{ id: 'x', at: `${MON}T00:00`, amount: 221_730, source: 'test', reason: '' }] };
    game.run((s) => addTransaction(s, at(MON), { id: 'w', type: 'income', amountPaise: 20_000_000, fromWalletId: null, toWalletId: 'savings' }));
    game.run((s) => completeQuest(s, at(MON), 'G14:once'));
    expect(status(game.state).rank).toBe('S');
    const ranks = game.state.unlocks.map(({ id }) => id).filter((id) => id.endsWith('_RANK'));
    expect(ranks).toEqual(['E_RANK', 'D_RANK', 'C_RANK', 'B_RANK', 'A_RANK', 'S_RANK']);
  });

  it('keeps the XP of a clear when a quest added later is missed', () => {
    const game = new Game(state({ templates: [template('A')] })).tick(at(MON, '06:00'));
    game.run((s) => completeQuest(s, at(MON, '06:00'), `A:${MON}`));
    const { totalXp } = status(game.state);
    game.run((s) => saveTemplate(s, at(MON, '07:00'), template('C')));
    // Undoing something else must not take it back either.
    const other = template('S', { category: 'side', mandatory: false, recurrence: { kind: 'period', period: 'month' } });
    game.run((s) => saveTemplate(s, at(MON, '07:01'), other)).run((s) => completeQuest(s, at(MON, '07:02'), 'S:month-2027-01'));
    game.run((s) => undoQuest(s, at(MON, '07:03'), 'S:month-2027-01')).tick(at(TUE, '12:00'));
    expect(status(game.state).totalXp).toBe(totalXp);
  });

  it('keeps a clear and a streak when only a feat or a to-do of that day is undone', () => {
    const WED = '2027-01-06';
    const quests = [template('D01'), template('B', { category: 'side', mandatory: false })];
    const game = new Game(state({ templates: quests }));
    for (const day of [MON, TUE, WED]) game.tick(at(day, '06:00')).run((s) => completeQuest(s, at(day, '06:00'), `D01:${day}`));
    game.run((s) => completeQuest(s, at(WED, '07:00'), `B:${WED}`));
    // Both would not be earned any more after these edits, but only an undo of the quests behind them may take them back.
    game.run((s) => saveTemplate(s, at(WED, '07:01'), template('C')));
    game.state = { ...game.state, habits: game.state.habits.map((habit) => ({ ...habit, templateIds: habit.templateIds.includes('D01') ? ['C'] : habit.templateIds })) };
    const { totalXp, stats } = status(game.state);
    expect(stats.DET).toBe(2);
    game.run((s) => undoQuest(s, at(WED, '07:02'), `B:${WED}`));
    expect(status(game.state)).toMatchObject({ totalXp: totalXp - 10, stats: { DET: 2 } });
  });

  it('counts records by what they paid, whatever the step is now', () => {
    const game = start(MON).run((s) => logRecord(s, at(MON), { id: 'a', recordTypeId: 'squat', weightG: 100_000, reps: 1 }));
    const NEXT = at('2027-01-11');
    game.tick(NEXT).run((s) => logRecord(s, NEXT, { id: 'b', recordTypeId: 'squat', weightG: 101_000, reps: 1 }));
    const LATER = at('2027-01-12');
    game.tick(LATER).run((s) => saveRecordType(s, LATER, { id: 'squat', name: 'Squat', measure: 'e1rm', minStep: 1_000, active: true }));
    expect(status(game.state).stats.STR).toBe(1);
    expect(game.state.unlocks.map(({ id }) => id)).not.toContain('FIRST_RECORD');
  });

  it('measures the next record from the last one that paid, whatever the step was then', () => {
    const lift = (id: string, date: string, weightG: number) => (s: State) => logRecord(s, at(date), { id, recordTypeId: 'squat', weightG, reps: 1 });
    const step = (minStep: number) => (s: State) =>
      saveRecordType(s, at('2027-01-12'), { id: 'squat', name: 'Squat', measure: 'e1rm', minStep, active: true });
    const play = (second: number, minStep: number, third: number) =>
      status(
        start(MON)
          .run(lift('a', MON, 100_000))
          .run(lift('b', '2027-01-11', second))
          .run(step(minStep))
          .run(lift('c', '2027-01-18', third)).state,
      ).stats.STR;
    expect(play(102_500, 5_000, 105_000)).toBe(2); // 102.5 kg paid, and 105 is less than 5 kg more
    expect(play(101_000, 1_000, 101_900)).toBe(2); // 101 kg never paid, so 101.9 counts from 100
  });

  it('never takes STR back for the undo of another quest', () => {
    const NOW = at('2027-01-11');
    const game = start(MON).run((s) => logRecord(s, at(MON), { id: 'a', recordTypeId: 'squat', weightG: 100_000, reps: 1 }));
    game.run((s) => logRecord(s, NOW, { id: 'b', recordTypeId: 'squat', weightG: 102_500, reps: 1 }));
    game.run((s) => completeQuest(s, NOW, 'D03:2027-01-11'));
    game.run((s) => saveRecordType(s, NOW, { id: 'squat', name: 'Squat', measure: 'e1rm', minStep: 5_000, active: true }));
    game.run((s) => undoQuest(s, NOW, 'D03:2027-01-11'));
    expect(status(game.state).stats.STR).toBe(2);
  });

  it('leaves German Practice on when it was switched on before the milestone', () => {
    const game = start(MON).run((s) => setTemplateStatus(s, at(MON), ['D17'], 'active'));
    game.run((s) => completeQuest(s, at(MON), 'G01:once')).run((s) => undoQuest(s, at(MON), 'G01:once'));
    expect(game.state.templates.find(({ id }) => id === 'D17')?.status).toBe('active');
  });

  it('dates the recovery of an urgent quest by its deadline, however late the app is opened', () => {
    const urgent = template('U', { category: 'urgent', recurrence: { kind: 'once' }, deadlineAt: '2027-01-06T17:00' });
    const play = (...times: string[]) => {
      const game = start(MON).run((s) => saveTemplate(s, at(MON), urgent));
      for (const time of times) game.tick(at(time.slice(0, 10), time.slice(11)));
      return game.quest('X03:U:once').scheduledDate;
    };
    expect(play('2027-01-06T17:00', '2027-01-08T09:00')).toBe('2027-01-06');
    expect(play('2027-01-08T09:00')).toBe('2027-01-06');
  });

  it('excuses quests that already failed when sick days are entered afterwards', () => {
    const game = start(MON).tick(at('2027-01-07', '13:00'));
    expect(game.state.penalties.filter((p) => p.status === 'pending').length).toBeGreaterThan(0);
    game.run((s) => addOverride(s, at('2027-01-07', '13:00'), { id: 'o', kind: 'sick', startDate: MON, endDate: '2027-01-06' }));
    expect(game.quest(`D01:${MON}`).status).toBe('EXCUSED');
    expect(game.state.penalties.filter((p) => p.status === 'pending')).toEqual([]);
  });

  it('leaves optional quests alone when days off are entered afterwards', () => {
    const game = new Game(state({ templates: [template('A', { mandatory: false })] }));
    game.tick(at(MON)).tick(at(TUE, '12:00'));
    game.run((s) => addOverride(s, at(TUE, '12:00'), { id: 'o', kind: 'sick', startDate: MON, endDate: MON }));
    expect(game.quest(`A:${MON}`).status).toBe('FAILED');
  });

  it('takes back a clear that only a cancelled day off made', () => {
    const game = new Game(state({ templates: [template('A'), template('B')] }));
    game.tick(at(MON)).run((s) => completeQuest(s, at(MON), `A:${MON}`));
    game.run((s) => addOverride(s, at(MON), { id: 'o', kind: 'sick', startDate: MON, endDate: MON }));
    const cleared = status(game.state).totalXp;
    game.run((s) => endOverride(s, at(MON), 'o')).tick(at(TUE, '12:00'));
    expect(status(game.state).totalXp).toBe(cleared - 20);
  });

  it('keeps a milestone that was no longer met before an undo of something else', () => {
    const rich = template('W', { category: 'main', chain: 'startup', mandatory: false, recurrence: { kind: 'once' }, rule: { kind: 'wealth_at_least', paise: 500_000 }, xp: 200 });
    const game = start(MON).run((s) => saveTemplate(s, at(MON), template('A'))).run((s) => saveTemplate(s, at(MON), rich));
    game.run((s) => addTransaction(s, at(MON), { id: 'in', type: 'income', amountPaise: 500_000, fromWalletId: null, toWalletId: 'savings' }));
    game.run((s) => addTransaction(s, at(MON), { id: 'out', type: 'transfer', amountPaise: 300_000, fromWalletId: 'savings', toWalletId: 'spending', note: 'rent' }));
    expect(game.quest('W:once').status).toBe('COMPLETED');
    game.run((s) => completeQuest(s, at(MON), `A:${MON}`)).run((s) => undoQuest(s, at(MON), `A:${MON}`));
    expect(game.quest('W:once').status).toBe('COMPLETED');
    // Its own cause still takes it back.
    const DAY1 = at('2027-01-01');
    const other = start('2027-01-01').run((s) => saveTemplate(s, DAY1, rich));
    other.run((s) => addTransaction(s, DAY1, { id: 'in', type: 'income', amountPaise: 500_000, fromWalletId: null, toWalletId: 'savings' }));
    other.run((s) => reverseTransaction(s, DAY1, 'in'));
    expect(other.quest('W:once').status).toBe('PENDING');
    // So does the undo of the quest that brought the money.
    const PAY = 'M02:month-2027-01';
    other.run((s) => completeQuest(s, DAY1, PAY, { money: { amountPaise: 500_000 } }));
    expect(other.quest('W:once').status).toBe('COMPLETED');
    other.run((s) => undoQuest(s, DAY1, PAY));
    expect(other.quest('W:once').status).toBe('PENDING');
  });

  it('starts the journey of a trial whose opening balance is above one entry\u2019s limit', () => {
    const trial = new Game(newGame()).run((s) =>
      onboard(s, at('2026-12-28'), { name: 'P', savingsPaise: 1_200_000_000, spendingPaise: 0, salaryDay: 1, startupDay: 1 }),
    );
    expect(walletBalance(new Game(newJourney(trial.state)).tick(at('2027-01-01')).state, 'savings')).toBe(1_200_000_000);
  });

  it('keeps the XP of a goal reached this month when money leaves Savings later', () => {
    const goal = template('M', {
      category: 'monthly', mandatory: false, recurrence: { kind: 'monthly', day: 'last' },
      rule: { kind: 'savings_at_least', paise: 500_000 }, xp: 100,
    });
    const DAY1 = at('2027-01-01');
    const game = start('2027-01-01').run((s) => saveTemplate(s, DAY1, goal));
    const save = { id: 'in', type: 'transfer', amountPaise: 250_000, fromWalletId: 'spending', toWalletId: 'savings' } as const;
    game.run((s) => addTransaction(s, DAY1, { id: 'pay', type: 'income', amountPaise: 250_000, fromWalletId: null, toWalletId: 'savings' }));
    game.run((s) => addTransaction(s, DAY1, save));
    const goals = () => game.state.instances.filter((q) => q.templateId === 'M').map((q) => q.status);
    expect(goals()).toEqual(['COMPLETED']);
    const { totalXp } = status(game.state);
    const fee = { id: 'fee', type: 'expense', amountPaise: 100_000, fromWalletId: 'savings', toWalletId: null, categoryKey: 'education', note: 'fee' } as const;
    game.run((s) => addTransaction(s, DAY1, fee));
    expect(goals()).toEqual(['COMPLETED']);
    expect(status(game.state).totalXp).toBe(totalXp + 10); // the Expense Log
    // Reversing the saving itself is an undo.
    game.run((s) => reverseTransaction(s, DAY1, 'fee')).run((s) => reverseTransaction(s, DAY1, 'in'));
    expect(goals()).toEqual(['PENDING']);
  });

  it('starts a weekday added today with the next day', () => {
    const MWF = template('A', { recurrence: { kind: 'weekly', days: [1, 3, 5] }, timeStart: '07:00', penaltyPaise: 10_000 });
    const game = start(MON).run((s) => saveTemplate(s, at(MON, '00:00'), MWF)).tick(at(TUE, '22:00'));
    game.run((s) => saveTemplate(s, at(TUE, '22:00'), { ...MWF, recurrence: { kind: 'weekly', days: [1, 2, 3, 4, 5] } }));
    game.tick(at('2027-01-13', '06:00'));
    const days = game.state.instances.filter((q) => q.templateId === 'A').map((q) => q.scheduledDate);
    expect(days).toEqual([MON, '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11', '2027-01-12', '2027-01-13']);
  });

  it('ignores a status change of a to-do from an earlier day', () => {
    const game = start(MON).run((s) => addTodo(s, at(MON), { id: 't', title: 'Old', date: MON, stat: null })).tick(at(TUE));
    expect(() => game.run((s) => setTemplateStatus(s, at(TUE), ['t'], 'archived'))).not.toThrow();
  });

  it('refuses a year that the calendar can not count past', () => {
    for (const date of ['9999-12-31', '2200-01-01'])
      expect(() => start(MON).run((s) => addTodo(s, at(MON), { id: 't', title: 'Far', date, stat: null }))).toThrow('bad_date');
  });

  it('lets an untouched side quest end without failing', () => {
    const game = start('2027-01-01').tick(at('2027-02-01', '12:00'));
    const side = game.state.instances.filter((q) => q.category === 'side' && q.periodStart === '2027-01-01');
    expect(side.length).toBeGreaterThan(0);
    expect(side.map((q) => q.status)).not.toContain('FAILED');
  });
});

describe('reminders', () => {
  it('announces a payday on the last day of the month in the morning', () => {
    const game = new Game(newGame()).run((s) =>
      onboard(s, at('2027-01-25', '05:00'), { name: 'P', savingsPaise: 0, spendingPaise: 0, salaryDay: 31, startupDay: 31 }),
    );
    const money = reminders(game.state, at('2027-01-25')).filter((r) => r.kind === 'money' && r.at.startsWith('2027-01-31'));
    expect(money.map((r) => r.at)).toEqual(['2027-01-31T09:00', '2027-01-31T20:00']);
    expect(money[0]).toMatchObject({ names: expect.arrayContaining(['Payday: Salary']) });
    expect(money[1]).toMatchObject({ names: ['Sweep the Leftovers', 'Reconcile'] });
  });

  it('asks for a backup only when the week has none, also before the first weekly goals', () => {
    const DAY = at('2027-01-02');
    const game = start('2027-01-01').tick(DAY);
    const review = (s: State) => reminders(s, DAY).find((r) => r.kind === 'review');
    expect(review(game.state)).toMatchObject({ backup: true });
    expect(review(game.state)).toMatchObject({ open: true });
    expect(review(game.run((s) => recordExport(s, DAY)).state)).toMatchObject({ backup: false });
  });

  it('still asks for the backup when the review itself is done', () => {
    const SUN = at('2027-01-10', '10:00');
    const game = start('2027-01-04').tick(SUN).run((s) => completeQuest(s, SUN, 'D20:2027-01-10'));
    const review = (s: State) => reminders(s, SUN).find((r) => r.at === '2027-01-10T19:00' && r.kind === 'review');
    expect(review(game.state)).toMatchObject({ backup: true, open: false });
    expect(review(game.run((s) => recordExport(s, SUN)).state)).toBeUndefined();
  });
});
