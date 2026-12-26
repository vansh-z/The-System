/** Settings that need the phone's permission: notifications and the app lock. */
import { useEffect, useState } from 'react';
import { AppState, Linking, Text } from 'react-native';

import { setOptions } from '@/engine/actions';
import { reminders } from '@/engine/reminders';
import { EngineError } from '@/engine/store';
import { formatDate, localTime } from '@/lib/clock';
import { hasScreenLock, unlock } from '@/lib/lock';
import { askToNotify, notifyPermission, type Permission } from '@/lib/notifications';

import { Choices } from './Choices';
import { useAction, useGameState } from './GameProvider';
import { problemText } from './messages';
import { ON_OFF } from './options';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { text } from './theme';

export function NotificationsPanel() {
  const state = useGameState();
  const { act, problem } = useAction();
  const [permission, setPermission] = useState<Permission>('granted');
  const { notifications } = state.settings;
  const [next] = reminders(state, localTime(new Date()));

  useEffect(() => {
    const check = () => notifyPermission().then(setPermission).catch(() => {});
    check();
    // The answer can change in the phone settings.
    const subscription = AppState.addEventListener('change', (now) => {
      if (now === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const allow = () => {
    if (permission === 'blocked') void Linking.openSettings();
    else askToNotify().then(setPermission).catch(() => {});
  };
  return (
    <Panel title="Notifications">
      <Choices
        label="Notifications"
        options={ON_OFF}
        value={notifications ? 'on' : 'off'}
        onChange={(value) => act((s, now) => setOptions(s, now, { notifications: value === 'on' }))}
      />
      {notifications && permission !== 'granted' && (
        <>
          <Text style={text.body}>The phone does not let The System notify you.</Text>
          <SystemButton label={permission === 'blocked' ? 'Open phone settings' : 'Allow'} onPress={allow} />
        </>
      )}
      {next && permission === 'granted' && <Row label="Next" value={`${formatDate(next.at.slice(0, 10))} · ${next.at.slice(11)}`} />}
      <Text style={text.muted}>Choose which quests remind you in Quests → Edit. Change the sound in the phone settings.</Text>
      <Problem text={problem} />
    </Panel>
  );
}

export function LockPanel() {
  const { appLock } = useGameState().settings;
  const { act, problem } = useAction();
  const [refused, setRefused] = useState<string | null>(null);

  const change = async (on: boolean) => {
    setRefused(null);
    if (on === appLock) return;
    if (on && !(await hasScreenLock())) return setRefused(problemText(new EngineError('no_screen_lock')));
    // Also when switching it off, so that nobody else can.
    if (await unlock()) act((s, now) => setOptions(s, now, { appLock: on }));
  };
  return (
    <Panel title="App lock">
      <Choices label="App lock" options={ON_OFF} value={appLock ? 'on' : 'off'} onChange={(value) => change(value === 'on')} />
      <Text style={text.muted}>Asks for your fingerprint or the phone&apos;s PIN when the app starts, and after 5 minutes away. While it is on,
        screenshots are blocked and the list of recent apps shows a blank screen.</Text>
      <Problem text={refused ?? problem} />
    </Panel>
  );
}
