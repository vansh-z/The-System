import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { setBudget } from '@/engine/actions';
import { monthSummary, type CategoryBudget } from '@/engine/budget';
import { monthOf } from '@/engine/dates';
import { limitFor } from '@/engine/ledger';
import type { State } from '@/engine/types';
import { formatINR, parseBalance } from '@/lib/money';

import { Bar } from './Bar';
import { Field } from './Field';
import { useAction } from './GameProvider';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { space, text } from './theme';

/** This month against the budget. Tapping a line edits it. */
export function WalletMonth({ state, today }: { state: State; today: string }) {
  const { categories, leftPaise, projectedSavingsPaise } = monthSummary(state, today);
  const plan = state.budgetCategories.filter((category) => category.kind === 'income' || category.kind === 'transfer');
  return (
    <>
      <Panel title="This month">
        <Row label="Budget left" value={formatINR(leftPaise)} danger={leftPaise < 0} />
        {projectedSavingsPaise === null ? (
          <Text style={text.muted}>Survival month: one budget covers everything until payday.</Text>
        ) : (
          <Row label="Projected savings" value={formatINR(projectedSavingsPaise)} />
        )}
        {categories.map((category) => (
          <Line key={category.id} id={category.id} name={category.name} limitPaise={category.limitPaise} spent={category} />
        ))}
        <Text style={text.muted}>The tick marks where spending should be today. Tap a line to change its budget.</Text>
      </Panel>
      <Panel title="Plan">
        {plan.map(({ id, name }) => (
          <Line key={id} id={id} name={name} limitPaise={limitFor(state, id, monthOf(today))} />
        ))}
      </Panel>
    </>
  );
}

type LineProps = { id: string; name: string; limitPaise: number; spent?: CategoryBudget };

function Line({ id, name, limitPaise, spent }: LineProps) {
  const { act, problem } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const over = spent !== undefined && limitPaise > 0 && spent.spentPaise > limitPaise;
  const amounts = spent ? `${formatINR(spent.spentPaise)} / ${formatINR(limitPaise)}` : formatINR(limitPaise);
  const editable = spent === undefined || limitPaise > 0;

  const save = () => {
    if (act((state, now) => setBudget(state, now, { categoryKey: id, limitPaise: parseBalance(draft ?? '') }))) setDraft(null);
  };
  return (
    <View style={styles.line}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${amounts}`}
        accessibilityHint={editable ? 'Changes this budget' : undefined}
        disabled={!editable}
        onPress={() => setDraft(draft === null ? String(limitPaise / 100) : null)}
        style={styles.tap}>
        <Row label={name} value={amounts} danger={over} />
        {spent && <Bar label={name} value={spent.spentPaise} max={limitPaise} marker={limitPaise > 0 ? spent.pacePaise : undefined} danger={over} />}
      </Pressable>
      {draft !== null && (
        <>
          <Field label={`${name} budget (₹)`} value={draft} onChange={setDraft} hint="Used from this month on." numeric />
          <SystemButton label="Save" onPress={save} />
          <Problem text={problem} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: space.sm },
  tap: { minHeight: 48, justifyContent: 'center', gap: space.xs },
});
