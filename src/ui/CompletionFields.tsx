import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BONUS_LEVELS } from '@/config/rules';
import type { CompleteInput } from '@/engine/actions';
import { isSweep } from '@/engine/budget';
import type { MoneyAction, QuestInstance } from '@/engine/types';
import { formatKm, parseKm } from '@/lib/measures';
import { parseRupees } from '@/lib/money';

import { Choices } from './Choices';
import { DateChoices } from './DateChoices';
import { Field } from './Field';
import { space } from './theme';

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

/** What a quest asks for before it counts as done: problems solved, a distance, money and a note. */
export function useCompletion(quest: QuestInstance, today: string, leftoverPaise: number) {
  const [note, setNote] = useState('');
  const [solved, setSolved] = useState({ easy: '', medium: '', hard: '' });
  const [session, setSession] = useState<'solved' | 'revision'>('solved');
  const [distance, setDistance] = useState('');
  const levels = BONUS_LEVELS[quest.templateId];
  const planned = !quest.moneyAction ? 0 : isSweep(quest.moneyAction) ? leftoverPaise : quest.moneyAction.amountPaise;
  const [date, setDate] = useState<string | null>(null);
  const [amount, setAmount] = useState(planned > 0 ? String(planned / 100) : '');

  const tiers = { easy: count(solved.easy), medium: count(solved.medium), hard: count(solved.hard) };
  const needsNote = quest.notePrompt !== null && note.trim() === '';
  const needsProblems = quest.xpTiers !== null && session === 'solved' && !(tiers.easy + tiers.medium + tiers.hard > 0);

  const input: CompleteInput = { note };
  if (quest.xpTiers) Object.assign(input, session === 'revision' ? { revisionOnly: true } : { tiers });
  // An unreadable distance becomes 0, which the System refuses.
  if (levels) input.distanceM = parseKm(distance) ?? 0;
  // An unreadable amount becomes 0, which the System refuses.
  if (quest.moneyAction) input.money = { amountPaise: parseRupees(amount) ?? 0, occurredOn: date ?? undefined };

  const fields = (
    <>
      {quest.xpTiers && (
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
            <View style={styles.row}>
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
      {levels && (
        <Field label="Distance (km)" hint={`It counts from ${formatKm(levels[0].metres)}.`} value={distance} onChange={setDistance} maxLength={7} numeric />
      )}
      {quest.moneyAction && (
        <>
          <Field label="Amount (₹)" hint={moneyRoute(quest.moneyAction)} value={amount} onChange={setAmount} numeric />
          <DateChoices today={today} value={date} onChange={setDate} />
        </>
      )}
      {quest.notePrompt && <Field label="Note" hint={quest.notePrompt} value={note} onChange={setNote} multiline />}
    </>
  );
  return { fields, input, ready: !needsNote && !needsProblems && (!levels || distance.trim() !== '') };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
  third: { flex: 1 },
});
