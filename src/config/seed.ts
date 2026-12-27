/** Starting data, inserted once at onboarding and edited in the app afterwards (plan §5, §8, §11). */
import { BLANK_TEMPLATE } from '../engine/quests';
import type { BudgetCategory, MoneyAction, QuestTemplate, RecordType, Rule, StreakHabit, Wallet } from '../engine/types';
import { DSA_TIERS, XP } from './rules';

export const WALLETS: Wallet[] = [
  { id: 'spending', name: 'Spending', kind: 'spending' },
  { id: 'savings', name: 'Savings', kind: 'savings' },
];

export const BUDGET_CATEGORIES: BudgetCategory[] = [
  { id: 'salary', name: 'Salary', kind: 'income', defaultPaise: 2_670_000 },
  { id: 'startup', name: 'Startup', kind: 'income', defaultPaise: 2_000_000 },
  { id: 'send_home', name: 'Send Home', kind: 'fixed', defaultPaise: 800_000 },
  { id: 'rent', name: 'Rent', kind: 'fixed', defaultPaise: 400_000 },
  { id: 'home_wifi', name: 'Home & Wi-Fi', kind: 'fixed', defaultPaise: 200_000 },
  { id: 'electricity', name: 'Electricity', kind: 'fixed', defaultPaise: 50_000 },
  { id: 'diet', name: 'Diet', kind: 'daily', defaultPaise: 618_000 },
  { id: 'misc', name: 'Misc', kind: 'daily', defaultPaise: 100_000 },
  { id: 'salary_savings', name: 'Salary savings', kind: 'transfer', defaultPaise: 502_000 },
  { id: 'education', name: 'Germany/Education', kind: 'unbudgeted', defaultPaise: 0 },
  { id: 'other', name: 'Other', kind: 'unbudgeted', defaultPaise: 0 },
];

const lift = (id: string, name: string): RecordType => ({ id, name, measure: 'e1rm', minStep: 2_500, active: true });
const sprint = (metres: number): RecordType => ({
  id: `free_${metres}`,
  name: `${metres} m freestyle`,
  measure: 'time',
  minStep: 100,
  active: true,
});

export const RECORD_TYPES: RecordType[] = [
  lift('squat', 'Squat'),
  lift('bench', 'Bench Press'),
  lift('deadlift', 'Deadlift'),
  lift('overhead', 'Overhead Press'),
  lift('row', 'Barbell Row'),
  { id: 'pull_up', name: 'Pull-up', measure: 'reps', minStep: 1, active: true },
  { id: 'long_swim', name: 'Longest continuous swim', measure: 'distance', minStep: 50, active: true },
  sprint(50),
  sprint(100),
  sprint(400),
];

export const STREAK_HABITS: StreakHabit[] = [
  { id: 'wake', name: 'Wake at 06:00', templateIds: ['D01'], active: true },
  { id: 'sleep', name: 'Sleep before 00:00', templateIds: ['D16'], active: true },
  { id: 'dsa', name: 'Morning DSA', templateIds: ['D02'], active: true },
  { id: 'german', name: 'German', templateIds: ['D17'], active: true },
  { id: 'self_care', name: 'Self-care day', templateIds: ['C01', 'C02', 'C03', 'C04', 'C05'], active: true },
  { id: 'expense_log', name: 'Expense log', templateIds: ['D14'], active: true },
];

// ── Quests ──────────────────────────────────────────────────────────────────

const DAILY = [1, 2, 3, 4, 5, 6, 7];
const MON_SAT = [1, 2, 3, 4, 5, 6];
const MON_FRI = [1, 2, 3, 4, 5];
const FINE = 10_000;

type Details = Partial<Omit<QuestTemplate, 'id' | 'name' | 'description' | 'xp'>>;
type Row = [id: string, name: string, description: string, xp: number, details: Details];

/** Builds quests in list order, which is also their order on screen and in penalty caps. */
const build = (shared: Details, rows: Row[]): QuestTemplate[] =>
  rows.map(([id, name, description, xp, details]) => ({ ...BLANK_TEMPLATE, ...shared, ...details, id, name, description, xp }));

const on = (days: number[], timeStart: string | null = null, timeEnd: string | null = null): Details => ({
  recurrence: { kind: 'weekly', days },
  timeStart,
  timeEnd,
});
const day = (n: number | 'last' | 'lastSunday'): Details => ({ recurrence: { kind: 'monthly', day: n } });
const count = (templateId: string, min: number): Rule => ({ kind: 'count_completed', templateIds: [templateId], min });
const spendLimit = (categoryKeys: string[], paise: number): Rule => ({ kind: 'spend_at_most', categoryKeys, paise });

