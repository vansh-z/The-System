import { Text } from 'react-native';

import { JOURNEY_START } from '@/config/rules';
import { daysBetween } from '@/engine/dates';
import { formatDate } from '@/lib/clock';

import { Panel } from './Panel';
import { text } from './theme';

/** Shown during the trial, until day 1. */
export function JourneyCountdown({ today }: { today: string }) {
  const days = daysBetween(today, JOURNEY_START);
  return (
    <Panel title="Notification" alert>
      <Text style={text.body}>
        This is a trial. Your journey begins on {formatDate(JOURNEY_START)} {JOURNEY_START.slice(0, 4)}.
      </Text>
      <Text style={text.value}>{days === 1 ? '1 day left' : `${days} days left`}</Text>
      <Text style={text.muted}>Everything starts again that day: level, stats, quests and money. Your name, opening balances and pay dates stay.</Text>
    </Panel>
  );
}
