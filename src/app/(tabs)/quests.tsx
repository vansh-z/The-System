import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { JOURNEY_START } from '@/config/rules';
import { dateOf } from '@/engine/dates';
import { DAY_PARTS, dayResults, partOfDay, questsIn, questsOn, stillOpen } from '@/engine/quests';
import type { QuestInstance } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { Choices } from '@/ui/Choices';
import { useGameState } from '@/ui/GameProvider';
import { JourneyCountdown } from '@/ui/JourneyCountdown';
import { Panel } from '@/ui/Panel';
import { QuestRow } from '@/ui/QuestRow';
import { Screen } from '@/ui/Screen';
import { TodoForm } from '@/ui/TodoForm';
import { space, text } from '@/ui/theme';

const TABS = [
  { value: 'today', label: 'Today' },
  { value: 'weekly', label: 'Week' },
  { value: 'monthly', label: 'Month' },
  { value: 'main', label: 'Main' },
  { value: 'side', label: 'Side' },
] as const;
type Tab = (typeof TABS)[number]['value'];

const TITLES = { weekly: 'Weekly goals', monthly: 'This month', side: 'Side quests' } as const;
const CHAINS = [
  { chain: 'germany', title: 'Operation Germany' },
  { chain: 'engineer', title: "Engineer's Path" },
  { chain: 'physical', title: 'Physical Development' },
] as const;

export default function QuestsScreen() {
  const { instances, templates, settings } = useGameState();
  const [tab, setTab] = useState<Tab>('today');
  const at = settings.lastTickAt!;
  const today = dateOf(at);

  if (today < JOURNEY_START) {
    return (
      <Screen>
        <JourneyCountdown today={today} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Choices label="Quest list" options={TABS} value={tab} onChange={setTab} />
      {tab === 'today' && (
        <>
          <TodoForm today={today} templates={templates} />
          <Today instances={instances} at={at} />
        </>
      )}
      {tab === 'main' &&
        CHAINS.map(({ chain, title }) => (
          <QuestList key={chain} title={title} quests={questsIn(instances, 'main', today).filter((q) => q.chain === chain)} />
        ))}
      {tab !== 'today' && tab !== 'main' && <QuestList title={TITLES[tab]} quests={questsIn(instances, tab, today)} />}
    </Screen>
  );
}

function Today({ instances, at }: { instances: QuestInstance[]; at: string }) {
  const today = dateOf(at);
  const quests = questsOn(instances, today);
  const open = stillOpen(instances, at);
  const day = dayResults(instances).find((result) => result.date === today);
  return (
    <>
      {open.length > 0 && (
        <Panel title="Still open">
          {open.map((quest) => (
            <QuestRow key={quest.id} quest={quest} when={formatDate(quest.scheduledDate)} />
          ))}
        </Panel>
      )}
      <Panel title="Daily Quest" alert>
        <Text style={text.muted}>
          {formatDate(today)} · {day ? `${day.done}/${day.done + day.missed + day.open} mandatory quests done` : 'no mandatory quests'}
        </Text>
        {DAY_PARTS.map((part) => {
          const group = quests.filter((quest) => partOfDay(quest.timeStart) === part);
          return (
            group.length > 0 && (
              <View key={part} style={styles.group}>
                <Text accessibilityRole="header" style={text.label}>
                  {part}
                </Text>
                {group.map((quest) => (
                  <QuestRow key={quest.id} quest={quest} />
                ))}
              </View>
            )
          );
        })}
      </Panel>
    </>
  );
}

function QuestList({ title, quests }: { title: string; quests: QuestInstance[] }) {
  const done = quests.filter((quest) => quest.status === 'COMPLETED').length;
  return (
    <Panel title={title}>
      <Text style={text.muted}>
        {quests.length > 0 ? `${done}/${quests.length} done` : 'Nothing here yet. Goals start with the next full week or month.'}
      </Text>
      {quests.map((quest) => (
        <QuestRow key={quest.id} quest={quest} when={quest.dueDate ? `due ${formatDate(quest.dueDate)}` : undefined} />
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({ group: { marginTop: space.sm } });