const income = (categoryKey: string, amountPaise: number, toWalletId: string): MoneyAction => ({
  type: 'income',
  amountPaise,
  fromWalletId: null,
  toWalletId,
  categoryKey,
});
const bill = (categoryKey: string, amountPaise: number): MoneyAction => ({
  type: 'expense',
  amountPaise,
  fromWalletId: 'spending',
  toWalletId: null,
  categoryKey,
});
const save = (categoryKey: string | null, amountPaise: number): MoneyAction => ({
  type: 'transfer',
  amountPaise,
  fromWalletId: 'spending',
  toWalletId: 'savings',
  categoryKey,
});

const SELF_CARE = ['C01', 'C02', 'C03', 'C04', 'C05'];

const DAILY_QUESTS = build({ category: 'daily', mandatory: true }, [
  ['D01', 'Awaken', 'Out of bed by 06:00. No social feed in the first block.', XP.easy, { ...on(MON_SAT, '06:00'), stat: 'HP', penaltyPaise: FINE }],
  ['C01', 'Brush (morning)', 'Two minutes.', XP.micro, { ...on(DAILY, '06:00'), stat: 'CHA' }],
  ['C02', 'Face Wash', 'Morning face wash.', XP.micro, { ...on(DAILY, '06:00'), stat: 'CHA' }],
  ['D02', 'Morning DSA', 'At least one problem, or a revision set.', 0, { ...on(MON_SAT, '06:30', '07:30'), stat: 'INT', xpTiers: DSA_TIERS, notePrompt: 'Pattern · complexity · mistake' }],
  ['D03', 'Swim', '45 to 60 minutes.', XP.normal, { ...on(MON_SAT, '07:30', '08:30'), stat: 'HP' }],
  ['C03', 'Body Wash', 'Shower after the swim.', XP.micro, { ...on(DAILY, '08:30'), stat: 'CHA' }],
  ['D04', 'Morning Fuel', '5 eggs + 500 ml milk.', XP.easy, { ...on(DAILY, '08:30', '09:00'), stat: 'HP' }],
  ['D05', 'Office Tap-in', 'Attendance visit done.', XP.easy, on(MON_FRI, '09:00', '10:30')],
  ['D06', 'Startup Execution', 'Define the task, implement it, review, test and commit.', XP.hard, { ...on(MON_FRI, '10:30', '12:30'), stat: 'INT', notePrompt: 'What shipped?' }],
  ['D07', 'AI/ML Study', 'One roadmap topic.', XP.normal, { ...on(MON_FRI, '12:30', '13:15'), stat: 'INT', notePrompt: 'The artifact: notes, code, diagram or experiment' }],
  ['D08', 'LTM Office Work', 'One measurable outcome.', XP.normal, { ...on(MON_FRI, '14:30', '17:30'), stat: 'INT', notePrompt: 'Outcome only. No confidential company data.' }],
  ['D09', 'Strength Training', 'At least 30 minutes. Shortened sessions count.', XP.hard, { ...on(MON_FRI, '17:30', '19:00'), stat: 'HP' }],
  ['D10', 'Evening Fuel', '250 g chicken + 500 ml milk.', XP.micro, { ...on(DAILY, '19:00', '20:30'), stat: 'HP' }],
  ['D11', 'Evening Walk', '30 minutes, easy pace.', XP.easy, { ...on(MON_SAT, '20:30', '21:00'), stat: 'HP' }],
  ['D12', 'Close Work / Deep Study', 'Close pending work, or an AI project or research block.', XP.normal, { ...on(MON_FRI, '21:00', '22:15'), stat: 'INT', mandatory: false }],
  ['D13', 'Research Evening', 'Update the paper notebook.', XP.normal, { ...on([1, 3, 5], '22:15', '22:45'), stat: 'INT', notePrompt: 'Problem · method · dataset · metrics · results · limitations' }],
  ['D14', 'Expense Log', "Enter today's expenses, or confirm there were none.", XP.easy, { ...on(DAILY, '22:45'), rule: { kind: 'expense_logged' } }],
  ['D15', 'Plan Tomorrow', 'Completes when tomorrow has 3 to-dos.', XP.easy, { ...on(DAILY, '22:45'), rule: { kind: 'todos_planned', min: 3 } }],
  ['C04', 'Hair Oil', 'Before bed.', XP.micro, { ...on(DAILY, '22:45'), stat: 'CHA' }],
  ['D22', 'Marinate Chicken', 'Curd and marinade, enough for the next 2 days.', XP.micro, { recurrence: { kind: 'everyNDays', n: 2, anchor: '2027-01-01' }, timeStart: '22:45', stat: 'HP' }],
  ['C05', 'Brush (night)', 'Two minutes.', XP.micro, { ...on(DAILY, '23:15'), stat: 'CHA' }],
  ['D16', 'Lights Out', 'In bed with screens off before midnight.', XP.normal, { ...on(DAILY, '23:30'), stat: 'HP', penaltyPaise: FINE }],
  ['D17', 'German Practice', '30 to 45 minutes of class, homework, vocabulary or listening.', XP.hard, { ...on(MON_SAT), stat: 'INT', penaltyPaise: FINE, notePrompt: 'What did you cover?', status: 'paused' }],
  ['D21', 'Duolingo', 'One German lesson.', XP.micro, { ...on(DAILY), stat: 'INT' }],
  ['D18', 'Weekend Project', '60 to 90 minutes on the AI or startup project.', XP.hard, { ...on([6], '10:00', '11:30'), stat: 'INT', notePrompt: 'What changed?' }],
  ['D19', 'Easy Swim', 'Recovery pace.', XP.easy, { ...on([7]), stat: 'HP', mandatory: false }],
  ['D20', 'Weekly Review', 'Review the week, adjust quests, set 3 goals for next week.', XP.normal, on([7], '19:00')],
]);

