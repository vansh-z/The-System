import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { dateOf } from '@/engine/dates';
import { timeline, type LogEntry } from '@/engine/log';
import type { State } from '@/engine/types';
import { formatDate } from '@/lib/clock';

import { Choices } from './Choices';
import { logLine } from './logText';
import { Panel } from './Panel';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'quests', label: 'Quests' },
  { value: 'stats', label: 'Stats' },
  { value: 'titles', label: 'Levels & titles' },
  { value: 'money', label: 'Money' },
  { value: 'changes', label: 'Changes' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const fits: Record<Filter, (entry: LogEntry) => boolean> = {
  all: () => true,
  quests: (entry) => entry.kind === 'quest' || (entry.kind === 'gain' && /^(quest|clear):/.test(entry.source)),
  stats: (entry) => entry.kind === 'gain' && entry.stats.length > 0,
  titles: (entry) => entry.kind === 'level' || entry.kind === 'unlock',
  money: (entry) => entry.kind === 'money' || entry.kind === 'penalty',
  changes: (entry) => entry.kind === 'change',
};

const DAYS = 3;

export function LogTimeline({ state }: { state: State }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(DAYS);
  const entries = useMemo(() => timeline(state), [state]);
  const days = useMemo(() => {
    const found = new Map<string, LogEntry[]>();
    for (const entry of entries.filter(fits[filter])) {
      const date = dateOf(entry.at);
      found.set(date, [...(found.get(date) ?? []), entry]);
    }
    return [...found];
  }, [entries, filter]);
  return (
    <>
      <Choices
        label="Filter"
        options={FILTERS}
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setShown(DAYS);
        }}
      />
      {days.length === 0 && (
        <Panel title="System log">
          <Text style={text.muted}>Nothing here yet.</Text>
        </Panel>
      )}
      {days.slice(0, shown).map(([date, list]) => (
        <Panel key={date} title={`${formatDate(date)} ${date.slice(0, 4)}`}>
          {list.map((entry) => (
            <Line key={entry.id} entry={entry} state={state} />
          ))}
        </Panel>
      ))}
      {days.length > shown && <SystemButton label="Earlier" tone="quiet" onPress={() => setShown(shown + DAYS)} />}
    </>
  );
}

function Line({ entry, state }: { entry: LogEntry; state: State }) {
  const { title, detail, value, danger } = logLine(entry, state);
  return (
    <View accessible style={styles.line}>
      <Text style={[text.muted, styles.time]}>{entry.at.slice(11)}</Text>
      <View style={styles.what}>
        <Text style={text.body}>{title}</Text>
        {detail && <Text style={[text.muted, danger && styles.danger]}>{detail}</Text>}
      </View>
      {value && <Text style={[text.body, danger && styles.danger]}>{value}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: space.sm, paddingVertical: space.xs },
  time: { minWidth: 40, lineHeight: 22 },
  what: { flex: 1 },
  danger: { color: colors.danger },
});
