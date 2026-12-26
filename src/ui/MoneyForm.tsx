import { useState } from 'react';
import { Text } from 'react-native';

import { addTransaction, type TransactionInput } from '@/engine/actions';
import type { BudgetCategory, State } from '@/engine/types';
import { newId } from '@/lib/id';
import { formatINR, parseRupees } from '@/lib/money';

import { Choices } from './Choices';
import { DateChoices } from './DateChoices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { text } from './theme';

const KINDS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'save', label: 'Save' },
  { value: 'withdraw', label: 'Withdraw' },
] as const;
type Kind = (typeof KINDS)[number]['value'];

const HINTS: Partial<Record<Kind, string>> = { save: 'Spending → Savings', withdraw: 'Savings → Spending' };

/** Diet and Misc first, because they are entered every day. */
const EXPENSE_ORDER: BudgetCategory['kind'][] = ['daily', 'unbudgeted', 'fixed'];

/** Quick add (plan §11.3): type the amount, tap Add. */
export function MoneyForm({ state, today }: { state: State; today: string }) {
  const { act, problem } = useAction();
  const [id, setId] = useState(() => newId('money'));
  const [kind, setKind] = useState<Kind>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('diet');
  const [source, setSource] = useState('salary');
  const [wallet, setWallet] = useState('spending');
  const [note, setNote] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const wallets = state.wallets.map(({ id: value, name }) => ({ value, label: name }));
  const spendable = EXPENSE_ORDER.flatMap((wanted) => state.budgetCategories.filter((c) => c.kind === wanted));
  const sources = state.budgetCategories.filter((c) => c.kind === 'income');
  const options = (list: BudgetCategory[]) => list.map(({ id: value, name }) => ({ value, label: name }));

  const amountPaise = parseRupees(amount) ?? 0;
  // Savings are locked: taking money out needs a reason and a second tap (plan §11.1).
  const lowersWealth =
    kind === 'withdraw' || (kind === 'expense' && state.wallets.find((w) => w.id === wallet)?.kind === 'savings');

  /** Any change makes the player confirm again. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setConfirming(false);
      setSaved(null);
    };

  const add = () => {
    if (saved !== null) return; // the second half of a double tap
    if (lowersWealth && !confirming && amountPaise > 0 && note.trim() !== '') return setConfirming(true);
    const parts: Record<Kind, Pick<TransactionInput, 'type' | 'fromWalletId' | 'toWalletId' | 'categoryKey'>> = {
      expense: { type: 'expense', fromWalletId: wallet, toWalletId: null, categoryKey: category },
      income: { type: 'income', fromWalletId: null, toWalletId: wallet, categoryKey: source === 'none' ? null : source },
      save: { type: 'transfer', fromWalletId: 'spending', toWalletId: 'savings' },
      withdraw: { type: 'transfer', fromWalletId: 'savings', toWalletId: 'spending' },
    };
    const input: TransactionInput = { id, amountPaise, note, occurredOn: date ?? undefined, ...parts[kind] };
    setConfirming(false);
    if (!act((s, now) => addTransaction(s, now, input))) return setSaved(null);
    setSaved(`Recorded ${formatINR(amountPaise)}.`);
    setId(newId('money'));
    setAmount('');
    setNote('');
    setDate(null);
  };

  // Startup pay belongs in Savings (plan §11.2).
  const incomeInto = (from: string) => (from === 'startup' ? 'savings' : 'spending');

  return (
    <Panel title="Quick add">
      <Choices
        label="Kind"
        options={KINDS}
        value={kind}
        onChange={edit((next: Kind) => {
          setKind(next);
          setWallet(next === 'income' ? incomeInto(source) : 'spending');
        })}
      />
      <Field label="Amount (₹)" value={amount} onChange={edit(setAmount)} placeholder="120" hint={HINTS[kind]} numeric />
      {kind === 'expense' && (
        <Choices label="Category" options={options(spendable)} value={category} onChange={edit(setCategory)} />
      )}
      {kind === 'income' && (
        <Choices
          label="Source"
          options={[...options(sources), { value: 'none', label: 'Other' }]}
          value={source}
          onChange={edit((next: string) => {
            setSource(next);
            setWallet(incomeInto(next));
          })}
        />
      )}
      {amount !== '' && (
        <>
          {(kind === 'expense' || kind === 'income') && (
            <Choices label={kind === 'expense' ? 'Paid from' : 'Into'} options={wallets} value={wallet} onChange={edit(setWallet)} />
          )}
          <DateChoices today={today} value={date} onChange={edit(setDate)} />
          <Field label={lowersWealth ? 'Reason' : 'Note (optional)'} value={note} onChange={edit(setNote)} maxLength={120} />
        </>
      )}
      {confirming && <Text style={text.body}>This lowers your Wealth by {formatINR(amountPaise)}. Tap again to confirm.</Text>}
      <SystemButton label={confirming ? 'Confirm' : 'Add'} onPress={add} />
      <Problem text={problem ?? saved} />
    </Panel>
  );
}
