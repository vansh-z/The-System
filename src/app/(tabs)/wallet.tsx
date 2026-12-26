import { useState } from 'react';
import { Text } from 'react-native';

import { WEALTH_LADDER } from '@/config/rules';
import { spentToday, wealthTrack } from '@/engine/budget';
import { dateOf, monthOf } from '@/engine/dates';
import { dailyTarget, peakWealth, walletBalance } from '@/engine/ledger';
import type { State } from '@/engine/types';
import { formatINR } from '@/lib/money';
import { Bar } from '@/ui/Bar';
import { Choices } from '@/ui/Choices';
import { useGameState } from '@/ui/GameProvider';
import { MoneyForm } from '@/ui/MoneyForm';
import { Panel } from '@/ui/Panel';
import { ReconcileForm } from '@/ui/ReconcileForm';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { WalletHistory } from '@/ui/WalletHistory';
import { WalletMonth } from '@/ui/WalletMonth';
import { text } from '@/ui/theme';

const TABS = [
  { value: 'today', label: 'Today' },
  { value: 'month', label: 'Month' },
  { value: 'history', label: 'History' },
  { value: 'reconcile', label: 'Reconcile' },
] as const;
type Tab = (typeof TABS)[number]['value'];

export default function WalletScreen() {
  const state = useGameState();
  const [tab, setTab] = useState<Tab>('today');
  const today = dateOf(state.settings.lastTickAt!);
  return (
    <Screen>
      <Choices label="Wallet view" options={TABS} value={tab} onChange={setTab} />
      {tab === 'today' && (
        <>
          <MoneyForm state={state} today={today} />
          <Today state={state} today={today} />
          <Wealth state={state} today={today} />
        </>
      )}
      {tab === 'month' && <WalletMonth state={state} today={today} />}
      {tab === 'history' && <WalletHistory state={state} today={today} />}
      {tab === 'reconcile' && <ReconcileForm state={state} />}
    </Screen>
  );
}

function Today({ state, today }: { state: State; today: string }) {
  const spent = spentToday(state, today);
  const target = dailyTarget(state, monthOf(today));
  const over = spent > target;
  return (
    <Panel title="Today">
      <Row label="Diet + Misc" value={`${formatINR(spent)} / ${formatINR(target)}`} danger={over} />
      <Bar label="Spent today" value={spent} max={target} danger={over} />
      <Text style={text.muted}>
        {over ? `${formatINR(spent - target)} over target` : `${formatINR(target - spent)} under target, saved`}
      </Text>
      {state.wallets.map((wallet) => {
        const balance = walletBalance(state, wallet.id);
        return <Row key={wallet.id} label={wallet.name} value={formatINR(balance)} danger={balance < 0} />;
      })}
    </Panel>
  );
}

function Wealth({ state, today }: { state: State; today: string }) {
  const peak = peakWealth(state);
  const next = WEALTH_LADDER.find((step) => step.paise > peak);
  return (
    <Panel title="Wealth goals">
      {wealthTrack(state, today).map((goal) => (
        <Row
          key={goal.name}
          label={`${goal.name} ${formatINR(goal.goalPaise)}`}
          value={`${formatINR(Math.abs(goal.aheadPaise))} ${goal.aheadPaise < 0 ? 'behind' : 'ahead'}`}
        />
      ))}
      {next && (
        <>
          <Row label="Next" value={`${next.title} at ${formatINR(next.paise)} · +${next.xp} XP`} />
          <Bar label={`Wealth towards ${next.title}`} value={peak} max={next.paise} />
        </>
      )}
      <Text style={text.muted}>Measured against a straight line to 31 December 2027.</Text>
    </Panel>
  );
}
