import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { JOURNEY_START } from '@/config/rules';
import { addDays, eachDay, weekStart } from '@/engine/dates';
import { isRestDay, scheduleOn } from '@/engine/quests';
import type { QuestInstance, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';

import { DaysOff, kindText } from './DaysOff';
import { Panel } from './Panel';
import { deadlineText, QuestRow } from './QuestRow';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

/** Seven days with rest days and days off. Past days open their quests, for a correction. */
export function WeekSchedule({ state, today }: { state: State; today: string }) {
  const thisWeek = weekStart(today);
  const [monday, setMonday] = useState(thisWeek);
  const [open, setOpen] = useState<string | null>(today);
  const goals = state.instances.filter((quest) => quest.category === 'weekly' && quest.periodStart === monday);
  return (
    <>
      <Panel title={monday === thisWeek ? 'This week' : `Week of ${formatDate(monday)}`}>
        <View style={styles.buttons}>
          <SystemButton label="Earlier" tone="quiet" disabled={monday <= JOURNEY_START} onPress={() => setMonday(addDays(monday, -7))} />
          <SystemButton label="Later" tone="quiet" onPress={() => setMonday(addDays(monday, 7))} />
        </View>
        {eachDay(monday, addDays(monday, 6)).map((date) => (
          <Day key={date} date={date} state={state} today={today} open={open === date} onToggle={() => setOpen(open === date ? null : date)} />
        ))}
      </Panel>
      {monday < thisWeek && goals.length > 0 && (
        <Panel title="Goals of that week">
          {goals.map((quest) => (
            <QuestRow key={quest.id} quest={quest} />
          ))}
        </Panel>
      )}
      <DaysOff overrides={state.overrides} today={today} />
    </>
  );
}

type DayProps = { date: string; state: State; today: string; open: boolean; onToggle: () => void };

function Day({ date, state, today, open, onToggle }: DayProps) {
  const quests = scheduleOn(state, date);
  const override = state.overrides.find((o) => o.startDate <= date && o.endDate >= date);
  const done = quests.filter((quest) => quest.status === 'COMPLETED').length;
  const failed = quests.filter((quest) => quest.status === 'FAILED').length;
  const summary = [
    date > today ? `${quests.length} quests` : `${done}/${quests.length} done`,
    failed > 0 && `${failed} failed`,
    override ? kindText(override.kind) : isRestDay(state.settings, date) && 'Rest day',
  ]
    .filter(Boolean)
    .join(' · ');
  const stored = new Set(state.instances.map(({ id }) => id));
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.day}>
        <Text style={[text.value, date < today && styles.past]}>{formatDate(date)}</Text>
        <Text style={[text.muted, styles.summary]}>{summary}</Text>
      </Pressable>
      {open && quests.length === 0 && <Text style={text.muted}>Nothing planned.</Text>}
      {open &&
        quests.map((quest) =>
          stored.has(quest.id) ? <QuestRow key={quest.id} quest={quest} when={deadlineText(quest)} /> : <PlannedRow key={quest.id} quest={quest} />,
        )}
    </View>
  );
}

/** A quest of a day ahead. It can't be answered yet, so it opens the editor. */
function PlannedRow({ quest }: { quest: QuestInstance }) {
  const row = (
    <>
      <Text style={text.body}>{quest.name}</Text>
      <Text style={text.muted}>{quest.timeStart ?? 'Any time'}</Text>
    </>
  );
  if (quest.category === 'todo') return <View style={styles.planned}>{row}</View>;
  return (
    <Link href={{ pathname: '/template/[id]', params: { id: quest.templateId } }} asChild>
      <Pressable accessibilityLabel={`Edit ${quest.name}, ${quest.timeStart ?? 'any time'}`} style={styles.planned}>
        {row}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: space.md },
  day: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.navyDeep },
  summary: { flex: 1, textAlign: 'right' },
  past: { color: colors.muted },
  planned: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.navyDeep,
  },
});
