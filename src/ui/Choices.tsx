import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, glow, space, text } from './theme';

type Props<T> = {
  /** Read out by screen readers before the options. */
  label: string;
  options: readonly { value: T; label: string }[];
  /** A list when several can be chosen at once. */
  value: T | null | readonly T[];
  onChange: (value: T) => void;
  /** One row of equal columns, for short labels such as the days of the week. */
  oneRow?: boolean;
};

/** A row of options where one is chosen, or several when `value` is a list. */
export function Choices<T extends string>({ label, options, value, onChange, oneRow = false }: Props<T>) {
  const several = Array.isArray(value);
  return (
    <View accessibilityLabel={label} accessibilityRole={several ? undefined : 'radiogroup'} style={[styles.row, oneRow && styles.oneRow]}>
      {options.map((option) => {
        const selected = several ? value.includes(option.value) : option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={several ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.option, oneRow && styles.column, selected && styles.selected]}>
            <Text style={[text.label, selected && styles.selectedText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: {
    minHeight: 48,
    minWidth: 48,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderWidth: 1,
    borderColor: colors.navyDeep,
    borderRadius: 3,
  },
  oneRow: { flexWrap: 'nowrap', gap: space.xs },
  column: { flexBasis: 0, minWidth: 0, paddingHorizontal: 0 },
  selected: { borderColor: colors.systemBlue, boxShadow: glow(colors.systemBlue), backgroundColor: colors.navyDeep },
  selectedText: { color: colors.glowBlue },
});
