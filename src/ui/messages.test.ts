import { describe, expect, it } from 'vitest';

import { ACHIEVEMENTS } from '../config/achievements';
import type { Reminder } from '../engine/reminders';
import { EngineError } from '../engine/store';
import { bannerText, featReward, problemText, reminderText } from './messages';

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

  it('names a record and a streak, and leaves the stat to its own line', () => {
    expect(bannerText({ kind: 'record', name: 'Deadlift', measure: 'e1rm', value: 102_500 })).toBe(
      '[NOTIFICATION] New record: Deadlift 102.5 kg.',
    );
    expect(bannerText({ kind: 'streak', name: 'Wake at 06:00', days: 7 })).toBe('[NOTIFICATION] Wake at 06:00: 7 days.');
    expect(bannerText({ kind: 'stat_up', stat: 'STR', from: 1, to: 2 })).toBe('[NOTIFICATION] STR 1 → 2');
    expect(bannerText({ kind: 'level_down', from: 3, to: 2 })).toBe('[NOTIFICATION] Level 3 → 2');
  });
});

it('says that a feat moves the XP of a stat, not whole points', () => {
  expect(featReward(-11, { DET: -10, HP: -1 })).toBe('−11 XP · DET −10 XP · HP −1 XP');
  expect(featReward(0, {})).toBe('No XP');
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
