import { StyleSheet, View } from 'react-native';

import { colors } from './theme';

const HEIGHT = 28;
const LOWEST = 4;

/** Small bars from the oldest to the newest value. A better value is always taller. */
export function Sparkline({ values, lowerIsBetter }: { values: number[]; lowerIsBetter?: boolean }) {
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const height = (value: number) => {
    const share = range === 0 ? 1 : (value - min) / range;
    return LOWEST + (HEIGHT - LOWEST) * (lowerIsBetter && range !== 0 ? 1 - share : share);
  };
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.row}>
      {values.map((value, index) => (
        <View key={index} style={[styles.bar, { height: height(value) }, index === values.length - 1 && styles.last]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: { width: 12, backgroundColor: colors.systemBlue },
  last: { backgroundColor: colors.glowBlue },
});
