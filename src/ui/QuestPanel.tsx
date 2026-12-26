import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  completeQuest,
  excuseQuest,
  failQuest,
  rescheduleDates,
  rescheduleQuest,
  undoProblem,
  undoQuest,
  type CompleteInput,
} from '@/engine/actions';
import { RECORD_QUESTS } from '@/config/rules';
import { leftover } from '@/engine/budget';
import { dateOf } from '@/engine/dates';
import { ruleProgress } from '@/engine/rules';
import { habitStreak, nextMilestone } from '@/engine/streaks';
import type { MoneyAction, QuestInstance, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR, parseRupees } from '@/lib/money';

import { Choices } from './Choices';
import { DateChoices } from './DateChoices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { costsMoney } from './QuestRow';
import { RecordForm } from './RecordForm';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { space, text } from './theme';

const lockText = (lockAt: string) => `locks ${formatDate(dateOf(lockAt))} ${lockAt.slice(11)}`;

function rewardText({ xp, xpTiers, stat, bonusPoint, skill }: QuestInstance): string {
  const amount = xpTiers
    ? `${xpTiers.easy} easy · ${xpTiers.medium} medium · ${xpTiers.hard} hard XP each`
    : `+${xp} XP`;
  return [amount, stat, bonusPoint && `${bonusPoint} +1`, skill && 'INT +1'].filter(Boolean).join(' · ');
}

/** The QUEST INFO window (plan §14.4). */
export function QuestPanel({ quest, state }: { quest: QuestInstance; state: State }) {
  const at = state.settings.lastTickAt!;
  const habit = state.habits.find(({ active, templateIds }) => active && templateIds.includes(quest.templateId));
  const streak = habit && habitStreak(habit, state.instances);
  const time = [quest.timeStart, quest.timeEnd].filter(Boolean).join('–');
  const pending = quest.status === 'PENDING';
  const penalty = costsMoney(quest) ? `${formatINR(quest.penaltyPaise)} penalty` : null;
  const goals = quest.rule ? ruleProgress(quest.rule, quest, state) : [];
  const nameOf = (id: string) => state.templates.find((template) => template.id === id)?.name ?? id;
  const measures = RECORD_QUESTS[quest.templateId];
  const [logging, setLogging] = useState(false);
  const overdue = quest.dueDate !== null && quest.dueDate < dateOf(at);

  return (
    <Panel title="Quest info" alert>
      <Text accessibilityRole="header" style={text.value}>
        {quest.name}
      </Text>
      <Text style={text.label}>{[quest.category, time].filter(Boolean).join(' · ')}</Text>
      {quest.description !== '' && <Text style={text.body}>{quest.description}</Text>}
      <Row label="Reward" value={rewardText(quest)} />
      {streak && (
        <Row
          label="Streak"
          value={`${habit.name} · ${streak.current} ${streak.current === 1 ? 'day' : 'days'} · ${nextMilestone(streak.best)} = DET +1`}
        />
      )}
      {quest.lockAt !== null && (
        <Row
          label="On fail"
          value={[penalty, habit && 'streak resets'].filter(Boolean).join(' · ') || 'No penalty'}
          danger={penalty !== null}
        />
      )}
      {quest.dueDate && <Row label="Due" value={`${formatDate(quest.dueDate)}${pending && overdue ? ' · overdue' : ''}`} />}
      <Row label="Status" value={[quest.status, pending && quest.lockAt && lockText(quest.lockAt)].filter(Boolean).join(' · ')} />
      {quest.note && <Row label="Note" value={quest.note} />}
      {goals.map(({ templateIds, done, goal }) => (
        <Row
          key={templateIds.join()}
          label={templateIds.length === 1 ? nameOf(templateIds[0]) : 'Quests so far'}
          value={`${done} / ${goal}`}
        />
      ))}
      {measures && logging && <RecordForm state={state} measures={measures} />}
      {measures && !logging && <SystemButton label="Log a record" tone="quiet" onPress={() => setLogging(true)} />}

      {pending ? <Answer quest={quest} today={dateOf(at)} leftoverPaise={leftover(state, quest.scheduledDate)} /> : <Undo quest={quest} at={at} />}
      <SystemButton label="Close" tone="quiet" onPress={close} />
    </Panel>
  );
}

/** Back to the list, also when the window was opened directly. */
const close = () => (router.canGoBack() ? router.back() : router.replace('/quests'));

function Undo({ quest, at }: { quest: QuestInstance; at: string }) {
  const { act, problem } = useAction();
  if (undoProblem(quest, at) !== null) return null;
  return (
    <>
      <SystemButton label="Undo" tone="quiet" onPress={() => act((state, now) => undoQuest(state, now, quest.id))} />
      <Problem text={problem} />
    </>
  );
}

const count = (input: string) => (input.trim() === '' ? 0 : /^\d{1,2}$/.test(input.trim()) ? Number(input) : Number.NaN);
const WALLET_NAMES: Record<string, string> = { spending: 'Spending', savings: 'Savings' };
const walletName = (id: string | null) => (id === null ? null : (WALLET_NAMES[id] ?? id));

/** Where the money goes, for example 'Spending → Savings'. */
const moneyRoute = ({ type, fromWalletId, toWalletId }: MoneyAction) =>
  type === 'transfer'
    ? `${walletName(fromWalletId)} → ${walletName(toWalletId)}`
    : fromWalletId === null
      ? `Into ${walletName(toWalletId)}`
      : `From ${walletName(fromWalletId)}`;

