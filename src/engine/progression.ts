/** Level curve and ranks (plan §6.2, §6.3). */
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export type Rank = (typeof RANKS)[number];
export type Trials = Record<Exclude<Rank, 'E'>, boolean>;

export const RANK_LEVEL: Record<Rank, number> = { E: 1, D: 10, C: 20, B: 30, A: 45, S: 60 };

/** XP from `level` to the next: a 1.5× jump after level 1 that eases into slow, steady growth. */
export const xpToNext = (level: number) => Math.round((3600 + 10 * level - 1800 / level) / 10) * 10;

export function levelProgress(totalXp: number): { level: number; xpInLevel: number; xpForNext: number } {
  let level = 1;
  let left = Math.max(0, totalXp); // lapses can cost more than there is
  while (left >= xpToNext(level)) left -= xpToNext(level++);
  return { level, xpInLevel: left, xpForNext: xpToNext(level) };
}

/** The highest rank whose own level and trial are both met. */
export function rankFor(level: number, trials: Trials): Rank {
  return RANKS.findLast((rank) => level >= RANK_LEVEL[rank] && (rank === 'E' || trials[rank])) ?? 'E';
}