const WEEKLY_QUESTS = build({ category: 'weekly', mandatory: true, recurrence: { kind: 'period', period: 'week' } }, [
  ['C06', 'Shampoo', 'Once this week, any day.', XP.easy, { stat: 'CHA' }],
  ['W01', 'DSA Minimum', '3 Morning DSA sessions.', XP.normal, { stat: 'INT', penaltyPaise: FINE, rule: count('D02', 3) }],
  ['W02', 'AI Minimum', '2 AI/ML Study sessions.', XP.normal, { stat: 'INT', penaltyPaise: FINE, rule: count('D07', 2) }],
  ['W03', 'Weekend Project Minimum', '1 Weekend Project session.', XP.normal, { stat: 'INT', penaltyPaise: FINE, rule: count('D18', 1) }],
  ['W04', 'Gym Minimum', '3 Strength Training sessions.', XP.normal, { stat: 'HP', penaltyPaise: FINE, rule: count('D09', 3) }],
  ['W05', 'Startup Minimum', '3 Startup Execution sessions.', XP.normal, { stat: 'INT', penaltyPaise: FINE, rule: count('D06', 3) }],
  ['W06', 'Research Minimum', '2 Research Evenings.', XP.normal, { stat: 'INT', rule: count('D13', 2) }],
  ['W07', 'Swim Minimum', '3 swims.', XP.normal, { stat: 'HP', rule: count('D03', 3) }],
  ['W08', 'Hold the Line', "At least 85% of the week's mandatory quests.", XP.hard, { rule: { kind: 'adherence_at_least', pct: 85 } }],
  ['W09', 'Arena: Codeforces', '1 contest or virtual contest, and upsolve 1 problem.', XP.hard, { stat: 'INT', mandatory: false }],
  ['W10', 'LeetCode Focus', '2 focused LeetCode sessions.', XP.normal, { stat: 'INT', mandatory: false }],
  ['W11', 'Seal the Records', 'Export a backup.', XP.easy, { rule: { kind: 'export_done' } }],
  ['W13', 'Self-Care Week', 'Every self-care quest this week.', XP.normal, { stat: 'CHA', rule: { kind: 'all_completed', templateIds: [...SELF_CARE, 'C06'] } }],
  ['W12', 'Glow Up', '3 gym sessions, 3 swims and a full Self-Care Week.', XP.hard, { stat: 'CHA', bonusPoint: 'CHA', rule: { kind: 'all_of', rules: [count('D09', 3), count('D03', 3), count('W13', 1)] } }],
  ['W14', 'Under Budget Week', 'Diet + Misc at most ₹1,675.', XP.normal, { rule: spendLimit(['diet', 'misc'], 167_533) }],
]);

