import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import Sqlite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createGame } from '../src/db/game';
import { copyBeforeMigration } from '../src/db/migrate';
import { loadState, writeEffects } from '../src/db/repo';
import { addTodo, addTransaction, completeQuest, confirmPenalty, failQuest, logRecord } from '../src/engine/actions';
import { walletBalance } from '../src/engine/ledger';
import { onboard } from '../src/engine/onboarding';
import { status } from '../src/engine/status';
import type { Now } from '../src/engine/types';

const MON = '2027-01-04';
const ANSWERS = { name: 'Player', savingsPaise: 100_000, spendingPaise: 250_000, salaryDay: 1, startupDay: 1 };

let folder: string;
let now: Now;
const open: Sqlite.Database[] = [];

/** Opens the database the way the app does at launch. */
function launch() {
  const file = new Sqlite(join(folder, 'game.db'));
  open.push(file);
  const db = drizzle(file, { casing: 'snake_case' });
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  return { db, file, game: createGame(db, () => now) };
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'the-system-'));
  now = { date: MON, time: '05:00' };
});
afterEach(() => {
  open.splice(0).forEach((file) => file.close());
  rmSync(folder, { recursive: true });
});

describe('first launch', () => {
  it('shows Level 1, Wealth ₹1,000, Spending ₹2,500 and today’s quests', () => {
    const { game } = launch();
    expect(game.getState().settings.onboardedAt).toBeNull();
    game.run((s, at) => onboard(s, at, ANSWERS));
    expect(status(game.getState())).toMatchObject({ level: 1, wealthPaise: 100_000 });
    expect(walletBalance(game.getState(), 'spending')).toBe(250_000);
    expect(game.getState().instances.filter((q) => q.scheduledDate === MON && q.category === 'daily').length).toBe(22);
  });

  it('writes nothing before onboarding', () => {
    const { game, file } = launch();
    game.tick();
    expect(file.prepare('select count(*) n from settings').get()).toEqual({ n: 0 });
  });
});

it('installed in December, the journey starts on 1 January 2027 after a relaunch', () => {
  now = { date: '2026-12-26', time: '20:00' };
  const december = launch().game;
  december.run((s, at) => onboard(s, at, ANSWERS));
  expect(december.getState().instances).toEqual([]);

  now = { date: '2027-01-01', time: '05:30' };
  const { db, game } = launch();
  expect(game.tick()).toContainEqual({ kind: 'new_day', date: '2027-01-01' });
  expect(status(game.getState())).toMatchObject({ level: 1, totalXp: 0, wealthPaise: 100_000 });
  expect(game.getState().penalties).toEqual([]);
  expect(game.getState().instances.find((q) => q.id === 'D01:2027-01-01')?.status).toBe('PENDING');
  expect(loadState(db)).toEqual(game.getState());
});

describe('a played day', () => {
  function play() {
    const app = launch();
    const { game } = app;
    game.run((s, at) => onboard(s, at, ANSWERS));
    now = { date: MON, time: '21:00' };
    game.run((s, at) => completeQuest(s, at, `D01:${MON}`));
    game.run((s, at) => completeQuest(s, at, `D02:${MON}`, { note: 'graphs', tiers: { easy: 1, medium: 1, hard: 0 } }));
    game.run((s, at) => failQuest(s, at, `D16:${MON}`));
    game.run((s, at) => confirmPenalty(s, at, `penalty:D16:${MON}`));
    game.run((s, at) => addTodo(s, at, { id: 'todo-1', title: 'Buy eggs', date: '2027-01-05', stat: null }));
    game.run((s, at) => logRecord(s, at, { id: 'rec-1', recordTypeId: 'deadlift', weightG: 100_000, reps: 5 }));
    game.run((s, at) =>
      addTransaction(s, at, { id: 'e-1', type: 'expense', amountPaise: 12_050, fromWalletId: 'spending', toWalletId: null, categoryKey: 'diet' }),
    );
    return app;
  }

  it('reads back exactly as it was in memory', () => {
    const { db, game } = play();
    expect(loadState(db)).toEqual(game.getState());
  });

  it('survives a relaunch with no duplicates', () => {
    const before = play().game.getState();
    const { game } = launch();
    expect(game.getState()).toEqual(before);
    game.tick();
    expect(game.getState()).toEqual(before);
  });

  it('catches up after 3 days away, and stores the result', () => {
    play();
    now = { date: '2027-01-07', time: '13:00' };
    const { db, game } = launch();
    game.tick();
    const { instances, penalties } = game.getState();
    expect(instances.find((q) => q.id === 'D01:2027-01-06')?.status).toBe('FAILED');
    expect(penalties.filter((p) => p.amountPaise > 0).map((p) => p.incurredOn)).toEqual([MON, '2027-01-05', '2027-01-06']);
    expect(loadState(db)).toEqual(game.getState());
  });
});

describe('writes', () => {
  it('keeps one event when the same reward is written twice', () => {
    const { db, file } = launch();
    const effect = {
      op: 'insert',
      table: 'xpEvents',
      row: { id: 'xp:quest:1:0', at: `${MON}T09:00`, amount: 10, source: 'quest:1', reason: 'test' },
    } as const;
    writeEffects(db, [effect]);
    writeEffects(db, [effect]);
    expect(file.prepare('select count(*) n from xp_events').get()).toEqual({ n: 1 });
  });

  it('saves all of an action or none of it', () => {
    const { db, file, game } = launch();
    file.exec(`create trigger broken before insert on transactions begin select raise(abort, 'disk full'); end`);
    expect(() => game.run((s, at) => onboard(s, at, ANSWERS))).toThrow();
    expect(game.getState().settings.onboardedAt).toBeNull();
    expect(loadState(db).templates).toEqual([]);
  });

  it('tells subscribers after a change, and stays quiet when nothing changed', () => {
    const { game } = launch();
    let calls = 0;
    const stop = game.subscribe(() => calls++);
    game.run((s, at) => onboard(s, at, ANSWERS));
    expect(calls).toBe(1);
    game.tick();
    expect(calls).toBe(1);
    stop();
  });
});

describe('copy before a migration (plan §16)', () => {
  it('copies an existing database only when a migration is waiting', () => {
    const { db, game } = launch();
    game.run((s, at) => onboard(s, at, ANSWERS));
    const target = (applied: number) => join(folder, `copy-${applied}.db`);
    copyBeforeMigration(db, 1, target);
    expect(existsSync(target(1))).toBe(false);

    copyBeforeMigration(db, 2, target);
    copyBeforeMigration(db, 2, target); // a second attempt keeps the first copy
    const copy = new Sqlite(target(1), { readonly: true });
    open.push(copy);
    expect(copy.prepare('select count(*) n from quest_templates').get()).toEqual({ n: game.getState().templates.length });
  });

  it('has nothing to copy on a fresh install', () => {
    const file = new Sqlite(join(folder, 'empty.db'));
    open.push(file);
    copyBeforeMigration(drizzle(file), 1, () => join(folder, 'never.db'));
    expect(existsSync(join(folder, 'never.db'))).toBe(false);
  });
});
