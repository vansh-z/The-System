import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { JOURNEY_START, SYSTEM_STREAK_PCT, WEALTH_GOALS } from '@/config/rules';
import { dailyXp, monthlySpend, statHistory, wealthByMonth, weeklyAdherence } from '@/engine/charts';
import type { Stat, State } from '@/engine/types';
import { formatDate, formatMonth } from '@/lib/clock';
import { formatINR } from '@/lib/money';

import { Columns } from './Columns';
import { Panel } from './Panel';
import { space, text } from './theme';

const STATS: Stat[] = ['HP', 'INT', 'CHA', 'STR', 'DET'];
const SMALL = 40;

export function Charts({ state, today }: { state: State; today: string }) {
  const data = useMemo(
    () => ({
      weeks: weeklyAdherence(state, today),
      days: dailyXp(state, today),
      stats: statHistory(state, today),
      wealth: wealthByMonth(state, today),
      spend: monthlySpend(state, today),
    }),
    [state, today],
  );
  if (today < JOURNEY_START) {
    return (
      <Panel title="Charts">
        <Text style={text.body}>Charts begin with your journey, on {formatDate(JOURNEY_START)}.</Text>
      </Panel>
    );
  }
  const { weeks, days, stats, wealth, spend } = data;
  const week = (from: string) => `Week of ${formatDate(from)}`;
  const weekEnds: [string, string] = [formatDate(weeks[0].from), 'This week'];
  const monthEnds: [string, string] = [formatMonth(wealth[0].month), 'This month'];
  return (
    <>
      <Panel title="Quests done">
        <Text style={text.muted}>Mandatory quests per week. The dashed line is {SYSTEM_STREAK_PCT}%.</Text>
        <Columns
          label="Mandatory quests done per week"
          columns={weeks.map(({ from, pct }) => ({
            key: from,
            value: pct,
            caption: `${week(from)}: ${pct === null ? 'nothing to count' : `${Math.round(pct)}%`}`,
          }))}
          ends={weekEnds}
          max={100}
          target={SYSTEM_STREAK_PCT}
        />
      </Panel>
      <Panel title="XP per day">
        <Text style={text.muted}>The best of these days gave {Math.max(...days.map(({ xp }) => xp))} XP.</Text>
        <Columns
          label="XP per day"
          columns={days.map(({ date, xp }) => ({ key: date, value: xp, caption: `${formatDate(date)}: ${xp} XP` }))}
          ends={[formatDate(days[0].date), 'Today']}
        />
      </Panel>
      <Panel title="Stats">
        <Text style={text.muted}>At the end of each week. Each stat has its own scale.</Text>
        {STATS.map((stat) => (
          <View key={stat} style={{ gap: space.xs }}>
            <Text style={text.label}>{stat}</Text>
            <Columns
              label={`${stat} per week`}
              columns={stats.map((point) => ({ key: point.from, value: point.stats[stat], caption: `${week(point.from)}: ${point.stats[stat]}` }))}
              ends={weekEnds}
              height={SMALL}
            />
          </View>
        ))}
      </Panel>
      <Panel title="Wealth">
        <Text style={text.muted}>
          At each month end. The white marks show where the paths to {WEALTH_GOALS.map(({ paise }) => formatINR(paise)).join(' and ')} are.
        </Text>
        <Columns
          label="Wealth per month"
          columns={wealth.map(({ month, wealthPaise, pathsPaise }) => ({
            key: month,
            value: wealthPaise,
            marks: pathsPaise,
            caption: `${formatMonth(month)}: ${rupees(wealthPaise)} · paths ${pathsPaise.map(rupees).join(' and ')}`,
          }))}
          ends={monthEnds}
        />
      </Panel>
      <Panel title="Spending">
        {spend.length === 0 && <Text style={text.muted}>No expenses yet.</Text>}
        {spend.length > 0 && <Text style={text.muted}>Per month. Every category uses the same scale.</Text>}
        {spend.map(({ id, name, months }) => (
          <View key={id} style={{ gap: space.xs }}>
            <Text style={text.label}>{name}</Text>
            <Columns
              label={`${name} per month`}
              columns={months.map(({ month, paise }) => ({ key: month, value: paise, caption: `${formatMonth(month)}: ${formatINR(paise)}` }))}
              ends={monthEnds}
              max={Math.max(...spend.flatMap((category) => category.months.map(({ paise }) => paise)))}
              height={SMALL}
            />
          </View>
        ))}
      </Panel>
    </>
  );
}

/** Paise would only be noise on a path. */
const rupees = (paise: number) => formatINR(Math.round(paise / 100) * 100);
