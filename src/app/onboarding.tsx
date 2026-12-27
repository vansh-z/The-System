import { useState } from 'react';
import { BackHandler, Text } from 'react-native';

import { onboard } from '@/engine/onboarding';
import { parseBalance } from '@/lib/money';
import { ImportPanel } from '@/ui/BackupPanels';
import { Field } from '@/ui/Field';
import { useAction } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { Problem } from '@/ui/Problem';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { text } from '@/ui/theme';

const dayOfMonth = (input: string) => (/^\d{1,2}$/.test(input.trim()) ? Number(input) : Number.NaN);

export default function Onboarding() {
  const { act, problem } = useAction();
  const [step, setStep] = useState<'offer' | 'refused' | 'accepted'>('offer');
  const [name, setName] = useState('');
  const [savings, setSavings] = useState('1000');
  const [spending, setSpending] = useState('2500');
  const [salaryDay, setSalaryDay] = useState('1');
  const [startupDay, setStartupDay] = useState('1');

  if (step === 'refused') {
    return (
      <Screen>
        <Panel title="Notification" alert corners>
          <Text style={text.body}>You refused. No wonder. A coward does not become a Player.</Text>
          <Text style={text.body}>Go back to your ordinary life. The day you find the guts, open the System again. It will ask you once more.</Text>
          <SystemButton
            label="Exit"
            onPress={() => {
              // Android may keep the app in memory, and the next start must ask again.
              setStep('offer');
              BackHandler.exitApp();
            }}
          />
          <SystemButton label="I have the guts now" tone="quiet" onPress={() => setStep('offer')} />
        </Panel>
      </Screen>
    );
  }
  if (step === 'offer') {
    return (
      <Screen>
        <Panel title="Notification" alert corners>
          <Text style={text.value}>You have been chosen by the System.</Text>
          <Text style={text.body}>Until today you were just a human. From now on you can be more: a Player.</Text>
          <Text style={text.label}>What the System is</Text>
          <Text style={text.body}>
            The System is made to unlock your true potential. It turns your days into quests, your effort into levels and your habits into power.
          </Text>
          <Text style={text.body}>
            It makes you train your body, sharpen your mind and master your money. It shows you the best version of yourself, and then pushes you beyond it.
          </Text>
          <Text style={text.body}>Nothing is given. Everything is earned.</Text>
          <Text style={text.value}>Do you accept being a Player?</Text>
          <SystemButton label="Accept" onPress={() => setStep('accepted')} />
          <SystemButton label="Refuse" tone="quiet" onPress={() => setStep('refused')} />
        </Panel>
        <ImportPanel />
      </Screen>
    );
  }

  // The router leaves this screen by itself once the game is saved.
  const begin = () =>
    act((state, now) =>
      onboard(state, now, {
        name,
        savingsPaise: parseBalance(savings),
        spendingPaise: parseBalance(spending),
        salaryDay: dayOfMonth(salaryDay),
        startupDay: dayOfMonth(startupDay),
      }),
    );

  return (
    <Screen>
      <Panel title="Welcome, Player" alert corners>
        <Text style={text.body}>You are no longer just a human. You are a Player now. Tell the System your name.</Text>
        <Field label="Name" value={name} onChange={setName} maxLength={40} />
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
        <Row label="Weekdays" value="20–22 mandatory quests" />
        <Row label="Rest day" value="Sunday, no penalties" />
        <Row label="Penalties" value="₹100, at most ₹500 a month" />
        <Text style={text.muted}>
          The journey starts on 1 January 2027. Until then you play a trial, and on that day everything starts again with
          the answers above. Quests whose time has passed today start tomorrow. Weekly goals start with the first full week.
        </Text>
      </Panel>
      <Problem text={problem} />
      <SystemButton label="Begin" onPress={begin} />
    </Screen>
  );
}
