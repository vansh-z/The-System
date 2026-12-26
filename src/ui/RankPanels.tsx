import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { JOB_CHANGE } from '@/config/rules';
import { jobProgress, rankProgress, skillList, type Progress } from '@/engine/achievements';
import { dateOf } from '@/engine/dates';
import { status } from '@/engine/status';
import type { State } from '@/engine/types';
import { formatDate } from '@/lib/clock';

import { Bar } from './Bar';
import { Panel } from './Panel';
import { Row } from './Row';
import { colors, space, text } from './theme';
import { progressText } from './TitleList';

/** Rank, job and skills, with what each still needs. */
export function RankPanels({ state }: { state: State }) {
  const ranks = useMemo(() => rankProgress(state), [state]);
  const { job, clears } = useMemo(() => jobProgress(state), [state]);
  const { level, rank } = status(state);
  const skills = skillList(state);
  return (
    <>
      <Panel title="Rank" corners>
        <View style={styles.now}>
          <Text style={text.label}>Rank</Text>
          <Text style={text.big}>{rank}</Text>
        </View>
        <Text style={text.muted}>A rank needs its level and its trial. A trial can be passed early, and a rank never drops.</Text>
        {ranks.map((step) =>
          step.reached ? (
            <View key={step.rank} style={styles.step}>
              <Row label={`Rank ${step.rank}`} value="Reached" />
            </View>
          ) : (
            <View key={step.rank} style={styles.step}>
              <Text style={text.label}>Rank {step.rank}</Text>
              <Meter label="Level" value={level} goal={step.level} />
              {step.parts.map((part) => (
                <Meter key={part.label} {...part} />
              ))}
            </View>
          ),
        )}
      </Panel>
      <Panel title="Job">
        <Row label="Job" value={job ?? 'None'} />
        {job === null && clears === null && (
          <>
            <Text style={text.muted}>The Job Change Quest arrives at level {JOB_CHANGE.level}.</Text>
            <Meter label="Level" value={level} goal={JOB_CHANGE.level} />
          </>
        )}
        {clears && (
          <>
            <Text style={text.muted}>Clear the Daily Quest {clears.goal} days in a row. Rest days don&apos;t count.</Text>
            <Meter label="Clears in a row" {...clears} />
          </>
        )}
      </Panel>
      <Panel title="Skills">
        <Text style={text.muted}>Each skill gives INT +1 when its milestone is complete.</Text>
        {skills.map(({ id, name, learntAt }) => (
          <Row key={id} label={name} value={learntAt ? formatDate(dateOf(learntAt)) : 'Locked'} />
        ))}
      </Panel>
    </>
  );
}

function Meter({ label, ...progress }: Progress & { label: string }) {
  return (
    <View style={styles.meter}>
      <View style={styles.now}>
        <Text style={text.body}>{label}</Text>
        <Text style={text.muted}>{progress.value >= progress.goal ? 'Done' : progressText(progress)}</Text>
      </View>
      <Bar label={`${label}, ${progressText(progress)}`} value={progress.value} max={progress.goal} />
    </View>
  );
}

const styles = StyleSheet.create({
  now: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space.md },
  step: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.navyDeep, paddingVertical: space.sm },
  meter: { gap: space.xs },
});
