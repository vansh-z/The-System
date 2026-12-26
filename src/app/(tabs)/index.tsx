import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { ACHIEVEMENTS } from '@/config/achievements';
import { status } from '@/engine/status';
import { formatINR } from '@/lib/money';
import { useGameState } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { colors, space, text } from '@/ui/theme';

// Choosing a title arrives with achievements in Phase 7. Until then everyone wears the first one.
const TITLE = ACHIEVEMENTS.find(({ id }) => id === 'AWAKENED')!.title;

const STATS = [
  { key: 'HP', icon: 'favorite' },
  { key: 'INT', icon: 'menu_book' },
  { key: 'CHA', icon: 'auto_awesome' },
  { key: 'STR', icon: 'fitness_center' },
  { key: 'DET', icon: 'local_fire_department' },
] as const;

export default function StatusScreen() {
  const state = useGameState();
  const { level, xpInLevel, xpForNext, rank, job, stats, wealthPaise } = status(state);
  return (
    <Screen>
      <Panel title="Status" corners>
        <Row label="Name" value={state.settings.playerName} />
        <View style={styles.levelRow}>
          <Text style={text.label}>Level</Text>
          <Text style={text.big}>{String(level).padStart(2, '0')}</Text>
        </View>
        <Row label="Job" value={job ?? 'None'} />
        <Row label="Title" value={TITLE} />
        <Row label="Rank" value={rank} />
        <Text style={text.muted}>
          XP {xpInLevel} / {xpForNext}
        </Text>
        <View style={styles.track} accessibilityLabel={`Level ${level}, ${xpInLevel} of ${xpForNext} XP`}>
          <View style={[styles.fill, { width: `${(xpInLevel / xpForNext) * 100}%` }]} />
        </View>
        <View style={styles.grid}>
          {STATS.map((stat) => (
            <View key={stat.key} style={styles.stat} accessibilityLabel={`${stat.key} ${stats[stat.key]}`}>
              <SymbolView name={{ android: stat.icon }} tintColor={colors.glowBlue} size={20} />
              <Text style={text.label}>{stat.key}</Text>
              <Text style={text.value}>{stats[stat.key]}</Text>
            </View>
          ))}
          <View style={styles.stat} accessibilityLabel={`Wealth ${formatINR(wealthPaise)}`}>
            <SymbolView name={{ android: 'currency_rupee' }} tintColor={colors.glowBlue} size={20} />
            <Text style={text.label}>Wealth</Text>
            <Text style={text.value}>{formatINR(wealthPaise)}</Text>
          </View>
        </View>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  track: { height: 6, backgroundColor: colors.navyDeep },
  fill: { height: 6, backgroundColor: colors.systemBlue },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  stat: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: colors.navyDeep,
    padding: space.sm,
  },
});
