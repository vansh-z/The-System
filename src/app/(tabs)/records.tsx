import { Text } from 'react-native';

import { Panel } from '@/ui/Panel';
import { Screen } from '@/ui/Screen';
import { text } from '@/ui/theme';

export default function RecordsScreen() {
  return (
    <Screen>
      <Panel title="Records" alert>
        <Text style={text.body}>Personal records and streaks arrive in Phase 5.</Text>
      </Panel>
    </Screen>
  );
}
