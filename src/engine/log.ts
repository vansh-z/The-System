/** The Log: one line of history for each thing that happened, rebuilt from the stored events (plan §13). */
import { levelProgress } from './progression';
import { NOT_NEEDED } from './quests';
import { statValue } from './status';
import type { AuditEntry, Penalty, QuestInstance, Stamp, Stat, State, Transaction, Unlock } from './types';

export type StatChange = { stat: Stat; from: number; to: number };
export type LogEntry = { id: string; at: Stamp } & (
  /** XP or a stat point, with what it was for. Negative when it was taken back. */
  | { kind: 'gain'; source: string; reason: string; xp: number; stats: StatChange[] }
  | { kind: 'level'; from: number; to: number }
  | { kind: 'unlock'; unlock: Unlock }
  /** An answer that moved no XP: failed, excused, moved, or done without a reward. */
  | { kind: 'quest'; quest: QuestInstance }
  | { kind: 'penalty'; penalty: Penalty; quest: QuestInstance }
  | { kind: 'money'; transaction: Transaction }
  | { kind: 'change'; entry: AuditEntry }
);
type Gain = Extract<LogEntry, { kind: 'gain' }>;

const isBack = (reason: string) => reason.endsWith('(reversed)');

/** XP and stat events that belong together, in the order they happened. */
function gains(state: State): Gain[] {
  const found = new Map<string, Gain>();
  const gainOf = (source: string, at: Stamp, reason: string): Gain => {
    const first = `gain:${source}:${at}`;
    // Done again in the minute of its undo: two lines, not one with the difference.
    const id = !isBack(reason) && isBack(found.get(first)?.reason ?? '') ? `${first}:again` : first;
    const gain = found.get(id) ?? { kind: 'gain', id, at, source, reason, xp: 0, stats: [] };
    found.set(id, gain);
    return gain;
  };
  for (const event of state.xpEvents) gainOf(event.source, event.at, event.reason).xp += event.amount;

  const totals = new Map<Stat, { xp: number; points: number }>();
  for (const event of state.statEvents) {
    const total = totals.get(event.stat) ?? { xp: 0, points: 0 };
    totals.set(event.stat, total);
    const from = statValue(total.xp, total.points);
    if (event.kind === 'point') total.points += event.amount;
    else total.xp += event.amount;
    const to = statValue(total.xp, total.points);
    if (from === to) continue;
    const { stats } = gainOf(event.source, event.at, event.reason);
    const earlier = stats.find(({ stat }) => stat === event.stat);
    if (earlier) earlier.to += to - from; // another source can have changed it in between
    else stats.push({ stat: event.stat, from, to });
  }
  return [...found.values()]
    .map((gain) => ({ ...gain, stats: gain.stats.filter(({ from, to }) => from !== to) }))
    .filter((gain) => gain.xp !== 0 || gain.stats.length > 0);
}

/** Compared once per moment, so a reward that is paid and taken back at once shows nothing. */
function levels(state: State): LogEntry[] {
  const list: LogEntry[] = [];
  let total = 0;
  let level = 1;
  state.xpEvents.forEach((event, index) => {
    total += event.amount;
    if (state.xpEvents[index + 1]?.at === event.at) return;
    const now = levelProgress(total).level;
    if (now !== level) list.push({ kind: 'level', id: `level:${index}`, at: event.at, from: level, to: now });
    level = now;
  });
  return list;
}

/** Everything that happened, newest first. */
export function timeline(state: State): LogEntry[] {
  const paid = gains(state);
  // By its reason, because a lapse costs XP and its undo gives it back.
  const told = new Set(paid.map(({ source, at, reason }) => `${source}:${at}:${isBack(reason)}`));

  const answers = state.instances.flatMap((quest): LogEntry[] => {
    const { id, resolvedAt: at, status, statusReason } = quest;
    if (at === null || status === 'PENDING' || statusReason === NOT_NEEDED || told.has(`quest:${id}:${at}:false`)) return [];
    return [{ kind: 'quest', id: `quest:${id}`, at, quest }];
  });
  const quests = new Map(state.instances.map((quest) => [quest.id, quest]));
  const penalties = state.penalties.flatMap((penalty): LogEntry[] => {
    const quest = quests.get(penalty.instanceId);
    // An undo or a correction voids a penalty, and has its own line.
    if (penalty.status === 'voided' || !quest?.resolvedAt) return [];
    return [{ kind: 'penalty', id: penalty.id, at: quest.resolvedAt, penalty, quest }];
  });
  const changes = state.auditLog
    // The XP that was taken back already tells it.
    .filter(({ entity, entityId, action, at }) => !(['undo', 'void'].includes(action) && told.has(`${entity}:${entityId}:${at}:true`)))
    .map((entry): LogEntry => ({ kind: 'change', id: entry.id, at: entry.at, entry }));

  return [
    ...answers,
    ...penalties,
    ...state.transactions.map((transaction): LogEntry => ({ kind: 'money', id: `money:${transaction.id}`, at: transaction.createdAt, transaction })),
    ...changes,
    ...paid,
    ...levels(state),
    ...state.unlocks.map((unlock): LogEntry => ({ kind: 'unlock', id: `unlock:${unlock.id}`, at: unlock.at, unlock })),
  ]
    .sort((a, b) => a.at.localeCompare(b.at))
    .reverse();
}
