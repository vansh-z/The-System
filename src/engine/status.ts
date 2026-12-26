/** The STATUS window: everything here is derived from history, never stored. */
import { ATTRIBUTE_XP_PER_POINT, JOB_CHANGE } from '../config/rules';
import { wealth } from './ledger';
import { RANKS, levelProgress, type Rank } from './progression';
import type { Stat, State } from './types';

export type Status = {
  totalXp: number;
  level: number;
  xpInLevel: number;
  xpForNext: number;
  stats: Record<Stat, number>;
  wealthPaise: number;
  rank: Rank;
  job: string | null;
};

export const rankUnlock = (rank: Rank) => `${rank}_RANK`;

function statValue(state: State, stat: Stat): number {
  let attributeXp = 0;
  let points = 0;
  for (const event of state.statEvents) {
    if (event.stat !== stat) continue;
    if (event.kind === 'point') points += event.amount;
    else attributeXp += event.amount;
  }
  return 1 + Math.floor(attributeXp / ATTRIBUTE_XP_PER_POINT) + points;
}

export function status(state: State): Status {
  const totalXp = state.xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const unlocked = new Set(state.unlocks.map((unlock) => unlock.id));
  return {
    totalXp,
    ...levelProgress(totalXp),
    stats: {
      HP: statValue(state, 'HP'),
      INT: statValue(state, 'INT'),
      CHA: statValue(state, 'CHA'),
      STR: statValue(state, 'STR'),
      DET: statValue(state, 'DET'),
    },
    wealthPaise: wealth(state),
    // Ranks are stored as unlocks, so a rank once reached never drops.
    rank: RANKS.findLast((rank) => unlocked.has(rankUnlock(rank))) ?? 'E',
    job: unlocked.has('ASCENDANT') ? JOB_CHANGE.job : null,
  };
}
