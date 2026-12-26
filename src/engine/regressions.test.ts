/** One test per bug found in the audit before the 1.0 release. */
import { describe, expect, it } from 'vitest';

import { addTransaction, completeQuest, correctQuest, reverseTransaction, setBudget, undoQuest } from './actions';
import { leftover, monthSummary } from './budget';
import { limitFor, walletBalance } from './ledger';
import { saveTemplate } from './manage';
import { newGame, newJourney, onboard } from './onboarding';
import { at, Game } from './testkit';

const start = (date: string, salaryDay = 1) =>
  new Game(newGame()).run((s) =>
    onboard(s, at(date, '00:00'), { name: 'Player', savingsPaise: 100_000, spendingPaise: 250_000, salaryDay, startupDay: 1 }),
  );

describe('money', () => {
  it('reverses the payment of a quest once the quest can no longer be undone', () => {
    const NOW = at('2027-02-02', '08:00');
    const game = start('2027-01-01').tick(at('2027-02-01', '12:00'));
    const before = walletBalance(game.state, 'spending');
    game.run((s) => correctQuest(s, NOW, 'M05:month-2027-01', { to: 'COMPLETED', reason: 'paid', money: { amountPaise: 4_000_000 } }));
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
