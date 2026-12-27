import { StyleSheet, View } from 'react-native';

import { colors, glow } from './theme';

type Props = {
  /** Read out by screen readers. */
  label: string;
  value: number;
  max: number;
  /** A tick on the bar, for example where spending should be by today. */
  marker?: number;
  danger?: boolean;
};

const percent = (value: number, max: number) => (max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : value > 0 ? 100 : 0);

export function Bar({ label, value, max, marker, danger }: Props) {
  return (
    <View accessible accessibilityLabel={label} style={styles.track}>
      <View style={[styles.fill, danger && styles.danger, { width: `${percent(value, max)}%` }]} />
      {marker !== undefined && <View style={[styles.marker, { left: `${percent(marker, max)}%` }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, backgroundColor: colors.navyDeep },
  fill: { height: 6, backgroundColor: colors.systemBlue, boxShadow: glow(colors.systemBlue) },
  danger: { backgroundColor: colors.danger, boxShadow: glow(colors.danger) },
  marker: { position: 'absolute', top: -3, width: 2, height: 12, backgroundColor: colors.glowBlue },
});
