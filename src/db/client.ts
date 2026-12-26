import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';

import { localTime } from '../lib/clock';
import { keepBeforeGap } from '../lib/files';
import { backupText } from './backup';
import { createGame, type Game } from './game';
import { copyBeforeMigration } from './migrate';
import migrations from './migrations/migrations';

/** Opens the database on the phone and updates its tables. The caller ticks, so it can show what happened meanwhile. */
export async function openGame(): Promise<Game> {
  const file = openDatabaseSync('the-system.db');
  file.execSync('PRAGMA journal_mode = WAL');
  const db = drizzle(file, { casing: 'snake_case' });
  copyBeforeMigration(db, migrations.journal.entries.length, (applied) =>
    file.databasePath.replace(/\.db$/, `-before-${applied + 1}.db`),
  );
  await migrate(db, migrations);
  return createGame(
    db,
    () => localTime(new Date()),
    (state, now) => {
      try {
        keepBeforeGap(backupText(state, now));
      } catch {
        // Only a safety copy: without it the game must still open.
      }
    },
  );
}
