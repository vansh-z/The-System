import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { ATTRIBUTE_XP_PER_POINT, FEATS_PER_DAY, VERDICTS } from '@/config/rules';
import { featsLeft, recordFeat, verdictPay } from '@/engine/actions';
import { dateOf } from '@/engine/dates';
import { newId } from '@/lib/id';
import { downloadModel, installModel, judge, judgeStatus } from '@/lib/judge';
import { earlierFeats, type Verdict } from '@/lib/verdict';
import { Field } from '@/ui/Field';
import { useAction, useGameState } from '@/ui/GameProvider';
import { featReward } from '@/ui/messages';
import { Panel } from '@/ui/Panel';
import { Problem } from '@/ui/Problem';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { SystemButton } from '@/ui/SystemButton';
import { text } from '@/ui/theme';
import { useSoundOnOpen } from '@/ui/useSound';

const NO_ANSWER = 'The System could not judge this. Describe it in other words, or try again in a minute.';

/** Something the player did that no quest asked for. The judge on the phone ranks it, and its verdict is final (plan §7.11). */
export default function FeatScreen() {
  const state = useGameState();
  const { act, problem } = useAction();
  const [id] = useState(() => newId('feat'));
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState(judgeStatus);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /** The judge failed here, so the model file may be damaged. */
  const [suspect, setSuspect] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  useSoundOnOpen('quest');

  const left = featsLeft(state, dateOf(state.settings.lastTickAt!));

  const during = async (work: () => Promise<unknown>, onError: string) => {
    setBusy(true);
    setFailure(null);
    try {
      await work();
    } catch {
      setFailure(onError);
    }
    setBusy(false);
  };
  const ask = () =>
    during(async () => {
      const found = await judge(title, details, earlierFeats(state, `${title} ${details}`)).catch(() => null);
      setSuspect(!found);
      if (!found) setFailure(NO_ANSWER);
      // Recorded at once: nobody can throw a verdict away and ask for a better one.
      else if (act((s, now) => recordFeat(s, now, { id, title, details, ...found }))) setVerdict(found);
    }, NO_ANSWER);
  const install = () =>
    during(async () => {
      const picked = await installModel();
      if (picked === 'wrong_file') setFailure('That is not the model, or its download is not complete. Pick the file that the browser saved.');
      if (picked === 'ready') setSuspect(false);
      setStatus(judgeStatus());
    }, 'The model could not be copied. It needs 1.3 GB of free space.');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/quests'));

  if (verdict) {
    const { xp, statXp } = verdictPay(verdict.rank, verdict.stats);
    return (
      <Screen>
        <Panel title="Verdict" alert corners tone={xp < 0 ? 'danger' : undefined}>
          <Text style={text.body}>{title}</Text>
          <Text style={text.big}>{VERDICTS[verdict.rank].label}</Text>
          <Text style={text.body}>{verdict.reason}</Text>
          <Row label={xp < 0 ? 'Cost' : 'Reward'} value={featReward(xp, statXp)} danger={xp < 0} />
          {xp !== 0 && <Text style={text.muted}>{ATTRIBUTE_XP_PER_POINT} XP make one point of a stat. A stat never falls below 1.</Text>}
          <SystemButton label="Close" onPress={close} />
        </Panel>
      </Screen>
    );
  }
  return (
    <Screen>
      <Panel title="Report a feat" alert>
        <Text style={text.body}>Did you do something that no quest asked for? Tell the System, good or bad. It is strict: effort is rewarded, ordinary life earns nothing, and a lapse costs XP and stats.</Text>
        {status === 'unsupported' && <Text style={text.body}>The judge can’t run here. It needs the installed app on a 64-bit phone.</Text>}
        {(status === 'missing' || suspect) && (
          <>
            <Text style={text.body}>
              {status === 'missing'
                ? 'The judge is an AI model that runs on your phone. It needs a one-time download of 1.3 GB, best on Wi-Fi.'
                : 'If this happens every time, the model file may be damaged. Download it again and replace it.'}
            </Text>
            <Text style={text.label}>1. Your browser saves the file</Text>
            <SystemButton label="Download the model" tone="quiet" onPress={() => during(downloadModel, 'No browser could open the download.')} />
            <Text style={text.label}>2. When it is complete, pick it from Downloads</Text>
            <SystemButton label={busy ? 'Copying…' : 'Choose the model file'} disabled={busy} onPress={install} />
            <Text style={text.muted}>Afterwards you can delete the file in Downloads. The app keeps its own copy.</Text>
          </>
        )}
        {status === 'ready' && (
          <>
            <Field label="What did you do?" placeholder="Reached 1000 on chess.com" value={title} onChange={setTitle} maxLength={80} />
            <Field label="Details (optional)" hint="What made it hard, and how long it took. Honest details give a fair verdict." value={details} onChange={setDetails} maxLength={300} multiline />
            <SystemButton label={busy ? 'Judging…' : 'Ask for the verdict'} disabled={busy || left === 0 || title.trim() === ''} onPress={ask} />
            <Text style={text.muted}>
              {left === 0 ? 'No verdicts left today. Come back tomorrow.' : `${left} of ${FEATS_PER_DAY} left today.`} The verdict is final. The judge works on this phone, also without internet, and takes a few seconds.
            </Text>
          </>
        )}
        <Problem text={failure ?? problem} />
        <SystemButton label="Close" tone="quiet" onPress={close} />
      </Panel>
    </Screen>
  );
}
