import { useState } from 'react';

import { dateOf } from '@/engine/dates';
import { Charts } from '@/ui/Charts';
import { Choices } from '@/ui/Choices';
import { useGameState } from '@/ui/GameProvider';
import { LogTimeline } from '@/ui/LogTimeline';
import { Screen } from '@/ui/Screen';

const VIEWS = [
  { value: 'history', label: 'History' },
  { value: 'charts', label: 'Charts' },
] as const;

export default function LogScreen() {
  const state = useGameState();
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('history');
  return (
    <Screen>
      <Choices label="Log view" options={VIEWS} value={view} onChange={setView} />
      {view === 'history' ? <LogTimeline state={state} /> : <Charts state={state} today={dateOf(state.settings.lastTickAt!)} />}
    </Screen>
  );
}
