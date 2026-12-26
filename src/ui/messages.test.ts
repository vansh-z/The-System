import { describe, expect, it } from 'vitest';

import { ACHIEVEMENTS } from '../config/achievements';
import { EngineError } from '../engine/store';
import { bannerText, problemText } from './messages';

describe('banner lines', () => {
  it('names every unlock instead of showing its id', () => {
    const ids = [...ACHIEVEMENTS.map(({ id }) => id), 'CLEAN_MONTH#2'];
    for (const id of ids) expect(bannerText({ kind: 'unlock', id }) ?? '').not.toContain(id);
    expect(bannerText({ kind: 'unlock', id: 'E_RANK' })).toBe('[NOTIFICATION] Rank E.');
    expect(bannerText({ kind: 'unlock', id: 'CLEAN_MONTH#2' })).toBe('[NOTIFICATION] Title unlocked: Clean Month.');
  });

  it('leaves windows out of the banner', () => {
    expect(bannerText({ kind: 'level_up', from: 1, to: 2 })).toBeNull();
    expect(bannerText({ kind: 'unlock', id: 'D_RANK' })).toBeNull();
    expect(bannerText({ kind: 'unlock', id: 'ASCENDANT' })).toBeNull();
    expect(bannerText({ kind: 'quest_complete', name: 'Swim', xp: 20 })).toBe('[QUEST COMPLETE] Swim. +20 XP');
  });

  it('says what a STR or DET point was for', () => {
    expect(bannerText({ kind: 'record', name: 'Deadlift', measure: 'e1rm', value: 102_500 })).toBe(
      '[NOTIFICATION] New record: Deadlift 102.5 kg. STR +1',
    );
    expect(bannerText({ kind: 'streak', name: 'Wake at 06:00', days: 7 })).toBe('[NOTIFICATION] Wake at 06:00: 7 days. DET +1');
  });
});

it('explains a refused action, and never shows a raw error', () => {
  expect(problemText(new EngineError('note_required'))).toBe('Write the note first.');
  expect(problemText(new Error('SQLITE_FULL'))).toBe('That did not work. Nothing was changed. Try again.');
});
