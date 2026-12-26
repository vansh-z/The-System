import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { QuestInstance, QuestStatus } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR } from '@/lib/money';

import { colors, space, text } from './theme';

const MARK: Record<QuestStatus, string> = { PENDING: '☐', COMPLETED: '✓', FAILED: '✕', EXCUSED: '–', RESCHEDULED: '–' };

export const costsMoney = (quest: QuestInstance) => quest.mandatory && !quest.onRestDay && quest.penaltyPaise > 0;

/** When an urgent quest ends, for example 'Wed 6 Jan 17:00'. Other quests have no deadline. */
export const deadlineText = ({ category, lockAt }: QuestInstance) =>
  category === 'urgent' && lockAt !== null ? `${formatDate(lockAt.slice(0, 10))} ${lockAt.slice(11)}` : undefined;

/** One line of a quest list. Tapping it opens QUEST INFO. */
export function QuestRow({ quest, when }: { quest: QuestInstance; when?: string }) {
  const xp = quest.xpTiers ? `${quest.xpTiers.easy}–${quest.xpTiers.hard}` : quest.xp;
  const reward = quest.stat ? `${xp} XP · ${quest.stat}` : `${xp} XP`;
  const time = when ?? quest.timeStart;
  const atStake = quest.status === 'PENDING' || quest.status === 'FAILED';
  const penalty = atStake && costsMoney(quest) ? formatINR(quest.penaltyPaise) : null;
  return (
    <Link href={{ pathname: '/quest/[id]', params: { id: quest.id } }} asChild>
      <Pressable
        accessibilityLabel={`${quest.name}, ${quest.status.toLowerCase()}, ${reward}${penalty ? `, penalty ${penalty}` : ''}`}
        style={styles.row}>
        <Text style={[text.value, quest.status === 'FAILED' && styles.danger, quest.status === 'EXCUSED' && styles.muted]}>
          {MARK[quest.status]}
        </Text>
        <View style={styles.name}>
          <Text style={[text.body, quest.status !== 'PENDING' && styles.muted]}>{quest.name}</Text>
          <Text style={text.muted}>{time ? `${time} · ${reward}` : reward}</Text>
        </View>
        {penalty && <Text style={[text.label, styles.danger]}>{penalty}</Text>}
      </Pressable>
    </Link>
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
  muted: { color: colors.muted },
});
