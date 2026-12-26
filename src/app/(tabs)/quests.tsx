import { StyleSheet, Text, View } from 'react-native';

import { questsOn } from '@/engine/quests';
import type { QuestInstance, QuestStatus } from '@/engine/types';
import { localTime } from '@/lib/clock';
import { useGameState } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { Screen } from '@/ui/Screen';
import { colors, space, text } from '@/ui/theme';

const MARK: Record<QuestStatus, string> = { PENDING: '☐', COMPLETED: '✓', FAILED: '✕', EXCUSED: '–', RESCHEDULED: '–' };

/** Today's list, read-only. Opening, completing and failing a quest arrive in Phase 3. */
export default function QuestsScreen() {
  const { instances } = useGameState();
  const { date } = localTime(new Date());
  const quests = questsOn(instances, date);
  const mandatory = quests.filter((quest) => quest.mandatory);
  const done = mandatory.filter((quest) => quest.status === 'COMPLETED').length;
  return (
    <Screen>
      <Panel title="Daily Quest" alert>
        <Text style={text.muted}>
          {date} · {done}/{mandatory.length} mandatory quests done
        </Text>
        {quests.map((quest) => (
          <QuestRow key={quest.id} quest={quest} />
        ))}
      </Panel>
    </Screen>
  );
}

function QuestRow({ quest }: { quest: QuestInstance }) {
  const xp = quest.xpTiers ? `${quest.xpTiers.easy}–${quest.xpTiers.hard}` : quest.xp;
  const reward = quest.stat ? `${xp} XP · ${quest.stat}` : `${xp} XP`;
  return (
    <View
      accessible
      accessibilityLabel={`${quest.name}, ${quest.status.toLowerCase()}, ${reward}${quest.penaltyPaise ? ', penalty ₹100' : ''}`}
      style={styles.row}>
      <Text style={[text.value, quest.status === 'FAILED' && styles.danger]}>{MARK[quest.status]}</Text>
      <View style={styles.name}>
        <Text style={text.body}>{quest.name}</Text>
        <Text style={text.muted}>
          {quest.timeStart ?? 'Anytime'} · {reward}
        </Text>
      </View>
      {quest.penaltyPaise > 0 && <Text style={[text.label, styles.danger]}>₹100</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    borderTopWidth: 1,
    borderTopColor: colors.navyDeep,
  },
  name: { flex: 1 },
  danger: { color: colors.danger },
});
