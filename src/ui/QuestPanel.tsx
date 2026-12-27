import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  canReschedule,
  completeQuest,
  correctQuest,
  failQuest,
  rescheduleDates,
  rescheduleQuest,
  undoProblem,
  undoQuest,
} from '@/engine/actions';
import { BONUS_LEVELS, RECORD_QUESTS } from '@/config/rules';
import { leftover } from '@/engine/budget';
import { dateOf } from '@/engine/dates';
import { FEAT, isBonus, NOT_NEEDED } from '@/engine/quests';
import { ruleProgress } from '@/engine/rules';
import { correctionProblem, overrideReason } from '@/engine/tick';
import { habitStreak, nextMilestone } from '@/engine/streaks';
import type { QuestInstance, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatKm } from '@/lib/measures';
import { formatINR } from '@/lib/money';

import { Choices } from './Choices';
import { useCompletion } from './CompletionFields';
import { kindText } from './DaysOff';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { featReward } from './messages';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { missCost, deadlineText } from './QuestRow';
import { RecordForm } from './RecordForm';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { space, text } from './theme';

const lockText = (lockAt: string) => `locks ${formatDate(dateOf(lockAt))} ${lockAt.slice(11)}`;

function rewardText({ xp, xpTiers, stat, statXp, bonusPoint, skill }: QuestInstance): string {
  if (statXp) return featReward(xp, statXp);
  const amount = xpTiers
    ? `${xpTiers.easy} easy · ${xpTiers.medium} medium · ${xpTiers.hard} hard XP each`
    : `+${xp} XP`;
  return [amount, stat, bonusPoint && `${bonusPoint} +1`, skill && 'INT +1'].filter(Boolean).join(' · ');
}

/** Why a quest was excused, or where it moved. */
function reasonText({ status, statusReason }: QuestInstance, state: State): string | null {
  if (statusReason === null) return null;
  if (status === 'RESCHEDULED') return `moved to ${formatDate(statusReason)}`;
  if (status !== 'EXCUSED') return null;
  const dayOff = state.overrides.find((override) => overrideReason(override) === statusReason);
  if (dayOff) return kindText(dayOff.kind);
  return statusReason === NOT_NEEDED ? 'no longer needed' : statusReason;
}

/** The QUEST INFO window (plan §14.4). */
export function QuestPanel({ quest, state }: { quest: QuestInstance; state: State }) {
  const at = state.settings.lastTickAt!;
  const habit = state.habits.find(({ active, templateIds }) => active && templateIds.includes(quest.templateId));
  const streak = habit && habitStreak(habit, state.instances);
  const time = [quest.timeStart, quest.timeEnd].filter(Boolean).join('–');
  const pending = quest.status === 'PENDING';
  const cost = missCost(state, quest);
  const penalty = cost > 0 ? `${formatINR(cost)} penalty` : null;
  const goals = quest.rule ? ruleProgress(quest.rule, quest, state) : [];
  const nameOf = (id: string) => state.templates.find((template) => template.id === id)?.name ?? id;
  const measures = RECORD_QUESTS[quest.templateId];
  const [logging, setLogging] = useState(false);
  const template = state.templates.find(({ id }) => id === quest.templateId);
  // A one-off quest with an answer is history. A to-do and the System's own quests have no editor.
  const editable = template !== undefined && template.category !== 'todo' && (template.recurrence.kind !== 'once' || pending);
  const levels = BONUS_LEVELS[quest.templateId];
  /** The furthest so far, which decides whether the secret level still is one. */
  const furthest = Math.max(0, ...state.instances.map((q) => (q.templateId === quest.templateId && q.distanceM) || 0));
  const overdue = quest.dueDate !== null && quest.dueDate < dateOf(at);

  return (
    <Panel title="Quest info" alert>
      <Text accessibilityRole="header" style={text.value}>
        {quest.name}
      </Text>
      <Text style={text.label}>{[quest.templateId === FEAT ? 'feat' : isBonus(quest) ? 'bonus' : quest.category, time].filter(Boolean).join(' · ')}</Text>
      {quest.description !== '' && <Text style={text.body}>{quest.description}</Text>}
      {!levels && <Row label={quest.xp < 0 ? 'Cost' : 'Reward'} value={rewardText(quest)} danger={quest.xp < 0} />}
      {levels?.map(({ metres, xp, secret }) => (
        <Row key={metres} label={formatKm(metres)} value={secret && furthest < metres ? '??? · secret reward' : `+${xp} XP · ${quest.stat}${secret ? ' · title' : ''}`} />
      ))}
      {quest.distanceM !== null && <Row label="Distance" value={formatKm(quest.distanceM)} />}
      {streak && (
        <Row
          label="Streak"
          value={`${habit.name} · ${streak.current} ${streak.current === 1 ? 'day' : 'days'} · ${nextMilestone(streak.best)} = DET +1`}
        />
      )}
      {quest.lockAt !== null && quest.category !== 'side' && (
        <Row
          label="On fail"
          value={[penalty, habit && 'streak resets'].filter(Boolean).join(' · ') || 'No penalty'}
          danger={penalty !== null}
        />
      )}
      {quest.category === 'urgent' && <Row label="Deadline" value={deadlineText(quest)!} />}
      {quest.dueDate && <Row label="Due" value={`${formatDate(quest.dueDate)}${pending && overdue ? ' · overdue' : ''}`} />}
      <Row label="Status" value={[quest.status, pending ? quest.lockAt && lockText(quest.lockAt) : reasonText(quest, state)].filter(Boolean).join(' · ')} />
      {quest.note && <Row label="Note" value={quest.note} />}
      {goals.map(({ templateIds, done, goal }) => (
        <Row
          key={templateIds.join()}
          label={quest.rule?.kind === 'clears_in_a_row' ? 'Clears in a row' : templateIds.length === 1 ? nameOf(templateIds[0]) : 'Quests so far'}
          value={`${done} / ${goal}`}
        />
      ))}
      {measures && logging && <RecordForm state={state} measures={measures} />}
      {measures && !logging && <SystemButton label="Log a record" tone="quiet" onPress={() => setLogging(true)} />}

      {pending && <Answer quest={quest} penalty={penalty} today={dateOf(at)} leftoverPaise={leftover(state, quest.scheduledDate)} />}
      {undoProblem(quest, at) === null && <Undo quest={quest} />}
      {correctionProblem(quest, at) === null && (
        <Correct quest={quest} today={dateOf(at)} leftoverPaise={leftover(state, quest.scheduledDate)} />
      )}
      {editable && (
        <SystemButton
          label="Edit quest"
          tone="quiet"
          onPress={() => router.navigate({ pathname: '/template/[id]', params: { id: quest.templateId } })}
        />
      )}
      <SystemButton label="Close" tone="quiet" onPress={close} />
    </Panel>
  );
}

