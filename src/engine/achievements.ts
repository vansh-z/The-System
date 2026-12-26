/** Achievements, Wealth titles and ranks: checks history and unlocks what is newly earned (plan §6.3, §9.2). */
import { ACHIEVEMENTS } from '../config/achievements';
import { SYSTEM_STREAK_PCT, WEALTH_LADDER } from '../config/rules';
import { peakWealth } from './ledger';
import { rankFor, type Trials } from './progression';
import { adherence, clearRun, isClear, systemStreak, type DayResult } from './quests';
import { bestRecord, personalRecords } from './records';
import { rankUnlock, status } from './status';
import type { Tx } from './store';
import { questRun } from './streaks';
import type { Stamp, State } from './types';

export type Facts = {
  onboarded: boolean;
  level: number;
  cha: number;
  questsCompleted: number;
  clears: number;
  bestClearRun: number;
  bestSystemStreak: number;
  records: number;
  bestLiftG: number;
  bestSwimM: number;
  peakWealth: number;
  cleanMonths: number;
  milestones: Set<string>;
  skills: Set<string>;
  /** Times a quest was completed. */
  completed: (templateId: string) => number;
  /** Longest run of a quest without a miss. */
  bestRun: (templateId: string) => number;
};

export function facts(state: State, days: DayResult[]): Facts {
  const { level, stats } = status(state);
  const done = state.instances.filter((quest) => quest.status === 'COMPLETED');
  const counts = new Map<string, number>();
  for (const quest of done) counts.set(quest.templateId, (counts.get(quest.templateId) ?? 0) + 1);
  const best = (measure: string) =>
    Math.max(
      0,
      ...state.recordTypes
        .filter((type) => type.measure === measure)
        .map((type) => bestRecord(type, state.recordEntries) ?? 0),
    );
  return {
    onboarded: state.settings.onboardedAt !== null,
    level,
    cha: stats.CHA,
    questsCompleted: done.length,
    clears: days.filter(isClear).length,
    bestClearRun: clearRun(days).best,
    bestSystemStreak: systemStreak(days).best,
    records: personalRecords(state.recordTypes, state.recordEntries).length,
    bestLiftG: best('e1rm'),
    bestSwimM: best('distance'),
    peakWealth: peakWealth(state),
    cleanMonths: done.filter(
      (quest) =>
        quest.templateId === 'M13' &&
        (adherence(days, quest.periodStart, quest.periodEnd) ?? 0) >= SYSTEM_STREAK_PCT,
    ).length,
    milestones: new Set(done.flatMap((quest) => quest.achievement ?? [])),
    skills: new Set(done.flatMap((quest) => quest.skill ?? [])),
    completed: (templateId) => counts.get(templateId) ?? 0,
    bestRun: (templateId) => questRun([templateId], state.instances).best,
  };
}

function trials(f: Facts): Trials {
  return {
    D: f.bestSystemStreak >= 14,
    C: f.bestRun('D01') >= 21 && f.records >= 5,
    B: f.peakWealth >= 10_000_000 && f.skills.has('german_a1'),
    A: f.bestRun('W08') >= 12 && f.milestones.has('AUTHOR'),
    S: f.peakWealth >= 20_000_000 && (f.skills.has('german_b1') || f.milestones.has('APPLICANT')),
  };
}

export function unlockEarned(tx: Tx, days: DayResult[], at: Stamp): void {
  const f = facts(tx.state, days);
  const earned = [
    ...f.milestones,
    ...ACHIEVEMENTS.filter(({ id, when }) => !tx.get('unlocks', id) && when?.(f)).map(({ id }) => id),
    ...WEALTH_LADDER.filter((step) => f.peakWealth >= step.paise).map((step) => `WEALTH_${step.paise / 100}`),
    ...Array.from({ length: f.cleanMonths }, (_, i) => `CLEAN_MONTH#${i + 1}`),
    rankUnlock(rankFor(f.level, trials(f))),
  ];
  for (const id of earned) tx.insert('unlocks', { id, at });
}
