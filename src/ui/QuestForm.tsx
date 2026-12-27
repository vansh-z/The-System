import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CHAINS, XP } from '@/config/rules';
import { setOptions } from '@/engine/actions';
import { isSweep } from '@/engine/budget';
import { addDays, eachDay } from '@/engine/dates';
import { goalsCounting, isRetired, saveTemplate, setTemplateStatus } from '@/engine/manage';
import { ruleLimits, withLimits, type RuleLimit } from '@/engine/rules';
import type { Category, QuestStat, QuestTemplate, State } from '@/engine/types';
import { formatDate } from '@/lib/clock';
import { formatINR, parseBalance } from '@/lib/money';
import { monthDayText, parseMonthDay, scheduleText, WEEKDAYS } from '@/lib/schedule';

import { Choices } from './Choices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { STATS } from './options';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { SystemButton } from './SystemButton';
import { space, text } from './theme';

const REWARDS = (Object.keys(XP) as (keyof typeof XP)[]).map((name) => ({ value: String(XP[name]), label: `${name} ${XP[name]}` }));
const DAYS = WEEKDAYS.map((label, index) => ({ value: String(index + 1), label }));
const EFFORT = [
  { value: 'must', label: 'Mandatory' },
  { value: 'free', label: 'Optional' },
] as const;
const REMIND = [
  { value: 'off', label: 'No reminder' },
  { value: 'on', label: 'Remind me at the start' },
] as const;
const SKILL = [
  { value: 'none', label: 'No skill' },
  { value: 'skill', label: 'A skill: INT +1' },
] as const;
const WHEN = [
  { value: 'day', label: 'On a day' },
  { value: 'month', label: 'Any time this month' },
] as const;

/** When an edit shows, because quests already on the list never change (plan §7.10). */
const TAKES_EFFECT: Partial<Record<Category, string>> = {
  daily: "Changes show from the next day. Today's quest stays as it is.",
  weekly: 'Changes show from next Monday.',
  monthly: 'Changes show from next month.',
  side: 'Changes show from next month.',
};
const STARTS: Partial<Record<Category, string>> = {
  daily: 'It starts today, or tomorrow when its time has passed.',
  weekly: 'It starts with the next full week.',
  monthly: 'It starts on its next day, or with the next full month.',
  side: 'It is offered once a month, starting now.',
};

const usesMoney = ({ rule }: RuleLimit) => rule.kind === 'spend_at_most' || rule.kind === 'savings_at_least';

