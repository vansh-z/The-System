/** What the judge is asked, and how its answer is read. The model picks a rank and a stat; the XP is fixed (plan §7.11). */
import { FEAT_XP, type FeatRank } from '../config/rules';
import { FEAT } from '../engine/quests';
import type { QuestStat, State } from '../engine/types';

export type Verdict = { rank: FeatRank; stat: QuestStat | null; reason: string };

const oneLine = (input: string) => input.replace(/\s+/g, ' ').trim();

/** Words that say what an activity is: "swim" matches "swimming", and "100 m" matches nothing. */
const sameActivity = (note: string, feat: string) =>
  (note.toLowerCase().match(/[a-z]{4,}/g) ?? []).some((word) => !COMMON.includes(word) && feat.toLowerCase().includes(word));
const COMMON = ['with', 'from', 'after', 'first', 'time', 'times', 'that', 'this', 'without', 'have', 'made', 'finished', 'friend', 'best', 'hour', 'hours', 'minutes', 'days', 'weeks'];

/**
 * Earlier feats of the same activity, so that nobody is paid twice for one thing. The judge gets nothing else about the
 * player: a small model reads records and stats as part of the achievement, and ranks it wrong.
 */
export const earlierFeats = (state: State, feat: string): string[] =>
  state.instances
    .filter((quest) => quest.templateId === FEAT && quest.status === 'COMPLETED' && sameActivity(quest.name, feat))
    .slice(-3)
    .map((quest) => `"${oneLine(quest.name)}" got ${quest.note?.slice(0, 6)}.`);

export const verdictPrompt = (title: string, details: string, earlier: string[]): string => `You are the System, a strict and fair judge in a self-improvement game. Judge how significant the player's real achievement is for an ordinary adult who does it as a hobby.

## Rules
REASON is one short sentence of at most 20 words that speaks to the player about this achievement.
STAT is one word:
HP = body, sport, health.
INT = mind, study, reading, coding, work, chess.
CHA = people, friends, speaking, courage, looks.
NONE = only for luck, rest and entertainment.
TIME is how long an ordinary adult must practise before they can do this: none, days, weeks, months, years or a lifetime.
RANK is one letter:
E = ordinary, needs no practice.
D = small win: a little effort, skill or courage.
C = clear achievement, weeks of practice.
B = hard, months of steady work, or a win against many others.
A = exceptional, years of work. About 1 in 100 people.
S = once in a lifetime, about 1 in 10,000 people.

## Examples
Achievement: Cooked dinner for myself
REASON: A useful habit, but an everyday one.
STAT: NONE
TIME: none
RANK: E

Achievement: Beat my friend at table tennis
REASON: You won a real match against someone you know.
STAT: HP
TIME: days
RANK: D

Achievement: Solved a difficult puzzle alone
REASON: You kept thinking until it gave way.
STAT: INT
TIME: days
RANK: D

Achievement: Gave my first talk in front of 100 people
REASON: Facing a full room for the first time takes preparation and courage.
STAT: CHA
TIME: weeks
RANK: C

Achievement: Ran a marathon in under 4 hours
REASON: Months of training stand behind that time.
STAT: HP
TIME: months
RANK: B

Achievement: Published a paper at a top AI conference
REASON: Years of study led to work that experts accepted.
STAT: INT
TIME: years
RANK: A

Achievement: Won an Olympic medal
REASON: Almost nobody alive has done this.
STAT: HP
TIME: lifetime
RANK: S

${earlier.length === 0 ? '' : `## Already rewarded\n${earlier.join('\n')}\nThe same thing once more needs no new practice: TIME none, RANK E. Something better is a new achievement.\n\n`}## Judge this one
Achievement: ${oneLine(`${title}. ${details}`)}
`;

/**
 * Lets the model write nothing but these lines (GBNF, the grammar format of llama.cpp).
 * A small model ranks better when it thinks about the practice first, so TIME comes before RANK. Nothing reads it.
 */
export const VERDICT_GRAMMAR = String.raw`root ::= "REASON: " [^\n.]{10,150} ".\nSTAT: " ("HP" | "INT" | "CHA" | "NONE") "\nTIME: " ("none" | "days" | "weeks" | "months" | "years" | "lifetime") "\nRANK: " [EDCBAS]`;

/** Reads "REASON, STAT, RANK". Null when the model answered something else. */
export function parseVerdict(answer: string): Verdict | null {
  const line = (key: string) => new RegExp(`^\\W*${key}\\W*:\\W*(.+)$`, 'im').exec(answer)?.[1].trim();
  const [reason, stat, rank] = [line('REASON'), line('STAT')?.toUpperCase(), line('RANK')?.toUpperCase()];
  if (!reason || !stat || !['HP', 'INT', 'CHA', 'NONE'].includes(stat) || !rank || !(rank in FEAT_XP)) return null;
  return { rank: rank as FeatRank, stat: stat === 'NONE' ? null : (stat as QuestStat), reason: reason.slice(0, 200) };
}
