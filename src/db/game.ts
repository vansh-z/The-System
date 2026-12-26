/** The running game: state in memory, saved on every action. The app has exactly one. */
import { recordImport } from '../engine/actions';
import { applyEffects } from '../engine/store';
import { tick } from '../engine/tick';
import type { Notice, Now, Result, State } from '../engine/types';
import { loadState, replaceState, writeEffects, type Database } from './repo';

export type Game = {
  getState: () => State;
  subscribe: (listener: () => void) => () => void;
  /** Runs an engine action, saves it, then updates the screens. If saving fails, nothing changes. */
  run: (action: (state: State, now: Now) => Result) => Notice[];
  /** Catches up with the clock. Does nothing before onboarding. */
  tick: () => Notice[];
  /** Replaces everything with a checked backup, then catches up. If saving fails, nothing changes. */
  restore: (backup: State) => Notice[];
};

export function createGame(db: Database, clock: () => Now): Game {
  let state = loadState(db);
  const listeners = new Set<() => void>();

  const change = (next: State) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const run: Game['run'] = (action) => {
    const { effects, notices } = action(state, clock());
    if (effects.length === 0) return notices;
    writeEffects(db, effects);
    change(applyEffects(state, effects));
    return notices;
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    run,
    tick: () => (state.settings.onboardedAt === null ? [] : run(tick)),
    restore: (backup) => {
      replaceState(db, backup);
      change(backup);
      return run(recordImport);
    },
  };
}
