/** Reads and writes the engine's state. It holds no rules: the engine decides, this file stores. */
import { eq, sql } from 'drizzle-orm';
import type { BaseSQLiteDatabase, SQLiteTable, SQLiteColumn } from 'drizzle-orm/sqlite-core';

import { newGame } from '../engine/onboarding';
import type { Effect, Settings, State, TableName } from '../engine/types';
import { settings, tables } from './schema';

/** expo-sqlite on the phone, better-sqlite3 in tests. Open both with `casing: 'snake_case'`. */
export type Database = BaseSQLiteDatabase<'sync', unknown>;

const tableFor = (name: TableName) => tables[name] as SQLiteTable & { id: SQLiteColumn };

export function loadState(db: Database): State {
  const state = newGame();
  const saved = Object.fromEntries(db.select().from(settings).all().map((row) => [row.key, row.value]));
  state.settings = { ...state.settings, ...(saved as Partial<Settings>) };
  for (const name of Object.keys(tables) as TableName[]) {
    // Insertion order matters for events on the same day.
    Object.assign(state, { [name]: db.select().from(tableFor(name)).orderBy(sql`rowid`).all() });
  }
  return state;
}

/** Stores one action in one transaction. A repeated insert is ignored, so a reward can't be paid twice. */
export function writeEffects(db: Database, effects: Effect[]): void {
  db.transaction((tx) => {
    for (const effect of effects) {
      if (effect.op === 'settings') {
        for (const [key, value] of Object.entries(effect.patch)) {
          tx.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
        }
      } else if (effect.op === 'insert') {
        tx.insert(tableFor(effect.table)).values(effect.row).onConflictDoNothing().run();
      } else {
        const table = tableFor(effect.table);
        tx.update(table).set(effect.patch).where(eq(table.id, effect.id)).run();
      }
    }
  });
}

const ROWS_PER_INSERT = 100;

/** Replaces everything with an imported backup, in one transaction. */
export function replaceState(db: Database, state: State): void {
  db.transaction((tx) => {
    tx.delete(settings).run();
    const values = Object.entries(state.settings).map(([key, value]) => ({ key, value }));
    tx.insert(settings).values(values).run();
    for (const name of Object.keys(tables) as TableName[]) {
      tx.delete(tableFor(name)).run();
      for (let i = 0; i < state[name].length; i += ROWS_PER_INSERT) {
        tx.insert(tableFor(name)).values(state[name].slice(i, i + ROWS_PER_INSERT)).run();
      }
    }
  });
}