const MONTHLY_QUESTS = build({ category: 'monthly', mandatory: true, recurrence: { kind: 'period', period: 'month' } }, [
  ['B01', 'Paper Complete', 'One paper fully noted.', XP.hard, { stat: 'INT', recurrence: { kind: 'everyNWeeks', n: 2, anchor: '2027-01-04', day: 7 } }],
  ['M01', 'Payday: Salary', 'Record the salary into Spending.', XP.easy, { ...day(1), moneyAction: income('salary', 2_670_000, 'spending') }],
  ['M02', 'Startup Pay Saved', 'Record the startup pay into Savings.', XP.normal, { ...day(1), moneyAction: income('startup', 2_000_000, 'savings') }],
  ['M03', 'Pay Yourself First', 'Move the planned savings before spending anything.', XP.normal, { ...day(1), moneyAction: save('salary_savings', 502_000) }],
  ['M04', 'Send Home', 'By the 5th.', XP.normal, { ...day(5), moneyAction: bill('send_home', 800_000) }],
  ['M05', 'Pay Rent', 'By the 5th.', XP.easy, { ...day(5), moneyAction: bill('rent', 400_000) }],
  ['M06', 'Home & Wi-Fi', 'By the 5th.', XP.easy, { ...day(5), moneyAction: bill('home_wifi', 200_000) }],
  ['M07', 'Electricity Bill', 'Enter the actual amount.', XP.easy, { ...day(5), moneyAction: bill('electricity', 50_000) }],
  ['M08', 'Savings: Planned', 'Wealth grew by at least ₹25,000 this month.', XP.major, { rule: { kind: 'savings_at_least', paise: 2_500_000 } }],
  ['M09', 'Savings: Minimum', 'Wealth grew by at least ₹17,000 this month.', XP.hard, { rule: { kind: 'savings_at_least', paise: 1_700_000 } }],
  ['M10', 'Budget Discipline', 'Diet at most ₹6,180 and Misc at most ₹1,000.', XP.normal, { rule: { kind: 'all_of', rules: [spendLimit(['diet'], 618_000), spendLimit(['misc'], 100_000)] } }],
  // The amount is what is left of Diet + Misc, so the player enters it.
  ['M11', 'Sweep the Leftovers', 'Move the unspent Diet + Misc budget to Savings.', XP.easy, { ...day('last'), mandatory: false, moneyAction: save(null, 0) }],
  ['M12', 'Reconcile', 'Compare with the real bank and cash balances in the Wallet.', XP.easy, { ...day('last'), rule: { kind: 'reconcile_done' } }],
  ['M13', 'Clean Month', 'No penalties this month.', XP.hard, { rule: { kind: 'penalties_at_most', count: 0 } }],
  ['M14', 'Monthly Review', 'Look back at the month.', XP.normal, day('lastSunday')],
  ['M15', 'CodeChef Practice', 'Any time this month.', XP.normal, { stat: 'INT', mandatory: false }],
]);

const milestone: Details = { category: 'main', recurrence: { kind: 'once' } };

const GERMANY = build({ ...milestone, chain: 'germany' }, [
  ['G01', 'Start the German course', 'German Practice replaces Duolingo the next day.', 100, { dueDate: '2027-03-31', activates: ['D17'], retires: ['D21'] }],
  ['G03', 'German A1 complete', '', 100, { skill: 'german_a1' }],
  ['G04', 'German A2 complete', '', 100, { skill: 'german_a2' }],
  ['G05', 'German B1 complete', 'Goethe, telc or ÖSD.', 200, { skill: 'german_b1', achievement: 'SPRACHBRUECKE' }],
  ['G06', 'Target intake decided', 'Summer or winter 2028.', 40, {}],
  ['G07', 'Shortlist 10 programs', 'With a requirements sheet.', 40, {}],
  ['G08', 'APS documents gathered', '', 40, {}],
  ['G09', 'APS application submitted', '', 40, {}],
  ['G10', 'APS certificate received', '', 100, { achievement: 'VERIFIED' }],
  ['G11', 'CV in German format', 'German or Europass.', 40, {}],
  ['G12', 'Statement of Purpose final', '', 40, {}],
  ['G13', 'Letters of recommendation secured', '', 40, {}],
  ['G14', 'First application submitted', '', 40, { achievement: 'APPLICANT' }],
  ['G15', 'All applications submitted', '', 100, {}],
  ['G16', 'Admission letter', '', 200, { achievement: 'ADMITTED' }],
  ['G17', 'Education financing secured', 'Loan, blocked account or both.', 100, {}],
  ['G18', 'Visa appointment booked', '', 40, {}],
  ['G19', 'Visa granted', '', 100, {}],
]);

const DEPARTURE = build({ ...milestone, chain: 'germany' }, [
  ['G20', 'Departure', 'Every Operation Germany milestone is complete.', 500, {
    achievement: 'GATEBREAKER',
    rule: { kind: 'chain_completed' },
  }],
]);

