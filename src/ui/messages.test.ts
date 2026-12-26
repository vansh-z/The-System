import { describe, expect, it } from 'vitest';

import { ACHIEVEMENTS } from '../config/achievements';
import type { Reminder } from '../engine/reminders';
import { EngineError } from '../engine/store';
import { bannerText, problemText, reminderText } from './messages';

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

describe('phone notifications', () => {
  const at = '2027-01-04T06:00';
  it.each([
    [{ at, kind: 'arrival' }, '[NOTIFICATION] The Daily Quest has arrived.', '/quests'],
    [{ at, kind: 'start', names: ['Expense Log', 'Hair Oil'] }, 'Expense Log · Hair Oil', '/quests'],
    [{ at, kind: 'evening', open: 1 }, '1 quest pending.', '/quests'],
    [{ at, kind: 'evening', open: 5 }, '5 quests pending.', '/quests'],
    [{ at, kind: 'lights_out', minutes: 30 }, '[WARNING] Lights Out in 30 minutes', '/quests'],
    [{ at, kind: 'money', names: ['Pay Rent'] }, 'Pay Rent', '/quests'],
    [{ at, kind: 'review', open: true, backup: true }, 'Export a backup', '/settings'],
    [{ at, kind: 'review', open: false, backup: true }, 'no backup yet', '/settings'],
    [{ at, kind: 'review', open: true, backup: false }, 'Weekly Review', '/quests'],
    [{ at, kind: 'urgent', questId: 'U1:once', name: 'Course fee', hours: 72 }, 'Course fee: 3 days left', '/quest/U1%3Aonce'],
    [{ at, kind: 'urgent', questId: 'U1:once', name: 'Course fee', hours: 24 }, 'Course fee: 1 day left', '/quest/U1%3Aonce'],
    [{ at, kind: 'urgent', questId: 'U1:once', name: 'Course fee', hours: 3 }, 'Course fee: 3 hours left', '/quest/U1%3Aonce'],
  ] as const)('%o', (reminder, words, url) => {
    const text = reminderText(reminder as Reminder);
    expect(`${text.title} ${text.body}`).toContain(words);
    expect(text.url).toBe(url);
  });
});
