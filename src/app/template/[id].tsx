import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CHAINS } from '@/config/rules';
import { dateOf } from '@/engine/dates';
import { BLANK_TEMPLATE } from '@/engine/quests';
import type { Category, QuestTemplate, Recurrence } from '@/engine/types';
import { newId } from '@/lib/id';
import { useGameState } from '@/ui/GameProvider';
import { QuestForm } from '@/ui/QuestForm';
import { Screen } from '@/ui/Screen';
import { useSoundOnOpen } from '@/ui/useSound';

const RECURRENCE: Partial<Record<Category, Recurrence>> = {
  daily: { kind: 'weekly', days: [1, 2, 3, 4, 5, 6, 7] },
  weekly: { kind: 'period', period: 'week' },
  monthly: { kind: 'monthly', day: 1 },
  side: { kind: 'period', period: 'month' },
};

/** A link can ask for anything. */
const CATEGORIES: Category[] = ['daily', 'weekly', 'monthly', 'side', 'main', 'urgent'];

/** What a new quest starts from. Urgent quests cost money by default (plan §8.7). */
function blankQuest(category: Category, finePaise: number): QuestTemplate {
  const urgent = category === 'urgent';
  return {
    ...BLANK_TEMPLATE,
    id: newId('quest'),
    category,
    recurrence: RECURRENCE[category] ?? { kind: 'once' },
    chain: category === 'main' ? CHAINS[0].id : null,
    xp: category === 'main' ? 40 : urgent ? 20 : 10,
    mandatory: urgent,
    penaltyPaise: urgent ? finePaise : 0,
  };
}

/** The quest editor: `/template/D09` edits a quest, `/template/new?category=daily` adds one. */
export default function QuestEditorScreen() {
  const { id, category } = useLocalSearchParams<{ id: string; category?: Category }>();
  const state = useGameState();
  useSoundOnOpen('panel');
  // Kept as it was when the editor opened, so a change elsewhere can't swap the form while typing.
  const [quest] = useState(
    () =>
      state.templates.find((template) => template.id === id) ??
      (id === 'new' ? blankQuest(category && CATEGORIES.includes(category) ? category : 'daily', state.settings.penaltyPerQuestPaise) : null),
  );
  const close = () => (router.canGoBack() ? router.back() : router.replace('/quests'));
  if (!quest) return <Redirect href="/quests" />;
  return (
    <Screen>
      <QuestForm quest={quest} state={state} today={dateOf(state.settings.lastTickAt!)} onDone={close} />
    </Screen>
  );
}
