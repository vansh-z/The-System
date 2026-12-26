import { useState } from 'react';
import { Text } from 'react-native';

import { onboard } from '@/engine/onboarding';
import { parseRupees } from '@/lib/money';
import { Field } from '@/ui/Field';
import { useAction } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { text } from '@/ui/theme';

/** An opening balance may be zero, which parseRupees rejects. Anything unreadable becomes NaN. */
const balance = (input: string) => (/^0+$/.test(input.trim()) ? 0 : (parseRupees(input) ?? Number.NaN));
const dayOfMonth = (input: string) => (/^\d{1,2}$/.test(input.trim()) ? Number(input) : Number.NaN);

export default function Onboarding() {
  const { act, problem } = useAction();
  const [accepted, setAccepted] = useState(false);
  const [name, setName] = useState('');
  const [savings, setSavings] = useState('1000');
  const [spending, setSpending] = useState('2500');
  const [salaryDay, setSalaryDay] = useState('1');
  const [startupDay, setStartupDay] = useState('1');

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

  // The router leaves this screen by itself once the game is saved.
  const begin = () =>
    act((state, now) =>
      onboard(state, now, {
        name,
        savingsPaise: balance(savings),
        spendingPaise: balance(spending),
        salaryDay: dayOfMonth(salaryDay),
        startupDay: dayOfMonth(startupDay),
      }),
    );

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
          The journey starts on 1 January 2027. If you join later, quests whose time has passed today start tomorrow.
          Weekly goals start with the first full week.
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
