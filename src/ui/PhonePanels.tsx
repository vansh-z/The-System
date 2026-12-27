/** Settings that need the phone's permission: notifications and the app lock. */
import { useEffect, useState } from 'react';
import { AppState, Linking, Text } from 'react-native';

import { setOptions } from '@/engine/actions';
import { reminders } from '@/engine/reminders';
import { EngineError } from '@/engine/store';
import { formatDate, localTime } from '@/lib/clock';
import { screenLock, unlock } from '@/lib/lock';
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
      {notifications && permission === 'granted' && (
        <>
          <Text style={text.muted}>
            Some phones, such as OnePlus, stop apps to save battery. If reminders come late, let The System run in the background in its battery settings.
          </Text>
          <SystemButton label="Phone settings" tone="quiet" onPress={() => void Linking.openSettings()} />
        </>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

export function LockPanel() {
  const { appLock } = useGameState().settings;
  const { act, problem } = useAction();
  const [refused, setRefused] = useState<string | null>(null);
  const [pinOnly, setPinOnly] = useState(false);

  const change = async (on: boolean) => {
    setRefused(null);
    if (on === appLock) return;
    const lock = await screenLock();
    if (on && lock === 'none') return setRefused(problemText(new EngineError('no_screen_lock')));
    setPinOnly(on && lock === 'pin');
    // Also when switching it off, so that nobody else can.
    if (await unlock()) act((s, now) => setOptions(s, now, { appLock: on }));
  };
  return (
    <Panel title="App lock">
      <Choices label="App lock" options={ON_OFF} value={appLock ? 'on' : 'off'} onChange={(value) => change(value === 'on')} />
      <Text style={text.muted}>
        Off unless you switch it on. Asks for your fingerprint when the app starts, and after 5 minutes away. The phone&apos;s PIN works too. While
        it is on, screenshots are blocked and the list of recent apps shows a blank screen.
        Notifications still show the names of your quests.
      </Text>
      {pinOnly && (
        <Text style={text.body}>
          This phone has no fingerprint saved, so it asks for the PIN. Add your fingerprint in the phone&apos;s settings.
        </Text>
      )}
      <Problem text={refused ?? problem} />
    </Panel>
  );
}
