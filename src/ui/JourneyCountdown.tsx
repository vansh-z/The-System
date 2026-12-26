import { Text } from 'react-native';

import { JOURNEY_START } from '@/config/rules';
import { daysBetween } from '@/engine/dates';
import { formatDate } from '@/lib/clock';

import { Panel } from './Panel';
import { text } from './theme';

/** Shown instead of quests until day 1. */
export function JourneyCountdown({ today }: { today: string }) {
  const days = daysBetween(today, JOURNEY_START);
  return (
    <Panel title="Notification" alert>
      <Text style={text.body}>
        Your journey begins on {formatDate(JOURNEY_START)} {JOURNEY_START.slice(0, 4)}.
      </Text>
      <Text style={text.value}>{days === 1 ? '1 day left' : `${days} days left`}</Text>
      <Text style={text.muted}>No quests and no penalties until then.</Text>
    </Panel>
  );
}
