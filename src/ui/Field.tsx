import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, space, text } from './theme';

type Props = Pick<TextInputProps, 'multiline' | 'maxLength' | 'placeholder'> & {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
};

/** A labelled text box. */
export function Field({ label, hint, value, onChange, numeric, ...input }: Props) {
  return (
    <View style={styles.field}>
      <Text style={text.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        placeholderTextColor={colors.muted}
        selectionColor={colors.glowBlue}
        style={styles.input}
        {...input}
      />
      {hint && <Text style={text.muted}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs, flexGrow: 1, flexShrink: 1 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.systemBlue,
    borderRadius: 3,
    paddingHorizontal: space.md,
    color: colors.text,
    fontSize: 17,
  },
});
