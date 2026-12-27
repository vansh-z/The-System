import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Modal, StyleSheet, Text, View } from 'react-native';

import { hideScreen, unlock } from '@/lib/lock';

import { useGameState } from './GameProvider';
import { Panel } from './Panel';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';

/** A shorter trip to another app doesn't lock. */
const AWAY_MS = 5 * 60_000;

/**
 * Asks for the fingerprint or PIN at launch and after 5 minutes away, if the player wants it (plan §17).
 * In the background everything is covered, so nothing flashes up before the lock when you come back late.
 */
export function AppLock({ children, windows }: { children: ReactNode; /** They would open above the lock. */ windows: ReactNode }) {
  const { appLock } = useGameState().settings;
  const [phase, setPhase] = useState<'open' | 'covered' | 'locked'>(appLock ? 'locked' : 'open');
  // Nothing is drawn before the first unlock. After that the screens stay, so a half-filled form survives.
  const [entered, setEntered] = useState(!appLock);
  // Counts the late returns, so that each one asks again by itself, also when the last question was left open.
  const [visit, setVisit] = useState(0);
  const left = useRef<{ clock: number; running: number } | null>(null);

  useEffect(() => hideScreen(appLock), [appLock]);

  useEffect(() => {
    if (!appLock) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        left.current = { clock: Date.now(), running: performance.now() };
        setPhase((now) => (now === 'open' ? 'covered' : now));
      } else if (next === 'active') {
        const { clock, running } = left.current ?? { clock: 0, running: 0 };
        // Two clocks: the phone's can be set back, and the running one stops while the phone sleeps.
        const away = Date.now() - clock;
        const back = away >= 0 && Math.max(away, performance.now() - running) < AWAY_MS ? 'open' : 'locked';
        setPhase((now) => (now === 'covered' ? back : now));
        if (back === 'locked' && left.current) setVisit((count) => count + 1);
      }
    });
    return () => subscription.remove();
  }, [appLock]);

  const enter = useCallback(() => {
    setEntered(true);
    setPhase('open');
  }, []);

  return (
    <>
      {entered && children}
      {phase === 'open' && windows}
      <Modal visible={phase !== 'open'} animationType="none" onRequestClose={() => {}}>
        <View style={styles.cover}>{phase === 'locked' && <LockWindow key={visit} onUnlock={enter} />}</View>
      </Modal>
    </>
  );
}

function LockWindow({ onUnlock }: { onUnlock: () => void }) {
  const ask = useCallback(async () => {
    if (await unlock()) onUnlock();
  }, [onUnlock]);
  // Android drops a question asked in the background, so it waits until the player is here.
  useEffect(() => {
    let asked = false;
    const askOnce = () => {
      if (asked || AppState.currentState !== 'active') return;
      asked = true;
      void ask();
    };
    askOnce();
    const subscription = AppState.addEventListener('change', askOnce);
    return () => subscription.remove();
  }, [ask]);
  return (
    <Panel title="System locked" alert corners>
      <Text style={text.body}>Only the Player may enter.</Text>
      <SystemButton label="Unlock" onPress={ask} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  cover: { flex: 1, justifyContent: 'center', padding: space.md, backgroundColor: colors.void },
});
