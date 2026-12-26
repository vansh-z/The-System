import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voidRecord } from '@/engine/actions';
import { bestRecord, nextRecord, paidRecords, recordValue } from '@/engine/records';
import type { RecordEntry, RecordType, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatMeasure } from '@/lib/measures';

import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { RecordTypeForm } from './RecordTypeForm';
import { Row } from './Row';
import { Sparkline } from './Sparkline';
import { SystemButton } from './SystemButton';
import { colors, fonts, space, text } from './theme';

const ENTRIES_SHOWN = 5;
const POINTS_SHOWN = 12;

export function RecordList({ state, today }: { state: State; today: string }) {
  const [adding, setAdding] = useState(false);
  const paid = paidRecords(state);
  const types = [...state.recordTypes].sort((a, b) => Number(b.active) - Number(a.active));
  return (
    <Panel title="Personal records">
      {types.map((type) => (
        <RecordCard key={type.id} type={type} state={state} today={today} paid={paid} />
      ))}
      {adding ? (
        <RecordTypeForm onDone={() => setAdding(false)} />
      ) : (
        <SystemButton label="New record type" tone="quiet" onPress={() => setAdding(true)} />
      )}
    </Panel>
  );
}

/** The set as it was done, for example '100 kg × 5'. */
const setText = (type: RecordType, entry: RecordEntry) =>
  type.measure === 'e1rm'
    ? `${formatMeasure('e1rm', entry.weightG!)} × ${entry.reps}`
    : formatMeasure(type.measure, recordValue(type, entry)!);

type CardProps = { type: RecordType; state: State; today: string; paid: Set<string> };

function RecordCard({ type, state, today, paid }: CardProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  const entries = state.recordEntries.filter((entry) => entry.recordTypeId === type.id && !entry.voided);
  const values = entries.map((entry) => recordValue(type, entry)).filter((value) => value !== null);
  const best = bestRecord(type, entries);
  const next = nextRecord(type, entries, today, paid);
  const last = entries.at(-1);
  const isRecord = last !== undefined && paid.has(last.id);
  const summary = best === null ? (last ? 'No best yet' : 'No entry') : formatMeasure(type.measure, best);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${type.name}, best ${summary}${isRecord ? ', new record' : ''}${type.active ? '' : ', archived'}`}
        onPress={() => setOpen(!open)}
        style={styles.head}>
        <View style={styles.name}>
          <View style={styles.title}>
            <Text style={[text.body, !type.active && styles.archived]}>{type.name}</Text>
            {isRecord && <Text style={styles.badge}>PR</Text>}
          </View>
          <Text style={text.muted}>
            {[last && `Last ${setText(type, last)} · ${formatDate(last.date)}`, !type.active && 'archived'].filter(Boolean).join(' · ') ||
              'The first entry is your baseline.'}
          </Text>
        </View>
        <Text style={best === null ? text.muted : text.value}>{summary}</Text>
      </Pressable>
      {values.length > 1 && <Sparkline values={values.slice(-POINTS_SHOWN)} lowerIsBetter={type.measure === 'time'} />}
      {open && !editing && (
        <>
          {type.active && next && next.value > 0 && (
            <Row
              label="Next STR +1"
              value={`${next.above ? 'better than ' : ''}${formatMeasure(type.measure, next.value)}${next.paidThisWeek ? ' · from Monday' : ''}`}
            />
          )}
          {entries.slice(-ENTRIES_SHOWN).reverse().map((entry) => (
            <Entry key={entry.id} type={type} entry={entry} isRecord={paid.has(entry.id)} removable={entry.date === today} />
          ))}
          <SystemButton label="Edit" tone="quiet" onPress={() => setEditing(true)} />
        </>
      )}
      {open && editing && <RecordTypeForm type={type} onDone={() => setEditing(false)} />}
    </View>
  );
}

type EntryProps = { type: RecordType; entry: RecordEntry; isRecord: boolean; removable: boolean };

function Entry({ type, entry, isRecord, removable }: EntryProps) {
  const { act, problem } = useAction();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <View style={styles.title}>
        <Text style={[text.muted, styles.name]}>{formatDate(entry.date)}</Text>
        {isRecord && <Text style={styles.badge}>PR</Text>}
        <Text style={text.body}>{setText(type, entry)}</Text>
      </View>
      {removable && !asking && <SystemButton label="Remove" tone="quiet" onPress={() => setAsking(true)} />}
      {asking && (
        <>
          <Text style={text.body}>Remove this entry?{isRecord ? ' Its STR point goes too.' : ''}</Text>
          <View style={styles.buttons}>
            <SystemButton label="Keep" tone="quiet" onPress={() => setAsking(false)} />
            <SystemButton label="Yes, remove" onPress={() => act((state, now) => voidRecord(state, now, entry.id))} />
          </View>
        </>
      )}
      <Problem text={problem} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.navyDeep, paddingBottom: space.sm },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1 },
  archived: { color: colors.muted },
  badge: {
    color: colors.glowBlue,
    fontFamily: fonts.label,
    fontSize: 13,
    borderWidth: 1,
    borderColor: colors.systemBlue,
    paddingHorizontal: space.xs,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
