/** The STATUS window: everything here is derived from history, never stored. */
import { titleOf } from '../config/achievements';
import { ATTRIBUTE_XP_PER_POINT, DEFAULT_SETTINGS, JOB_CHANGE } from '../config/rules';
import { wealth } from './ledger';
import { RANKS, levelProgress, type Rank } from './progression';
import type { Stat, State } from './types';

export type Status = {
  totalXp: number;
  level: number;
  xpInLevel: number;
  xpForNext: number;
  stats: Record<Stat, number>;
  /** XP collected towards the next point of each stat. */
  statXp: Record<Stat, number>;
  wealthPaise: number;
  rank: Rank;
  job: string | null;
  title: string;
};

export const rankUnlock = (rank: Rank) => `${rank}_RANK`;

/** Points count as the XP they are worth, so a lapse can take one back. A stat never shows less than 1. */
const statSum = (attributeXp: number, points: number) => Math.max(0, attributeXp + points * ATTRIBUTE_XP_PER_POINT);
export const statValue = (attributeXp: number, points: number) => 1 + Math.floor(statSum(attributeXp, points) / ATTRIBUTE_XP_PER_POINT);

function statTotals(state: State, stat: Stat): { value: number; xp: number } {
  let attributeXp = 0;
  let points = 0;
  for (const event of state.statEvents) {
    if (event.stat !== stat) continue;
    if (event.kind === 'point') points += event.amount;
    else attributeXp += event.amount;
  }
  return {
    value: statValue(attributeXp, points),
    xp: statSum(attributeXp, points) % ATTRIBUTE_XP_PER_POINT,
  };
}

export function status(state: State): Status {
  const totalXp = state.xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const unlocked = new Set(state.unlocks.map((unlock) => unlock.id));
  const [hp, int, cha, str, det] = (['HP', 'INT', 'CHA', 'STR', 'DET'] as const).map((stat) => statTotals(state, stat));
  return {
    totalXp,
    ...levelProgress(totalXp),
    stats: {
      HP: hp.value,
      INT: int.value,
      CHA: cha.value,
      STR: str.value,
      DET: det.value,
    },
    statXp: { HP: hp.xp, INT: int.xp, CHA: cha.xp, STR: str.xp, DET: det.xp },
    wealthPaise: wealth(state),
    // Ranks are stored as unlocks, so a rank once reached never drops.
    rank: RANKS.findLast((rank) => unlocked.has(rankUnlock(rank))) ?? 'E',
    job: unlocked.has('ASCENDANT') ? JOB_CHANGE.job : null,
    title: titleOf(state.settings.equippedTitle) ?? titleOf(DEFAULT_SETTINGS.equippedTitle)!,
  };
}
