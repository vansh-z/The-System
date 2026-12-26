import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { addOverride, endOverride } from '@/engine/manage';
import type { DayOverride } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { newId } from '@/lib/id';

import { Choices } from './Choices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

const KINDS: { value: DayOverride['kind']; label: string }[] = [
  { value: 'pause', label: 'Pause System' },
  { value: 'sick', label: 'Sick' },
  { value: 'travel', label: 'Travel' },
  { value: 'rest', label: 'Rest' },
  { value: 'emergency', label: 'Emergency' },
];
export const kindText = (kind: DayOverride['kind']) => KINDS.find(({ value }) => value === kind)!.label;

/** Days on which mandatory quests are excused (plan §7.6). */
export function DaysOff({ overrides, today }: { overrides: DayOverride[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const planned = overrides.filter(({ endDate }) => endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate));
  return (
    <Panel title="Days off">
      {planned.map((override) => (
        <Planned key={override.id} override={override} today={today} />
      ))}
      {adding ? (
        <NewDaysOff today={today} onDone={() => setAdding(false)} />
      ) : (
        <SystemButton label="Plan days off" tone="quiet" onPress={() => setAdding(true)} />
      )}
    </Panel>
  );
}

function Planned({ override, today }: { override: DayOverride; today: string }) {
  const { act, problem } = useAction();
  const { id, kind, startDate, endDate } = override;
  return (
    <View style={styles.item}>
      <View style={styles.pair}>
        <View style={styles.name}>
          <Text style={text.body}>{kindText(kind)}</Text>
          <Text style={text.muted}>{startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} – ${formatDate(endDate)}`}</Text>
        </View>
        <SystemButton
          label={startDate >= today ? 'Cancel' : 'End now'}
          tone="quiet"
          onPress={() => act((state, now) => endOverride(state, now, id))}
        />
      </View>
      <Problem text={problem} />
    </View>
  );
}

function NewDaysOff({ today, onDone }: { today: string; onDone: () => void }) {
  const { act, problem } = useAction();
  const [id] = useState(() => newId('off'));
  const [kind, setKind] = useState<DayOverride['kind']>('pause');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const save = () => {
    const override = { id, kind, startDate: startDate.trim(), endDate: endDate.trim() };
    if (act((state, now) => addOverride(state, now, override))) onDone();
  };
  return (
    <>
      <Choices label="Reason" options={KINDS} value={kind} onChange={setKind} />
      <View style={styles.pair}>
        <Field label="First day" value={startDate} onChange={setStartDate} maxLength={10} />
        <Field label="Last day" value={endDate} onChange={setEndDate} maxLength={10} />
      </View>
      <Text style={text.muted}>
        Mandatory quests on these days are excused: no penalty, and streaks don&apos;t break. A weekly or monthly goal is excused only when
        the days cover all of it. An urgent quest can still be done until its deadline.
      </Text>
      <View style={styles.pair}>
        <SystemButton label="Back" tone="quiet" onPress={onDone} />
        <SystemButton label="Save" onPress={save} />
      </View>
      <Problem text={problem} />
    </>
  );
}

const styles = StyleSheet.create({
  item: { borderTopWidth: 1, borderTopColor: colors.navyDeep, paddingTop: space.sm },
  pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
});
