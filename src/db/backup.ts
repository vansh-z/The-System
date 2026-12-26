/** The backup file: the whole state as JSON (plan §16). Reading one checks everything before anything is replaced. */
import { getTableColumns } from 'drizzle-orm';

import { stamp } from '../engine/dates';
import { newGame } from '../engine/onboarding';
import { status } from '../engine/status';
import { EngineError } from '../engine/store';
import { tick } from '../engine/tick';
import type { Now, Settings, State, TableName } from '../engine/types';
import journal from './migrations/meta/_journal.json';
import { tables } from './schema';

const APP = 'the-system';
/** Number of migrations, so a backup from a newer app is recognised. */
const SCHEMA = journal.entries.length;

export function backupText(state: State, now: Now): string {
  const { settings, ...rows } = state;
  return JSON.stringify({ app: APP, schema: SCHEMA, exportedAt: stamp(now), settings, tables: rows });
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** True when the row has exactly the table's columns, each with the right type. */
function fits(name: TableName, row: unknown): boolean {
  if (!isObject(row)) return false;
  const columns = Object.entries(getTableColumns(tables[name]));
  return (
    Object.keys(row).length === columns.length &&
    columns.every(([key, column]) => {
      const value = row[key];
      if (value === null) return !column.notNull;
      if (column.dataType === 'json') return typeof value === 'object';
      if (column.dataType === 'number') return Number.isSafeInteger(value);
      return typeof value === column.dataType;
    })
  );
}

/** Settings missing from the file keep their default, so only the type of each value is checked. */
function settingsFit(saved: Fields, defaults: Settings): boolean {
  const stamps = [saved.onboardedAt, saved.lastTickAt ?? ''];
  return (
    stamps.every((value) => typeof value === 'string') &&
    Object.entries(defaults).every(
      ([key, value]) =>
        value === null ||
        saved[key] === undefined ||
        (Array.isArray(value) ? Array.isArray(saved[key]) : typeof saved[key] === typeof value),
    )
  );
}

/** Rows that point to a missing row would break balances and history. */
function linksHold(state: State): boolean {
  const ids = (name: TableName) => new Set<string | null>([null, ...state[name].map((row) => row.id)]);
  const [wallets, transactions, instances, recordTypes] = [
    ids('wallets'),
    ids('transactions'),
    ids('instances'),
    ids('recordTypes'),
  ];
  return (
    state.transactions.every(
      (t) => wallets.has(t.fromWalletId) && wallets.has(t.toWalletId) && transactions.has(t.reversesId) && instances.has(t.instanceId),
    ) &&
    state.penalties.every((p) => instances.has(p.instanceId) && transactions.has(p.transactionId)) &&
    state.recordEntries.every((r) => recordTypes.has(r.recordTypeId))
  );
}

/** Fills in what a migration added since the file was written. Each migration needs its line here. */
function upgrade(saved: Fields, schema: number): Fields {
  /** Rewrites the rows of one table. A damaged file is left for the checks that follow. */
  const each = (table: TableName, change: (row: Fields) => Fields) => {
    const rows = next[table];
    if (Array.isArray(rows)) next[table] = rows.map((row) => (isObject(row) ? change(row) : row));
  };
  const next = { ...saved };
  if (schema < 2) each('recordTypes', (row) => ({ ...row, active: true }));
  if (schema < 3) {
    const rule = { kind: 'chain_completed' };
    each('templates', (row) => (row.id === 'G20' ? { ...row, rule } : row));
    each('instances', (row) => (row.templateId === 'G20' && row.status === 'PENDING' ? { ...row, rule } : row));
  }
  return next;
}

/** Reads a backup, or throws `not_a_backup`, `newer_backup` or `damaged_backup`. */
export function parseBackup(text: string, now: Now): State {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new EngineError('not_a_backup');
  }
  if (!isObject(file) || file.app !== APP || !Number.isSafeInteger(file.schema)) throw new EngineError('not_a_backup');
  if ((file.schema as number) > SCHEMA) throw new EngineError('newer_backup');

  const damaged = () => new EngineError('damaged_backup');
  const { settings, tables: saved } = file;
  const state = newGame();
  if (!isObject(settings) || !isObject(saved) || !settingsFit(settings, state.settings)) throw damaged();
  state.settings = { ...state.settings, ...settings };
  const current = upgrade(saved, file.schema as number);
  for (const name of Object.keys(tables) as TableName[]) {
    const rows = current[name];
    if (!Array.isArray(rows) || !rows.every((row) => fits(name, row))) throw damaged();
    if (new Set(rows.map((row) => row.id)).size !== rows.length) throw damaged();
    Object.assign(state, { [name]: rows });
  }
  if (!linksHold(state)) throw damaged();
  try {
    // A trial run: a file the engine can't play must not replace one it can.
    status(state);
    tick(state, now);
  } catch {
    throw damaged();
  }
  return state;
}
