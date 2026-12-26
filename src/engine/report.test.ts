import { describe, expect, it } from 'vitest';

import { addTransaction, completeQuest, failQuest } from './actions';
import { dayReport } from './report';
import { Game, QUESTS, at, state, template } from './testkit';

const MON = '2027-01-04';

describe('the morning report', () => {
  it('sums up one day: quests, XP, penalties, spending and streaks', () => {
    const game = new Game(state({ templates: [QUESTS.awaken, QUESTS.lightsOut, template('C01'), template('C02')] }), at(MON, '06:00'))
      .run((s) => completeQuest(s, at(MON), `D01:${MON}`))
      .run((s) => completeQuest(s, at(MON), `C01:${MON}`))
      .run((s) => failQuest(s, at(MON), `D16:${MON}`))
      .run((s) =>
        addTransaction(s, at(MON), { id: 'e', type: 'expense', amountPaise: 12_050, fromWalletId: 'spending', toWalletId: null, categoryKey: 'diet' }),
      )
      .tick(at('2027-01-05', '06:00'));
    expect(dayReport(game.state, MON)).toEqual({
      done: 2,
      total: 4,
      open: 1,
      xp: 20,
      penaltyPaise: 10_000,
      spentPaise: 12_050,
      streaks: [{ name: 'Wake at 06:00', days: 1 }],
    });
  });

  it('is empty for a day without quests', () => {
    expect(dayReport(state(), MON)).toBeNull();
  });
});
