import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CHAINS, JOURNEY_START } from '@/config/rules';
import { dateOf } from '@/engine/dates';
import { DAY_PARTS, dayResults, partOfDay, questsIn, questsOn, stillOpen } from '@/engine/quests';
import type { QuestInstance } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { Choices } from '@/ui/Choices';
import { useGameState } from '@/ui/GameProvider';
import { JourneyCountdown } from '@/ui/JourneyCountdown';
import { Panel } from '@/ui/Panel';
import { newQuest, QuestManager } from '@/ui/QuestManager';
import { deadlineText, QuestRow } from '@/ui/QuestRow';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { TodoForm } from '@/ui/TodoForm';
import { space, text } from '@/ui/theme';
import { WeekSchedule } from '@/ui/WeekSchedule';

const TABS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Week' },
  { value: 'weekly', label: 'Goals' },
  { value: 'monthly', label: 'Month' },
  { value: 'main', label: 'Main' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'side', label: 'Side' },
  { value: 'edit', label: 'Edit' },
] as const;
type Tab = (typeof TABS)[number]['value'];

const LISTS = { weekly: 'Weekly goals', monthly: 'This month', side: 'Side quests' } as const;

export default function QuestsScreen() {
  const state = useGameState();
  const { instances, templates, settings } = state;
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
      {tab === 'week' && <WeekSchedule state={state} today={today} />}
      {tab === 'main' && (
        <>
          <SystemButton label="New milestone" tone="quiet" onPress={() => newQuest('main')} />
          {CHAINS.map(({ id, title }) => (
            <QuestList
              key={id}
              title={title}
              quests={questsIn(instances, 'main', today).filter((q) => q.chain === id)}
              empty="No milestones yet. Add the first one above."
            />
          ))}
        </>
      )}
      {tab === 'urgent' && (
        <>
          <SystemButton label="New urgent quest" tone="quiet" onPress={() => newQuest('urgent')} />
          <QuestList title="Urgent quests" quests={questsIn(instances, 'urgent', today)} empty="No deadline is waiting." />
        </>
      )}
      {(tab === 'weekly' || tab === 'monthly' || tab === 'side') && (
        <QuestList title={LISTS[tab]} quests={questsIn(instances, tab, today)} empty="Nothing here yet. Goals start with the next full week or month." />
      )}
      {tab === 'edit' && <QuestManager templates={templates} today={today} />}
    </Screen>
  );
}

function Today({ instances, at }: { instances: QuestInstance[]; at: string }) {
  const today = dateOf(at);
  const quests = questsOn(instances, today);
  const open = stillOpen(instances, at);
  const day = dayResults(instances).find((result) => result.date === today);
  const total = day ? day.done + day.missed + day.open : 0;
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
          {formatDate(today)} · {total > 0 ? `${day!.done}/${total} mandatory quests done` : 'no mandatory quests'}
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

function QuestList({ title, quests, empty }: { title: string; quests: QuestInstance[]; empty: string }) {
  const done = quests.filter((quest) => quest.status === 'COMPLETED').length;
  return (
    <Panel title={title}>
      <Text style={text.muted}>
        {quests.length > 0 ? `${done}/${quests.length} done` : empty}
      </Text>
      {quests.map((quest) => (
        <QuestRow key={quest.id} quest={quest} when={quest.dueDate ? `due ${formatDate(quest.dueDate)}` : deadlineText(quest)} />
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({ group: { marginTop: space.sm } });
