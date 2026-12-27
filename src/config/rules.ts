/** Fixed game rules (plan §5, §6, §10, §11.6). Player-editable values live in the database instead. */
import type { RecordMeasure, Settings, XpTiers } from '@/engine/types';

/** Day 1. A game begun earlier is a trial, and starts again on this date (plan §13). */
export const JOURNEY_START = '2027-01-01';

export const ATTRIBUTE_XP_PER_POINT = 500;

export const XP = { micro: 5, easy: 10, normal: 20, hard: 40, major: 100 } as const;
/** The most one quest gives: Departure, the end of Operation Germany. */
export const MAX_QUEST_XP = 500;
export const DSA_TIERS: XpTiers = { easy: 5, medium: 10, hard: 30 };
/** A DSA session with no new problem. */
export const REVISION_XP = 5;

export const DAILY_CLEAR_XP = 20;
export const RECORD_XP = 20;
export const STREAK_XP = 20;
export const TODO_XP_PER_DAY = 5;

/** The most an entry can hold: 500 kg, 500 reps, 50 km, 4 hours. Above it is a typing mistake. */
export const RECORD_LIMITS = { weightG: 500_000, reps: 500, distanceM: 50_000, timeCs: 1_440_000 } as const;
/** Which record types each training quest offers: lifts at the gym, distance and time at the pool. */
export const RECORD_QUESTS: Record<string, RecordMeasure[]> = { D09: ['e1rm', 'reps'], D03: ['distance', 'time'] };

export type BonusLevel = { metres: number; xp: number; /** Shown as ??? until it was reached once. It also unlocks a hidden title. */ secret?: true };
/** Weekend bonus quests: the distance decides the XP (plan §8.8). The first level is what it takes to complete one. */
export const BONUS_LEVELS: Record<string, BonusLevel[]> = {
  Q01: [{ metres: 10_000, xp: 40 }, { metres: 15_000, xp: 70 }, { metres: 20_000, xp: 120, secret: true }],
  Q02: [{ metres: 1_500, xp: 40 }, { metres: 2_000, xp: 70 }, { metres: 3_000, xp: 120, secret: true }],
  Q03: [{ metres: 30_000, xp: 40 }, { metres: 50_000, xp: 70 }, { metres: 80_000, xp: 120, secret: true }],
};
/** Above it is a typing mistake, such as metres in the field for kilometres. */
export const MAX_BONUS_METRES = 300_000;

/**
 * What each verdict of the judge pays (plan §7.11): `xp` to one stat, or `pair` to two.
 * A gain is shared evenly. A lapse hurts mostly the first stat, and the second one a little.
 */
export const VERDICTS = {
  E: { xp: 10, pair: [5, 5], label: 'Rank E' },
  D: { xp: 25, pair: [13, 12], label: 'Rank D' },
  C: { xp: 50, pair: [25, 25], label: 'Rank C' },
  B: { xp: 100, pair: [50, 50], label: 'Rank B' },
  A: { xp: 200, pair: [100, 100], label: 'Rank A' },
  S: { xp: 400, pair: [200, 200], label: 'Rank S' },
  NOTHING: { xp: 0, pair: [0, 0], label: 'No reward' },
  MINOR: { xp: -10, pair: [-10, -1], label: 'Minor lapse' },
  SERIOUS: { xp: -50, pair: [-40, -10], label: 'Serious lapse' },
  SEVERE: { xp: -100, pair: [-75, -25], label: 'Severe lapse' },
} as const;
export type VerdictRank = keyof typeof VERDICTS;
export const FEATS_PER_DAY = 3;

/** Main quest lines, in the order they are shown. The Annual Treasury line is the Wealth ladder below. */
export const CHAINS = [
  { id: 'germany', title: 'Operation Germany' },
  { id: 'engineer', title: "Engineer's Path" },
  { id: 'physical', title: 'Physical Development' },
  { id: 'startup', title: 'Startup Ascension' },
  { id: 'ltm', title: 'LTM Professional' },
] as const;

/** After 90 days, one milestone every 30 days. */
export const STREAK_MILESTONES = [3, 7, 10, 21, 30, 45, 60, 90];
export const STREAK_MILESTONE_STEP = 30;

export const SYSTEM_STREAK_PCT = 80;
export const JOB_CHANGE = { quest: 'X04', level: 40, clears: 14, xp: 200, job: 'Ascendant' } as const;
export const PENALTY_ZONE = { failedPenaltyQuests: 2, adherencePct: 50, xp: 40 } as const;
export const RESCHEDULE_MAX_DAYS = 7;
export const CORRECTION_MAX_DAYS = 7;
/** STATUS warns about an urgent quest this many days ahead. */
export const URGENT_SOON_DAYS = 3;

/** ₹1,00,00,000. */
export const MAX_TRANSACTION_PAISE = 1_000_000_000;
/** An opening balance is no typing mistake below this, and sums stay exact. 0.9 set no limit, so saved ones can be high. */
export const MAX_OPENING_PAISE = 10_000_000_000_000;

export const WEALTH_LADDER = [
  { paise: 2_500_000, xp: 100, title: 'First Reserve' },
  { paise: 4_000_000, xp: 150, title: 'Wealth Builder' },
  { paise: 5_000_000, xp: 200, title: 'Financial Discipline' },
  { paise: 7_500_000, xp: 250, title: 'Steady Hand' },
  { paise: 10_000_000, xp: 300, title: 'Lakh Club' },
  { paise: 15_000_000, xp: 400, title: 'Treasury Keeper' },
  { paise: 20_000_000, xp: 500, title: 'Vault Warden' },
  { paise: 25_000_000, xp: 600, title: 'Iron Vault' },
  { paise: 30_000_000, xp: 1_000, title: 'Sovereign Treasury' },
];

/** The savings goals for 2027 (plan §11.6). */
export const WEALTH_GOALS = [
  { name: 'Base', paise: 20_000_000 },
  { name: 'Stretch', paise: 30_000_000 },
] as const;
export const WEALTH_GOAL_END = '2027-12-31';

export const BACKUP_DUE_DAYS = 7;

/** When the phone reminds you (plan §15). The other times come from the quests themselves. */
export const REMINDERS = {
  /** Every opening of the app plans this far ahead again. */
  days: 14,
  arrival: '06:00',
  evening: '21:30',
  money: '09:00',
  /** Later than the rest, because the day's spending counts too. */
  monthEnd: '20:00',
  urgentHours: [72, 24, 3],
} as const;
export const LIGHTS_OUT = 'D16';
export const WEEKLY_REVIEW = 'D20';

export const DEFAULT_SETTINGS: Settings = {
  playerName: '',
  restDays: [7],
  penaltyPerQuestPaise: 10_000,
  penaltyPerDayPaise: 10_000,
  penaltyPerMonthPaise: 50_000,
  penaltyMonthBudgetPct: 10,
  sounds: true,
  notifications: true,
  reminderQuests: ['D02', 'D06', 'D09', 'D13', 'D14', 'D15', 'C04', 'D16', 'D17', 'D20'],
  appLock: false,
  equippedTitle: 'AWAKENED',
  onboardedAt: null,
  lastTickAt: null,
};
