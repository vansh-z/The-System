import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { colors, space, text } from './theme';

/** `value: null` means there was nothing to measure. */
export type Column = { key: string; value: number | null; /** Shown when the column is chosen. */ caption: string; marks?: number[] };

type Props = {
  /** Read out by screen readers. */
  label: string;
  columns: Column[];
  /** Under the first and the last column. */
  ends: [string, string];
  /** Top of the scale. Without it the highest value fills the chart. */
  max?: number;
  /** A dashed line to compare with. Its name belongs in the text around the chart. */
  target?: number;
  height?: number;
};

/** Columns from oldest to newest. Tap or slide to read one; the newest is chosen at first. */
export function Columns({ label, columns, ends, max, target, height = 96 }: Props) {
  const [touched, setTouched] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const last = columns.length - 1;
  const found = columns.findIndex(({ key }) => key === touched);
  const chosen = found === -1 ? last : found;
  const top = Math.max(1, max ?? 0, ...columns.flatMap(({ value, marks = [] }) => [value ?? 0, ...marks]));
  const share = (value: number) => (Math.max(0, value) / top) * height;

  const choose = (index: number) => setTouched(columns[Math.min(last, Math.max(0, index))].key);
  const pick = (event: GestureResponderEvent) => width > 0 && choose(Math.floor((event.nativeEvent.locationX / width) * columns.length));
  return (
    <View style={styles.chart}>
      <Text style={text.body}>{columns[chosen].caption}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: columns[chosen].caption }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => choose(chosen + (nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={pick}
        onResponderMove={pick}
        style={[styles.plot, { height }]}>
        {columns.map(({ key, value, marks = [] }, index) => (
          <View key={key} style={styles.slot}>
            {value !== null && value > 0 && (
              <View style={[styles.column, { height: Math.max(2, share(value)) }, index === chosen && styles.chosen]} />
            )}
            {marks.map((mark, i) => (
              <View key={i} style={[styles.mark, { bottom: share(mark) }]} />
            ))}
          </View>
        ))}
        {target !== undefined && <View style={[styles.target, { bottom: share(target) }]} />}
      </View>
      <View style={styles.ends}>
        <Text style={text.muted}>{ends[0]}</Text>
        {columns.length > 1 && <Text style={text.muted}>{ends[1]}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.xs },
  plot: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.muted },
  // Touches belong to the plot, so the position is measured from its left edge.
  slot: { pointerEvents: 'none', flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 1 },
  column: { width: '100%', maxWidth: 24, backgroundColor: colors.systemBlue, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  chosen: { backgroundColor: colors.glowBlue },
  // The dark edge keeps a mark readable on top of a column.
  mark: { position: 'absolute', width: '100%', maxWidth: 32, height: 4, backgroundColor: colors.text, borderWidth: 1, borderColor: colors.navy },
  target: { pointerEvents: 'none', position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