/** The quest editor (plan §7.2). It adds `quest` when the System doesn't know it yet. */
export function QuestForm({ quest, state, today, onDone }: { quest: QuestTemplate; state: State; today: string; onDone: () => void }) {
  const { act, problem } = useAction();
  const { category, recurrence, moneyAction, rule } = quest;
  const isNew = !state.templates.some(({ id }) => id === quest.id);
  const fine = state.settings.penaltyPerQuestPaise;

  const [name, setName] = useState(quest.name);
  const [description, setDescription] = useState(quest.description);
  const [chain, setChain] = useState(quest.chain);
  const [skill, setSkill] = useState(quest.skill !== null);
  const [days, setDays] = useState(recurrence.kind === 'weekly' ? recurrence.days : []);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [when, setWhen] = useState<(typeof WHEN)[number]['value']>(recurrence.kind === 'monthly' ? 'day' : 'month');
  const [monthDay, setMonthDay] = useState(recurrence.kind === 'monthly' ? monthDayText(recurrence.day) : '');
  const [timeStart, setTimeStart] = useState(quest.timeStart ?? '');
  const [timeEnd, setTimeEnd] = useState(quest.timeEnd ?? '');
  const [dueDate, setDueDate] = useState(quest.dueDate ?? '');
  const [deadlineDate, setDeadlineDate] = useState(quest.deadlineAt?.slice(0, 10) ?? '');
  const [deadlineTime, setDeadlineTime] = useState(quest.deadlineAt?.slice(11) ?? '18:00');
  const [xp, setXp] = useState(quest.xp);
  const [stat, setStat] = useState<QuestStat | null>(quest.stat);
  const [mandatory, setMandatory] = useState(quest.mandatory);
  const [penalty, setPenalty] = useState(quest.penaltyPaise > 0);
  const [note, setNote] = useState(quest.notePrompt ?? '');
  const { reminderQuests } = state.settings;
  const [remind, setRemind] = useState(reminderQuests.includes(quest.id));
  const [amount, setAmount] = useState(moneyAction ? String(moneyAction.amountPaise / 100) : '');
  const limits = rule ? ruleLimits(rule) : [];
  const [limitTexts, setLimitTexts] = useState(limits.map((limit) => String(usesMoney(limit) ? limit.value / 100 : limit.value)));

  const names = (ids: readonly string[]) => ids.map((id) => state.templates.find((t) => t.id === id)?.name ?? id).join(', ');
  const limitLabel = ({ rule: part }: RuleLimit): string => {
    switch (part.kind) {
      case 'count_completed':
        return `${names(part.templateIds)}, at least (times)`;
      case 'spend_at_most':
        return `${part.categoryKeys.map((key) => state.budgetCategories.find(({ id }) => id === key)?.name ?? key).join(' + ')}, at most (₹)`;
      case 'savings_at_least':
        return 'Wealth grows by at least (₹)';
      case 'adherence_at_least':
        return 'Mandatory quests done, at least (%)';
      case 'penalties_at_most':
        return 'Penalties, at most';
      default:
        return 'At least';
    }
  };

  /** Listed on single days, unlike the goals of a week or a month. */
  const byDay = recurrence.kind === 'weekly' || recurrence.kind === 'everyNDays';
  const timing = (isNew ? STARTS : TAKES_EFFECT)[byDay ? 'daily' : category];
  const canBeMandatory = ['daily', 'weekly', 'monthly'].includes(category);
  const canCost = category === 'urgent' || (mandatory && ['daily', 'weekly'].includes(category));

  const save = () => {
    // Anything unreadable becomes a value the System refuses, and it says why.
    const next: QuestTemplate = {
      ...quest,
      name,
      description: description.trim(),
      chain,
      // The skill has the name of its milestone.
      skill: skill ? (quest.skill ?? quest.id) : null,
      timeStart: timeStart.trim() || null,
      timeEnd: timeEnd.trim() || null,
      dueDate: dueDate.trim() || null,
      deadlineAt: category === 'urgent' ? `${deadlineDate.trim()}T${deadlineTime.trim()}` : null,
      xp,
      stat,
      mandatory,
      penaltyPaise: canCost && penalty ? quest.penaltyPaise || fine : 0,
      notePrompt: note.trim() || null,
      moneyAction: moneyAction && { ...moneyAction, amountPaise: parseBalance(amount) },
      rule:
        rule &&
        withLimits(
          rule,
          limits.map((limit, index) => (usesMoney(limit) ? parseBalance(limitTexts[index]) : Number(limitTexts[index].trim() || Number.NaN))),
        ),
    };
    if (recurrence.kind === 'weekly') next.recurrence = { kind: 'weekly', days: [...days].sort((a, b) => a - b) };
    if (recurrence.kind === 'everyNDays' && anchor) next.recurrence = { ...recurrence, anchor };
    if (category === 'monthly' && !rule && recurrence.kind !== 'everyNWeeks') {
      next.recurrence = when === 'day' ? { kind: 'monthly', day: parseMonthDay(monthDay) } : { kind: 'period', period: 'month' };
    }
    if (!act((s, now) => saveTemplate(s, now, next))) return;
    if (remind !== reminderQuests.includes(quest.id)) {
      const others = reminderQuests.filter((id) => id !== quest.id);
      act((s, now) => setOptions(s, now, { reminderQuests: remind ? [...others, quest.id] : others }));
    }
    onDone();
  };

  return (
    <Panel title={isNew ? `New ${category} quest` : 'Edit quest'} alert>
      <Field label="Name" value={name} onChange={setName} maxLength={60} />
      <Field label="Details (optional)" value={description} onChange={setDescription} maxLength={200} multiline />

      {category === 'main' && isNew && (
        <Choices label="Quest line" options={CHAINS.map(({ id, title }) => ({ value: id, label: title }))} value={chain} onChange={setChain} />
      )}
      {category === 'main' && isNew && (
        <Choices label="Skill" options={SKILL} value={skill ? 'skill' : 'none'} onChange={(value) => setSkill(value === 'skill')} />
      )}
      {category === 'main' && quest.dueDate !== null && (
        <Text style={text.muted}>{`Due ${formatDate(quest.dueDate)}. You can move it once, from the quest itself.`}</Text>
      )}
      {category === 'main' && quest.dueDate === null && (
        <Field
          label="Due date (optional)"
          hint="Year-month-day, for example 2027-09-30. A late milestone never fails."
          value={dueDate}
          onChange={setDueDate}
          maxLength={10}
        />
      )}
      {category === 'urgent' && (
        <View style={styles.pair}>
          <Field label="Deadline" placeholder={today} hint="Year-month-day" value={deadlineDate} onChange={setDeadlineDate} maxLength={10} />
          <Field label="Time" hint="24-hour" value={deadlineTime} onChange={setDeadlineTime} maxLength={5} />
        </View>
      )}
      {recurrence.kind === 'everyNDays' && (
        <>
          <Text style={text.muted}>{scheduleText(recurrence)}. Choose a day only to shift it.</Text>
          <Choices
            label="Next day"
            options={eachDay(addDays(today, 1), addDays(today, recurrence.n)).map((date) => ({ value: date, label: formatDate(date) }))}
            value={anchor}
            onChange={setAnchor}
          />
        </>
      )}
      {recurrence.kind === 'weekly' && (
        <>
          <Text style={text.label}>Days</Text>
          <Choices
            oneRow
            label="Days"
            options={DAYS}
            value={days.map(String)}
            onChange={(day) => setDays(days.includes(Number(day)) ? days.filter((d) => d !== Number(day)) : [...days, Number(day)])}
          />
        </>
      )}
      {category === 'monthly' && !rule && recurrence.kind !== 'everyNWeeks' && (
        <>
          <Choices label="When" options={WHEN} value={when} onChange={setWhen} />
          {when === 'day' && (
            <Field label="Day of the month" hint="1 to 31, last, or last Sunday." value={monthDay} onChange={setMonthDay} maxLength={11} />
          )}
        </>
      )}
      {recurrence.kind === 'everyNWeeks' && <Text style={text.muted}>{scheduleText(recurrence)}</Text>}
      {byDay && (
        <View style={styles.pair}>
          <Field label="Starts (optional)" placeholder="17:30" value={timeStart} onChange={setTimeStart} maxLength={5} />
          <Field label="Ends (optional)" placeholder="19:00" value={timeEnd} onChange={setTimeEnd} maxLength={5} />
        </View>
      )}
      {byDay && timeStart.trim() !== '' && (
        <Choices label="Reminder" options={REMIND} value={remind ? 'on' : 'off'} onChange={(next) => setRemind(next === 'on')} />
      )}

      {limits.map((limit, index) => (
        <Field
          key={index}
          label={limitLabel(limit)}
          value={limitTexts[index]}
          onChange={(value) => setLimitTexts(limitTexts.map((old, i) => (i === index ? value : old)))}
          maxLength={10}
          numeric
        />
      ))}
      {moneyAction && !isSweep(moneyAction) && (
        <Field label="Usual amount (₹)" hint="You can change it each time you complete the quest." value={amount} onChange={setAmount} maxLength={12} numeric />
      )}

      {isNew ? (
        <>
          <Text style={text.label}>{`Reward: ${xp} XP`}</Text>
          <Choices label="Reward" options={REWARDS} value={String(xp)} onChange={(value) => setXp(Number(value))} />
          <Text style={text.label}>Stat</Text>
          <Choices label="Stat" options={STATS} value={stat ?? 'none'} onChange={(next) => setStat(next === 'none' ? null : next)} />
          <Text style={text.muted}>Choose with care: the reward can&apos;t be changed later.</Text>
        </>
      ) : (
        <Text style={text.muted}>The reward is fixed.</Text>
      )}

      {canBeMandatory && (
        <Choices label="Effort" options={EFFORT} value={mandatory ? 'must' : 'free'} onChange={(next) => setMandatory(next === 'must')} />
      )}
      {canCost && (
        <Choices
          label="Penalty"
          options={[
            { value: 'none', label: 'No penalty' },
            { value: 'fine', label: `${formatINR(quest.penaltyPaise || fine)} if missed` },
          ]}
          value={penalty ? 'fine' : 'none'}
          onChange={(next) => setPenalty(next === 'fine')}
        />
      )}
      {(!rule || quest.notePrompt !== null) && (
        <Field label="Ask for a note (optional)" hint="What you must write down to complete it." value={note} onChange={setNote} maxLength={80} />
      )}

      {timing && <Text style={text.muted}>{timing}</Text>}
      <View style={styles.pair}>
        <SystemButton label="Cancel" tone="quiet" onPress={onDone} />
        <SystemButton label={isNew ? 'Add' : 'Save'} onPress={save} />
      </View>
      <Problem text={problem} />
      {!isNew && <Status quest={quest} state={state} today={today} onDone={onDone} />}
    </Panel>
  );
}

