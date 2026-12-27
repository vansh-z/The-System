import { describe, expect, it } from 'vitest';

import { occurrence, partOfDay, questsIn, questsOn, stillOpen } from './quests';
import { instance, template } from './testkit';
import type { Recurrence } from './types';

const on = (recurrence: Recurrence, date: string, over = {}) =>
  occurrence(template('T', { recurrence, category: 'daily', ...over }), date);

describe('occurrence (plan §7.4, §7.5)', () => {
  it('puts a weekly-days quest on its days and locks it at noon the next day', () => {
    const rule: Recurrence = { kind: 'weekly', days: [1, 3] };
    expect(on(rule, '2027-01-05')).toBeNull();
    expect(on(rule, '2027-01-06')).toMatchObject({
      periodKey: '2027-01-06',
      scheduledDate: '2027-01-06',
      lockAt: '2027-01-07T12:00',
    });
  });

  it('repeats every N weeks from the anchor', () => {
    const rule: Recurrence = { kind: 'everyNWeeks', n: 2, anchor: '2027-01-04', day: 7 };
    expect(on(rule, '2027-01-10')).not.toBeNull();
    expect(on(rule, '2027-01-17')).toBeNull();
    expect(on(rule, '2027-01-24')).not.toBeNull();
    expect(on(rule, '2027-01-03')).toBeNull();
  });

  it('repeats every N days, also before the anchor', () => {
    const rule: Recurrence = { kind: 'everyNDays', n: 2, anchor: '2027-01-01' };
    const dates = ['2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02', '2027-01-03', '2027-03-02'];
    expect(dates.filter((date) => on(rule, date))).toEqual(['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-03', '2027-03-02']);
    expect(on(rule, '2027-01-03')).toMatchObject({ periodKey: '2027-01-03', lockAt: '2027-01-04T12:00' });
  });

  it.each([
    [5, '2027-02-05'],
    [31, '2027-02-28'],
    ['last', '2027-02-28'],
    ['lastSunday', '2027-02-28'],
  ] as const)('schedules monthly day %s on %s and locks on the 1st at noon', (day, date) => {
    expect(on({ kind: 'monthly', day }, '2027-02-01')).toMatchObject({
      periodKey: 'month-2027-02',
      scheduledDate: date,
      lockAt: '2027-03-01T12:00',
    });
  });

  it('dates a week quest on Sunday and locks it on Monday at noon', () => {
    expect(on({ kind: 'period', period: 'week' }, '2027-01-06')).toMatchObject({
      periodKey: 'week-2027-01-04',
      periodStart: '2027-01-04',
      scheduledDate: '2027-01-10',
      lockAt: '2027-01-11T12:00',
    });
  });

  it('skips a period that had already begun when the quest started', () => {
    const rule: Recurrence = { kind: 'period', period: 'week' };
    expect(on(rule, '2027-01-06', { startDate: '2027-01-06' })).toBeNull();
    expect(on(rule, '2027-01-11', { startDate: '2027-01-06' })).not.toBeNull();
  });

  it('respects start date, end date and status', () => {
    const rule: Recurrence = { kind: 'weekly', days: [1, 2, 3, 4, 5, 6, 7] };
    const window = { startDate: '2027-01-05', endDate: '2027-01-06' };
    expect(on(rule, '2027-01-04', window)).toBeNull();
    expect(on(rule, '2027-01-05', window)).not.toBeNull();
    expect(on(rule, '2027-01-07', window)).toBeNull();
    expect(on(rule, '2027-01-05', { status: 'paused' })).toBeNull();
  });

  it('locks an urgent quest at its deadline', () => {
    const urgent = { category: 'urgent', deadlineAt: '2027-01-08T17:00' };
    expect(on({ kind: 'once' }, '2027-01-04', urgent)).toMatchObject({
      scheduledDate: '2027-01-08',
      lockAt: '2027-01-08T17:00',
    });
  });

  it('never locks an undated one-off, such as a main milestone', () => {
    expect(on({ kind: 'once' }, '2027-01-04', { category: 'main' })?.lockAt).toBeNull();
  });
});

describe("today's list", () => {
  it('orders by time, with untimed quests last, and leaves out weekly goals and milestones', () => {
    const list = questsOn(
      [
        instance('any', '2027-01-04'),
        instance('late', '2027-01-04', { timeStart: '22:45' }),
        instance('early', '2027-01-04', { timeStart: '06:00', sortOrder: 2 }),
        instance('first', '2027-01-04', { timeStart: '06:00', sortOrder: 1 }),
        instance('rent', '2027-01-04', { category: 'monthly', periodStart: '2027-01-01', periodEnd: '2027-01-31' }),
        instance('week', '2027-01-04', { category: 'weekly' }),
        instance('main', '2027-01-04', { category: 'main' }),
        instance('other', '2027-01-05'),
      ],
      '2027-01-04',
    );
    expect(list.map((quest) => quest.templateId)).toEqual(['first', 'early', 'late', 'any', 'rent']);
  });
});

describe('the quest tabs', () => {
  const NOW = '2027-01-05T09:00';

  it('groups the day into parts', () => {
    expect(['00:00', '11:59', '12:00', '16:59', '17:00', '20:59', '21:00', null].map(partOfDay)).toEqual([
      'Morning', 'Morning', 'Midday', 'Midday', 'Evening', 'Evening', 'Night', 'Anytime',
    ]);
  });

  it('keeps earlier quests on screen while they can still be answered', () => {
    const open = instance('OPEN', '2027-01-04', { status: 'PENDING', lockAt: '2027-01-05T12:00' });
    const justDone = { ...open, id: 'DONE', status: 'COMPLETED', resolvedAt: '2027-01-05T08:00' } as const;
    const doneYesterday = { ...justDone, id: 'OLD', resolvedAt: '2027-01-04T20:00' };
    const failedAtLock = { ...open, id: 'LOCKED', status: 'FAILED', resolvedAt: '2027-01-05T12:00' } as const;
    const today = instance('TODAY', '2027-01-05', { status: 'PENDING' });
    const milestone = { ...open, id: 'MAIN', category: 'main' } as const;
    const all = [open, justDone, doneYesterday, failedAtLock, today, milestone];
    expect(stillOpen(all, NOW).map((quest) => quest.id)).toEqual([open.id, 'DONE']);
  });

  it('lists a category for the current period, plus what is still open from the last one', () => {
    const week = (id: string, periodStart: string, periodEnd: string, status: 'PENDING' | 'FAILED') =>
      instance(id, periodEnd, { category: 'weekly', periodStart, periodEnd, status });
    const all = [
      week('NOW', '2027-01-04', '2027-01-10', 'FAILED'),
      week('LAST_OPEN', '2026-12-28', '2027-01-03', 'PENDING'),
      week('LAST_DONE', '2026-12-28', '2027-01-03', 'FAILED'),
      instance('DAILY', '2027-01-05'),
    ];
    expect(questsIn(all, 'weekly', '2027-01-05').map((quest) => quest.templateId)).toEqual(['NOW', 'LAST_OPEN']);
  });
});
