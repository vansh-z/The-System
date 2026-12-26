/** Penalty caps and the Penalty Zone trigger (plan §10). */
import { PENALTY_ZONE } from '../config/rules';
import { monthOf } from './dates';
import { spendingBudget } from './ledger';
import type { DayResult } from './quests';
import type { Tx } from './store';
import type { LocalDate, QuestInstance, Stamp, State } from './types';

export const penaltyId = (questId: string) => `penalty:${questId}`;

export function monthlyCap(state: State, month: string): number {
  const { penaltyPerMonthPaise, penaltyMonthBudgetPct } = state.settings;
  return Math.min(penaltyPerMonthPaise, Math.floor((spendingBudget(state, month) * penaltyMonthBudgetPct) / 100));
}

/** What a new penalty may cost. Waived penalties still use up room; voided ones never happened. */
export function penaltyAmount(state: State, wanted: number, date: LocalDate): number {
  const counted = state.penalties.filter((p) => p.status !== 'voided');
  const sum = (match: (day: LocalDate) => boolean) =>
    counted.filter((p) => match(p.incurredOn)).reduce((total, p) => total + p.amountPaise, 0);
  const month = monthOf(date);
  const { penaltyPerQuestPaise, penaltyPerDayPaise } = state.settings;
  return Math.max(
    0,
    Math.min(
      wanted,
      penaltyPerQuestPaise,
      penaltyPerDayPaise - sum((day) => day === date),
      monthlyCap(state, month) - sum((day) => monthOf(day) === month),
    ),
  );
}

export function chargePenalty(tx: Tx, quest: QuestInstance): void {
  if (!quest.mandatory || quest.onRestDay || quest.penaltyPaise === 0) return;
  const amountPaise = penaltyAmount(tx.state, quest.penaltyPaise, quest.scheduledDate);
  const row = {
    id: penaltyId(quest.id),
    instanceId: quest.id,
    incurredOn: quest.scheduledDate,
    amountPaise,
    status: amountPaise === 0 ? 'capped' : 'pending',
    waiveReason: null,
    transactionId: null,
  } as const;
  // Failing again after an undo reopens the same penalty.
  if (!tx.insert('penalties', row)) tx.update('penalties', row.id, row);
}

/** Undo or correction: the penalty never happened, and a confirmed transfer goes back. */
export function voidPenalty(tx: Tx, questId: string, at: Stamp): void {
  const penalty = tx.get('penalties', penaltyId(questId));
  if (!penalty || penalty.status === 'voided') return;
  if (penalty.transactionId) reverse(tx, penalty.transactionId, at);
  tx.update('penalties', penalty.id, { status: 'voided', transactionId: null });
}

export function reverse(tx: Tx, transactionId: string, at: Stamp): void {
  const original = tx.get('transactions', transactionId);
  if (!original) return;
  tx.insert('transactions', {
    ...original,
    id: `reverse:${original.id}`,
    type: 'reversal',
    createdAt: at,
    fromWalletId: original.toWalletId,
    toWalletId: original.fromWalletId,
    reversesId: original.id,
  });
}

/** Two failed penalty quests, or adherence that can no longer reach 50%. */
export function opensPenaltyZone(day: DayResult): boolean {
  if (day.rest) return false;
  const counted = day.done + day.missed + day.open;
  return (
    day.failedPenaltyQuests >= PENALTY_ZONE.failedPenaltyQuests ||
    (counted > 0 && (day.done + day.open) * 100 < PENALTY_ZONE.adherencePct * counted)
  );
}
