import { useState } from 'react';

import { dateOf } from '@/engine/dates';
import { Choices } from '@/ui/Choices';
import { useGameState } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { RankPanels } from '@/ui/RankPanels';
import { RecordForm } from '@/ui/RecordForm';
import { RecordList } from '@/ui/RecordList';
import { Screen } from '@/ui/Screen';
import { StreakList } from '@/ui/StreakList';
import { TitleList } from '@/ui/TitleList';

const TABS = [
  { value: 'records', label: 'Records' },
  { value: 'streaks', label: 'Streaks' },
  { value: 'titles', label: 'Titles' },
  { value: 'rank', label: 'Rank' },
] as const;
type Tab = (typeof TABS)[number]['value'];

export default function RecordsScreen() {
  const state = useGameState();
  const [tab, setTab] = useState<Tab>('records');
  return (
    <Screen>
      <Choices label="Records view" options={TABS} value={tab} onChange={setTab} />
      {tab === 'records' && (
        <>
          <Panel title="Log a record">
            <RecordForm state={state} />
          </Panel>
          <RecordList state={state} today={dateOf(state.settings.lastTickAt!)} />
        </>
      )}
      {tab === 'streaks' && <StreakList state={state} />}
      {tab === 'titles' && <TitleList state={state} />}
      {tab === 'rank' && <RankPanels state={state} />}
    </Screen>
  );
}
