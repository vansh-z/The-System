import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BONUS_LEVELS } from '@/config/rules';
import { penaltyAmount } from '@/engine/penalties';
import { questXp } from '@/engine/quests';
import type { QuestInstance, QuestStatus, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR } from '@/lib/money';

import { useGameState } from './GameProvider';
import { featReward } from './messages';
import { colors, space, text } from './theme';

const MARK: Record<QuestStatus, string> = { PENDING: '☐', COMPLETED: '✓', FAILED: '✕', EXCUSED: '–', RESCHEDULED: '–' };

/** What a miss did cost, or would cost now. The caps can lower it to nothing. */
export function missCost(state: State, quest: QuestInstance): number {
  if (!quest.mandatory || quest.onRestDay || quest.penaltyPaise === 0) return 0;
  const charged = state.penalties.find((row) => row.instanceId === quest.id && row.status !== 'voided');
  return charged?.amountPaise ?? penaltyAmount(state, quest.penaltyPaise, quest.scheduledDate);
}

/** When an urgent quest ends, for example 'Wed 6 Jan 17:00'. Other quests have no deadline. */
export const deadlineText = ({ category, lockAt }: QuestInstance) =>
  category === 'urgent' && lockAt !== null ? `${formatDate(lockAt.slice(0, 10))} ${lockAt.slice(11)}` : undefined;

/** One line of a quest list. Tapping it opens QUEST INFO. */
export function QuestRow({ quest, when }: { quest: QuestInstance; when?: string }) {
  const more = BONUS_LEVELS[quest.templateId] && quest.distanceM === null ? '+' : '';
  const xp = quest.xpTiers ? `${quest.xpTiers.easy}–${quest.xpTiers.hard}` : `${questXp(quest)}${more}`;
  const reward = quest.statXp ? featReward(quest.xp, quest.statXp) : quest.stat ? `${xp} XP · ${quest.stat}` : `${xp} XP`;
  const time = when ?? quest.timeStart;
  const atStake = quest.status === 'PENDING' || quest.status === 'FAILED';
  const cost = missCost(useGameState(), quest);
  const penalty = atStake && cost > 0 ? formatINR(cost) : null;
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
