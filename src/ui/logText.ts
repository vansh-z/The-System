/** Wording for the Log and for money entries (plan §13). */
import { SKILL_NAMES, titleOf } from '../config/achievements';
import type { LogEntry, StatChange } from '../engine/log';
import { recordValue } from '../engine/records';
import { overrideReason, splitMilestone } from '../engine/tick';
import type { AuditEntry, QuestInstance, State, Transaction } from '../engine/types';
import { formatMeasure } from '../lib/measures';
import { formatDate } from '../lib/clock';
import { formatINR } from '../lib/money';

export function transactionText(entry: Transaction, state: State): { title: string; amount: string } {
  const wallet = (id: string | null) => state.wallets.find((row) => row.id === id)?.name;
  const titles: Record<Transaction['type'], string> = {
    opening: 'Opening balance',
    income: 'Income',
    expense: 'Expense',
    transfer: `${wallet(entry.fromWalletId)} → ${wallet(entry.toWalletId)}`,
    adjustment: 'Adjustment',
    reversal: 'Reversal',
  };
  const category = state.budgetCategories.find(({ id }) => id === entry.categoryKey)?.name;
  const title = category ?? titles[entry.type];
  // Between two wallets nothing is gained or lost.
  const sign = entry.fromWalletId && entry.toWalletId ? '' : entry.toWalletId ? '+' : '−';
  return { title: category && entry.type === 'reversal' ? `Reversal: ${category}` : title, amount: `${sign}${formatINR(entry.amountPaise)}` };
}

/** What a reward was for. */
function gainTitle(source: string, reason: string, state: State): string {
  const [kind] = source.split(':', 1);
  const key = source.slice(kind.length + 1);
  switch (kind) {
    case 'record': {
      const entry = state.recordEntries.find(({ id }) => id === key);
      const type = state.recordTypes.find(({ id }) => id === entry?.recordTypeId);
      const value = entry && type && recordValue(type, entry);
      return value ? `New record: ${type.name} ${formatMeasure(type.measure, value)}` : 'New record';
    }
    case 'streak': {
      const { habitId, days } = splitMilestone(key);
      return `${state.habits.find(({ id }) => id === habitId)?.name ?? 'Streak'}: ${days} days`;
    }
    case 'skill':
      return `Skill: ${SKILL_NAMES[key] ?? state.templates.find(({ skill }) => skill === key)?.name ?? key}`;
    case 'wealth':
      return `Wealth reached ${formatINR(Number(key) * 100)}`;
    default:
      return reason;
  }
}

const REVERSED = / \(reversed\)$/;
const signed = (xp: number) => `${xp < 0 ? '−' : '+'}${Math.abs(xp)} XP`;
const statText = ({ stat, from, to }: StatChange) => `${stat} ${from} → ${to}`;

function answerText(quest: QuestInstance, state: State): string {
  const { status, statusReason } = quest;
  if (status === 'COMPLETED') return 'Completed · no XP';
  if (status === 'FAILED') return statusReason === 'locked' ? 'Failed · no answer in time' : 'Failed';
  if (status === 'RESCHEDULED') return `Moved to ${formatDate(statusReason!)}`;
  return state.overrides.some((o) => overrideReason(o) === statusReason) ? 'Excused · days off' : `Excused · ${statusReason}`;
}

const ACTIONS: Record<string, string> = {
  'quest:undo': 'Undone',
  'quest:correct': 'Corrected',
  'quest:reschedule': 'Due date moved',
  'template:edit': 'Quest edited',
  'template:active': 'Quest resumed',
  'template:paused': 'Quest paused',
  'template:archived': 'Quest archived',
  'override:add': 'Days off added',
  'override:end': 'Days off ended',
  'backup:export': 'Backup exported',
  'backup:import': 'Backup restored',
  'budget:edit': 'Budget changed',
  'wallet:reconcile': 'Wallets reconciled',
  'penalty:waive': 'Penalty waived',
  'record:void': 'Record entry removed',
  'record_type:add': 'Record type added',
  'record_type:edit': 'Record type edited',
  'habit:add': 'Streak added',
  'habit:edit': 'Streak edited',
};

const plain = (code: string) => code.replaceAll('_', ' ');

function changeText({ entity, entityId, reason }: AuditEntry, state: State): string | undefined {
  const name = (rows: { id: string; name: string }[], id = entityId) => rows.find((row) => row.id === id)?.name;
  const penalty = state.penalties.find(({ id }) => id === entityId);
  const subject = {
    quest: name(state.instances),
    template: name(state.templates),
    record_type: name(state.recordTypes),
    habit: name(state.habits),
    budget: name(state.budgetCategories, entityId.slice(entityId.indexOf(':') + 1)),
    penalty: name(state.instances, penalty?.instanceId),
  }[entity];
  const detail = entity === 'budget' ? formatINR(Number(reason)) : reason && (entity === 'quest' ? reason : plain(reason));
  return [subject, detail].filter(Boolean).join(' · ') || undefined;
}

export type LogLine = { title: string; detail?: string; value?: string; danger?: true };

export function logLine(entry: LogEntry, state: State): LogLine {
  switch (entry.kind) {
    case 'gain': {
      const back = REVERSED.test(entry.reason);
      const title = gainTitle(entry.source, entry.reason.replace(REVERSED, ''), state);
      return {
        title: back ? `Taken back: ${title}` : title,
        detail: entry.stats.map(statText).join(' · ') || undefined,
        value: entry.xp === 0 ? undefined : signed(entry.xp),
      };
    }
    case 'level':
      return { title: entry.to > entry.from ? 'Level up' : 'Level taken back', value: `${entry.from} → ${entry.to}` };
    case 'unlock':
      return { title: `Title: ${titleOf(entry.unlock.id) ?? entry.unlock.id}` };
    case 'quest':
      return { title: entry.quest.name, detail: answerText(entry.quest, state), ...(entry.quest.status === 'FAILED' && { danger: true as const }) };
    case 'penalty': {
      const { status, amountPaise } = entry.penalty;
      const detail = { pending: 'Waiting for you', confirmed: 'Confirmed', waived: 'Waived', capped: 'Over the limit, so it costs nothing', voided: '' }[status];
      return { title: `Penalty: ${entry.quest.name}`, detail, value: formatINR(amountPaise), danger: true };
    }
    case 'money': {
      const { title, amount } = transactionText(entry.transaction, state);
      const { note } = entry.transaction;
      return { title, detail: note && note !== title ? note : undefined, value: amount };
    }
    case 'change':
      return { title: ACTIONS[`${entry.entry.entity}:${entry.entry.action}`] ?? 'Change', detail: changeText(entry.entry, state) };
  }
}
