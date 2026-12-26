import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { reverseTransaction } from '@/engine/actions';
import type { State, Transaction } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { transactionsCsv } from '@/lib/csv';
import { shareText } from '@/lib/files';
import { formatINR } from '@/lib/money';

import { Choices } from './Choices';
import { useAction } from './GameProvider';
import { problemText } from './messages';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Expenses' },
  { value: 'savings', label: 'Savings' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const PAGE = 30;

export function WalletHistory({ state, today }: { state: State; today: string }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE);
  const [problem, setProblem] = useState<string | null>(null);

  const savings = new Set(state.wallets.filter((wallet) => wallet.kind === 'savings').map((wallet) => wallet.id));
  const touchesSavings = (t: Transaction) => savings.has(t.fromWalletId ?? '') || savings.has(t.toWalletId ?? '');
  const reversed = new Set(state.transactions.map((t) => t.reversesId));
  const list = state.transactions
    // A reversal shows as a mark on the entry it cancels.
    .filter((t) => t.type !== 'reversal')
    .filter((t) => filter === 'all' || (filter === 'expense' ? t.type === 'expense' : touchesSavings(t)))
    .reverse()
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));

  const exportCsv = async () => {
    try {
      await shareText(`the-system-transactions-${today}.csv`, 'text/csv', transactionsCsv(state));
      setProblem(null);
    } catch (error) {
      setProblem(problemText(error));
    }
  };
  return (
    <Panel title="History">
      <Choices label="Filter" options={FILTERS} value={filter} onChange={setFilter} />
      {list.length === 0 && <Text style={text.muted}>Nothing here yet.</Text>}
      {list.slice(0, shown).map((t) => (
        <Entry key={t.id} entry={t} state={state} reversed={reversed.has(t.id)} />
      ))}
      {list.length > shown && <SystemButton label="Show more" tone="quiet" onPress={() => setShown(shown + PAGE)} />}
      <SystemButton label="Export CSV" tone="quiet" onPress={exportCsv} />
      <Problem text={problem} />
    </Panel>
  );
}

const SIGN: Partial<Record<Transaction['type'], string>> = { expense: '−', income: '+', opening: '+' };

function Entry({ entry, state, reversed }: { entry: Transaction; state: State; reversed: boolean }) {
  const { act, problem } = useAction();
  const [step, setStep] = useState<'closed' | 'open' | 'confirm'>('closed');

  const nameOf = (list: { id: string; name: string }[], id: string | null) => list.find((row) => row.id === id)?.name;
  const from = nameOf(state.wallets, entry.fromWalletId);
  const to = nameOf(state.wallets, entry.toWalletId);
  const titles: Record<Transaction['type'], string> = {
    opening: 'Opening balance',
    income: 'Income',
    expense: 'Expense',
    transfer: `${from} → ${to}`,
    adjustment: 'Adjustment',
    reversal: 'Reversal',
  };
  const title = nameOf(state.budgetCategories, entry.categoryKey) ?? titles[entry.type];
  const sign = SIGN[entry.type] ?? (entry.type === 'adjustment' ? (entry.toWalletId ? '+' : '−') : '');
  const amount = `${sign}${formatINR(entry.amountPaise)}`;
  const linked = entry.instanceId !== null || entry.penaltyId !== null;

  return (
    <View style={styles.entry}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: step !== 'closed' }}
        accessibilityLabel={`${title}, ${amount}, ${formatDate(entry.occurredOn)}${reversed ? ', reversed' : ''}`}
        onPress={() => setStep(step === 'closed' ? 'open' : 'closed')}
        style={styles.row}>
        <View style={styles.name}>
          <Text style={[text.body, reversed && styles.reversed]}>{title}</Text>
          <Text style={text.muted}>{[formatDate(entry.occurredOn), entry.note, reversed && 'reversed'].filter(Boolean).join(' · ')}</Text>
        </View>
        <Text style={[text.body, reversed && styles.reversed]}>{amount}</Text>
      </Pressable>
      {step !== 'closed' && (
        <>
          <Text style={text.muted}>{[from && `From ${from}`, to && `Into ${to}`].filter(Boolean).join(' · ')}</Text>
          {linked && !reversed && <Text style={text.muted}>This came from a quest or a penalty. Undo the quest to reverse it.</Text>}
          {!linked && !reversed && entry.type !== 'opening' && step === 'open' && (
            <SystemButton label="Reverse" tone="quiet" onPress={() => setStep('confirm')} />
          )}
          {step === 'confirm' && (
            <>
              <Text style={text.body}>Cancel this entry? It stays in the history, and you can enter it again.</Text>
              <SystemButton
                label="Yes, reverse"
                onPress={() => act((s, now) => reverseTransaction(s, now, entry.id)) && setStep('closed')}
              />
            </>
          )}
          <Problem text={problem} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.navyDeep },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  name: { flex: 1 },
  reversed: { color: colors.muted, textDecorationLine: 'line-through' },
});
