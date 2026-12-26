import { StyleSheet, Text, View } from 'react-native';

import { colors, space, text } from './theme';

type Props = { label: string; value: string; danger?: boolean };

/** A label on the left and its value on the right. */
export function Row({ label, value, danger }: Props) {
  return (
    <View style={styles.row}>
      <Text style={text.label}>{label}</Text>
      <Text style={[text.body, styles.value, danger && styles.danger]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  value: { flexShrink: 1, textAlign: 'right' },
  danger: { color: colors.danger },
});