/** Back to the list, also when the window was opened directly. */
const close = () => (router.canGoBack() ? router.back() : router.replace('/quests'));

function Undo({ quest }: { quest: QuestInstance }) {
  const { act, problem } = useAction();
  return (
    <>
      <SystemButton label="Undo" tone="quiet" onPress={() => act((state, now) => undoQuest(state, now, quest.id))} />
      <Problem text={problem} />
    </>
  );
}

type AnswerProps = { quest: QuestInstance; today: string; leftoverPaise: number };

function Answer({ quest, penalty, today, leftoverPaise }: AnswerProps & { penalty: string | null }) {
  const { act, problem } = useAction();
  const [step, setStep] = useState<'answer' | 'fail' | 'move'>('answer');
  const [dueDate, setDueDate] = useState('');
  const { fields, input, ready } = useCompletion(quest, today, leftoverPaise);

  const run = (action: Parameters<typeof act>[0]) => {
    if (act(action)) close();
  };
  const back = <SystemButton label="Back" tone="quiet" onPress={() => setStep('answer')} />;

  if (step === 'fail') {
    return (
      <>
        <Text style={text.body}>
          Mark {quest.name} as failed?{penalty ? ` ${penalty}.` : ''}
        </Text>
        <View style={styles.buttons}>
          {back}
          <SystemButton label="Yes, fail" tone="danger" onPress={() => run((state, now) => failQuest(state, now, quest.id))} />
        </View>
        <Problem text={problem} />
      </>
    );
  }
  const dates = rescheduleDates(quest, today);
  if (step === 'move' && quest.category === 'main') {
    return (
      <>
        <Text style={text.body}>You can move the due date once. After that it stays.</Text>
        <Field label="New due date" hint="Year-month-day, for example 2027-09-30." value={dueDate} onChange={setDueDate} maxLength={10} />
        <View style={styles.buttons}>
          {back}
          <SystemButton
            label="Move once"
            disabled={dueDate.trim() === ''}
            onPress={() => run((state, now) => rescheduleQuest(state, now, quest.id, dueDate.trim()))}
          />
        </View>
        <Problem text={problem} />
      </>
    );
  }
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

  return (
    <>
      {automatic && <Text style={text.muted}>The System completes this one when its goal is met.</Text>}
      {!automatic && fields}
      {!automatic && (
        <View style={styles.buttons}>
          <SystemButton label="Complete" disabled={!ready} onPress={() => run((state, now) => completeQuest(state, now, quest.id, input))} />
          {quest.lockAt !== null && quest.category !== 'side' && <SystemButton label="Fail" tone="danger" onPress={() => setStep('fail')} />}
        </View>
      )}
      <Problem text={problem} />
      {canReschedule(quest) && <SystemButton label="Reschedule once" tone="quiet" onPress={() => setStep('move')} />}
    </>
  );
}

/** Fixes a quest that failed by mistake, for 7 days after its lock (plan §7.3). */
function Correct({ quest, today, leftoverPaise }: AnswerProps) {
  const { act, problem } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const { fields, input, ready } = useCompletion(quest, today, leftoverPaise);
  if (!open) return <SystemButton label="Correct" tone="quiet" onPress={() => setOpen(true)} />;
  return (
    <>
      <Text style={text.body}>Did you complete it, and forget to tap? The correction is recorded with your reason, and a penalty is taken back.</Text>
      {fields}
      <Field label="Reason" value={reason} onChange={setReason} maxLength={120} />
      <View style={styles.buttons}>
        <SystemButton label="Back" tone="quiet" onPress={() => setOpen(false)} />
        <SystemButton
          label="I completed it"
          disabled={reason.trim() === '' || !ready}
          onPress={() => {
            if (act((state, now) => correctQuest(state, now, quest.id, { ...input, reason }))) close();
          }}
        />
      </View>
      <Problem text={problem} />
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
});
