/** Shapes the engine works on. Each table here becomes a SQLite table in Phase 2 (plan §12). */

/** 'YYYY-MM-DD' in the player's time zone. */
export type LocalDate = string;
/** 'YYYY-MM-DDTHH:MM' in the player's time zone. Compares correctly as text. */
export type Stamp = string;
export type Now = { date: LocalDate; time: string };

/** Stats a quest can feed. STR and DET are left out on purpose: they come from PRs, streaks and verdicts on feats. */
export type QuestStat = 'HP' | 'INT' | 'CHA';
export type Stat = QuestStat | 'STR' | 'DET';
/** XP for some stats. Negative after a lapse. */
export type StatXp = Partial<Record<Stat, number>>;

export type Category = 'daily' | 'weekly' | 'monthly' | 'main' | 'urgent' | 'side' | 'todo' | 'system';

/** Weekdays are ISO: Monday = 1 … Sunday = 7. */
export type Recurrence =
  | { kind: 'once'; date?: LocalDate }
  | { kind: 'weekly'; days: number[] }
  | { kind: 'everyNDays'; n: number; anchor: LocalDate }
  | { kind: 'everyNWeeks'; n: number; anchor: LocalDate; day: number }
  | { kind: 'monthly'; day: number | 'last' | 'lastSunday' }
  | { kind: 'period'; period: 'week' | 'month' };

/** Auto-rules (plan §7.7). Ranges are the quest's own period. */
export type Rule =
  | { kind: 'count_completed'; templateIds: string[]; min: number }
  | { kind: 'all_completed'; templateIds: string[] }
  | { kind: 'all_of'; rules: Rule[] }
  | { kind: 'adherence_at_least'; pct: number }
  | { kind: 'wealth_at_least'; paise: number }
  | { kind: 'savings_at_least'; paise: number }
  | { kind: 'spend_at_most'; categoryKeys: string[]; paise: number }
  | { kind: 'penalties_at_most'; count: number }
  | { kind: 'todos_planned'; min: number }
  | { kind: 'expense_logged' }
  | { kind: 'export_done' }
  | { kind: 'reconcile_done' }
  | { kind: 'daily_clear' }
  | { kind: 'clears_in_a_row'; count: number }
  | { kind: 'run_at_least'; templateId: string; count: number }
  | { kind: 'records_at_least'; count: number }
  | { kind: 'best_at_least'; recordTypeId: string; value: number }
  | { kind: 'all_baselines' }
  /** Every other milestone of the quest's own chain. */
  | { kind: 'chain_completed' };

export type XpTiers = { easy: number; medium: number; hard: number };

export type MoneyAction = {
  type: 'income' | 'expense' | 'transfer';
  amountPaise: number;
  fromWalletId: string | null;
  toWalletId: string | null;
  categoryKey: string | null;
};

/** Settings copied from a template into each instance, so later edits never rewrite history. */
type QuestSnapshot = {
  name: string;
  description: string;
  category: Category;
  /** Main quest line, for grouping: 'germany', 'engineer' or 'physical'. */
  chain: string | null;
  /** 'HH:MM'. Guidance for order and reminders, not a limit. */
  timeStart: string | null;
  timeEnd: string | null;
  /** Soft deadline: shown as overdue, never fails. */
  dueDate: LocalDate | null;
  xp: number;
  stat: QuestStat | null;
  mandatory: boolean;
  /** 0 = no penalty. */
  penaltyPaise: number;
  /** What the player must write down to complete it. null = no note. */
  notePrompt: string | null;
  xpTiers: XpTiers | null;
  rule: Rule | null;
  moneyAction: MoneyAction | null;
  /** A whole stat point on completion (Glow Up → CHA). */
  bonusPoint: Stat | null;
  /** Skill unlocked on completion: +1 INT, once per skill. */
  skill: string | null;
  /** Achievement unlocked on completion. */
  achievement: string | null;
  sortOrder: number;
};

export type QuestTemplate = QuestSnapshot & {
  id: string;
  recurrence: Recurrence;
  startDate: LocalDate | null;
  endDate: LocalDate | null;
  /** Hard deadline: the quest fails at this moment. */
  deadlineAt: Stamp | null;
  /** Templates switched on (from the next day) and retired (after today) when this one is completed. */
  activates: string[];
  retires: string[];
  status: 'active' | 'paused' | 'archived';
};

export type QuestStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXCUSED' | 'RESCHEDULED';

export type QuestInstance = QuestSnapshot & {
  id: string;
  templateId: string;
  periodKey: string;
  periodStart: LocalDate;
  periodEnd: LocalDate;
  scheduledDate: LocalDate;
  /** null = never locks (main and side quests). */
  lockAt: Stamp | null;
  onRestDay: boolean;
  status: QuestStatus;
  /** 'auto' when a rule completed it. */
  statusReason: string | null;
  note: string | null;
  tierCounts: XpTiers | null;
  /** Bonus quests: how far it was. */
  distanceM: number | null;
  /** Feats: how the verdict shares its XP between stats. */
  statXp: StatXp | null;
  resolvedAt: Stamp | null;
  rescheduledFromId: string | null;
  transactionId: string | null;
};

export type StreakHabit = { id: string; name: string; templateIds: string[]; active: boolean };

