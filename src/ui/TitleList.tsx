import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { achievementList, type AchievementEntry, type Progress } from '@/engine/achievements';
import { equipTitle } from '@/engine/actions';
import { dateOf } from '@/engine/dates';
import { status } from '@/engine/status';
import type { State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR } from '@/lib/money';

import { Bar } from './Bar';
import { Choices } from './Choices';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

/** '9 / 14', or '₹1,000 / ₹1,00,000'. */
export const progressText = ({ value, goal, money }: Progress): string => {
  const show = (n: number) => (money ? formatINR(n) : String(n));
  return `${show(Math.min(value, goal))} / ${show(goal)}`;
};

/** Every title: the unlocked ones to wear, and what the others still need. */
export function TitleList({ state }: { state: State }) {
  const { act, problem } = useAction();
  const [view, setView] = useState<'unlocked' | 'locked'>('unlocked');
  const all = useMemo(() => achievementList(state), [state]);
  const unlocked = all.filter(({ unlockedAt }) => unlockedAt !== null).sort((a, b) => b.unlockedAt!.localeCompare(a.unlockedAt!));
  const locked = all.filter(({ unlockedAt }) => unlockedAt === null);
  const { equippedTitle } = state.settings;
  return (
    <Panel title="Titles">
      <Row label="Wearing" value={status(state).title} />
      <Choices
        label="Titles shown"
        options={[
          { value: 'unlocked', label: `Unlocked ${unlocked.length}` },
          { value: 'locked', label: `Locked ${locked.length}` },
        ]}
        value={view}
        onChange={setView}
      />
      <Problem text={problem} />
      {(view === 'unlocked' ? unlocked : locked).map((entry) => (
        <Entry
          key={entry.id}
          entry={entry}
          worn={entry.wearId === equippedTitle}
          onWear={() => act((s, now) => equipTitle(s, now, entry.wearId!))}
        />
      ))}
    </Panel>
  );
}

function Entry({ entry, worn, onWear }: { entry: AchievementEntry; worn: boolean; onWear: () => void }) {
  const { title, how, value, goal, money, unlockedAt, times } = entry;
  const progress = unlockedAt === null && value !== null && goal !== null ? { value, goal, money } : null;
  return (
    <View style={styles.entry}>
      <View style={styles.head}>
        <View style={styles.name}>
          <Text style={[text.body, unlockedAt === null && styles.locked]}>{times > 1 ? `${title} × ${times}` : title}</Text>
          <Text style={text.muted}>{unlockedAt ? `${how} ${formatDate(dateOf(unlockedAt))}.` : how}</Text>
        </View>
        {unlockedAt && worn && <Text style={text.label}>Worn</Text>}
        {unlockedAt && !worn && (
          <View>
            <SystemButton label="Wear" spoken={`Wear ${title}`} tone="quiet" onPress={onWear} />
          </View>
        )}
        {progress && <Text style={text.muted}>{progressText(progress)}</Text>}
      </View>
      {progress && <Bar label={`${title}, ${progressText(progress)}`} value={progress.value} max={progress.goal} />}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.navyDeep, paddingVertical: space.sm },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  locked: { color: colors.muted },
});
