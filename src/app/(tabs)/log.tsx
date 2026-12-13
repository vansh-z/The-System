import { Text } from 'react-native';

import { Panel } from '@/ui/Panel';
import { Screen } from '@/ui/Screen';
import { text } from '@/ui/theme';

export default function LogScreen() {
  return (
    <Screen>
      <Panel title="System Log" alert>
        <Text style={text.body}>The System history arrives in Phase 7.</Text>
      </Panel>
    </Screen>
  );
}
