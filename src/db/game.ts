/** The running game: state in memory, saved on every action. The app has exactly one. */
import { recordImport } from '../engine/actions';
import { dateOf, daysBetween } from '../engine/dates';
import { applyEffects } from '../engine/store';
import { newJourney, trialOver } from '../engine/onboarding';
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
  /**
   * Goes back to the copy from before a phone clock was ahead, if the player entered nothing since: then playing the
   * copy forward gives exactly the current state, so nothing is lost. Returns whether it did.
   */
  rewind: (copy: State) => boolean;
  /** Replaces everything with a checked backup, then catches up. If saving fails, nothing changes. */
  restore: (backup: State) => Notice[];
};

/** Text that is the same for equal states, also after a trip through the database. */
const canonical = (state: State) =>
  JSON.stringify(state, (_, value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );

/**
 * `keep` gets the game as it was before more than a day is replayed, or before the trial is replaced.
 * A phone clock that was ahead does either for good, so the player needs a way back (plan §16).
 */
export function createGame(db: Database, clock: () => Now, keep: (state: State, now: Now) => void = () => {}): Game {
  let state = loadState(db);
  /** The state that `rewind` last refused, so it isn't replayed every minute. */
  let refused: State | null = null;
  const listeners = new Set<() => void>();

  const change = (next: State) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const run: Game['run'] = (action) => {
    const now = clock();
    const over = trialOver(state, now);
    const { lastTickAt } = state.settings;
    if (over || (lastTickAt !== null && daysBetween(dateOf(lastTickAt), now.date) > 1)) keep(state, now);
    // The one reset there is: day 1 replaces the trial with a new game (plan §13).
    if (over) {
      const journey = newJourney(state);
      replaceState(db, journey);
      change(journey);
    }
    const { effects, notices } = action(state, now);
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
    rewind: (copy) => {
      const { lastTickAt } = state.settings;
      if (lastTickAt === null || refused === state) return false;
      const then = { date: dateOf(lastTickAt), time: lastTickAt.slice(11) };
      const base = trialOver(copy, then) ? newJourney(copy) : copy;
      if (canonical(applyEffects(base, tick(base, then).effects)) !== canonical(state)) {
        refused = state;
        return false;
      }
      replaceState(db, copy);
      change(copy);
      return true;
    },
    restore: (backup) => {
      const now = clock();
      const saved = trialOver(backup, now) ? newJourney(backup) : backup;
      // An older backup must not switch the lock off.
      const base = { ...saved, settings: { ...saved.settings, appLock: saved.settings.appLock || state.settings.appLock } };
      const { effects, notices } = recordImport(base, now);
      const next = applyEffects(base, effects);
      replaceState(db, next);
      change(next);
      return notices;
    },
  };
}