const ENGINEER = build({ ...milestone, chain: 'engineer' }, [
  ['E01', '50 DSA sessions', '', 40, { rule: count('D02', 50) }],
  ['E02', '150 DSA sessions', '', 100, { rule: count('D02', 150) }],
  ['E03', '300 DSA sessions', '', 200, { rule: count('D02', 300) }],
  ['E04', 'Codeforces rating 1200', '', 100, {}],
  ['E05', 'Codeforces rating 1400', '', 100, {}],
  ['E06', 'Codeforces rating 1600', '', 200, { achievement: 'ARENA_VETERAN' }],
  ['E07', 'AI stage 1: Foundations', 'With an artifact.', 100, { skill: 'ml_foundations' }],
  ['E08', 'AI stage 2: PyTorch', 'With an artifact.', 100, { skill: 'pytorch' }],
  ['E09', 'AI stage 3: Transformers', 'With an artifact.', 100, { skill: 'transformers' }],
  ['E10', 'AI stage 4: LLMs & RAG', 'With an artifact.', 100, { skill: 'llms_rag' }],
  ['E11', 'AI stage 5: Agents & MCP', 'With an artifact.', 100, { skill: 'agents_mcp' }],
  ['E12', 'AI stage 6: Evaluation & LLMOps', 'With an artifact.', 100, { skill: 'evaluation_llmops' }],
  ['E13', 'First paper noted', '', 40, { achievement: 'DEEP_DIVER', rule: count('B01', 1) }],
  ['E14', '10 papers noted', '', 100, { achievement: 'SCHOLAR', rule: count('B01', 10) }],
  ['E15', 'First baseline reproduced', '', 100, { achievement: 'REPRODUCER' }],
  ['E16', 'Technical Report #1', 'Within 12 weeks.', 200, { achievement: 'AUTHOR' }],
]);

const PHYSICAL = build({ ...milestone, chain: 'physical' }, [
  ['P01', 'Baseline week', 'One entry for every record type.', 20, { rule: { kind: 'all_baselines' } }],
  ['P02', '12 weeks of Gym Minimum in a row', '', 100, { rule: { kind: 'run_at_least', templateId: 'W04', count: 12 } }],
  ['P03', '10 personal records', '', 100, { rule: { kind: 'records_at_least', count: 10 } }],
  ['P04', '50 personal records', '', 200, { rule: { kind: 'records_at_least', count: 50 } }],
  ['P05', 'Deadlift 120 kg', 'Estimated one-rep max.', 100, { rule: { kind: 'best_at_least', recordTypeId: 'deadlift', value: 120_000 } }],
  ['P06', 'Swim 1 km without stopping', '', 40, { rule: { kind: 'best_at_least', recordTypeId: 'long_swim', value: 1_000 } }],
  ['P07', 'Swim 2 km without stopping', '', 100, { rule: { kind: 'best_at_least', recordTypeId: 'long_swim', value: 2_000 } }],
]);

/** Offered once a month each, and never penalized. */
const SIDE_QUESTS = build({ category: 'side', recurrence: { kind: 'period', period: 'month' }, stat: 'INT' }, [
  ['S01', 'Finish an online course', '', XP.hard, {}],
  ['S02', 'Update the portfolio or GitHub', '', XP.normal, {}],
  ['S03', 'Technical blog post', '', XP.hard, {}],
  ['S04', 'Open-source PR merged', '', XP.hard, {}],
  ['S05', 'Full-stack practice', '', XP.normal, {}],
  ['S06', 'Mock interview', '', XP.hard, {}],
  ['S07', 'Haircut or grooming', '', XP.easy, { stat: 'CHA' }],
]);

/** Offered on Saturday and Sunday. The XP follows from the distance: see BONUS_LEVELS. */
const BONUS_QUESTS = build({ category: 'side', ...on([6, 7]), stat: 'HP' }, [
  ['Q01', 'Long Run', 'At least 10 km. Go further for more.', XP.hard, {}],
  ['Q02', 'Long Swim', 'At least 1.5 km in one session. Go further for more.', XP.hard, {}],
  ['Q03', 'Long Ride', 'At least 30 km by bicycle. Go further for more.', XP.hard, {}],
]);

export const QUEST_TEMPLATES: QuestTemplate[] = [
  ...DAILY_QUESTS,
  ...WEEKLY_QUESTS,
  ...MONTHLY_QUESTS,
  ...GERMANY,
  ...DEPARTURE,
  ...ENGINEER,
  ...PHYSICAL,
  ...SIDE_QUESTS,
  ...BONUS_QUESTS,
].map((quest, index) => ({ ...quest, sortOrder: index }));
