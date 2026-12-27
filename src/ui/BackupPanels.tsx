import { useState } from 'react';
import { Text, View } from 'react-native';

import { backupText, parseBackup } from '@/db/backup';
import { recordExport } from '@/engine/actions';
import { dateOf } from '@/engine/dates';
import { status } from '@/engine/status';
import type { State } from '@/engine/types';
import { formatDate, localTime } from '@/lib/clock';
import { keepBeforeImport, pickText, readBeforeImport, saveText, shareText } from '@/lib/files';
import { formatINR } from '@/lib/money';

import { useGame, useGameState, useNotices } from './GameProvider';
import { problemText } from './messages';
import { Panel } from './Panel';
import { Problem } from './Problem';
import { Row } from './Row';
import { SystemButton } from './SystemButton';
import { space, text } from './theme';

const day = (stamp: string) => `${formatDate(dateOf(stamp))} ${stamp.slice(0, 4)}`;

export function ExportPanel() {
  const game = useGame();
  const { auditLog } = useGameState();
  const [message, setMessage] = useState<string | null>(null);
  const last = auditLog.findLast((entry) => entry.action === 'export');

  const send = async (to: typeof shareText | typeof saveText, done: string) => {
    try {
      const now = localTime(new Date());
      if ((await to(`the-system-backup-${now.date}.json`, 'application/json', backupText(game.getState(), now))) === false) return;
      game.run(recordExport);
      setMessage(done);
    } catch (error) {
      setMessage(problemText(error));
    }
  };
  return (
    <Panel title="Backup">
      <Row label="Last export" value={last ? day(last.at) : 'Never'} />
      <Text style={text.body}>This file holds your whole game. Keep a copy outside this phone, for example in Google Drive. On a new phone, choose it on the first screen.</Text>
      <Text style={text.muted}>It is plain text with all your money records and notes. Keep it private.</Text>
      <SystemButton label="Save to this phone" onPress={() => send(saveText, 'Saved in the folder you chose. Copy it to another place too: it is lost with this phone.')} />
      <SystemButton label="Send or upload" tone="quiet" onPress={() => send(shareText, 'Check that the file really arrived where you sent it.')} />
      <Problem text={message} />
    </Panel>
  );
}

/** Restores a backup: pick a file, check it, show what is inside, then replace everything. */
export function ImportPanel() {
  const game = useGame();
  const { settings } = useGameState();
  const [backup, setBackup] = useState<State | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [today, setToday] = useState('');
  const [previous, setPrevious] = useState(readBeforeImport);
  const { beforeGap } = useNotices();
  const hasData = settings.onboardedAt !== null;

  const open = async (read: () => Promise<string | null> | string | null) => {
    try {
      const content = await read();
      if (content === null) return;
      const now = localTime(new Date());
      setBackup(parseBackup(content, now));
      setToday(now.date);
      setMessage(null);
    } catch (error) {
      setMessage(problemText(error));
    }
  };
  const replace = (next: State) => {
    try {
      if (hasData) {
        const current = backupText(game.getState(), localTime(new Date()));
        keepBeforeImport(current);
        setPrevious(current);
      }
      game.restore(next);
      setBackup(null);
      setMessage('The backup is in place.');
    } catch (error) {
      setMessage(problemText(error));
    }
  };

  if (backup) {
    const { level, wealthPaise } = status(backup);
    const lastUsed = backup.settings.lastTickAt ?? backup.settings.onboardedAt!;
    return (
      <Panel title="Restore this backup?" alert>
        <Row label="Player" value={backup.settings.playerName} />
        <Row label="Last used" value={day(lastUsed)} />
        <Row label="Level" value={String(level)} />
        <Row label="Wealth" value={formatINR(wealthPaise)} />
        <Row label="Transactions" value={String(backup.transactions.length)} />
        {dateOf(lastUsed) > today && (
          <Text style={text.body}>This backup is ahead of the phone’s date. The System would stay on its last day until then.</Text>
        )}
        {hasData && <Text style={text.body}>It replaces everything on this phone. A copy of the current data is kept.</Text>}
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <SystemButton label="Cancel" tone="quiet" onPress={() => setBackup(null)} />
          <SystemButton label="Restore" onPress={() => replace(backup)} />
        </View>
        <Problem text={message} />
      </Panel>
    );
  }
  return (
    <Panel title="Restore">
      <Text style={text.body}>Bring back a backup file made by The System. On a new phone this moves everything over: level, stats, quests, records and money.</Text>
      <SystemButton label="Choose a file" tone="quiet" onPress={() => open(pickText)} />
      {hasData && beforeGap !== null && (
        <SystemButton label="Go back to before the clock change" tone="quiet" onPress={() => open(() => beforeGap)} />
      )}
      {hasData && previous !== null && (
        <SystemButton label="Undo the last restore" tone="quiet" onPress={() => open(() => previous)} />
      )}
      <Problem text={message} />
    </Panel>
  );
}
