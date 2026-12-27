import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ATTRIBUTE_XP_PER_POINT, BACKUP_DUE_DAYS, JOB_CHANGE, JOURNEY_START } from '@/config/rules';
import { daysSinceBackup, monthSummary, spentToday, wealthTrack } from '@/engine/budget';
import { dateOf, monthOf } from '@/engine/dates';
import { dailyTarget } from '@/engine/ledger';
import { chainProgress, dayResults, questsOn, urgentSoon } from '@/engine/quests';
import { paidRecords } from '@/engine/records';
import { status } from '@/engine/status';
import { daysToNextPoint } from '@/engine/streaks';
import type { Stat, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR } from '@/lib/money';
import { Bar } from '@/ui/Bar';
import { kindText } from '@/ui/DaysOff';
import { useGameState, useNotices } from '@/ui/GameProvider';
import { JourneyCountdown } from '@/ui/JourneyCountdown';
import { Panel } from '@/ui/Panel';
import { deadlineText, QuestRow } from '@/ui/QuestRow';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { colors, space, text } from '@/ui/theme';

const STATS = [
  { key: 'HP', icon: 'favorite' },
  { key: 'INT', icon: 'menu_book' },
  { key: 'CHA', icon: 'auto_awesome' },
  { key: 'STR', icon: 'fitness_center' },
  { key: 'DET', icon: 'local_fire_department' },
] as const;

/** The latest record, by name. */
function latestRecord(state: State): string | undefined {
  const paid = paidRecords(state);
  const entry = state.recordEntries.findLast(({ id }) => paid.has(id));
  return state.recordTypes.find(({ id }) => id === entry?.recordTypeId)?.name;
}

/** STR and DET rise from records and streaks. Only a verdict on a feat gives them XP. */
const withXp = (xp: number, hint: string) => (xp === 0 ? hint : `${xp}/${ATTRIBUTE_XP_PER_POINT} XP · ${hint}`);

export default function StatusScreen() {
  const state = useGameState();
  const { level, xpInLevel, xpForNext, rank, job, title, stats, statXp, wealthPaise } = status(state);
  const wait = daysToNextPoint(state.habits, state.instances);
  const hints: Record<Stat, string> = {
    HP: `${statXp.HP}/${ATTRIBUTE_XP_PER_POINT} XP`,
    INT: `${statXp.INT}/${ATTRIBUTE_XP_PER_POINT} XP`,
    CHA: `${statXp.CHA}/${ATTRIBUTE_XP_PER_POINT} XP`,
    STR: withXp(statXp.STR, latestRecord(state) ?? 'New records'),
    DET: withXp(statXp.DET, wait === null ? 'Streaks' : `+1 in ${wait} ${wait === 1 ? 'day' : 'days'}`),
  };
  const today = dateOf(state.settings.lastTickAt!);
  return (
    <Screen>
      {today < JOURNEY_START && <JourneyCountdown today={today} />}
      <Alerts state={state} />
      <Panel title="Status" corners action={<SettingsButton />}>
        <Row label="Name" value={state.settings.playerName} />
        <View style={styles.levelRow}>
          <Text style={text.label}>Level</Text>
          <Text style={text.big}>{String(level).padStart(2, '0')}</Text>
        </View>
        <Row label="Job" value={job ?? 'None'} />
        <Row label="Title" value={title} />
        <Row label="Rank" value={rank} />
        <Text style={text.muted}>
          XP {xpInLevel} / {xpForNext}
        </Text>
        <Bar label={`Level ${level}, ${xpInLevel} of ${xpForNext} XP`} value={xpInLevel} max={xpForNext} />
        <View style={styles.grid}>
          {STATS.map((stat) => (
            <View key={stat.key} style={styles.stat} accessible accessibilityLabel={`${stat.key} ${stats[stat.key]}, ${hints[stat.key]}`}>
              <SymbolView name={{ android: stat.icon }} tintColor={colors.glowBlue} size={20} />
              <View style={styles.statName}>
                <Text style={text.label}>{stat.key}</Text>
                <Text style={text.muted} numberOfLines={2}>
                  {hints[stat.key]}
                </Text>
              </View>
              <Text style={text.value}>{stats[stat.key]}</Text>
            </View>
          ))}
          <View style={styles.stat} accessible accessibilityLabel={`Wealth ${formatINR(wealthPaise)}`}>
            <SymbolView name={{ android: 'currency_rupee' }} tintColor={colors.glowBlue} size={20} />
            <View style={styles.statName}>
              <Text style={text.label}>Wealth</Text>
              <Text style={text.value} numberOfLines={1} adjustsFontSizeToFit>
                {formatINR(wealthPaise)}
              </Text>
            </View>
          </View>
        </View>
      </Panel>
      <DailyQuest state={state} />
      <MainQuests state={state} />
      <Money state={state} />
    </Screen>
  );
}

function SettingsButton() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.navigate('/settings')} style={styles.settings}>
      <SymbolView name={{ android: 'settings' }} tintColor={colors.glowBlue} size={22} />
    </Pressable>
  );
}