export type RecordMeasure = 'e1rm' | 'reps' | 'distance' | 'time';
/** Values are integers: grams, reps, metres or centiseconds. */
/** An inactive type is archived: its history counts, but it takes no new entries. */
export type RecordType = { id: string; name: string; measure: RecordMeasure; minStep: number; active: boolean };
export type RecordEntry = {
  id: string;
  recordTypeId: string;
  date: LocalDate;
  createdAt: Stamp;
  weightG: number | null;
  reps: number | null;
  distanceM: number | null;
  timeCs: number | null;
  voided: boolean;
};

export type XpEvent = { id: string; at: Stamp; amount: number; source: string; reason: string };
export type StatEvent = {
  id: string;
  at: Stamp;
  stat: Stat;
  kind: 'attr_xp' | 'point';
  amount: number;
  source: string;
  reason: string;
};

export type Wallet = { id: string; name: string; kind: 'spending' | 'savings' };
export type BudgetCategory = {
  id: string;
  name: string;
  kind: 'fixed' | 'daily' | 'income' | 'transfer' | 'unbudgeted';
  defaultPaise: number;
};
/** categoryKey 'all' is a single line covering everything (the survival month). */
export type Budget = { id: string; month: string; categoryKey: string; limitPaise: number };

export type TransactionType = 'opening' | 'income' | 'expense' | 'transfer' | 'adjustment' | 'reversal';
export type Transaction = {
  id: string;
  occurredOn: LocalDate;
  createdAt: Stamp;
  type: TransactionType;
  amountPaise: number;
  fromWalletId: string | null;
  toWalletId: string | null;
  categoryKey: string | null;
  note: string | null;
  reversesId: string | null;
  instanceId: string | null;
  penaltyId: string | null;
};

export type WaiveReason = 'emergency' | 'illness' | 'wrong_status' | 'other';
export type Penalty = {
  id: string;
  instanceId: string;
  incurredOn: LocalDate;
  amountPaise: number;
  status: 'pending' | 'confirmed' | 'waived' | 'capped' | 'voided';
  waiveReason: WaiveReason | null;
  transactionId: string | null;
};

export type Unlock = { id: string; at: Stamp };
export type DayOverride = {
  id: string;
  startDate: LocalDate;
  endDate: LocalDate;
  kind: 'rest' | 'sick' | 'emergency' | 'travel' | 'pause';
};
export type AuditEntry = {
  id: string;
  at: Stamp;
  entity: string;
  entityId: string;
  action: string;
  reason: string | null;
};

export type Settings = {
  playerName: string;
  /** ISO weekdays. */
  restDays: number[];
  penaltyPerQuestPaise: number;
  penaltyPerDayPaise: number;
  penaltyPerMonthPaise: number;
  penaltyMonthBudgetPct: number;
  sounds: boolean;
  notifications: boolean;
  /** Templates that remind you when they start. */
  reminderQuests: string[];
  /** Asks for the fingerprint or the phone's PIN at launch. */
  appLock: boolean;
  /** Id of the unlock whose title STATUS shows. */
  equippedTitle: string;
  onboardedAt: Stamp | null;
  lastTickAt: Stamp | null;
};

export type Tables = {
  templates: QuestTemplate;
  instances: QuestInstance;
  habits: StreakHabit;
  recordTypes: RecordType;
  recordEntries: RecordEntry;
  xpEvents: XpEvent;
  statEvents: StatEvent;
  wallets: Wallet;
  budgetCategories: BudgetCategory;
  budgets: Budget;
  transactions: Transaction;
  penalties: Penalty;
  unlocks: Unlock;
  overrides: DayOverride;
  auditLog: AuditEntry;
};
export type TableName = keyof Tables;
export type State = { settings: Settings } & { [T in TableName]: Tables[T][] };

/** What the engine returns. The repo writes these in one SQLite transaction. */
export type Effect =
  | { [T in TableName]: { op: 'insert'; table: T; row: Tables[T] } }[TableName]
  | { [T in TableName]: { op: 'update'; table: T; id: string; patch: Partial<Tables[T]> } }[TableName]
  | { op: 'settings'; patch: Partial<Settings> };

export type Notice =
  | { kind: 'new_day'; date: LocalDate }
  | { kind: 'quest_complete'; name: string; xp: number }
  /** The judge found that a feat was a lapse. */
  | { kind: 'lapse'; name: string; xp: number }
  | { kind: 'level_up'; from: number; to: number }
  /** Only after a lapse. */
  | { kind: 'level_down'; from: number; to: number }
  | { kind: 'stat_up'; stat: Stat; from: number; to: number }
  /** Only after a lapse. */
  | { kind: 'stat_down'; stat: Stat; from: number; to: number }
  /** A new personal record, which gave a STR point. */
  | { kind: 'record'; name: string; measure: RecordMeasure; value: number }
  /** A streak milestone, which gave a DET point. */
  | { kind: 'streak'; name: string; days: number }
  | { kind: 'unlock'; id: string }
  | { kind: 'penalty'; penaltyId: string; amountPaise: number }
  | { kind: 'daily_clear'; date: LocalDate }
  | { kind: 'penalty_zone'; date: LocalDate };

export type Result = { effects: Effect[]; notices: Notice[] };
