import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';

import { localTime } from '../lib/clock';
import { createGame, type Game } from './game';
import { copyBeforeMigration } from './migrate';
import migrations from './migrations/migrations';

/** Opens the database on the phone, updates its tables, and catches up with the clock. */
export async function openGame(): Promise<Game> {
  const file = openDatabaseSync('the-system.db');
  file.execSync('PRAGMA journal_mode = WAL');
  const db = drizzle(file, { casing: 'snake_case' });
  copyBeforeMigration(db, migrations.journal.entries.length, (applied) =>
    file.databasePath.replace(/\.db$/, `-before-${applied + 1}.db`),
  );
  await migrate(db, migrations);
  const game = createGame(db, () => localTime(new Date()));
  game.tick();
  return game;
}