function Money({ state }: { state: State }) {
  const today = dateOf(state.settings.lastTickAt!);
  const spent = spentToday(state, today);
  const target = dailyTarget(state, monthOf(today));
  const { leftPaise } = monthSummary(state, today);
  const [base] = wealthTrack(state, today);
  return (
    <Panel title="Wallet">
      <Row label="Spent today" value={`${formatINR(spent)} / ${formatINR(target)}`} danger={spent > target} />
      <Row label="Budget left" value={formatINR(leftPaise)} danger={leftPaise < 0} />
      <Row
        label={`Goal ${formatINR(base.goalPaise)}`}
        value={`${formatINR(Math.abs(base.aheadPaise))} ${base.aheadPaise < 0 ? 'behind' : 'ahead'}`}
      />
    </Panel>
  );
}

/** What needs an answer: penalties first, then the System's own quests. */
function Alerts({ state }: { state: State }) {
  const { show, beforeGap } = useNotices();
  const pending = state.penalties.filter((penalty) => penalty.status === 'pending');
  const open = (id: string) => state.instances.filter((quest) => quest.templateId === id && quest.status === 'PENDING');
  const zone = open('X02');
  const job = open(JOB_CHANGE.quest);
  const today = dateOf(state.settings.lastTickAt!);
  const backupDays = daysSinceBackup(state, today);
  const urgent = urgentSoon(state.instances, today);
  const dayOff = state.overrides.find(({ startDate, endDate }) => startDate <= today && endDate >= today);
  return (
    <>
      {beforeGap !== null && (
        <Panel title="Notification" alert>
          <Text style={text.body}>
            The phone’s clock was ahead, and the System has already played to {formatDate(today)}. Settings can take it back to before that.
          </Text>
          <SystemButton label="Open settings" tone="quiet" onPress={() => router.navigate('/settings')} />
        </Panel>
      )}
      {zone.length > 0 && (
        <Panel title="Penalty Zone" alert tone="danger">
          <Text style={text.body}>Clear the Daily Quest to survive.</Text>
          {zone.map((quest) => (
            <QuestRow key={quest.id} quest={quest} />
          ))}
        </Panel>
      )}
      {pending.length > 0 && (
        <Panel title="Penalty" alert tone="danger">
          <Row label="Waiting" value={`${pending.length} · ${formatINR(pending.reduce((sum, p) => sum + p.amountPaise, 0))}`} danger />
          <SystemButton
            label="Review"
            tone="danger"
            onPress={() => show(pending.map(({ id, amountPaise }) => ({ kind: 'penalty', penaltyId: id, amountPaise })))}
          />
        </Panel>
      )}
      {urgent.length > 0 && (
        <Panel title="Urgent" alert>
          {urgent.map((quest) => (
            <QuestRow key={quest.id} quest={quest} when={deadlineText(quest)} />
          ))}
        </Panel>
      )}
      {dayOff && (
        <Panel title="Notification" alert>
          <Text style={text.body}>
            {kindText(dayOff.kind)} until {formatDate(dayOff.endDate)}. Mandatory quests are excused.
          </Text>
        </Panel>
      )}
      {backupDays >= BACKUP_DUE_DAYS && (
        <Panel title="Notification" alert>
          <Text style={text.body}>No backup for {backupDays} days. Export one, so a lost phone does not cost you your records.</Text>
          <SystemButton label="Back up" tone="quiet" onPress={() => router.navigate('/settings')} />
        </Panel>
      )}
      {job.length > 0 && (
        <Panel title="Notification" alert>
          <Text style={text.body}>Job Change Quest is available.</Text>
          {job.map((quest) => (
            <QuestRow key={quest.id} quest={quest} />
          ))}
        </Panel>
      )}
    </>
  );
}

function MainQuests({ state }: { state: State }) {
  return (
    <Panel title="Main quests">
      {chainProgress(state.instances).map(({ id, title, done, total, next }) => (
        <View key={id} style={styles.chain}>
          <Row label={title} value={`${done}/${total}`} />
          <Bar label={`${title}, ${done} of ${total} milestones`} value={done} max={total} />
          {next && (
            <Text style={text.muted}>
              Next: {next.name}
              {next.dueDate ? ` · due ${formatDate(next.dueDate)}` : ''}
            </Text>
          )}
        </View>
      ))}
    </Panel>
  );
}

function DailyQuest({ state }: { state: State }) {
  const at = state.settings.lastTickAt!;
  const today = dateOf(at);
  const day = dayResults(state.instances).find((result) => result.date === today);
  const total = day ? day.done + day.missed + day.open : 0;
  const next = questsOn(state.instances, today).find((quest) => quest.status === 'PENDING');
  const minutes = 24 * 60 - Number(at.slice(11, 13)) * 60 - Number(at.slice(14, 16));
  return (
    <Panel title="Daily Quest" alert>
      <Row label="Done" value={total > 0 ? `[${day!.done}/${total}]` : 'No mandatory quests'} />
      <Row label="Until midnight" value={`${Math.floor(minutes / 60)} h ${minutes % 60} min`} />
      {next ? (
        <>
          <Text style={text.label}>Next</Text>
          <QuestRow quest={next} />
        </>
      ) : (
        <Text style={text.muted}>Nothing left today.</Text>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  settings: { width: 48, height: 48, margin: -space.sm, alignItems: 'center', justifyContent: 'center' },
  chain: { gap: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  statName: { flex: 1 },
  stat: {
    flexBasis: '45%', // two in a row, and they fill it
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: colors.navyDeep,
    padding: space.sm,
  },
});
