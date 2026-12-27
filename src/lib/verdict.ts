/** What the judge is asked, and how its answer is read. The model picks a rank and the stats; the XP is fixed (plan §7.11). */
import { JUDGE_INSTRUCTIONS } from '../config/judge';
import { VERDICTS, type VerdictRank } from '../config/rules';
import { FEAT } from '../engine/quests';
import type { Stat, State } from '../engine/types';

export type Verdict = { rank: VerdictRank; stats: Stat[]; reason: string };

const oneLine = (input: string) => input.replace(/\s+/g, ' ').trim();

/** Words that say what an activity is: "swim" matches "swimming", and "100 m" matches nothing. */
const sameActivity = (note: string, feat: string) =>
  (note.toLowerCase().match(/[a-z]{4,}/g) ?? []).some((word) => !COMMON.includes(word) && feat.toLowerCase().includes(word));
const COMMON = ['with', 'from', 'after', 'first', 'time', 'times', 'that', 'this', 'without', 'have', 'made', 'finished', 'friend', 'best', 'hour', 'hours', 'minutes', 'days', 'weeks', 'today'];

/**
 * Earlier feats of the same activity, so that nobody is paid twice for one thing. The judge gets nothing else from the
 * player's history: a small model reads records and stats as part of the achievement, and ranks it wrong.
 */
export const earlierFeats = (state: State, feat: string): string[] =>
  state.instances
    .filter((quest) => quest.templateId === FEAT && quest.status === 'COMPLETED' && quest.xp > 0 && sameActivity(quest.name, feat))
    .slice(-3)
    .map((quest) => `"${oneLine(quest.name)}" got ${quest.note?.split('.')[0]}.`);

export const verdictMessages = (title: string, details: string, earlier: string[]) => [
  { role: 'system', content: JUDGE_INSTRUCTIONS },
  {
    role: 'user',
    content: `${earlier.length === 0 ? '' : `Already rewarded: ${earlier.join(' ')} The same thing once more is NOTHING. Something clearly better is a new GAIN.\n`}Report: ${oneLine(`${title}. ${details}`)}`,
  },
];

/**
 * Lets the model write nothing but these lines (GBNF, the grammar format of llama.cpp).
 * A small model ranks better when it thinks about the practice first, so TIME comes before RANK. Nothing reads it.
 */
export const VERDICT_GRAMMAR = String.raw`root ::= "REASON: " [^\n.]{10,150} ".\nKIND: " (gain | "NOTHING" | lapse)
gain ::= "GAIN\nSTATS: " stats "\nTIME: " ("hours" | "days" | "weeks" | "months" | "years" | "lifetime") "\nRANK: " [EDCBAS]
lapse ::= "LAPSE\nSTATS: " stats "\nSIZE: " ("MINOR" | "SERIOUS" | "SEVERE")
stats ::= stat ("+" stat)?
stat ::= "HP" | "STR" | "INT" | "CHA" | "DET"`;

const STATS: string[] = ['HP', 'INT', 'CHA', 'STR', 'DET'] satisfies Stat[];

/** Reads the lines above. Null when the model answered something else. */
export function parseVerdict(answer: string): Verdict | null {
  const line = (key: string) => new RegExp(`^${key}: *(.+)$`, 'm').exec(answer)?.[1].trim();
  const [reason, kind] = [line('REASON')?.slice(0, 200), line('KIND')];
  if (!reason) return null;
  if (kind === 'NOTHING') return { rank: 'NOTHING', stats: [], reason };
  const rank = kind === 'GAIN' ? line('RANK') : kind === 'LAPSE' ? line('SIZE') : undefined;
  const stats = [...new Set(line('STATS')?.split('+'))];
  if (!rank || !(rank in VERDICTS) || Math.sign(VERDICTS[rank as VerdictRank].xp) !== (kind === 'GAIN' ? 1 : -1)) return null;
  if (stats.length === 0 || stats.length > 2 || !stats.every((stat) => STATS.includes(stat))) return null;
  return { rank: rank as VerdictRank, stats: stats as Stat[], reason };
}
