import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { saveHabit } from '@/engine/actions';
import { habitStreak, nextMilestone } from '@/engine/streaks';
import type { State, StreakHabit } from '@/engine/types';
import { newId } from '@/lib/id';

import { Bar } from './Bar';
import { Choices } from './Choices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

export function StreakList({ state }: { state: State }) {
  const [adding, setAdding] = useState(false);
  const habits = [...state.habits].sort((a, b) => Number(b.active) - Number(a.active));
  return (
    <Panel title="Streaks">
      <Text style={text.muted}>Each milestone gives DET +1 once per streak. After a break, pass your best to earn the next.</Text>
      {habits.map((habit) => (
        <HabitCard key={habit.id} habit={habit} state={state} />
      ))}
      {adding ? (
        <NewHabit state={state} onDone={() => setAdding(false)} />
      ) : (
        <SystemButton label="New streak" tone="quiet" onPress={() => setAdding(true)} />
      )}
    </Panel>
  );
}

function HabitCard({ habit, state }: { habit: StreakHabit; state: State }) {
  const [editing, setEditing] = useState(false);
  const { current, best } = habitStreak(habit, state.instances);
  const next = nextMilestone(best);
  const detail = habit.active ? `Best ${days(best)} · DET +1 at ${next}, in ${days(next - current)}` : `Best ${days(best)} · off`;
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: editing }}
        accessibilityLabel={`${habit.name}, ${days(current)}. ${detail}`}
        accessibilityHint="Opens the settings of this streak."
        onPress={() => setEditing(!editing)}
        style={styles.head}>
        <View style={styles.name}>
          <Text style={[text.body, !habit.active && styles.off]}>{habit.name}</Text>
          <Text style={text.muted}>{detail}</Text>
        </View>
        <Text style={habit.active ? text.value : text.muted}>{current}</Text>
      </Pressable>
      {habit.active && <Bar label={`${habit.name}, ${current} of ${next} days`} value={current} max={next} />}
      {editing && <EditHabit habit={habit} state={state} onDone={() => setEditing(false)} />}
    </View>
  );
}

function EditHabit({ habit, state, onDone }: { habit: StreakHabit; state: State; onDone: () => void }) {
  const { act, problem } = useAction();
  const [name, setName] = useState(habit.name);
  const quests = habit.templateIds.map((id) => state.templates.find((template) => template.id === id)?.name ?? id);
  const save = (change: Partial<StreakHabit>) => {
    if (act((s, now) => saveHabit(s, now, { ...habit, name, ...change }))) onDone();
  };
  return (
    <>
      <Field label="Name" hint={`Counts: ${quests.join(', ')}`} value={name} onChange={setName} maxLength={40} />
      <View style={styles.buttons}>
        <SystemButton label={habit.active ? 'Switch off' : 'Switch on'} tone="quiet" onPress={() => save({ active: !habit.active })} />
        <SystemButton label="Save" onPress={() => save({})} />
      </View>
      <Problem text={problem} />
    </>
  );
}

function NewHabit({ state, onDone }: { state: State; onDone: () => void }) {
  const { act, problem } = useAction();
  const [id] = useState(() => newId('habit'));
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);

  const tracked = new Set(state.habits.flatMap((habit) => habit.templateIds));
  const free = state.templates.filter((t) => t.category === 'daily' && t.status !== 'archived' && !tracked.has(t.id));
  const firstName = free.find((template) => template.id === chosen[0])?.name ?? '';

  const toggle = (quest: string) => setChosen(chosen.includes(quest) ? chosen.filter((q) => q !== quest) : [...chosen, quest]);
  const save = () => {
    if (act((s, now) => saveHabit(s, now, { id, name: name.trim() || firstName || 'Streak', templateIds: chosen, active: true }))) onDone();
  };
  return (
    <>
      <Text style={text.body}>Choose the quests that must all be done each day. Past days count.</Text>
      <Choices label="Quests" options={free.map((t) => ({ value: t.id, label: t.name }))} value={chosen} onChange={toggle} />
      <Field label="Name (optional)" placeholder={firstName} value={name} onChange={setName} maxLength={40} />
      <View style={styles.buttons}>
        <SystemButton label="Cancel" tone="quiet" onPress={onDone} />
        <SystemButton label="Track" onPress={save} />
      </View>
      <Problem text={problem} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.navyDeep, paddingBottom: space.sm },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  name: { flex: 1 },
  off: { color: colors.muted },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
