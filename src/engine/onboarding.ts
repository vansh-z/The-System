/** First launch: turns the player's answers and the seed data into a playable state (plan §13). */
import { DEFAULT_SETTINGS, JOURNEY_START } from '../config/rules';
import { BUDGET_CATEGORIES, QUEST_TEMPLATES, RECORD_TYPES, STREAK_HABITS, WALLETS } from '../config/seed';
import { addDays, dateOf, monthOf, stamp } from './dates';
import { EngineError } from './store';
import { act } from './tick';
import type { LocalDate, Now, QuestTemplate, Result, State } from './types';

export type OnboardingInput = {
  name: string;
  /** Opening Wealth. */
  savingsPaise: number;
  /** What is left to live on until the next payday. */
  spendingPaise: number;
  /** Days of the month, 1–31. */
  salaryDay: number;
  startupDay: number;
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

const isAmount = (paise: number) => Number.isSafeInteger(paise) && paise >= 0;
const isDay = (day: number) => Number.isInteger(day) && day >= 1 && day <= 31;

/**
 * Quests start on day 1 of the journey. After that, a quest whose time is over today starts tomorrow,
 * so installing in the evening can't fail Awaken.
 */
function firstDay(quest: QuestTemplate, now: Now): LocalDate {
  if (now.date < JOURNEY_START) return JOURNEY_START;
  const ends = quest.timeEnd ?? quest.timeStart;
  return ends !== null && ends <= now.time ? addDays(now.date, 1) : now.date;
}

export function onboard(state: State, now: Now, input: OnboardingInput): Result {
  const fail = (code: string) => {
    throw new EngineError(code);
  };
  if (state.settings.onboardedAt !== null) fail('already_onboarded');
  if (!input.name.trim()) fail('name_required');
  if (!isAmount(input.savingsPaise) || !isAmount(input.spendingPaise)) fail('bad_amount');
  if (!isDay(input.salaryDay) || !isDay(input.startupDay)) fail('bad_day');

  const payday: Record<string, number> = { M01: input.salaryDay, M02: input.startupDay, M03: input.salaryDay };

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
    if (Number(now.date.slice(8)) > input.salaryDay) {
      const month = monthOf(now.date);
      tx.insert('budgets', { id: `${month}:all`, month, categoryKey: 'all', limitPaise: input.spendingPaise });
    }
  });
}
