/** Achievements, titles, rank trials and skill names (plan §6.3, §9.2, §9.3). */
import type { Facts } from '../engine/achievements';
import type { Rank } from '../engine/progression';
import { towards, type Run } from '../engine/streaks';
import { formatINR } from '../lib/money';
import { SYSTEM_STREAK_PCT, WEALTH_LADDER } from './rules';

/** Something to reach. `value` says how far the player is. */
export type Goal = { goal: number; value: (facts: Facts) => number; /** The numbers are paise. */ money?: true };
export type Achievement = {
  id: string;
  title: string;
  /** What to do for it. */
  how: string;
  hidden?: true;
  /** Without one it is unlocked elsewhere: by the milestone that names it, a rank or a Clean Month. */
  target?: Goal;
};

const reach = (goal: number, value: Goal['value']): Goal => ({ goal, value });
const inARow = (goal: number, run: (facts: Facts) => Run): Goal => ({ goal, value: (f) => towards(run(f), goal) });
const wealth = (goal: number): Goal => ({ goal, value: (f) => f.peakWealth, money: true });

const level = (n: number): Achievement => ({ id: `LEVEL_${n}`, title: `Level ${n}`, how: `Reach level ${n}.`, target: reach(n, (f) => f.level) });
const rank = (name: Rank, how: string): Achievement => ({ id: `${name}_RANK`, title: `${name}-Rank`, how });

/** Sorted by theme, as the Titles list shows them. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'AWAKENED', title: 'The Awakened', how: 'Accept the System.', target: reach(1, (f) => Number(f.onboarded)) },
  { id: 'FIRST_STEP', title: 'First Step', how: 'Complete a quest.', target: reach(1, (f) => f.questsCompleted) },
  { id: 'FIRST_CLEAR', title: 'Daily Clear', how: 'Clear the Daily Quest once.', target: reach(1, (f) => f.clears) },
  { id: 'CLEAN_SWEEP', title: 'Clean Sweep', how: 'Clear the Daily Quest 7 days in a row.', target: inARow(7, (f) => f.clearRun) },
  { id: 'SPARK', title: 'Spark', how: '7 days in a row with 80% of mandatory quests done.', target: inARow(7, (f) => f.systemStreak) },
  { id: 'EMBER', title: 'Ember', how: '30 days in a row with 80% of mandatory quests done.', target: inARow(30, (f) => f.systemStreak) },
  { id: 'WILDFIRE', title: 'Wildfire', how: '100 days in a row with 80% of mandatory quests done.', target: inARow(100, (f) => f.systemStreak) },
  { id: 'ETERNAL_FLAME', title: 'Eternal Flame', how: '365 days in a row with 80% of mandatory quests done.', target: inARow(365, (f) => f.systemStreak) },
  { id: 'EARLY_RISER', title: 'Early Riser', how: 'Wake at 06:00, 30 times in a row.', target: inARow(30, (f) => f.run('D01')) },
  { id: 'SLEEP_GUARDIAN', title: 'Guardian of Sleep', how: 'Sleep before 00:00, 30 days in a row.', target: inARow(30, (f) => f.run('D16')) },
  { id: 'DAWN_WALKER', title: 'Dawn Walker', how: 'Wake at 06:00, 90 times in a row.', hidden: true, target: inARow(90, (f) => f.run('D01')) },
  { id: 'WELL_KEPT', title: 'Well Kept', how: 'Complete a Self-Care Week.', target: reach(1, (f) => f.completed('W13')) },
  { id: 'GLOW_UP', title: 'Glow Up', how: 'Complete a Glow Up week.', target: reach(1, (f) => f.completed('W12')) },
  { id: 'MAGNETIC', title: 'Magnetic', how: 'Complete 12 Glow Up weeks.', hidden: true, target: reach(12, (f) => f.completed('W12')) },
  { id: 'CHARISMATIC', title: 'Charismatic', how: 'Reach CHA 25.', target: reach(25, (f) => f.cha) },
  { id: 'FIRST_RECORD', title: 'First Record', how: 'Set a personal record.', target: reach(1, (f) => f.records) },
  { id: 'RECORD_BREAKER', title: 'Record Breaker', how: 'Set 10 personal records.', target: reach(10, (f) => f.records) },
  { id: 'LIMIT_BREAKER', title: 'Limit Breaker', how: 'Set 50 personal records.', target: reach(50, (f) => f.records) },
  { id: 'HUNDRED_CLUB', title: 'Hundred Club', how: 'Estimated one-rep max of 100 kg in any lift.', hidden: true, target: reach(100_000, (f) => f.bestLiftG) },
  { id: 'IRON_INITIATE', title: 'Iron Initiate', how: '10 gym sessions.', target: reach(10, (f) => f.completed('D09')) },
  { id: 'IRON_BODY', title: 'Iron Body', how: '50 gym sessions.', target: reach(50, (f) => f.completed('D09')) },
  { id: 'IRON_WILL', title: 'Iron Will', how: 'Meet the Gym Minimum 12 weeks in a row.', target: inARow(12, (f) => f.run('W04')) },
  { id: 'TIDE_WALKER', title: 'Tide Walker', how: '25 swims.', target: reach(25, (f) => f.completed('D03') + f.completed('D19')) },
  { id: 'TIDEBREAKER', title: 'Tidebreaker', how: 'Swim 2,000 m without stopping.', target: reach(2_000, (f) => f.bestSwimM) },
  { id: 'HORIZON_BREAKER', title: 'Horizon Breaker', how: 'Run 20 km.', hidden: true, target: reach(20_000, (f) => f.furthest('Q01')) },
  { id: 'DEEP_CURRENT', title: 'Deep Current', how: 'Swim 3 km in one session.', hidden: true, target: reach(3_000, (f) => f.furthest('Q02')) },
  { id: 'ENDLESS_ROAD', title: 'Endless Road', how: 'Ride 80 km.', hidden: true, target: reach(80_000, (f) => f.furthest('Q03')) },
  { id: 'PATTERN_SEEKER', title: 'Pattern Seeker', how: '50 DSA sessions.', target: reach(50, (f) => f.completed('D02')) },
  { id: 'PROBLEM_SLAYER', title: 'Problem Slayer', how: '150 DSA sessions.', target: reach(150, (f) => f.completed('D02')) },
  { id: 'CODE_SAGE', title: 'Code Sage', how: '300 DSA sessions.', target: reach(300, (f) => f.completed('D02')) },
  { id: 'INTO_THE_ARENA', title: 'Into the Arena', how: 'Enter a Codeforces contest.', target: reach(1, (f) => f.completed('W09')) },
  { id: 'ARENA_REGULAR', title: 'Arena Regular', how: '10 Codeforces contests.', target: reach(10, (f) => f.completed('W09')) },
  { id: 'ARENA_VETERAN', title: 'Arena Veteran', how: 'Milestone: Codeforces rating 1600.' },
  { id: 'BUILDER', title: 'Builder', how: '50 startup blocks.', target: reach(50, (f) => f.completed('D06')) },
  { id: 'FOUNDERS_GRIND', title: "Founder's Grind", how: '200 startup blocks.', target: reach(200, (f) => f.completed('D06')) },
  { id: 'DEEP_DIVER', title: 'Deep Diver', how: 'Milestone: first paper noted.' },
  { id: 'SCHOLAR', title: 'Scholar', how: 'Milestone: 10 papers noted.' },
  { id: 'REPRODUCER', title: 'Reproducer', how: 'Milestone: first baseline reproduced.' },
  { id: 'AUTHOR', title: 'Author', how: 'Milestone: Technical Report #1.' },
  { id: 'SPRACHBRUECKE', title: 'Sprachbrücke', how: 'Milestone: German B1.' },
  { id: 'VERIFIED', title: 'Verified', how: 'Milestone: APS certificate.' },
  { id: 'APPLICANT', title: 'Applicant', how: 'Milestone: first application submitted.' },
  { id: 'ADMITTED', title: 'Admitted', how: 'Milestone: admission letter.' },
  { id: 'GATEBREAKER', title: 'Gatebreaker', how: 'Complete Operation Germany.' },
  { id: 'COMEBACK', title: 'Comeback', how: 'Survive the Penalty Zone.', target: reach(1, (f) => f.completed('X02')) },
  { id: 'CLEAN_MONTH', title: 'Clean Month', how: `A month without penalties and with ${SYSTEM_STREAK_PCT}% done. Repeats.` },
  { id: 'FRUGAL', title: 'Frugal Strategist', how: 'Budget Discipline 3 months in a row.', target: inARow(3, (f) => f.run('M10')) },
  { id: 'UNDER_THE_LINE', title: 'Under the Line', how: '4 Under Budget Weeks in a row.', hidden: true, target: inARow(4, (f) => f.run('W14')) },
  ...WEALTH_LADDER.map(({ paise, title }) => ({
    id: `WEALTH_${paise / 100}`,
    title,
    how: `Wealth reaches ${formatINR(paise)}.`,
    target: wealth(paise),
  })),
  rank('E', 'Where every Player starts.'),
  ...(['D', 'C', 'B', 'A', 'S'] as const).map((name) => rank(name, `Reach rank ${name}.`)),
  { id: 'ASCENDANT', title: 'Ascendant', how: 'Complete the Job Change Quest.' },
  ...[10, 25, 50, 75, 100].map(level),
];

const BY_ID = new Map(ACHIEVEMENTS.map((achievement) => [achievement.id, achievement]));

/** The name of an unlock, or null when it is unknown. Repeats look like 'CLEAN_MONTH#3'. */
export const titleOf = (unlockId: string): string | null => BY_ID.get(unlockId.split('#')[0])?.title ?? null;

