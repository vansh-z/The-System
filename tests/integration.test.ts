import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import Sqlite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { backupText, isFromAhead, parseBackup } from '../src/db/backup';
import { createGame } from '../src/db/game';
import { copyBeforeMigration } from '../src/db/migrate';
import { loadState, writeEffects } from '../src/db/repo';
import { addTodo, addTransaction, completeQuest, confirmPenalty, failQuest, logRecord, recordFeat, setOptions } from '../src/engine/actions';
import { walletBalance } from '../src/engine/ledger';
import { onboard } from '../src/engine/onboarding';
import { status } from '../src/engine/status';
import type { Now, State } from '../src/engine/types';

const MON = '2027-01-04';
const journal = JSON.parse(readFileSync('src/db/migrations/meta/_journal.json', 'utf8'));
const MIGRATIONS: number = journal.entries.length;
const ANSWERS = { name: 'Player', savingsPaise: 100_000, spendingPaise: 250_000, salaryDay: 1, startupDay: 1 };

let folder: string;
let now: Now;
const open: Sqlite.Database[] = [];

/** Opens the database the way the app does at launch. */
function launch(keep?: (state: State) => void) {
  const file = new Sqlite(join(folder, 'game.db'));
  open.push(file);
  const db = drizzle(file, { casing: 'snake_case' });
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  return { db, file, game: createGame(db, () => now, keep) };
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

it('played as a trial in December, everything starts again on 1 January 2027', () => {
  now = { date: '2026-12-28', time: '05:00' };
  const december = launch().game;
  december.run((s, at) => onboard(s, at, ANSWERS));
  december.run((s, at) => completeQuest(s, at, 'D01:2026-12-28'));
  expect(status(december.getState()).totalXp).toBe(10);

  // The app stays open over midnight, and the first thing that happens is a tap.
  now = { date: '2027-01-01', time: '00:00' };
  expect(() => december.run((s, at) => completeQuest(s, at, 'C01:2026-12-28'))).toThrow('not_found');
  expect(status(december.getState()).totalXp).toBe(0);

  now = { date: '2027-01-01', time: '05:30' };
  const { db, game } = launch();
  expect(game.tick()).toContainEqual({ kind: 'new_day', date: '2027-01-01' });
  expect(status(game.getState())).toMatchObject({ level: 1, totalXp: 0, wealthPaise: 100_000 });
  expect(game.getState().penalties).toEqual([]);
  expect(game.getState().instances.find((q) => q.id === 'D01:2027-01-01')?.status).toBe('PENDING');
  expect(loadState(db)).toEqual(game.getState());

  // From now on nothing resets it again.
  game.run((s, at) => completeQuest(s, at, 'D01:2027-01-01'));
  now = { date: '2027-01-02', time: '05:30' };
  const next = launch().game;
  next.tick();
  expect(status(next.getState()).totalXp).toBe(10);
});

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

describe('a phone clock that was ahead (plan §16)', () => {
  it('keeps a copy of the game before a long gap, and that copy plays on', () => {
    const kept: State[] = [];
    const { game } = launch((state) => kept.push(state));
    game.run((s, at) => onboard(s, at, ANSWERS));
    now = { date: '2027-01-05', time: '09:00' };
    game.tick();
    expect(kept).toEqual([]);

    const before = game.getState();
    now = { date: '2027-02-03', time: '09:00' };
    game.tick();
    now = { date: '2027-01-06', time: '09:00' };
    game.tick();
    expect(kept).toEqual([before]);
    expect(isFromAhead(backupText(kept[0], { date: '2027-02-03', time: '09:00' }), now)).toBe(true);
    // The copy from an old holiday is no way back.
    expect(isFromAhead(backupText(kept[0], { date: '2027-01-05', time: '09:00' }), now)).toBe(false);
    expect(isFromAhead('{"exp', now)).toBe(false);
    expect(game.getState().settings.lastTickAt).toBe('2027-02-03T09:00');

    game.restore(parseBackup(backupText(kept[0], now), now));
    expect(game.getState().settings.lastTickAt).toBe('2027-01-06T09:00');
    expect(game.getState().instances.find((q) => q.id === 'D02:2027-01-06')?.status).toBe('PENDING');
  });

  /** The clock is ahead for ten minutes, and the app is opened again afterwards with the right date. */
  const jump = (from: Now, to: string, meanwhile: (game: ReturnType<typeof launch>['game']) => void = () => {}) => {
    const kept: State[] = [];
    now = from;
    const { game } = launch((state) => kept.push(state));
    game.run((s, at) => onboard(s, at, ANSWERS));
    game.run((s, at) => completeQuest(s, at, `D01:${from.date}`));
    const before = game.getState();
    for (const time of ['09:00', '09:01', '09:10']) {
      now = { date: to, time };
      game.tick();
    }
    meanwhile(game);
    now = { ...from, time: '10:00' };
    const again = launch();
    return { before, kept: kept[0], ...again };
  };

  it.each([
    ['in the real game', { date: '2027-01-05', time: '05:00' }, '2027-02-03'],
    ['in the trial, over the new game', { date: '2026-12-28', time: '05:00' }, '2027-03-15'],
  ])('takes the jump back by itself when nothing was entered since, %s', (_, from, to) => {
    const { before, kept, game, db } = jump(from, to);
    expect(game.rewind(kept)).toBe(true);
    expect(game.getState()).toEqual(before);
    expect(loadState(db)).toEqual(before);
    game.tick();
    expect(game.getState().settings.lastTickAt).toBe(`${from.date}T10:00`);
  });

  it('leaves the choice to the player when something was entered since', () => {
    const { kept, game } = jump({ date: '2027-01-05', time: '05:00' }, '2027-02-03', (played) =>
      played.run((s, at) => completeQuest(s, at, 'D01:2027-02-03')),
    );
    const state = game.getState();
    expect(game.rewind(kept)).toBe(false);
    expect(game.getState()).toBe(state);
  });

  it('keeps the trial before the new game replaces it', () => {
    const kept: State[] = [];
    now = { date: '2026-12-31', time: '09:00' };
    const { game } = launch((state) => kept.push(state));
    game.run((s, at) => onboard(s, at, ANSWERS));
    const trial = game.getState();
    now = { date: '2027-01-01', time: '09:00' };
    game.tick();
    expect(kept).toEqual([trial]);
  });
});

describe('a played day', () => {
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
    copyBeforeMigration(db, MIGRATIONS, target);
    expect(existsSync(target(MIGRATIONS))).toBe(false);

    copyBeforeMigration(db, MIGRATIONS + 1, target);
    copyBeforeMigration(db, MIGRATIONS + 1, target); // a second attempt keeps the first copy
    const copy = new Sqlite(target(MIGRATIONS), { readonly: true });
    open.push(copy);
    expect(copy.prepare('select count(*) n from quest_templates').get()).toEqual({ n: game.getState().templates.length });
  });

  /** The database as an earlier version left it, with only its first migrations. */
  function launchOld(migrations: number) {
    const old = join(folder, 'old');
    mkdirSync(join(old, 'meta'), { recursive: true });
    const entries = journal.entries.slice(0, migrations);
    for (const { tag } of entries) cpSync(`src/db/migrations/${tag}.sql`, join(old, `${tag}.sql`));
    writeFileSync(join(old, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
    const file = new Sqlite(join(folder, 'game.db'));
    open.push(file);
    const db = drizzle(file, { casing: 'snake_case' });
    migrate(db, { migrationsFolder: old });
    return { db, file };
  }

  it('keeps every row of version 0.4.0, and leaves its record types in use', () => {
    const { file } = launchOld(1);
    file.exec(`insert into record_types (id, name, measure, min_step) values ('squat', 'Squat', 'e1rm', 2500)`);

    expect(launch().game.getState().recordTypes).toEqual([
      { id: 'squat', name: 'Squat', measure: 'e1rm', minStep: 2_500, active: true },
    ]);
  });

  it('makes Departure of version 0.5.0 wait for the whole chain, and changes nothing else', () => {
    const { db, file } = launchOld(2);
    // Only so that today's code can fill them.
    file.exec('alter table quest_instances add distance_m integer; alter table quest_instances add stat_xp text');
    const game = createGame(db, () => now);
    game.run((s, at) => onboard(s, at, ANSWERS));
    const before = game.getState();
    for (const [table, key] of [['quest_templates', 'id'], ['quest_instances', 'template_id']]) {
      file.prepare(`update ${table} set rule = ? where ${key} = 'G20'`).run('{"kind":"all_of","rules":[]}');
    }
    file.exec('alter table quest_instances drop column distance_m; alter table quest_instances drop column stat_xp');
    expect(launch().game.getState()).toEqual(before);
  });

  it('has nothing to copy on a fresh install', () => {
    const file = new Sqlite(join(folder, 'empty.db'));
    open.push(file);
    copyBeforeMigration(drizzle(file), 1, () => join(folder, 'never.db'));
    expect(existsSync(join(folder, 'never.db'))).toBe(false);
  });
});

describe('backup (plan §16)', () => {
  const problem = (text: string) => {
    try {
      parseBackup(text, now);
      return null;
    } catch (error) {
      return (error as { code?: string }).code;
    }
  };
  it('restores an identical state on a new phone', () => {
    const old = play().game.getState();
    const text = backupText(old, now);
    folder = mkdtempSync(join(tmpdir(), 'the-system-'));
    const { db, game } = launch();
    game.restore(parseBackup(text, now));

    const { auditLog, ...rest } = game.getState();
    const { auditLog: oldLog, ...oldRest } = old;
    expect(rest).toEqual(oldRest);
    expect(auditLog.slice(0, -1)).toEqual(oldLog);
    expect(auditLog.at(-1)).toMatchObject({ entity: 'backup', action: 'import' });
    expect(status(game.getState())).toEqual(status(old));
    expect(loadState(db)).toEqual(game.getState());
  });

  it('restores a backup from version 0.4.0, which had no archived record types and no sounds', () => {
    const state = play().game.getState();
    const file = JSON.parse(backupText(state, now));
    file.schema = 1;
    delete file.settings.sounds;
    file.tables.recordTypes.forEach((type: { active?: boolean }) => delete type.active);
    expect(parseBackup(JSON.stringify(file), now)).toEqual(state);
  });

  it('restores a backup from version 0.5.0, whose Departure had a fixed list of milestones', () => {
    const state = play().game.getState();
    const file = JSON.parse(backupText(state, now));
    file.schema = 2;
    for (const row of [...file.tables.templates, ...file.tables.instances]) {
      if ((row.templateId ?? row.id) === 'G20') row.rule = { kind: 'all_of', rules: [] };
    }
    expect(parseBackup(JSON.stringify(file), now)).toEqual(state);
  });

  it('restores a backup from version 1.0, which had no distances', () => {
    const state = play().game.getState();
    const file = JSON.parse(backupText(state, now));
    file.schema = 3;
    file.tables.instances.forEach((quest: { distanceM?: null }) => delete quest.distanceM);
    expect(parseBackup(JSON.stringify(file), now)).toEqual(state);
  });

  it('restores a backup from version 1.1, whose feats gave their XP to one stat', () => {
    const state = play().game.getState();
    const file = JSON.parse(backupText(state, now));
    file.schema = 4;
    file.tables.instances.forEach((quest: { statXp?: null }) => delete quest.statXp);
    expect(parseBackup(JSON.stringify(file), now)).toEqual(state);
  });

  it('keeps a lapse and its lost XP through a restart and a backup', () => {
    const { game } = launch();
    game.run((s, at) => onboard(s, at, ANSWERS));
    game.run((s, at) => recordFeat(s, at, { id: 'x', title: 'Ate an ice cream', details: '', rank: 'MINOR', stats: ['DET', 'HP'], reason: 'Sugar.' }));
    const state = launch().game.getState();
    expect(state.instances.find(({ id }) => id === 'FEAT:x')).toMatchObject({ xp: -11, statXp: { DET: -10, HP: -1 } });
    expect(state).toEqual(game.getState());
    expect(parseBackup(backupText(state, now), now)).toEqual(state);
  });

  it('replaces what is there, and catches up from the time of the backup', () => {
    const text = backupText(play().game.getState(), now);
    const { game } = launch();
    now = { date: '2027-01-05', time: '13:00' };
    game.run((s, at) => addTodo(s, at, { id: 'later', title: 'After the backup', date: '2027-01-05', stat: null }));
    game.restore(parseBackup(text, now));
    expect(game.getState().templates.some((t) => t.id === 'later')).toBe(false);
    expect(game.getState().instances.find((q) => q.id === `D03:${MON}`)?.status).toBe('FAILED');
  });

  it('keeps the current data when the import can not be saved', () => {
    const { file, game, db } = play();
    const before = game.getState();
    const next = parseBackup(backupText(before, now), now);
    file.exec(`create trigger broken before insert on unlocks begin select raise(abort, 'disk full'); end`.replace('unlocks', 'achievement_unlocks'));
    expect(() => game.restore(next)).toThrow();
    expect(game.getState()).toEqual(before);
    expect(loadState(db)).toEqual(before);
  });

  it('changes nothing when the import can not be logged', () => {
    const { file, game, db } = play();
    const before = game.getState();
    const next = { ...before, settings: { ...before.settings, playerName: 'Other' } };
    file.exec(`create trigger broken before insert on audit_log when new.action = 'import' begin select raise(abort, 'disk full'); end`);
    expect(() => game.restore(next)).toThrow();
    expect(game.getState()).toEqual(before);
    expect(loadState(db)).toEqual(before);
  });

  it('refuses files that are not a complete backup', () => {
    const good = backupText(play().game.getState(), now);
    /** The same backup with one thing changed. */
    const altered = (change: (file: any) => void) => {
      const file = JSON.parse(good);
      change(file);
      return JSON.stringify(file);
    };
    expect(problem('not json')).toBe('not_a_backup');
    expect(problem('{}')).toBe('not_a_backup');
    expect(problem('null')).toBe('not_a_backup');
    expect(problem(altered((f) => (f.schema += 1)))).toBe('newer_backup');
    expect(problem(altered((f) => delete f.tables.penalties))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.transactions[0].amountPaise = '1000')))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.transactions[0].amountPaise = 0.5)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.instances[0].name = null)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.wallets[0].surprise = 1)))).toBe('damaged_backup');
    expect(problem(altered((f) => f.tables.wallets.push(f.tables.wallets[0])))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.transactions[0].toWalletId = 'gone')))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.templates[0].recurrence = { kind: 'weekly' })))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.onboardedAt = null)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.playerName = { a: 1 })))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.penaltyPerDayPaise = '500')))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.restDays = 7)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.lastTickAt = 5)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.transactions[0].amountPaise = -500)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.transactions[0].amountPaise = 9e15)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.penaltyPerDayPaise = 0.5)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.penaltyPerDayPaise = -1)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.lastTickAt = 'yesterday')))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.settings.lastTickAt = '0001-01-01T00:00')))).toBe('damaged_backup');
    expect(problem(altered((f) => f.tables.penalties.push({ ...f.tables.penalties[0], id: 'twice' })))).toBe('damaged_backup');
    // Each of these used to pass, and then crashed or froze the app at every start.
    expect(problem(altered((f) => (f.settings.playerName = ' ')))).toBe('damaged_backup');
    expect(problem(altered((f) => Object.assign(f.tables.templates[0], { recurrence: { kind: 'weekly' }, startDate: '2027-01-08' })))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.instances[0].scheduledDate = '9999-12-31')))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.xpEvents[0].at = '')))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.penalties[0].amountPaise = 9e15)))).toBe('damaged_backup');
    expect(problem(altered((f) => (f.tables.instances[0].timeStart = '25:00')))).toBe('damaged_backup');
    expect(problem(altered(() => {}))).toBeNull();
  });

  it('keeps the app lock on when the backup was made without it', () => {
    const { game } = play();
    const backup = parseBackup(backupText(game.getState(), now), now);
    game.run((s, at) => setOptions(s, at, { appLock: true }));
    game.restore(backup);
    expect(game.getState().settings.appLock).toBe(true);
  });
});
