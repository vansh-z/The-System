/** Test helpers only. Never import this from app code. */
import { DEFAULT_SETTINGS, DSA_TIERS } from '../config/rules';
import { BUDGET_CATEGORIES, RECORD_TYPES, STREAK_HABITS, WALLETS } from '../config/seed';
import { applyEffects } from './store';
import { tick } from './tick';
import type { LocalDate, Now, QuestInstance, QuestTemplate, Result, State, Transaction } from './types';

export const at = (date: LocalDate, time = '09:00'): Now => ({ date, time });

const SNAPSHOT = {
  category: 'daily',
  xp: 10,
  stat: null,
  mandatory: true,
  penaltyPaise: 0,
  requiresNote: false,
  xpTiers: null,
  rule: null,
  moneyAction: null,
  bonusPoint: null,
  skill: null,
  achievement: null,
  sortOrder: 0,
} as const;

export const DAILY = [1, 2, 3, 4, 5, 6, 7];
export const MON_SAT = [1, 2, 3, 4, 5, 6];

export function template(id: string, over: Partial<QuestTemplate> = {}): QuestTemplate {
  return {
    ...SNAPSHOT,
    id,
    name: id,
    recurrence: { kind: 'weekly', days: DAILY },
    startDate: null,
    endDate: null,
    deadlineAt: null,
    activates: [],
    retires: [],
    status: 'active',
    ...over,
  };
}

/** A resolved daily instance, for tests that only read history. */
export function instance(templateId: string, date: LocalDate, over: Partial<QuestInstance> = {}): QuestInstance {
  return {
    ...SNAPSHOT,
    id: `${templateId}:${date}`,
    name: templateId,
    templateId,
    periodKey: date,
    periodStart: date,
    periodEnd: date,
    scheduledDate: date,
    lockAt: null,
    onRestDay: false,
    status: 'COMPLETED',
    statusReason: null,
    note: null,
    tierCounts: null,
    resolvedAt: null,
    rescheduledFromId: null,
    transactionId: null,
    ...over,
  };
}

export function tx(id: string, over: Partial<Transaction>): Transaction {
  return {
    id,
    occurredOn: '2027-01-04',
    createdAt: '2027-01-04T09:00',
    type: 'income',
    amountPaise: 100,
    fromWalletId: null,
    toWalletId: null,
    categoryKey: null,
    note: null,
    reversesId: null,
    instanceId: null,
    penaltyId: null,
    ...over,
  };
}

/** Opening position from plan §11.1: Savings ₹1,000 and Spending ₹2,500. */
export const OPENING: Transaction[] = [
  tx('open:savings', { type: 'opening', amountPaise: 100_000, toWalletId: 'savings', occurredOn: '2027-01-01' }),
  tx('open:spending', { type: 'opening', amountPaise: 250_000, toWalletId: 'spending', occurredOn: '2027-01-01' }),
];

export function state(over: Partial<State> = {}): State {
  return {
    settings: DEFAULT_SETTINGS,
    templates: [],
    instances: [],
    habits: STREAK_HABITS,
    recordTypes: RECORD_TYPES,
    recordEntries: [],
    xpEvents: [],
    statEvents: [],
    wallets: WALLETS,
    budgetCategories: BUDGET_CATEGORIES,
    budgets: [],
    transactions: OPENING,
    penalties: [],
    unlocks: [],
    overrides: [],
    auditLog: [],
    ...over,
  };
}

/** Real quests used across tests, with the ids and values from plan §8. */
export const QUESTS = {
  awaken: template('D01', { stat: 'HP', penaltyPaise: 10_000, recurrence: { kind: 'weekly', days: MON_SAT } }),
  dsa: template('D02', {
    xp: 0,
    stat: 'INT',
    xpTiers: DSA_TIERS,
    requiresNote: true,
    recurrence: { kind: 'weekly', days: MON_SAT },
    sortOrder: 1,
  }),
  lightsOut: template('D16', { xp: 20, stat: 'HP', penaltyPaise: 10_000, sortOrder: 2 }),
};

/** Plays the engine the way the app will: run an action, write its effects, repeat. */
export class Game {
  last: Result = { effects: [], notices: [] };
  constructor(
    public state: State,
    start?: Now,
  ) {
    if (start) this.tick(start);
  }

  run(action: (state: State) => Result): this {
    this.last = action(this.state);
    this.state = applyEffects(this.state, this.last.effects);
    return this;
  }

  tick(now: Now): this {
    return this.run((s) => tick(s, now));
  }

  quest(id: string): QuestInstance {
    const found = this.state.instances.find((quest) => quest.id === id);
    if (!found) throw new Error(`no quest ${id}: ${this.state.instances.map((q) => q.id).join(', ')}`);
    return found;
  }
}