export type TrialPart = Goal & { label: string };

/** What each rank asks for besides its level. Every part must be met. */
export const RANK_TRIALS: Record<Exclude<Rank, 'E'>, TrialPart[]> = {
  D: [{ label: `${SYSTEM_STREAK_PCT}% days in a row`, ...inARow(14, (f) => f.systemStreak) }],
  C: [
    { label: 'Wake at 06:00 in a row', ...inARow(21, (f) => f.run('D01')) },
    { label: 'Personal records', ...reach(5, (f) => f.records) },
  ],
  B: [
    { label: 'Wealth', ...wealth(10_000_000) },
    { label: 'German A1', ...reach(1, (f) => Number(f.skills.has('german_a1'))) },
  ],
  A: [
    { label: 'Hold the Line, weeks in a row', ...inARow(12, (f) => f.run('W08')) },
    { label: 'Technical Report #1', ...reach(1, (f) => Number(f.milestones.has('AUTHOR'))) },
  ],
  S: [
    { label: 'Wealth', ...wealth(20_000_000) },
    {
      label: 'German B1 or first application',
      ...reach(1, (f) => Number(f.skills.has('german_b1') || f.milestones.has('APPLICANT'))),
    },
  ],
};

/** Names of the seeded skills. A skill from the player's own milestone has the name of that milestone. */
export const SKILL_NAMES: Record<string, string> = {
  german_a1: 'German A1',
  german_a2: 'German A2',
  german_b1: 'German B1',
  ml_foundations: 'ML Foundations',
  pytorch: 'PyTorch',
  transformers: 'Transformers',
  llms_rag: 'LLMs & RAG',
  agents_mcp: 'Agents & MCP',
  evaluation_llmops: 'Evaluation & LLMOps',
};
