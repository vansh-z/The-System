import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, space } from './theme';

export function SystemButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.systemBlue,
    borderRadius: 3,
    paddingHorizontal: space.md,
  },
  pressed: { backgroundColor: colors.navyDeep },
  // Dark on blue: white would miss the 4.5 contrast ratio.
  label: { color: colors.void, fontFamily: fonts.heading, fontSize: 18, letterSpacing: 2, textTransform: 'uppercase' },
});
