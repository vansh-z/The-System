import { describe, expect, it } from 'vitest';

import { levelProgress, rankFor, xpToNext } from './progression';

const totalXpFor = (level: number) => {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
};

describe('level curve (plan §6.2)', () => {
  it.each([
    [1, 1810],
    [2, 2720],
    [3, 3030],
    [5, 3290],
    [99, 4570],
  ])('level %i costs %i XP', (level, xp) => {
    expect(xpToNext(level)).toBe(xp);
  });

  it('makes every level cost more than the one before', () => {
    for (let level = 1; level < 200; level++) expect(xpToNext(level + 1)).toBeGreaterThan(xpToNext(level));
  });

  it.each([
    [0, 1],
    [1809, 1],
    [1810, 2],
    [4529, 2],
    [4530, 3],
    [396_609, 99],
    [396_610, 100],
  ])('%i total XP is level %i', (xp, level) => {
    expect(levelProgress(xp).level).toBe(level);
  });

  it('reports progress inside the level', () => {
    expect(levelProgress(1910)).toEqual({ level: 2, xpInLevel: 100, xpForNext: 2720 });
  });

  it('reaches level 100 in 3 to 4 years at 75% of 2,600 XP a week', () => {
    const years = totalXpFor(100) / (2600 * 0.75) / 52.18;
    expect(years).toBeGreaterThan(3);
    expect(years).toBeLessThan(4);
  });
});

describe('rank (plan §6.3)', () => {
  const trials = { D: false, C: false, B: false, A: false, S: false };

  it('needs the level and the trial', () => {
    expect(rankFor(10, trials)).toBe('E');
    expect(rankFor(9, { ...trials, D: true })).toBe('E');
    expect(rankFor(10, { ...trials, D: true })).toBe('D');
  });

  it('gives the highest rank whose own level and trial are met', () => {
    expect(rankFor(60, { ...trials, C: true })).toBe('C');
    expect(rankFor(60, { ...trials, S: true })).toBe('S');
  });
});
