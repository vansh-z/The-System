import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { saveRecordType } from '@/engine/actions';
import type { RecordMeasure, RecordType } from '@/engine/types';
import { newId } from '@/lib/id';
import { UNITS, measureInput, parseMeasure } from '@/lib/measures';

import { Choices } from './Choices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { space } from './theme';

const MEASURES: { value: RecordMeasure; label: string; step: number }[] = [
  { value: 'e1rm', label: 'Weight', step: 2_500 },
  { value: 'reps', label: 'Reps', step: 1 },
  { value: 'distance', label: 'Distance', step: 50 },
  { value: 'time', label: 'Time', step: 100 },
];
const usualStep = (measure: RecordMeasure) => measureInput(measure, MEASURES.find(({ value }) => value === measure)!.step);

/** Adds a record type, or edits `type`. What it measures is fixed once it exists. */
export function RecordTypeForm({ type, onDone }: { type?: RecordType; onDone: () => void }) {
  const { act, problem } = useAction();
  const [id] = useState(() => type?.id ?? newId('type'));
  const [name, setName] = useState(type?.name ?? '');
  const [measure, setMeasure] = useState<RecordMeasure>(type?.measure ?? 'e1rm');
  const [step, setStep] = useState(type ? measureInput(type.measure, type.minStep) : usualStep('e1rm'));

  const save = (active: boolean) => {
    // An unreadable step becomes 0, which the System refuses.
    const next: RecordType = { id, name, measure, minStep: parseMeasure(measure, step) ?? 0, active };
    if (act((state, now) => saveRecordType(state, now, next))) onDone();
  };
  return (
    <>
      <Field label="Name" value={name} onChange={setName} maxLength={40} />
      {!type && (
        <Choices
          label="What it measures"
          options={MEASURES}
          value={measure}
          onChange={(next) => {
            setMeasure(next);
            setStep(usualStep(next));
          }}
        />
      )}
      <Field
        label={`Smallest step (${UNITS[measure]})`}
        hint="How far past your last STR record a new best must be."
        value={step}
        onChange={setStep}
        maxLength={8}
        numeric
      />
      <View style={styles.buttons}>
        <SystemButton label="Cancel" tone="quiet" onPress={onDone} />
        <SystemButton label="Save" onPress={() => save(type?.active ?? true)} />
      </View>
      {type && <SystemButton label={type.active ? 'Archive' : 'Use again'} tone="quiet" onPress={() => save(!type.active)} />}
      <Problem text={problem} />
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
