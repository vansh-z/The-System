import { useState } from 'react';
import { Text } from 'react-native';

import { addTodo } from '@/engine/actions';
import { addDays } from '@/engine/dates';
import type { QuestStat, QuestTemplate } from '@/engine/types';

import { Choices } from './Choices';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { SystemButton } from './SystemButton';
import { text } from './theme';

const DAYS = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
] as const;
const STATS = [
  { value: 'none', label: 'No stat' },
  { value: 'HP', label: 'HP' },
  { value: 'INT', label: 'INT' },
  { value: 'CHA', label: 'CHA' },
] as const;

/** Made with the form, so tapping twice adds one to-do. */
const newId = () => `todo:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function TodoForm({ today, templates }: { today: string; templates: QuestTemplate[] }) {
  const { act, problem } = useAction();
  const [id, setId] = useState(newId);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [day, setDay] = useState<(typeof DAYS)[number]['value']>('today');
  const [stat, setStat] = useState<QuestStat | 'none'>('none');

  const tomorrow = addDays(today, 1);
  const planned = templates.filter(
    ({ category, recurrence, status }) =>
      category === 'todo' && status === 'active' && recurrence.kind === 'once' && recurrence.date === tomorrow,
  );

  const add = () => {
    const todo = {
      id,
      title,
      date: day === 'today' ? today : tomorrow,
      stat: stat === 'none' ? null : stat,
      time: time.trim() || undefined,
    };
    if (!act((state, now) => addTodo(state, now, todo))) return;
    setId(newId());
    setTitle('');
    setTime('');
  };

  return (
    <Panel title="To-do">
      <Field label="+ To-do" value={title} onChange={setTitle} maxLength={80} placeholder="What needs doing?" />
      {title.trim() !== '' && (
        <>
          <Choices label="Day" options={DAYS} value={day} onChange={setDay} />
          <Choices label="Stat" options={STATS} value={stat} onChange={setStat} />
          <Field label="Time (optional)" value={time} onChange={setTime} maxLength={5} placeholder="18:30" />
          <SystemButton label="Add" onPress={add} />
        </>
      )}
      {problem && (
        <Text accessibilityLiveRegion="polite" style={text.body}>
          {problem}
        </Text>
      )}
      {planned.length > 0 && (
        <Text style={text.muted}>
          Tomorrow ({planned.length}): {planned.map((todo) => todo.name).join(' · ')}
        </Text>
      )}
    </Panel>
  );
}
