import { describe, expect, it } from 'vitest';

import { occurrence, questXp, createInstance } from '../engine/quests';
import type { QuestTemplate, Rule } from '../engine/types';
import { ACHIEVEMENTS } from './achievements';
import { DEFAULT_SETTINGS } from './rules';
import { BUDGET_CATEGORIES, QUEST_TEMPLATES, RECORD_TYPES, STREAK_HABITS, WALLETS } from './seed';

const byId = new Map(QUEST_TEMPLATES.map((quest) => [quest.id, quest]));
/** The list as it is before German classes start, and after. */
const duringDuolingo = QUEST_TEMPLATES;
const duringClasses = QUEST_TEMPLATES.filter((q) => q.id !== 'D21').map((q) => ({ ...q, status: 'active' as const }));
const daily = (quests: QuestTemplate[], date: string) =>
  quests.filter((quest) => quest.category === 'daily' && occurrence(quest, date));

describe('seed quests (plan §8)', () => {
  it('uses each id once', () => expect(byId.size).toBe(QUEST_TEMPLATES.length));

  it.each([
    ['Monday', '2027-01-04', 21, 21],
    ['Tuesday, a marinating night', '2027-01-05', 21, 21],
    ['Saturday, a marinating night', '2027-01-09', 17, 17],
    ['Sunday', '2027-01-10', 12, 11],
  ])('%s has the mandatory quests the guide promises', (_, date, before, after) => {
    const mandatory = (quests: QuestTemplate[]) => daily(quests, date).filter((quest) => quest.mandatory).length;
    expect([mandatory(duringDuolingo), mandatory(duringClasses)]).toEqual([before, after]);
  });

  it('is worth about 2,600 XP a week, which the level curve assumes', () => {
    const week = ['04', '05', '06', '07', '08', '09', '10'].map((day) => `2027-01-${day}`);
    const oneMedium = { easy: 0, medium: 1, hard: 0 };
    const weekXp = (quests: QuestTemplate[]) => {
      const days = week.flatMap((date) => daily(quests, date).map((quest) => ({ quest, date })));
      const weekly = quests.filter((quest) => quest.category === 'weekly').map((quest) => ({ quest, date: week[0] }));
      return [...days, ...weekly].reduce((sum, { quest, date }) => {
        const instance = createInstance(quest, occurrence(quest, date)!, DEFAULT_SETTINGS);
        return sum + questXp({ ...instance, tierCounts: quest.xpTiers && oneMedium });
      }, 0);
    };
    const clearsAndTodos = 7 * 20 + 21 * 10;
    expect(weekXp(duringDuolingo) + clearsAndTodos).toBe(2480);
    expect(weekXp(duringClasses) + clearsAndTodos).toBe(2685);
  });

  it('charges ₹100 only where the plan says so', () => {
    const paid = QUEST_TEMPLATES.filter((quest) => quest.penaltyPaise > 0);
    expect(paid.map((quest) => quest.id).sort()).toEqual(['D01', 'D16', 'D17', 'W01', 'W02', 'W03', 'W04', 'W05']);
    expect(new Set(paid.map((quest) => quest.penaltyPaise))).toEqual(new Set([10_000]));
  });

  it('keeps German Practice off until the course starts', () => {
    expect(byId.get('D17')?.status).toBe('paused');
    expect(byId.get('G01')).toMatchObject({ activates: ['D17'], retires: ['D21'], dueDate: '2027-03-31' });
  });

  it('only refers to things that exist', () => {
    const questIds = (rule: Rule | null): string[] => {
      if (!rule) return [];
      if (rule.kind === 'all_of') return rule.rules.flatMap(questIds);
      if ('templateIds' in rule) return rule.templateIds;
      return 'templateId' in rule ? [rule.templateId] : [];
    };
    const referenced = [
      ...QUEST_TEMPLATES.flatMap((quest) => [...questIds(quest.rule), ...quest.activates, ...quest.retires]),
      ...STREAK_HABITS.flatMap((habit) => habit.templateIds),
    ];
    expect(referenced.filter((id) => !byId.has(id))).toEqual([]);

    const achievements = new Set(ACHIEVEMENTS.map(({ id }) => id));
    expect(QUEST_TEMPLATES.flatMap((quest) => quest.achievement ?? []).filter((id) => !achievements.has(id))).toEqual([]);
    const granted = new Set(QUEST_TEMPLATES.flatMap((quest) => quest.achievement ?? []));
    const elsewhere = (id: string) => id.endsWith('_RANK') || ['ASCENDANT', 'CLEAN_MONTH'].includes(id);
    const byMilestone = ACHIEVEMENTS.filter(({ id, target }) => !target && !elsewhere(id)).map(({ id }) => id);
    expect(byMilestone.length).toBeGreaterThan(5);
    expect(byMilestone.filter((id) => !granted.has(id))).toEqual([]);

    const wallets = new Set([null, ...WALLETS.map(({ id }) => id)]);
    const categories = new Set([null, ...BUDGET_CATEGORIES.map(({ id }) => id)]);
    for (const { id, moneyAction } of QUEST_TEMPLATES) {
      if (!moneyAction) continue;
      expect(wallets.has(moneyAction.fromWalletId) && wallets.has(moneyAction.toWalletId), id).toBe(true);
      expect(categories.has(moneyAction.categoryKey), id).toBe(true);
    }
    expect(RECORD_TYPES.length).toBe(10);
  });
});
