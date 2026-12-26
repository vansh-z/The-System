import { Redirect, useLocalSearchParams } from 'expo-router';

import { useGameState } from '@/ui/GameProvider';
import { QuestPanel } from '@/ui/QuestPanel';
import { Screen } from '@/ui/Screen';
import { useSoundOnOpen } from '@/ui/useSound';

export default function QuestInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useGameState();
  useSoundOnOpen('quest');
  const quest = state.instances.find((instance) => instance.id === id);
  if (!quest) return <Redirect href="/quests" />;
  return (
    <Screen>
      {/* A new status starts the form afresh. */}
      <QuestPanel key={quest.status} quest={quest} state={state} />
    </Screen>
  );
}