const LEVELS = ['easy', 'medium', 'hard'] as const;

type AnswerProps = { quest: QuestInstance; today: string; leftoverPaise: number };

function Answer({ quest, today, leftoverPaise }: AnswerProps) {
  const { act, problem } = useAction();
  const [step, setStep] = useState<'answer' | 'fail' | 'excuse' | 'move'>('answer');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [solved, setSolved] = useState({ easy: '', medium: '', hard: '' });
  const [session, setSession] = useState<'solved' | 'revision'>('solved');
  // Only the month-end sweep has no fixed amount: it moves what is left.
  const planned = quest.moneyAction?.amountPaise || leftoverPaise;
  const [date, setDate] = useState<string | null>(null);
  const [amount, setAmount] = useState(planned > 0 ? String(planned / 100) : '');

  const run = (action: Parameters<typeof act>[0]) => {
    if (act(action)) close();
  };
  const back = <SystemButton label="Back" tone="quiet" onPress={() => setStep('answer')} />;

  if (step === 'fail') {
    return (
      <>
        <Text style={text.body}>
          Mark {quest.name} as failed?{costsMoney(quest) ? ` ${formatINR(quest.penaltyPaise)} penalty.` : ''}
        </Text>
        <View style={styles.buttons}>
          {back}
          <SystemButton label="Yes, fail" tone="danger" onPress={() => run((state, now) => failQuest(state, now, quest.id))} />
        </View>
        <Problem text={problem} />
      </>
    );
  }
  if (step === 'excuse') {
    return (
      <>
        <Field label="Reason" value={reason} onChange={setReason} hint="Excused quests cost nothing and give no XP." />
        <View style={styles.buttons}>
          {back}
          <SystemButton
            label="Excuse"
            disabled={reason.trim() === ''}
            onPress={() => run((state, now) => excuseQuest(state, now, quest.id, reason))}
          />
        </View>
        <Problem text={problem} />
      </>
    );
  }
  const dates = rescheduleDates(quest, today);
  if (step === 'move') {
    return (
      <>
        <Text style={text.body}>Move it once, to:</Text>
        <Choices
          label="New day"
          options={dates.map((date) => ({ value: date, label: formatDate(date) }))}
          value={null}
          onChange={(date) => run((state, now) => rescheduleQuest(state, now, quest.id, date))}
        />
        {back}
        <Problem text={problem} />
      </>
    );
  }

  // Only the expense log can be confirmed by hand as well as by its rule.
  const automatic = quest.rule !== null && quest.rule.kind !== 'expense_logged';
  const tiers = { easy: count(solved.easy), medium: count(solved.medium), hard: count(solved.hard) };
  const needsNote = quest.notePrompt !== null && note.trim() === '';
  const needsProblems = quest.xpTiers !== null && session === 'solved' && !(tiers.easy + tiers.medium + tiers.hard > 0);

  const complete = () => {
    const input: CompleteInput = { note };
    if (quest.xpTiers) Object.assign(input, session === 'revision' ? { revisionOnly: true } : { tiers });
    // An unreadable amount becomes 0, which the System refuses.
    if (quest.moneyAction) input.money = { amountPaise: parseRupees(amount) ?? 0, occurredOn: date ?? undefined };
    run((state, now) => completeQuest(state, now, quest.id, input));
  };

  return (
    <>
      {automatic && <Text style={text.muted}>The System completes this one when its goal is met.</Text>}
      {!automatic && quest.xpTiers && (
        <>
          <Choices
            label="Session"
            options={[
              { value: 'solved', label: 'Problems solved' },
              { value: 'revision', label: 'Revision only' },
            ]}
            value={session}
            onChange={setSession}
          />
          {session === 'solved' && (
            <View style={styles.buttons}>
              {LEVELS.map((level) => (
                <View key={level} style={styles.third}>
                  <Field
                    label={level}
                    value={solved[level]}
                    onChange={(value) => setSolved({ ...solved, [level]: value })}
                    placeholder="0"
                    maxLength={2}
                    numeric
                  />
                </View>
              ))}
            </View>
          )}
        </>
      )}
      {!automatic && quest.moneyAction && (
        <>
          <Field label="Amount (₹)" hint={moneyRoute(quest.moneyAction)} value={amount} onChange={setAmount} numeric />
          <DateChoices today={today} value={date} onChange={setDate} />
        </>
      )}
      {!automatic && quest.notePrompt && <Field label="Note" hint={quest.notePrompt} value={note} onChange={setNote} multiline />}
      {!automatic && (
        <View style={styles.buttons}>
          <SystemButton label="Complete" disabled={needsNote || needsProblems} onPress={complete} />
          {quest.lockAt !== null && <SystemButton label="Fail" tone="danger" onPress={() => setStep('fail')} />}
        </View>
      )}
      <Problem text={problem} />
      {quest.lockAt !== null && (
        <View style={styles.buttons}>
          <SystemButton label="Excuse" tone="quiet" onPress={() => setStep('excuse')} />
          {dates.length > 0 && <SystemButton label="Reschedule" tone="quiet" onPress={() => setStep('move')} />}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
  third: { flex: 1 },
});
