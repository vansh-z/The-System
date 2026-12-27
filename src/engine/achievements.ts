/** Achievements, titles, ranks, job and skills: what is newly earned, and how far the rest is (plan §6.3, §9.2). */
import { ACHIEVEMENTS, RANK_TRIALS, SKILL_NAMES, type Goal } from '../config/achievements';
import { JOB_CHANGE, SYSTEM_STREAK_PCT } from '../config/rules';
import { peakWealth } from './ledger';
import { RANK_LEVEL, RANKS, rankFor, type Rank, type Trials } from './progression';
import { adherence, clearRun, dayResults, FEAT, isClear, systemStreak, type DayResult } from './quests';
import { bestRecord, paidRecords } from './records';
import { ruleProgress } from './rules';
import { rankUnlock, status } from './status';
import type { Tx } from './store';
import { questRun, type Run } from './streaks';
import type { Stamp, State } from './types';

export type Facts = {
  onboarded: boolean;
  level: number;
  cha: number;
  questsCompleted: number;
  clears: number;
  clearRun: Run;
  systemStreak: Run;
  records: number;
  bestLiftG: number;
  bestSwimM: number;
  peakWealth: number;
  cleanMonths: number;
  milestones: Set<string>;
  skills: Set<string>;
  /** Times a quest was completed. */
  completed: (templateId: string) => number;
  /** The longest distance of a bonus quest, in metres. */
  furthest: (templateId: string) => number;
  /** Times in a row a quest was completed. */
  run: (templateId: string) => Run;
};

export function facts(state: State, days: DayResult[]): Facts {
  const { level, stats } = status(state);
  // A feat that earned nothing, or was a lapse, is no completed quest.
  const done = state.instances.filter((quest) => quest.status === 'COMPLETED' && (quest.templateId !== FEAT || quest.xp > 0));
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
    clearRun: clearRun(days),
    systemStreak: systemStreak(days),
    records: paidRecords(state).size,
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
    furthest: (templateId) => Math.max(0, ...done.filter((quest) => quest.templateId === templateId).map((quest) => quest.distanceM ?? 0)),
    run: (templateId) => questRun([templateId], state.instances),
  };
}

const isReached = ({ goal, value }: Goal, f: Facts) => value(f) >= goal;

export function unlockEarned(tx: Tx, days: DayResult[], at: Stamp): void {
  const f = facts(tx.state, days);
  const trials = Object.fromEntries(
    Object.entries(RANK_TRIALS).map(([rank, parts]) => [rank, parts.every((part) => isReached(part, f))]),
  ) as Trials;
  const earned = [
    ...f.milestones,
    ...ACHIEVEMENTS.filter(({ id, target }) => target && !tx.get('unlocks', id) && isReached(target, f)).map(({ id }) => id),
    ...Array.from({ length: f.cleanMonths }, (_, i) => `CLEAN_MONTH#${i + 1}`),
    // A higher rank includes the ones below, so none of their titles stays out of reach.
    ...RANKS.slice(0, RANKS.indexOf(rankFor(f.level, trials)) + 1).map(rankUnlock),
  ];
  for (const id of earned) tx.insert('unlocks', { id, at });
}

// ── What the Records tab shows ──────────────────────────────────────────────

export type Progress = { value: number; goal: number; money?: true };
const measure = ({ goal, value, money }: Goal, f: Facts): Progress => ({ value: value(f), goal, ...(money && { money }) });

export type AchievementEntry = {
  id: string;
  title: string;
  how: string;
  /** Null when only a milestone, a rank or a Clean Month can unlock it. */
  value: number | null;
  goal: number | null;
  money?: true;
  /** The latest time, for one that repeats. */
  unlockedAt: Stamp | null;
  times: number;
  /** What `equipTitle` needs. */
  wearId: string | null;
};

/** Every achievement with its progress. A hidden one stays secret until it is unlocked. */
export function achievementList(state: State): AchievementEntry[] {
  const f = facts(state, dayResults(state.instances));
  return ACHIEVEMENTS.map(({ id, title, how, hidden, target }) => {
    const unlocks = state.unlocks.filter((unlock) => unlock.id === id || unlock.id.startsWith(`${id}#`));
    const lock = { unlockedAt: unlocks.at(-1)?.at ?? null, times: unlocks.length, wearId: unlocks[0]?.id ?? null };
    if (hidden && unlocks.length === 0) return { id, title: '???', how: 'Hidden quest.', value: null, goal: null, ...lock };
    return { id, title, how, ...(target ? measure(target, f) : { value: null, goal: null }), ...lock };
  });
}

export type RankStep = { rank: Rank; level: number; reached: boolean; parts: (Progress & { label: string })[] };

/** Ranks D to S with the state of each part of their trials. */
export function rankProgress(state: State): RankStep[] {
  const f = facts(state, dayResults(state.instances));
  const current = RANKS.indexOf(status(state).rank);
  return (Object.keys(RANK_TRIALS) as (keyof typeof RANK_TRIALS)[]).map((rank) => ({
    rank,
    level: RANK_LEVEL[rank],
    reached: current >= RANKS.indexOf(rank),
    parts: RANK_TRIALS[rank].map((part) => ({ label: part.label, ...measure(part, f) })),
  }));
}

/** The job, and the clears towards it once the Job Change Quest is there. */
export function jobProgress(state: State): { job: string | null; clears: Progress | null } {
  const quest = state.instances.find(({ templateId, status: now }) => templateId === JOB_CHANGE.quest && now === 'PENDING');
  const [clears] = quest?.rule ? ruleProgress(quest.rule, quest, state) : [];
  return { job: status(state).job, clears: clears ? { value: clears.done, goal: clears.goal } : null };
}

/** Every skill that a milestone teaches. */
export function skillList(state: State): { id: string; name: string; learntAt: Stamp | null }[] {
  const learnt = new Map(state.instances.flatMap((q) => (q.skill && q.status === 'COMPLETED' ? [[q.skill, q.resolvedAt] as const] : [])));
  const skills = new Map(
    state.templates.flatMap(({ skill, name, status: now }) => (skill && (now !== 'archived' || learnt.has(skill)) ? [[skill, name] as const] : [])),
  );
  return [...skills].map(([id, name]) => ({ id, name: SKILL_NAMES[id] ?? name, learntAt: learnt.get(id) ?? null }));
}
