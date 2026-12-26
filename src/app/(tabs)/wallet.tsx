import { Text } from 'react-native';

import { walletBalance } from '@/engine/ledger';
import { formatINR } from '@/lib/money';
import { useGameState } from '@/ui/GameProvider';
import { Panel } from '@/ui/Panel';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { text } from '@/ui/theme';

export default function WalletScreen() {
  const state = useGameState();
  return (
    <Screen>
      <Panel title="Wallet">
        {state.wallets.map((wallet) => (
          <Row key={wallet.id} label={wallet.name} value={formatINR(walletBalance(state, wallet.id))} />
        ))}
        <Text style={text.muted}>The expense tracker arrives in Phase 4.</Text>
      </Panel>
    </Screen>
  );
}
