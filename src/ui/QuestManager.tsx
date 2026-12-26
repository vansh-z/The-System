import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isRetired } from '@/engine/manage';
import type { Category, QuestTemplate } from '@/engine/types';
import { scheduleText } from '@/lib/schedule';

import { Choices } from './Choices';
import { Panel } from './Panel';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

const LISTS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'side', label: 'Side' },
  { value: 'archived', label: 'Archived' },
] as const;
type List = (typeof LISTS)[number]['value'];

export const newQuest = (category: Category) => router.navigate({ pathname: '/template/[id]', params: { id: 'new', category } });

/** Every repeating quest, to edit, pause or archive. Milestones and urgent quests open from their own lists. */
export function QuestManager({ templates, today }: { templates: QuestTemplate[]; today: string }) {
  const [list, setList] = useState<List>('daily');
  const shown = templates
    .filter((quest) => quest.category !== 'todo')
    .filter((quest) => (list === 'archived' ? quest.status === 'archived' : quest.category === list && quest.status !== 'archived'))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <Panel title="Edit quests">
      <Choices label="Kind of quest" options={LISTS} value={list} onChange={setList} />
      {list !== 'archived' && <SystemButton label={`New ${list} quest`} tone="quiet" onPress={() => newQuest(list)} />}
      {shown.length === 0 && <Text style={text.muted}>Nothing here.</Text>}
      {shown.map((quest) => (
        <Item key={quest.id} quest={quest} today={today} />
      ))}
    </Panel>
  );
}

function Item({ quest, today }: { quest: QuestTemplate; today: string }) {
  const off = quest.status !== 'active' ? quest.status : isRetired(quest, today) ? 'finished' : null;
  const time = [quest.timeStart, quest.timeEnd].filter(Boolean).join('–');
  const detail = [scheduleText(quest.recurrence), time, off].filter(Boolean).join(' · ');
  return (
    <Link href={{ pathname: '/template/[id]', params: { id: quest.id } }} asChild>
      <Pressable accessibilityLabel={`Edit ${quest.name}, ${detail}`} style={styles.row}>
        <View style={styles.name}>
          <Text style={[text.body, off !== null && styles.off]}>{quest.name}</Text>
          <Text style={text.muted}>{detail}</Text>
        </View>
        <Text style={text.label}>Edit</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.navyDeep },
  name: { flex: 1 },
  off: { color: colors.muted },
});
