/** Options that several forms share. */
export const STATS = [
  { value: 'none', label: 'No stat' },
  { value: 'HP', label: 'HP' },
  { value: 'INT', label: 'INT' },
  { value: 'CHA', label: 'CHA' },
] as const;

export const ON_OFF = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
] as const;
