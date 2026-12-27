/** The working copy an action runs against. It records every change as an effect for the repo to write. */
import type { Effect, Settings, Stamp, Stat, State, StatXp, TableName, Tables } from './types';

/** A broken rule the UI should explain. `code` is stable; the wording belongs to the UI. */
export class EngineError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'EngineError';
  }
}

export const need = (ok: boolean, code: string): void => {
  if (!ok) throw new EngineError(code);
};

/** Writes effects to an in-memory state. A repeated insert is ignored, like the UNIQUE keys in SQLite. */
export function applyEffects(state: State, effects: Effect[]): State {
  const tx = new Tx(state);
  for (const effect of effects) {
    if (effect.op === 'settings') tx.setSettings(effect.patch);
    else if (effect.op === 'insert') tx.insert(effect.table, effect.row);
    else tx.update(effect.table, effect.id, effect.patch);
  }
  return tx.state;
}

export type Reward = { xp?: number; attrs?: StatXp; point?: Stat | null };
type Channel = 'xp' | `attr:${Stat}` | `point:${Stat}`;
type Paid = Map<Channel, { net: number; events: number; at: Stamp }>;

export class Tx {
  readonly effects: Effect[] = [];
  readonly state: State;
  /**
   * Set by `startUndo` when a quest is reopened, a record voided or a payment reversed: only then may rewards be
   * taken back. Holds the quests completed by their rule that were still met at that moment, so the undo is what ends them.
   */
  undoing: Set<string> | null = null;
  /** Days with a reopened daily quest. Only their Daily Quest clear may be taken back. */
  readonly reopened = new Set<string>();
  /** Templates of the quests an undo reopened. Only the streaks they belong to may lose a milestone. */
  readonly reopenedTemplates = new Set<string>();
  /** The record type of a voided entry. Only its STR may be taken back. */
  voidedType: string | null = null;
  private readonly rows = new Map<TableName, Map<string, number>>();
  /** What each source has paid out so far, per channel. */
  private readonly paid = new Map<string, Paid>();

  constructor(state: State) {
    const copy = { ...state };
    for (const table of Object.keys(state) as (keyof State)[]) {
      if (table === 'settings') continue;
      Object.assign(copy, { [table]: [...state[table]] });
      this.rows.set(table, new Map(state[table].map((row, index) => [row.id, index])));
    }
    this.state = copy;
    for (const e of state.xpEvents) this.countPaid(e.source, 'xp', e.amount, e.at);
    for (const e of state.statEvents) {
      this.countPaid(e.source, e.kind === 'point' ? `point:${e.stat}` : `attr:${e.stat}`, e.amount, e.at);
    }
  }

  get<T extends TableName>(table: T, id: string): Tables[T] | undefined {
    const index = this.rows.get(table)!.get(id);
    return index === undefined ? undefined : (this.state[table] as Tables[T][])[index];
  }

  /** Returns false, and changes nothing, when the id already exists. */
  insert<T extends TableName>(table: T, row: Tables[T]): boolean {
    const index = this.rows.get(table)!;
    if (index.has(row.id)) return false;
    index.set(row.id, this.state[table].length);
    (this.state[table] as Tables[T][]).push(row);
    this.effects.push({ op: 'insert', table, row } as Effect);
    return true;
  }

  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): void {
    const index = this.rows.get(table)!.get(id);
    if (index === undefined) throw new EngineError('not_found');
    const rows = this.state[table] as Tables[T][];
    rows[index] = { ...rows[index], ...patch };
    this.effects.push({ op: 'update', table, id, patch } as Effect);
  }

  setSettings(patch: Partial<Settings>): void {
    this.state.settings = { ...this.state.settings, ...patch };
    this.effects.push({ op: 'settings', patch });
  }

  audit(at: Stamp, entity: string, entityId: string, action: string, reason: string | null): void {
    this.insert('auditLog', { id: `audit:${this.state.auditLog.length}`, at, entity, entityId, action, reason });
  }

  /**
   * Makes `source` worth exactly `reward`, by appending the difference. Calling it again changes nothing,
   * and an empty reward takes back what was paid. Event ids are sequential per source, so two racing
   * writes produce the same id and the database keeps only one.
   */
  setReward(source: string, reward: Reward, at: Stamp, reason: string): boolean {
    const want = new Map<Channel, number>();
    if (reward.xp) want.set('xp', reward.xp);
    for (const [stat, amount] of Object.entries(reward.attrs ?? {})) if (amount) want.set(`attr:${stat as Stat}`, amount);
    if (reward.point) want.set(`point:${reward.point}`, 1);

    let changed = false;
    for (const channel of new Set([...want.keys(), ...(this.paid.get(source)?.keys() ?? [])])) {
      const { net, events } = this.paid.get(source)?.get(channel) ?? { net: 0, events: 0 };
      const amount = (want.get(channel) ?? 0) - net;
      if (amount === 0) continue;
      changed = true;
      const event = { id: `${channel}:${source}:${events}`, at, amount, source, reason };
      const [kind, stat] = channel.split(':');
      if (kind === 'xp') this.insert('xpEvents', event);
      else this.insert('statEvents', { ...event, stat: stat as Stat, kind: kind === 'point' ? 'point' : 'attr_xp' });
      this.countPaid(source, channel, amount, at);
    }
    return changed;
  }

  /** XP that a source has paid so far, minus what was taken back. */
  paidXp(source: string): number {
    return this.paid.get(source)?.get('xp')?.net ?? 0;
  }

  /**
   * Pays every wanted reward under `prefix`, and takes back the others that `revocable` allows.
   * Limit `revocable` when settings the player can edit decide what is wanted: an edit must not rewrite history.
   */
  syncRewards(
    prefix: string,
    wanted: Map<string, Reward>,
    at: Stamp,
    reason: string,
    revocable: (key: string, paidAt: Stamp) => boolean = () => true,
  ): void {
    for (const [key, reward] of wanted) this.setReward(prefix + key, reward, at, reason);
    for (const [source, channels] of this.paid) {
      const key = source.slice(prefix.length);
      if (!source.startsWith(prefix) || wanted.has(key)) continue;
      const paidAt = [...channels.values()].map((channel) => channel.at).reduce((a, b) => (a > b ? a : b));
      if (revocable(key, paidAt)) this.setReward(source, {}, at, `${reason} (reversed)`);
    }
  }

  private countPaid(source: string, channel: Channel, amount: number, at: Stamp): void {
    const channels: Paid = this.paid.get(source) ?? new Map();
    const { net, events } = channels.get(channel) ?? { net: 0, events: 0 };
    channels.set(channel, { net: net + amount, events: events + 1, at });
    this.paid.set(source, channels);
  }
}
