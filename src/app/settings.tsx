import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Text } from 'react-native';

import { setOptions } from '@/engine/actions';
import { playSound } from '@/lib/sounds';
import { useAction, useGameState } from '@/ui/GameProvider';
import { ExportPanel, ImportPanel } from '@/ui/BackupPanels';
import { Choices } from '@/ui/Choices';
import { ON_OFF } from '@/ui/options';
import { Panel } from '@/ui/Panel';
import { LockPanel, NotificationsPanel } from '@/ui/PhonePanels';
import { Problem } from '@/ui/Problem';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { text } from '@/ui/theme';
import { useSoundOnOpen } from '@/ui/useSound';

export default function SettingsScreen() {
  const { settings } = useGameState();
  const { act, problem } = useAction();
  useSoundOnOpen('panel');
  return (
    <Screen>
      <ExportPanel />
      <ImportPanel />
      <NotificationsPanel />
      <LockPanel />
      <Panel title="Sound">
        <Choices
          label="Sound"
          options={ON_OFF}
          value={settings.sounds ? 'on' : 'off'}
          onChange={(next) => {
            const on = next === 'on';
            // One sound as a sample.
            if (act((state, now) => setOptions(state, now, { sounds: on })) && on) playSound('notice');
          }}
        />
        <Text style={text.muted}>Silent when the phone is on silent or vibrate. The media volume sets how loud it is.</Text>
        <Problem text={problem} />
      </Panel>
      <Panel title="About">
        <Row label="Player" value={settings.playerName} />
        <Row label="Version" value={Constants.expoConfig?.version ?? '—'} />
      </Panel>
      <SystemButton label="Close" tone="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
