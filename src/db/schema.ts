/** SQLite tables (plan §12). Each row has exactly the shape the engine uses; `Matches` below checks that. */
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type {
  Category,
  MoneyAction,
  QuestStat,
  QuestStatus,
  QuestTemplate,
  RecordMeasure,
  Recurrence,
  Rule,
  Stat,
  StatXp,
  TableName,
  Tables,
  TransactionType,
  WaiveReason,
  XpTiers,
} from '@/engine/types';

const id = () => text().primaryKey();
const bool = () => integer({ mode: 'boolean' }).notNull();
const json = <T>() => text({ mode: 'json' }).$type<T>();

/** Columns shared by a quest template and the snapshot each instance keeps. */
const quest = () => ({
  name: text().notNull(),
  description: text().notNull(),
  category: text().$type<Category>().notNull(),
  chain: text(),
  timeStart: text(),
  timeEnd: text(),
  dueDate: text(),
  xp: integer().notNull(),
  stat: text().$type<QuestStat>(),
  mandatory: bool(),
  penaltyPaise: integer().notNull(),
  notePrompt: text(),
  xpTiers: json<XpTiers>(),
  rule: json<Rule>(),
  moneyAction: json<MoneyAction>(),
  bonusPoint: text().$type<Stat>(),
  skill: text(),
  achievement: text(),
  sortOrder: integer().notNull(),
});

/** One row per setting. */
export const settings = sqliteTable('settings', { key: id(), value: json<unknown>() });

export const templates = sqliteTable('quest_templates', {
  id: id(),
  ...quest(),
  recurrence: json<Recurrence>().notNull(),
  startDate: text(),
  endDate: text(),
  deadlineAt: text(),
  activates: json<string[]>().notNull(),
  retires: json<string[]>().notNull(),
  status: text().$type<QuestTemplate['status']>().notNull(),
});

/** The id is `template:period`, so the primary key also stops a quest from appearing twice. */
export const instances = sqliteTable('quest_instances', {
  id: id(),
  ...quest(),
  templateId: text().notNull(),
  periodKey: text().notNull(),
  periodStart: text().notNull(),
  periodEnd: text().notNull(),
  scheduledDate: text().notNull(),
  lockAt: text(),
  onRestDay: bool(),
  status: text().$type<QuestStatus>().notNull(),
  statusReason: text(),
  note: text(),
  tierCounts: json<XpTiers>(),
  distanceM: integer(),
  statXp: json<StatXp>(),
  resolvedAt: text(),
  rescheduledFromId: text(),
  transactionId: text(),
});

export const habits = sqliteTable('streak_habits', {
  id: id(),
  name: text().notNull(),
  templateIds: json<string[]>().notNull(),
  active: bool(),
});

export const recordTypes = sqliteTable('record_types', {
  id: id(),
  name: text().notNull(),
  measure: text().$type<RecordMeasure>().notNull(),
  minStep: integer().notNull(),
  active: bool().default(true),
});

export const recordEntries = sqliteTable('record_entries', {
  id: id(),
  recordTypeId: text().notNull(),
  date: text().notNull(),
  createdAt: text().notNull(),
  weightG: integer(),
  reps: integer(),
  distanceM: integer(),
  timeCs: integer(),
  voided: bool(),
});

/** Append-only. The id is the idempotency key. */
export const xpEvents = sqliteTable('xp_events', {
  id: id(),
  at: text().notNull(),
  amount: integer().notNull(),
  source: text().notNull(),
  reason: text().notNull(),
});

/** Append-only. The id is the idempotency key. */
export const statEvents = sqliteTable('stat_events', {
  id: id(),
  at: text().notNull(),
  stat: text().$type<Stat>().notNull(),
  kind: text().$type<'attr_xp' | 'point'>().notNull(),
  amount: integer().notNull(),
  source: text().notNull(),
  reason: text().notNull(),
});

export const wallets = sqliteTable('wallets', {
  id: id(),
  name: text().notNull(),
  kind: text().$type<'spending' | 'savings'>().notNull(),
});

export const budgetCategories = sqliteTable('budget_categories', {
  id: id(),
  name: text().notNull(),
  kind: text().$type<Tables['budgetCategories']['kind']>().notNull(),
  defaultPaise: integer().notNull(),
});

export const budgets = sqliteTable('budgets', {
  id: id(),
  month: text().notNull(),
  categoryKey: text().notNull(),
  limitPaise: integer().notNull(),
});

/** Append-only: a mistake is fixed with a reversal. */
export const transactions = sqliteTable('transactions', {
  id: id(),
  occurredOn: text().notNull(),
  createdAt: text().notNull(),
  type: text().$type<TransactionType>().notNull(),
  amountPaise: integer().notNull(),
  fromWalletId: text(),
  toWalletId: text(),
  categoryKey: text(),
  note: text(),
  reversesId: text().unique(),
  instanceId: text(),
  penaltyId: text(),
});

export const penalties = sqliteTable('penalties', {
  id: id(),
  instanceId: text().notNull().unique(),
  incurredOn: text().notNull(),
  amountPaise: integer().notNull(),
  status: text().$type<Tables['penalties']['status']>().notNull(),
  waiveReason: text().$type<WaiveReason>(),
  transactionId: text(),
});

export const unlocks = sqliteTable('achievement_unlocks', { id: id(), at: text().notNull() });

export const overrides = sqliteTable('day_overrides', {
  id: id(),
  startDate: text().notNull(),
  endDate: text().notNull(),
  kind: text().$type<Tables['overrides']['kind']>().notNull(),
});

export const auditLog = sqliteTable('audit_log', {
  id: id(),
  at: text().notNull(),
  entity: text().notNull(),
  entityId: text().notNull(),
  action: text().notNull(),
  reason: text(),
});

export const tables = {
  templates,
  instances,
  habits,
  recordTypes,
  recordEntries,
  xpEvents,
  statEvents,
  wallets,
  budgetCategories,
  budgets,
  transactions,
  penalties,
  unlocks,
  overrides,
  auditLog,
};

/** Fails to compile when a column and its engine type drift apart, in either direction. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Matches = { [T in TableName]: Same<(typeof tables)[T]['$inferSelect'], Tables[T]> };
const _matches: Record<TableName, true> = {} as Matches;
void _matches;
