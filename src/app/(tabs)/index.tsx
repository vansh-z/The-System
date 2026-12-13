import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { localTime } from '@/lib/clock';
import { formatINR } from '@/lib/money';
import { Panel } from '@/ui/Panel';
import { Screen } from '@/ui/Screen';
import { colors, space, text } from '@/ui/theme';

// P0 preview of the starting status (plan §5). Replaced by engine-derived values in P3.
const PREVIEW = { name: 'Player', level: 1, job: 'None', title: 'The Awakened', rank: 'E', xp: 0, xpNext: 100, wealthPaise: 1_000_000 };
const STATS = [
  { key: 'HP', icon: 'favorite' },
  { key: 'INT', icon: 'menu_book' },
  { key: 'CHA', icon: 'auto_awesome' },
  { key: 'STR', icon: 'fitness_center' },
  { key: 'DET', icon: 'local_fire_department' },
] as const;

export default function StatusScreen() {
  const now = localTime(new Date());
  return (
    <Screen>
      <Panel title="Status" corners>
        <Row label="Name" value={PREVIEW.name} />
        <View style={styles.levelRow}>
          <Text style={text.label}>Level</Text>
          <Text style={text.big}>{String(PREVIEW.level).padStart(2, '0')}</Text>
        </View>
        <Row label="Job" value={PREVIEW.job} />
        <Row label="Title" value={PREVIEW.title} />
        <Row label="Rank" value={PREVIEW.rank} />
        <Text style={text.muted}>
          XP {PREVIEW.xp} / {PREVIEW.xpNext}
        </Text>
        <View style={styles.track} accessibilityLabel={`${PREVIEW.xp} of ${PREVIEW.xpNext} XP`}>
          <View style={[styles.fill, { width: `${(PREVIEW.xp / PREVIEW.xpNext) * 100}%` }]} />
        </View>
        <View style={styles.grid}>
          {STATS.map((stat) => (
            <View key={stat.key} style={styles.stat} accessibilityLabel={`${stat.key} 1`}>
              <SymbolView name={{ android: stat.icon }} tintColor={colors.glowBlue} size={20} />
              <Text style={text.label}>{stat.key}</Text>
              <Text style={text.value}>1</Text>
            </View>
          ))}
          <View style={styles.stat} accessibilityLabel={`Wealth ${formatINR(PREVIEW.wealthPaise)}`}>
            <SymbolView name={{ android: 'currency_rupee' }} tintColor={colors.glowBlue} size={20} />
            <Text style={text.label}>Wealth</Text>
            <Text style={text.value}>{formatINR(PREVIEW.wealthPaise)}</Text>
          </View>
        </View>
      </Panel>
      <Text style={[text.muted, styles.clock]}>
        {now.date} · {now.time} IST
      </Text>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={text.label}>{label}</Text>
      <Text style={text.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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
  clock: { textAlign: 'center' },
});
