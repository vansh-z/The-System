/** First launch: turns the player's answers and the seed data into a playable state (plan §13). */
import { DEFAULT_SETTINGS, JOURNEY_START, MAX_TRANSACTION_PAISE } from '../config/rules';
import { BUDGET_CATEGORIES, QUEST_TEMPLATES, RECORD_TYPES, STREAK_HABITS, WALLETS } from '../config/seed';
import { addDays, dateOf, monthOf, stamp } from './dates';
import { firstDay, startDay } from './quests';
import { applyEffects, EngineError } from './store';
import { act } from './tick';
import type { Now, Recurrence, Result, Settings, State } from './types';

type MonthDay = Extract<Recurrence, { kind: 'monthly' }>['day'];

export type OnboardingInput = {
  name: string;
  /** Opening Wealth. */
  savingsPaise: number;
  /** What is left to live on until the next payday. */
  spendingPaise: number;
  /** Days of the month, 1–31. The quest editor also offers the last day and the last Sunday. */
  salaryDay: MonthDay;
  startupDay: MonthDay;
};

export const newGame = (): State => ({
  settings: DEFAULT_SETTINGS,
  templates: [],
  instances: [],
  habits: [],
  recordTypes: [],
  recordEntries: [],
  xpEvents: [],
  statEvents: [],
  wallets: [],
  budgetCategories: [],
  budgets: [],
  transactions: [],
  penalties: [],
  unlocks: [],
  overrides: [],
  auditLog: [],
});

const isAmount = (paise: number) => Number.isSafeInteger(paise) && paise >= 0 && paise <= MAX_TRANSACTION_PAISE;
const isDay = (day: MonthDay) => typeof day === 'string' || (Number.isInteger(day) && day >= 1 && day <= 31);

export function onboard(state: State, now: Now, input: OnboardingInput): Result {
  const fail = (code: string) => {
    throw new EngineError(code);
  };
  if (state.settings.onboardedAt !== null) fail('already_onboarded');
  if (!input.name.trim()) fail('name_required');
  if (!isAmount(input.savingsPaise) || !isAmount(input.spendingPaise)) fail('bad_amount');
  if (!isDay(input.salaryDay) || !isDay(input.startupDay)) fail('bad_day');

  const payday: Record<string, MonthDay> = { M01: input.salaryDay, M02: input.startupDay, M03: input.salaryDay };

  return act(state, now, (tx, at) => {
    tx.setSettings({ playerName: input.name.trim(), onboardedAt: at });
    for (const row of WALLETS) tx.insert('wallets', row);
    for (const row of BUDGET_CATEGORIES) tx.insert('budgetCategories', row);
    for (const row of RECORD_TYPES) tx.insert('recordTypes', row);
    for (const row of STREAK_HABITS) tx.insert('habits', row);
    for (const quest of QUEST_TEMPLATES) {
      const recurrence = quest.id in payday ? ({ kind: 'monthly', day: payday[quest.id] } as const) : quest.recurrence;
      tx.insert('templates', { ...quest, recurrence, startDate: firstDay(quest, now) });
    }

    for (const [walletId, amountPaise] of [
      ['savings', input.savingsPaise],
      ['spending', input.spendingPaise],
    ] as const) {
      if (amountPaise === 0) continue;
      tx.insert('transactions', {
        id: `opening:${walletId}`,
        occurredOn: dateOf(at),
        createdAt: stamp(now),
        type: 'opening',
        amountPaise,
        fromWalletId: null,
        toWalletId: walletId,
        categoryKey: null,
        note: null,
        reversesId: null,
        instanceId: null,
        penaltyId: null,
      });
    }

    // Payday has passed, so what is left is the whole budget until the next one (plan §11.2).
    if (typeof input.salaryDay === 'number' && Number(now.date.slice(8)) > input.salaryDay) {
      const month = monthOf(now.date);
      tx.insert('budgets', { id: `${month}:all`, month, categoryKey: 'all', limitPaise: input.spendingPaise });
    }
  });
}

/** A game begun and last played before the journey is a trial. */
export const isTrial = (settings: Settings) => startDay(settings) < JOURNEY_START;
export const trialOver = (state: State, now: Now) => isTrial(state.settings) && now.date >= JOURNEY_START;

/** The game that replaces the trial on day 1. It keeps the first answers and the phone's settings, and nothing else. */
export function newJourney({ settings, templates, transactions }: State): State {
  const opening = (walletId: string) => transactions.find(({ id }) => id === `opening:${walletId}`)?.amountPaise ?? 0;
  const payday = (id: string) => {
    const recurrence = templates.find((quest) => quest.id === id)?.recurrence;
    return recurrence?.kind === 'monthly' ? recurrence.day : 1;
  };
  const { sounds, notifications, appLock } = settings;
  const blank = { ...newGame(), settings: { ...DEFAULT_SETTINGS, sounds, notifications, appLock } };
  const { effects } = onboard(
    blank,
    { date: JOURNEY_START, time: '00:00' },
    {
      name: settings.playerName,
      savingsPaise: opening('savings'),
      spendingPaise: opening('spending'),
      salaryDay: payday('M01'),
      startupDay: payday('M02'),
    },
  );
  // The next tick then finds a new day, and brings the first morning report.
  return applyEffects(blank, [...effects, { op: 'settings', patch: { lastTickAt: `${addDays(JOURNEY_START, -1)}T23:59` } }]);
}
