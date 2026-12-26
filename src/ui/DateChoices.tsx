import { addDays } from '@/engine/dates';

import { Choices } from './Choices';
import { Field } from './Field';

type Props = {
  today: string;
  /** Null means today, so a form left open overnight does not keep yesterday's date. */
  value: string | null;
  onChange: (value: string | null) => void;
};

const OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'earlier', label: 'Earlier' },
] as const;

export function DateChoices({ today, value, onChange }: Props) {
  const yesterday = addDays(today, -1);
  const choice = value === null ? 'today' : value === yesterday ? 'yesterday' : 'earlier';
  const dates = { today: null, yesterday, earlier: addDays(today, -2) };
  return (
    <>
      <Choices label="Date" options={OPTIONS} value={choice} onChange={(next) => onChange(dates[next])} />
      {choice === 'earlier' && (
        <Field label="Exact date" value={value ?? ''} onChange={onChange} hint="Year-month-day, for example 2027-01-15." maxLength={10} />
      )}
    </>
  );
}
