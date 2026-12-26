/** Starting data the player can edit later. Quest templates are added in Phase 2 (plan §8). */
import type { BudgetCategory, RecordType, StreakHabit, Wallet } from '@/engine/types';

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

const lift = (id: string, name: string): RecordType => ({ id, name, measure: 'e1rm', minStep: 2_500 });
const sprint = (metres: number): RecordType => ({
  id: `free_${metres}`,
  name: `${metres} m freestyle`,
  measure: 'time',
  minStep: 100,
});

export const RECORD_TYPES: RecordType[] = [
  lift('squat', 'Squat'),
  lift('bench', 'Bench Press'),
  lift('deadlift', 'Deadlift'),
  lift('overhead', 'Overhead Press'),
  lift('row', 'Barbell Row'),
  { id: 'pull_up', name: 'Pull-up', measure: 'reps', minStep: 1 },
  { id: 'long_swim', name: 'Longest continuous swim', measure: 'distance', minStep: 50 },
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
