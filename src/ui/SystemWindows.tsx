import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JOB_CHANGE, JOURNEY_START } from '@/config/rules';
import { confirmPenalty, waivePenalty } from '@/engine/actions';
import { addDays } from '@/engine/dates';
import { walletBalance } from '@/engine/ledger';
import { dayReport } from '@/engine/report';
import { status } from '@/engine/status';
import type { Notice, Penalty, State, WaiveReason } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR } from '@/lib/money';

import { Choices } from './Choices';
import { useAction, useGameState, useNotices } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { colors, space, text } from './theme';
import { useSoundOnOpen, type SoundName } from './useSound';

/** Everything the System announces: one window at a time, and a banner for small news. */
export function SystemWindows() {
  const state = useGameState();
  const { windows, banner, closeWindows } = useNotices();
  // An undo can settle a penalty before its window was read.
  const current = windows.find(
    (notice) => notice.kind !== 'penalty' || state.penalties.some((p) => p.id === notice.penaltyId && p.status === 'pending'),
  );
  const close = () => closeWindows((notice) => notice === current);
  return (
    <>
      {banner.length > 0 && <Banner key={banner.join()} lines={banner} quiet={current !== undefined} />}
      <Modal visible={current !== undefined} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            {current && (
              <Window key={current.kind === 'penalty' ? current.penaltyId : current.kind === 'unlock' ? current.id : current.kind} notice={current} state={state} onClose={close} />
            )}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const WINDOW_SOUNDS: Partial<Record<Notice['kind'], SoundName>> = { level_up: 'level_up', unlock: 'level_up', penalty: 'penalty' };

function Window({ notice, state, onClose }: { notice: Notice; state: State; onClose: () => void }) {
  useSoundOnOpen(WINDOW_SOUNDS[notice.kind] ?? 'window');
  switch (notice.kind) {
    case 'new_day':
      return <MorningReport date={notice.date} state={state} onClose={onClose} />;
    case 'level_up':
      return (
        <Panel title="Level up" alert corners style={styles.solid}>
          <Text style={text.body}>Your level has risen.</Text>
          <Text style={[text.big, styles.middle]}>
            {notice.from} → {notice.to}
          </Text>
          <Text style={text.muted}>{status(state).xpForNext} XP to the next level.</Text>
          <SystemButton label="Continue" onPress={onClose} />
        </Panel>
      );
    case 'unlock': {
      const job = notice.id === 'ASCENDANT';
      return (
        <Panel title={job ? 'Job change' : 'Rank up'} alert corners style={styles.solid}>
          <Text style={text.body}>{job ? 'The trial is complete. You have a job.' : 'The trial is complete. Your rank has risen.'}</Text>
          <Text style={[text.big, styles.middle]}>{job ? JOB_CHANGE.job : notice.id[0]}</Text>
          <Text style={text.muted}>Its title is waiting in Records → Titles.</Text>
          <SystemButton label="Continue" onPress={onClose} />
        </Panel>
      );
    }
    case 'penalty': {
      const penalty = state.penalties.find(({ id }) => id === notice.penaltyId)!;
      return <PenaltyWindow key={penalty.id} penalty={penalty} state={state} onClose={onClose} />;
    }
    default:
      return null;
  }
}

function MorningReport({ date, state, onClose }: { date: string; state: State; onClose: () => void }) {
  const yesterday = addDays(date, -1);
  const report = dayReport(state, yesterday);
  return (
    <Panel title="Notification" alert corners style={styles.solid}>
      {date === JOURNEY_START && <Text style={text.value}>Day 1. Your journey begins.</Text>}
      <Text style={text.body}>The Daily Quest has arrived.</Text>
      {report && (
        <>
          <Text style={text.label}>{formatDate(yesterday)}</Text>
          <Row label="Quests" value={`${report.done}/${report.total}${report.open ? ` · ${report.open} open until 12:00` : ''}`} />
          <Row label="XP" value={`${report.xp < 0 ? '−' : '+'}${Math.abs(report.xp)}`} />
          <Row label="Spent" value={formatINR(report.spentPaise)} />
          {report.penaltyPaise > 0 && <Row label="Penalties" value={formatINR(report.penaltyPaise)} danger />}
          {report.streaks.map((streak) => (
            <Row key={streak.name} label={streak.name} value={`${streak.days} ${streak.days === 1 ? 'day' : 'days'}`} />
          ))}
        </>
      )}
      <SystemButton label="Begin the day" onPress={onClose} />
    </Panel>
  );
}

const REASONS: readonly { value: WaiveReason; label: string }[] = [
  { value: 'emergency', label: 'Emergency' },
  { value: 'illness', label: 'Illness' },
  { value: 'wrong_status', label: 'Wrong status' },
  { value: 'other', label: 'Other' },
];

function PenaltyWindow({ penalty, state, onClose }: { penalty: Penalty; state: State; onClose: () => void }) {
  const { closeWindows } = useNotices();
  const { act, problem } = useAction();
  const [waiving, setWaiving] = useState(false);
  const quest = state.instances.find(({ id }) => id === penalty.instanceId);
  const canPay = walletBalance(state, 'spending') >= penalty.amountPaise;
  return (
    <Panel title="Penalty" alert tone="danger" style={styles.solid}>
      <Text style={text.body}>
        {quest?.name} failed on {formatDate(penalty.incurredOn)}.
      </Text>
      <Text style={[text.big, styles.middle, styles.danger]}>{formatINR(penalty.amountPaise)}</Text>
      <Text style={text.body}>Transfer Spending → Savings</Text>
      <Text style={text.muted}>
        {canPay ? 'The System only records it. Move the real money yourself.' : 'Spending is too low. Confirm it after payday.'}
      </Text>
      {waiving ? (
        <Choices
          label="Reason to waive"
          options={REASONS}
          value={null}
          onChange={(reason) => act((s, now) => waivePenalty(s, now, penalty.id, reason)) && onClose()}
        />
      ) : (
        <View style={styles.buttons}>
          <SystemButton
            label="Confirm"
            tone="danger"
            disabled={!canPay}
            onPress={() => act((s, now) => confirmPenalty(s, now, penalty.id)) && onClose()}
          />
          <SystemButton label="Waive" tone="quiet" onPress={() => setWaiving(true)} />
        </View>
      )}
      <Problem text={problem} />
      {/* One tap puts them all aside. STATUS keeps listing them. */}
      <SystemButton label="Later" tone="quiet" onPress={() => closeWindows((notice) => notice.kind === 'penalty')} />
    </Panel>
  );
}

const BANNER_MS = 5_000;
const BANNER_LINES = 4;

type BannerProps = { lines: string[]; /** A window opened with it and has its own sound. */ quiet: boolean };

function Banner({ lines, quiet }: BannerProps) {
  const completed = lines.some((line) => line.startsWith('[QUEST COMPLETE]'));
  useSoundOnOpen(quiet ? null : completed ? 'complete' : 'notice');
  const { hideBanner } = useNotices();
  const { top } = useSafeAreaInsets();
  useEffect(() => {
    const timer = setTimeout(hideBanner, BANNER_MS);
    return () => clearTimeout(timer);
  }, [hideBanner]);
  const more = lines.length - BANNER_LINES;
  return (
    // Taps go through, so the banner never blocks what is under it.
    <Animated.View
      accessibilityLiveRegion="polite"
      entering={FadeInUp}
      style={[styles.banner, { top: top + space.sm }]}>
      {lines.slice(0, BANNER_LINES).map((line, index) => (
        <Text key={index} style={text.body}>
          {line}
        </Text>
      ))}
      {more > 0 && <Text style={text.muted}>and {more} more</Text>}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(3, 6, 13, 0.85)' }, // void at 85%
  center: { flexGrow: 1, justifyContent: 'center', padding: space.md },
  solid: { backgroundColor: colors.navy },
  middle: { textAlign: 'center' },
  danger: { color: colors.danger },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  banner: {
    pointerEvents: 'none',
    position: 'absolute',
    left: space.md,
    right: space.md,
    padding: space.md,
    backgroundColor: colors.navyDeep,
    borderWidth: 1,
    borderColor: colors.systemBlue,
    borderRadius: 3,
  },
});
