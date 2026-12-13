import { Text } from 'react-native';

import { Panel } from '@/ui/Panel';
import { Screen } from '@/ui/Screen';
import { text } from '@/ui/theme';

export default function QuestsScreen() {
  return (
    <Screen>
      <Panel title="Daily Quest" alert>
        <Text style={text.body}>The Daily Quest list arrives in Phase 3.</Text>
      </Panel>
    </Screen>
  );
}