type Change = { status: QuestTemplate['status']; label: string };
const PAUSE: Change = { status: 'paused', label: 'Pause' };
const ARCHIVE: Change = { status: 'archived', label: 'Archive' };
const RESUME: Change = { status: 'active', label: 'Use again' };

/** Pause, archive and resume. It asks about the goals that count this quest, because they go together. */
function Status({ quest, state, today, onDone }: { quest: QuestTemplate; state: State; today: string; onDone: () => void }) {
  const { act, problem } = useAction();
  const [change, setChange] = useState<Change | null>(null);
  const once = quest.recurrence.kind === 'once';
  const active = quest.status === 'active' && !isRetired(quest, today);
  const changes = active ? (once ? [ARCHIVE] : [PAUSE, ARCHIVE]) : quest.status === 'paused' ? [RESUME, ARCHIVE] : [RESUME];

  const apply = (ids: string[]) => {
    if (change && act((s, now) => setTemplateStatus(s, now, ids, change.status))) onDone();
  };
  if (!change) {
    return (
      <View style={styles.pair}>
        {changes.map((option) => (
          <SystemButton key={option.status} label={option.label} tone="quiet" onPress={() => setChange(option)} />
        ))}
      </View>
    );
  }

  const resumes = change.status === 'active';
  const goals = resumes
    ? goalsCounting(state.templates, quest.id, 'paused')
    : active
      ? goalsCounting(state.templates, quest.id)
      : [];
  const explain = resumes
    ? 'It comes back from its next day, or the next full week or month.'
    : once
      ? 'It leaves your list, with no penalty. You can bring it back later.'
      : 'No new ones appear. One that is on your list now stays.';
  return (
    <>
      <Text style={text.body}>
        {change.label}: {quest.name}. {explain}
      </Text>
      {goals.length > 0 && (
        <Text style={text.body}>
          {resumes ? 'Paused goals that count it: ' : 'These goals count it, and can no longer be met without it: '}
          {goals.map((goal) => goal.name).join(', ')}.
        </Text>
      )}
      {goals.length > 0 && (
        <SystemButton
          label={resumes ? 'Use the goals again too' : `${change.label} the goals too`}
          onPress={() => {
            // The goals are only paused, so that they are easy to find again.
            if (act((s, now) => setTemplateStatus(s, now, goals.map(({ id }) => id), resumes ? 'active' : 'paused'))) apply([quest.id]);
          }}
        />
      )}
      <View style={styles.pair}>
        <SystemButton label="Back" tone="quiet" onPress={() => setChange(null)} />
        <SystemButton label={goals.length > 0 ? 'Only this quest' : change.label} tone={goals.length > 0 ? 'quiet' : 'primary'} onPress={() => apply([quest.id])} />
      </View>
      <Problem text={problem} />
    </>
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm } });
