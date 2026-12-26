import { describe, expect, it } from 'vitest';

import { addTodo, addTransaction, completeQuest, failQuest, setOptions } from './actions';
import { monthlyCap } from './penalties';
import { walletBalance } from './ledger';
import { newGame, newJourney, onboard, trialOver, type OnboardingInput } from './onboarding';
import { startDay } from './quests';
import { status } from './status';
import { Game, at } from './testkit';

const INPUT: OnboardingInput = {
  name: 'Player One',
  savingsPaise: 100_000,
  spendingPaise: 250_000,
  salaryDay: 1,
  startupDay: 1,
};
// Monday 4 January 2027
const MON = '2027-01-04';
const DECEMBER = '2026-12-28';
const SNACK = { id: 'x1', type: 'expense', amountPaise: 5_000, fromWalletId: 'spending', toWalletId: null, categoryKey: 'misc', note: null } as const;
const begin = (time: string, over: Partial<OnboardingInput> = {}, date = MON) =>
  new Game(newGame()).run((s) => onboard(s, at(date, time), { ...INPUT, ...over }));
const listed = (game: Game) => game.state.instances.map((quest) => quest.id);

describe('onboarding', () => {
  it('opens at Level 1 with Wealth ₹1,000 and Spending ₹2,500', () => {
    const game = begin('05:00');
    expect(status(game.state)).toMatchObject({ level: 1, totalXp: 0, rank: 'E', job: null, wealthPaise: 100_000 });
    expect(walletBalance(game.state, 'spending')).toBe(250_000);
    expect(game.state.settings).toMatchObject({ playerName: 'Player One', onboardedAt: `${MON}T05:00` });
    expect(game.state.unlocks.map(({ id }) => id)).toContain('AWAKENED');
  });

  it("puts today's quests on the list", () => {
    expect(listed(begin('05:00'))).toEqual(expect.arrayContaining([`D01:${MON}`, `D16:${MON}`, `D21:${MON}`, 'G01:once']));
  });

  it('leaves out quests whose time has already passed today, so they cannot cost money', () => {
    const game = begin('18:00');
    expect(listed(game)).not.toContain(`D01:${MON}`);
    expect(listed(game)).toEqual(expect.arrayContaining([`D09:${MON}`, `D16:${MON}`])); // gym runs until 19:00
    game.tick(at('2027-01-05', '06:00'));
    expect(listed(game)).toContain('D01:2027-01-05');
  });

  it('starts weekly and monthly goals with the first full period', () => {
    const midweek = begin('05:00', {}, '2027-01-06');
    expect(listed(midweek).some((id) => id.startsWith('W01'))).toBe(false);
    midweek.tick(at('2027-02-01', '06:00'));
    expect(listed(midweek)).toEqual(expect.arrayContaining(['W01:week-2027-01-11', 'M08:month-2027-02']));
    expect(listed(midweek)).not.toContain('M08:month-2027-01');
  });

  it('budgets the money that is left until the next payday', () => {
    const survival = begin('05:00', {}, DECEMBER).state;
    expect(monthlyCap(survival, '2026-12')).toBe(25_000);
    expect(monthlyCap(survival, '2027-01')).toBe(50_000);
  });

  it('uses the normal budget when payday is still ahead this month', () => {
    expect(begin('05:00', { salaryDay: 30 }).state.budgets).toEqual([]);
    expect(begin('05:00', { salaryDay: 4 }).state.budgets).toEqual([]); // payday is today
  });

  it('schedules pay quests on the chosen days', () => {
    const game = begin('05:00', { salaryDay: 7, startupDay: 10 }, DECEMBER).tick(at('2027-01-01'));
    expect(game.quest('M01:month-2027-01').scheduledDate).toBe('2027-01-07');
    expect(game.quest('M03:month-2027-01').scheduledDate).toBe('2027-01-07');
    expect(game.quest('M02:month-2027-01').scheduledDate).toBe('2027-01-10');
  });

  describe('the trial before 1 January 2027 (plan §13)', () => {
    const NEW_YEAR = '2027-01-01';
    const trial = () => begin('05:00', { salaryDay: 7, startupDay: 10 }, DECEMBER);

    it('plays like the real game from the first day', () => {
      const game = trial().run((s) => completeQuest(s, at(DECEMBER, '07:00'), `D01:${DECEMBER}`));
      expect(status(game.state).totalXp).toBe(10);
      expect(listed(game)).toEqual(expect.arrayContaining([`D16:${DECEMBER}`, `W01:week-${DECEMBER}`, 'G01:once']));
      expect(() => addTodo(game.state, at(DECEMBER), { id: 't', title: 'Try it', date: DECEMBER, stat: null })).not.toThrow();
      game.tick(at('2026-12-29', '05:00'));
      expect(game.last.notices).toContainEqual({ kind: 'new_day', date: '2026-12-29' });
    });

    it('starts at once in a game that an older version had put on hold until 1 January', () => {
      const old = trial();
      old.state = {
        ...old.state,
        instances: [],
        templates: old.state.templates.map((quest) => ({ ...quest, startDate: NEW_YEAR })),
      };
      old.tick(at(DECEMBER, '18:00'));
      expect(listed(old)).toContain(`D16:${DECEMBER}`);
      expect(listed(old)).not.toContain(`D01:${DECEMBER}`); // its time has passed today
      expect(listed(old.tick(at('2026-12-29', '06:00')))).toContain('D01:2026-12-29');
    });

    it('is over on 1 January, and never for a game that began then or later', () => {
      const { state } = trial();
      expect(trialOver(state, at('2026-12-31', '23:59'))).toBe(false);
      expect(trialOver(state, at(NEW_YEAR, '00:00'))).toBe(true);
      expect(trialOver(begin('00:00', {}, NEW_YEAR).state, at('2027-05-01'))).toBe(false);
      expect(trialOver(newJourney(state), at('2027-05-01'))).toBe(false);
      expect(trialOver(newGame(), at('2027-05-01'))).toBe(false);
    });

    it('is not a trial when an older version already played it past 1 January', () => {
      const old = trial();
      old.state = { ...old.state, settings: { ...old.state.settings, lastTickAt: '2027-01-20T09:00' } };
      expect(trialOver(old.state, at('2027-01-21'))).toBe(false);
      expect(startDay(old.state.settings)).toBe(NEW_YEAR);
    });

    it('leaves nothing behind but the name, the opening balances, the pay dates and the phone settings', () => {
      const game = trial()
        .run((s) => completeQuest(s, at(DECEMBER, '07:00'), `D01:${DECEMBER}`))
        .run((s) => failQuest(s, at(DECEMBER, '07:00'), `D16:${DECEMBER}`))
        .run((s) => addTodo(s, at(DECEMBER, '07:00'), { id: 't', title: 'Later', date: '2027-01-02', stat: null }))
        .run((s) => addTransaction(s, at(DECEMBER, '07:00'), { ...SNACK, occurredOn: DECEMBER }))
        .run((s) => setOptions(s, at(DECEMBER, '07:00'), { sounds: false, appLock: true, reminderQuests: [] }));
      const fresh = newJourney(game.state);
      const same = begin('00:00', { salaryDay: 7, startupDay: 10 }, NEW_YEAR).state;
      expect(fresh).toEqual({
        ...same,
        settings: { ...same.settings, sounds: false, appLock: true, lastTickAt: '2026-12-31T23:59' },
      });
    });

    it('opens day 1 in full, with the morning report', () => {
      const game = new Game(newJourney(trial().state)).tick(at(NEW_YEAR, '05:30'));
      expect(listed(game)).toEqual(expect.arrayContaining([`D01:${NEW_YEAR}`, `D16:${NEW_YEAR}`, 'M08:month-2027-01', 'G01:once']));
      expect(listed(game).some((id) => id.startsWith('W01'))).toBe(false); // the first full week is 4 January
      expect(status(game.state)).toMatchObject({ level: 1, totalXp: 0, wealthPaise: 100_000 });
      expect(game.state.penalties).toEqual([]);
      expect(game.last.notices).toContainEqual({ kind: 'new_day', date: NEW_YEAR });
      expect(game.quest('M01:month-2027-01').scheduledDate).toBe('2027-01-07');
    });
  });

  it('accepts empty wallets', () => {
    expect(status(begin('05:00', { savingsPaise: 0, spendingPaise: 0 }).state).wealthPaise).toBe(0);
  });

  it('runs once', () => {
    const game = begin('05:00');
    expect(() => onboard(game.state, at(MON, '05:01'), INPUT)).toThrow('already_onboarded');
  });

  it.each([
    [{ name: '  ' }, 'name_required'],
    [{ savingsPaise: -1 }, 'bad_amount'],
    [{ spendingPaise: 0.5 }, 'bad_amount'],
    [{ salaryDay: 0 }, 'bad_day'],
    [{ startupDay: 32 }, 'bad_day'],
  ])('rejects %o', (over, code) => expect(() => begin('05:00', over)).toThrow(code));

  it('is playable at once', () => {
    const game = begin('05:00').run((s) => completeQuest(s, at(MON, '06:00'), `D01:${MON}`));
    expect(status(game.state).totalXp).toBe(10);
  });
});
