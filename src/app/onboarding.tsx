import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { onboard } from '@/engine/onboarding';
import { EngineError } from '@/engine/store';
import { parseRupees } from '@/lib/money';
import { useGame } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { colors, space, text } from '@/ui/theme';

const PROBLEMS: Record<string, string> = {
  name_required: 'Enter your name.',
  bad_amount: 'Enter each balance in rupees, for example 2500 or 2500.50.',
  bad_day: 'Enter each pay date as a day from 1 to 31.',
};

/** An opening balance may be zero, which parseRupees rejects. Anything unreadable becomes NaN. */
const balance = (input: string) => (/^0+$/.test(input.trim()) ? 0 : (parseRupees(input) ?? Number.NaN));
const dayOfMonth = (input: string) => (/^\d{1,2}$/.test(input.trim()) ? Number(input) : Number.NaN);

export default function Onboarding() {
  const game = useGame();
  const [accepted, setAccepted] = useState(false);
  const [name, setName] = useState('');
  const [savings, setSavings] = useState('1000');
  const [spending, setSpending] = useState('2500');
  const [salaryDay, setSalaryDay] = useState('1');
  const [startupDay, setStartupDay] = useState('1');
  const [problem, setProblem] = useState<string | null>(null);

  if (!accepted) {
    return (
      <Screen>
        <Panel title="Notification" alert corners>
          <Text style={text.body}>You have been chosen as the Player.</Text>
          <Text style={text.body}>Will you accept?</Text>
          <SystemButton label="Accept" onPress={() => setAccepted(true)} />
        </Panel>
      </Screen>
    );
  }

  const begin = () => {
    try {
      // The router leaves this screen by itself once the game is saved.
      game.run((state, now) =>
        onboard(state, now, {
          name,
          savingsPaise: balance(savings),
          spendingPaise: balance(spending),
          salaryDay: dayOfMonth(salaryDay),
          startupDay: dayOfMonth(startupDay),
        }),
      );
    } catch (error) {
      const code = error instanceof EngineError ? error.code : '';
      setProblem(PROBLEMS[code] ?? 'Could not save. Try again.');
    }
  };

  return (
    <Screen>
      <Panel title="Player">
        <Field label="Name" value={name} onChange={setName} />
      </Panel>
      <Panel title="Opening balances">
        <Field label="Savings (₹)" hint="This is your Wealth." value={savings} onChange={setSavings} numeric />
        <Field
          label="Spending (₹)"
          hint="What is left to live on until payday."
          value={spending}
          onChange={setSpending}
          numeric
        />
      </Panel>
      <Panel title="Pay dates">
        <Field label="Salary day" hint="Day of the month." value={salaryDay} onChange={setSalaryDay} numeric />
        <Field label="Startup pay day" hint="Day of the month." value={startupDay} onChange={setStartupDay} numeric />
      </Panel>
      <Panel title="Your quests">
        <Row label="Weekdays" value="20–21 mandatory quests" />
        <Row label="Rest day" value="Sunday, no penalties" />
        <Row label="Penalties" value="₹100, at most ₹500 a month" />
        <Text style={text.muted}>
          Quests whose time has passed today start tomorrow. Weekly goals start with the first full week.
        </Text>
      </Panel>
      {problem && (
        <Text accessibilityLiveRegion="polite" style={text.body}>
          {problem}
        </Text>
      )}
      <SystemButton label="Begin" onPress={begin} />
    </Screen>
  );
}

type FieldProps = { label: string; hint?: string; value: string; onChange: (value: string) => void; numeric?: boolean };

function Field({ label, hint, value, onChange, numeric }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={text.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        selectionColor={colors.glowBlue}
        style={styles.input}
      />
      {hint && <Text style={text.muted}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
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
