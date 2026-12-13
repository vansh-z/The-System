import { Text } from 'react-native';

import { Panel } from '@/ui/Panel';
import { Screen } from '@/ui/Screen';
import { text } from '@/ui/theme';

export default function WalletScreen() {
  return (
    <Screen>
      <Panel title="Wallet" alert>
        <Text style={text.body}>The expense tracker arrives in Phase 4.</Text>
      </Panel>
    </Screen>
  );
}
