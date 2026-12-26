import { useState } from 'react';
import { Text } from 'react-native';

import { reconcile } from '@/engine/actions';
import { walletBalance } from '@/engine/ledger';
import type { State } from '@/engine/types';
import { newId } from '@/lib/id';
import { formatINR, parseBalance } from '@/lib/money';

import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { text } from './theme';

/** Compares each wallet with the real money (plan §8.5, M12). */
export function ReconcileForm({ state }: { state: State }) {
  const { act, problem } = useAction();
  const [id, setId] = useState(() => newId('count'));
  const [done, setDone] = useState(false);
  // Only what was typed. The rest follows the records, which can change while this tab stays open.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const real = (id: string) => typed[id] ?? String(Math.max(0, walletBalance(state, id)) / 100);

  const save = () => {
    const balances = Object.fromEntries(state.wallets.map((wallet) => [wallet.id, parseBalance(real(wallet.id))]));
    if (!act((s, now) => reconcile(s, now, { id, balances }))) return;
    setId(newId('count'));
    setTyped({});
    setDone(true);
  };
  return (
    <Panel title="Reconcile">
      <Text style={text.body}>Enter what you really have. Each difference is recorded as an adjustment.</Text>
      {state.wallets.map((wallet) => {
        const recorded = walletBalance(state, wallet.id);
        const difference = parseBalance(real(wallet.id)) - recorded;
        const change = Number.isNaN(difference) || difference === 0 ? '' : ` · ${difference > 0 ? '+' : ''}${formatINR(difference)}`;
        return (
          <Field
            key={wallet.id}
            label={`${wallet.name} (₹)`}
            hint={`Recorded: ${formatINR(recorded)}${change}`}
            value={real(wallet.id)}
            maxLength={14}
            onChange={(value) => {
              setTyped({ ...typed, [wallet.id]: value });
              setDone(false);
            }}
            numeric
          />
        );
      })}
      <SystemButton label="Set real balances" onPress={save} />
      <Problem text={problem ?? (done ? 'The System now matches your real money.' : null)} />
    </Panel>
  );
}
