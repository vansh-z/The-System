import { describe, expect, it } from 'vitest';

import { addTodo, completeQuest } from './actions';
import { monthlyCap } from './penalties';
import { walletBalance } from './ledger';
import { newGame, onboard, type OnboardingInput } from './onboarding';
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

  describe('before the journey starts on 1 January 2027 (plan §13)', () => {
    it('shows the opening Wealth but lists no quests', () => {
      const game = begin('20:00', {}, DECEMBER).tick(at('2026-12-31', '23:59'));
      expect(status(game.state)).toMatchObject({ level: 1, totalXp: 0, wealthPaise: 100_000 });
      expect(game.state.instances).toEqual([]);
      expect(game.state.penalties).toEqual([]);
    });

    it('lists the first day in full on New Year, even after an evening install', () => {
      const game = begin('20:00', {}, DECEMBER).tick(at('2027-01-01', '05:00'));
      expect(listed(game)).toEqual(
        expect.arrayContaining(['D01:2027-01-01', 'D16:2027-01-01', 'M01:month-2027-01', 'M08:month-2027-01', 'G01:once']),
      );
      expect(listed(game).some((id) => id.startsWith('W01'))).toBe(false); // the first full week is 4 January
      expect(game.last.notices).toContainEqual({ kind: 'new_day', date: '2027-01-01' });
    });

    it('refuses to-dos dated before it', () => {
      const { state } = begin('20:00', {}, DECEMBER);
      const todo = (date: string) => addTodo(state, at(DECEMBER, '20:01'), { id: 't', title: 'Early', date, stat: null });
      expect(() => todo('2026-12-31')).toThrow('before_start');
      expect(() => todo('2027-01-01')).not.toThrow();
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
