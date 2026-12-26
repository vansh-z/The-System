import { sql } from 'drizzle-orm';

import type { Database } from './repo';

/**
 * Copies the database file before a schema change (plan §16). `target` names the copy after the number of
 * migrations already applied. A fresh install has nothing to copy.
 */
export function copyBeforeMigration(db: Database, available: number, target: (applied: number) => string): void {
  const [log] = db.all<{ n: number }>(sql`select count(*) n from sqlite_master where name = '__drizzle_migrations'`);
  if (log.n === 0) return;
  const [{ n: applied }] = db.all<{ n: number }>(sql`select count(*) n from __drizzle_migrations`);
  if (applied === 0 || applied >= available) return;
  try {
    db.run(sql`vacuum into ${target(applied)}`);
  } catch (error) {
    // A copy from an earlier, interrupted attempt is the good one. Anything else must stop the migration.
    const reason = error instanceof Error ? `${error.message} ${String(error.cause)}` : String(error);
    if (!reason.includes('already exists')) throw error;
  }
}
