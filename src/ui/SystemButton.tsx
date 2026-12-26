import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, space } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  /** Filled blue, red outline (FAIL and penalties only), or a plain outline. */
  tone?: 'primary' | 'danger' | 'quiet';
  disabled?: boolean;
  /** Read out instead of the label, when the same label is on the screen many times. */
  spoken?: string;
};

export function SystemButton({ label, onPress, tone = 'primary', disabled = false, spoken }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[tone], pressed && styles.pressed, disabled && styles.disabled]}>
      <Text style={[styles.label, { color: LABEL[tone] }]}>{label}</Text>
    </Pressable>
  );
}

// Dark on blue: white would miss the 4.5 contrast ratio.
const LABEL = { primary: colors.void, danger: colors.danger, quiet: colors.glowBlue } as const;

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: space.md,
  },
  primary: { backgroundColor: colors.systemBlue, borderColor: colors.systemBlue },
  danger: { borderColor: colors.danger },
  quiet: { borderColor: colors.navyDeep },
  pressed: { backgroundColor: colors.navyDeep },
  disabled: { opacity: 0.4 },
  label: { fontFamily: fonts.heading, fontSize: 18, letterSpacing: 2, textTransform: 'uppercase' },
});
