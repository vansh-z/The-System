import Constants from 'expo-constants';
import { router } from 'expo-router';

import { useGameState } from '@/ui/GameProvider';
import { ExportPanel, ImportPanel } from '@/ui/BackupPanels';
import { Panel } from '@/ui/Panel';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';

export default function SettingsScreen() {
  const { settings } = useGameState();
  return (
    <Screen>
      <ExportPanel />
      <ImportPanel />
      <Panel title="About">
        <Row label="Player" value={settings.playerName} />
        <Row label="Version" value={Constants.expoConfig?.version ?? '—'} />
      </Panel>
      <SystemButton label="Close" tone="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
