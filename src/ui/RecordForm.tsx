import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { logRecord, type RecordInput } from '@/engine/actions';
import { bestRecord, e1rm } from '@/engine/records';
import type { RecordMeasure, State } from '@/engine/types';
import { newId } from '@/lib/id';
import { formatMeasure, parseMeasure, parseWhole } from '@/lib/measures';

import { Choices } from './Choices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { space, text } from './theme';

const FIELDS: Record<RecordMeasure, { label: string; hint?: string; placeholder: string }> = {
  e1rm: { label: 'Weight (kg)', placeholder: '100' },
  reps: { label: 'Reps', placeholder: '8' },
  distance: { label: 'Distance (m)', placeholder: '400' },
  time: { label: 'Time', hint: 'Seconds, or minutes:seconds, for example 48.5 or 7:32.', placeholder: '48.5' },
};

/** Logs the best set or time of a session (plan §5.4). `measures` limits the list to the gym or the pool. */
export function RecordForm({ state, measures }: { state: State; measures?: RecordMeasure[] }) {
  const { act, problem } = useAction();
  const types = state.recordTypes.filter((type) => type.active && (!measures || measures.includes(type.measure)));
  const [id, setId] = useState(() => newId('record'));
  const [typeId, setTypeId] = useState(types[0]?.id);
  const [amount, setAmount] = useState('');
  const [reps, setReps] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  const type = types.find((candidate) => candidate.id === typeId) ?? types[0];
  if (!type) return <Text style={text.muted}>No record types are in use.</Text>;

  const { measure, minStep } = type;
  const value = parseMeasure(measure, amount);
  const count = parseWhole(reps);
  const max = measure === 'e1rm' && value !== null && count !== null ? e1rm(value, count) : null;

  const log = () => {
    if (saved !== null) return; // the second half of a double tap
    // An unreadable value stays empty, which the System refuses.
    const seen = value ?? undefined;
    const input: Omit<RecordInput, 'id' | 'recordTypeId'> = {
      e1rm: { weightG: seen, reps: count ?? undefined },
      reps: { reps: seen },
      distance: { distanceM: seen },
      time: { timeCs: seen },
    }[measure];
    const first = bestRecord(type, state.recordEntries) === null && (measure !== 'e1rm' || max !== null);
    if (!act((s, now) => logRecord(s, now, { ...input, id, recordTypeId: type.id }))) return setSaved(null);
    setSaved(
      first
        ? `Baseline set. Beat it by ${formatMeasure(measure, minStep)} for STR +1.`
        : `Logged ${type.name}.`,
    );
    setId(newId('record'));
    setAmount('');
    setReps('');
  };
  const edit = (set: (next: string) => void) => (next: string) => {
    set(next);
    setSaved(null);
  };

  return (
    <>
      <Choices
        label="Record"
        options={types.map(({ id: option, name }) => ({ value: option, label: name }))}
        value={type.id}
        onChange={edit((next) => {
          setTypeId(next);
          setAmount('');
          setReps('');
        })}
      />
      <View style={styles.fields}>
        {/* Times need a colon, which the number keyboard may lack. */}
        <Field {...FIELDS[measure]} value={amount} onChange={edit(setAmount)} numeric={measure !== 'time'} maxLength={10} />
        {measure === 'e1rm' && <Field label="Reps" placeholder="5" value={reps} onChange={edit(setReps)} numeric maxLength={3} />}
      </View>
      {max !== null && <Text style={text.muted}>Estimated one-rep max: {formatMeasure('e1rm', max)}</Text>}
      {measure === 'e1rm' && count !== null && count > 10 && (
        <Text style={text.muted}>Sets above 10 reps are logged, but can not be a record.</Text>
      )}
      <SystemButton label="Log it" onPress={log} />
      <Problem text={problem ?? saved} />
    </>
  );
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', gap: space.md },
});
