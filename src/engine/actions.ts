/** Everything the player can do. Each action returns effects and notices; it never touches the database. */
import { BONUS_LEVELS, FEATS_PER_DAY, MAX_BONUS_METRES, MAX_TRANSACTION_PAISE, RECORD_LIMITS, RESCHEDULE_MAX_DAYS, VERDICTS, XP, type VerdictRank } from '../config/rules';
import { addDays, dateOf, daysBetween, eachDay, isDate, isTime, monthOf, noonAfter } from './dates';
import { walletBalance } from './ledger';
import { saveTemplate } from './manage';
import { reverse, voidPenalty } from './penalties';
import { BLANK_TEMPLATE, createInstance, FEAT, isRestDay, isSingleDay, NOT_NEEDED, startDay, tierXp } from './quests';
import { recordValue } from './records';
import { EngineError, need, type Tx } from './store';
import { act, complete, correctionProblem, fail, reopen, startUndo, undoUntil } from './tick';
import type {
  LocalDate,
  MoneyAction,
  Now,
  Penalty,
  QuestInstance,
  QuestStat,
  RecordType,
  Result,
  Settings,
  Stamp,
  Stat,
  State,
  StatXp,
  StreakHabit,
  Transaction,
  WaiveReason,
  XpTiers,
} from './types';

function questById(tx: Tx, id: string): QuestInstance {
  const quest = tx.get('instances', id);
  if (!quest) throw new EngineError('not_found');
  return quest;
}

const text = (value: string | undefined | null) => value?.trim() || null;

// ── Quests ──────────────────────────────────────────────────────────────────

export type CompleteInput = {
  note?: string;
  /** DSA: problems solved per difficulty. */
  tiers?: XpTiers;
  /** DSA: a session with no new problem. */
  revisionOnly?: boolean;
  /** Bonus quests: how far it was. */
  distanceM?: number;
  /** Changes to the prefilled money form. */
  money?: Partial<Omit<TransactionInput, 'id' | 'type'>>;
};

/** Checks the note, problem counts and distance, and stores them on the quest. */
function fillIn(tx: Tx, quest: QuestInstance, input: CompleteInput): QuestInstance {
  const note = text(input.note);
  need(quest.notePrompt === null || note !== null, 'note_required');
  const solved = quest.xpTiers && input.tiers ? tierXp(quest.xpTiers, input.tiers) : null;
  need(!quest.xpTiers || solved !== null || input.revisionOnly === true, 'problems_required');
  const levels = BONUS_LEVELS[quest.templateId];
  const { distanceM = 0 } = input;
  need(!levels || (Number.isSafeInteger(distanceM) && distanceM >= levels[0].metres && distanceM <= MAX_BONUS_METRES), 'bad_distance');
  tx.update('instances', quest.id, { note, tierCounts: solved === null ? null : input.tiers, distanceM: levels ? distanceM : null });
  return questById(tx, quest.id);
}

function payFor(tx: Tx, quest: QuestInstance, action: MoneyAction, input: CompleteInput, at: Stamp): void {
  const attempt = tx.state.transactions.filter((t) => t.instanceId === quest.id && t.type !== 'reversal').length;
  const id = `quest:${quest.id}:${attempt}`;
  addMoney(tx, at, { ...action, note: quest.name, ...input.money, id }, { instanceId: quest.id });
  tx.update('instances', quest.id, { transactionId: id });
}

/** Switches the templates a milestone controls: Duolingo stops today, German Practice starts tomorrow. */
function switchTemplates(tx: Tx, quest: QuestInstance, today: LocalDate, on: boolean): void {
  const template = tx.get('templates', quest.templateId);
  for (const id of template?.activates ?? []) {
    // One that the player had switched on before stays as it was, now and after an undo.
    const target = tx.get('templates', id);
    const switchedOn = quest.resolvedAt !== null && target?.startDate === addDays(dateOf(quest.resolvedAt), 1);
    if (on ? target?.status === 'active' : !switchedOn) continue;
    tx.update('templates', id, on ? { status: 'active', startDate: addDays(today, 1) } : { status: 'paused' });
    if (on) continue;
    // Undone the next morning: today's quest already exists and must not turn into a penalty.
    for (const open of tx.state.instances.filter((q) => q.templateId === id && q.status === 'PENDING')) {
      tx.update('instances', open.id, { status: 'EXCUSED', statusReason: NOT_NEEDED });
    }
  }
  for (const id of template?.retires ?? []) tx.update('templates', id, { endDate: on ? today : null });
}

export function completeQuest(state: State, now: Now, id: string, input: CompleteInput = {}): Result {
  return act(state, now, (tx, at) => {
    const quest = questById(tx, id);
    if (quest.status === 'COMPLETED') return; // a double tap
    need(quest.status === 'PENDING', 'not_pending');
    need(quest.periodStart <= dateOf(at) || !quest.rescheduledFromId, 'not_yet');
    // "No spend" is the one rule quest the player may also complete by hand.
    need(!quest.rule || quest.rule.kind === 'expense_logged', 'auto_rule');
    const filled = fillIn(tx, quest, input);
    if (filled.moneyAction) payFor(tx, filled, filled.moneyAction, input, at);
    complete(tx, filled, at, null);
    switchTemplates(tx, filled, dateOf(at), true);
  });
}

export function failQuest(state: State, now: Now, id: string): Result {
  return act(state, now, (tx, at) => {
    const quest = questById(tx, id);
    if (quest.status === 'FAILED') return; // a double tap
    need(quest.status === 'PENDING', 'not_pending');
    need(quest.lockAt !== null, 'never_fails');
    fail(tx, quest, at, 'player');
  });
}

/** Why this quest can't be undone now, or null when it can. */
export function undoProblem(quest: QuestInstance, at: Stamp): string | null {
  if (quest.status !== 'COMPLETED' && quest.status !== 'FAILED') return 'not_resolved';
  if (quest.statusReason === 'auto') return 'auto_rule';
  return at < undoUntil(quest) ? null : 'locked';
}

export function undoQuest(state: State, now: Now, id: string): Result {
  return act(state, now, (tx, at) => {
    const quest = questById(tx, id);
    const problem = undoProblem(quest, at);
    if (problem) throw new EngineError(problem);
    startUndo(tx, at);
    if (quest.transactionId) {
      reverse(tx, quest.transactionId, at);
      tx.update('instances', id, { transactionId: null });
    }
    if (quest.status === 'COMPLETED') switchTemplates(tx, quest, dateOf(at), false);
    voidPenalty(tx, id, at);
    reopen(tx, quest, at);
    // A verdict is given once. A feat that could be completed again would pay twice next to a new report of it.
    if (quest.templateId === FEAT) tx.update('instances', id, { status: 'EXCUSED', statusReason: NOT_NEEDED, resolvedAt: at });
    tx.audit(at, 'quest', id, 'undo', null);
  });
}

/** Main quests with a due date, bonus quests and to-dos move, and only once. Daily quests never do (plan §7.3). */
export function canReschedule(quest: QuestInstance): boolean {
  if (quest.rescheduledFromId !== null || quest.templateId === FEAT) return false;
  return quest.category === 'main' ? quest.dueDate !== null : ['side', 'todo'].includes(quest.category) && isSingleDay(quest);
}

/** The days a bonus quest or to-do can move to: at most a week later. A main quest takes any later date. */
export function rescheduleDates(quest: QuestInstance, today: LocalDate): LocalDate[] {
  if (quest.category === 'main' || !canReschedule(quest)) return [];
  const from = quest.scheduledDate;
  return eachDay(addDays(from, 1), addDays(from, RESCHEDULE_MAX_DAYS)).filter((date) => date >= today);
}

export function rescheduleQuest(state: State, now: Now, id: string, to: LocalDate): Result {
  return act(state, now, (tx, at) => {
    const quest = questById(tx, id);
    need(quest.status === 'PENDING', 'not_pending');
    need(canReschedule(quest), 'cannot_reschedule');
    if (quest.category === 'main') {
      need(isDate(to) && to > dateOf(at) && to !== quest.dueDate, 'bad_date');
      // A milestone has one instance, so its due date moves in place.
      tx.update('instances', id, { dueDate: to, rescheduledFromId: id });
      tx.update('templates', quest.templateId, { dueDate: to });
      tx.audit(at, 'quest', id, 'reschedule', to);
      return;
    }
    need(rescheduleDates(quest, dateOf(at)).includes(to), 'bad_date');
    tx.update('instances', id, { status: 'RESCHEDULED', statusReason: to, resolvedAt: at });
    // Another day of the same quest may have moved there before.
    const taken = tx.get('instances', `${quest.templateId}:${to}-moved`) !== undefined;
    const periodKey = taken ? `${to}-moved-${quest.scheduledDate}` : `${to}-moved`;
    tx.insert('instances', {
      ...quest,
      id: `${quest.templateId}:${periodKey}`,
      periodKey,
      periodStart: to,
      periodEnd: to,
      scheduledDate: to,
      lockAt: noonAfter(to),
      onRestDay: isRestDay(tx.state.settings, to),
      rescheduledFromId: id,
    });
  });
}

export type Correction = CompleteInput & { reason: string };

/** Completes a quest that failed at its lock because the player forgot to tap. */
export function correctQuest(state: State, now: Now, id: string, input: Correction): Result {
  return act(state, now, (tx, at) => {
    const quest = questById(tx, id);
    const problem = correctionProblem(quest, at);
    if (problem) throw new EngineError(problem);
    const reason = text(input.reason);
    need(reason !== null, 'reason_required');
    voidPenalty(tx, id, at);
    const filled = fillIn(tx, quest, input);
    if (filled.moneyAction) payFor(tx, filled, filled.moneyAction, input, at);
    complete(tx, filled, at, reason);
    tx.audit(at, 'quest', id, 'correct', reason);
  });
}

// ── To-dos ────────────────────────────────────────────────────

export type TodoInput = { id: string; title: string; date: LocalDate; stat: QuestStat | null; time?: string };

export function addTodo(state: State, now: Now, todo: TodoInput): Result {
  need(isDate(todo.date) && todo.date >= now.date, 'bad_date');
  need(todo.time === undefined || isTime(todo.time), 'bad_time');
  return saveTemplate(state, now, {
    ...BLANK_TEMPLATE,
    id: todo.id,
    name: todo.title,
    category: 'todo',
    recurrence: { kind: 'once', date: todo.date },
    timeStart: todo.time ?? null,
    xp: XP.easy,
    stat: todo.stat,
  });
}

// ── Feats ───────────────────────────────────────────────────────────────────

/** Something the player did that no quest asked for, with the verdict of the judge (plan §7.11). */
export type FeatInput = { id: string; title: string; details: string; rank: VerdictRank; stats: Stat[]; reason: string };

/** What a verdict pays in total, and to each stat. */
export function verdictPay(rank: VerdictRank, stats: Stat[]): { xp: number; statXp: StatXp } {
  const { xp, pair } = VERDICTS[rank];
  if (stats.length < 2) return { xp, statXp: Object.fromEntries(stats.map((stat) => [stat, xp])) };
  return { xp: pair[0] + pair[1], statXp: { [stats[0]]: pair[0], [stats[1]]: pair[1] } };
}

/** Ones taken back count too, so nobody can ask again and again for a better verdict. */
export const featsLeft = (state: State, today: LocalDate): number =>
  Math.max(0, FEATS_PER_DAY - state.instances.filter((q) => q.templateId === FEAT && q.scheduledDate === today).length);

export function recordFeat(state: State, now: Now, { id, title, details, rank, stats, reason }: FeatInput): Result {
  return act(state, now, (tx, at) => {
    const date = dateOf(at);
    if (tx.get('instances', `${FEAT}:${id}`)) return; // a double tap
    need(title.trim() !== '', 'name_required');
    need(rank in VERDICTS, 'bad_xp');
    need(stats.every((stat) => ['HP', 'INT', 'CHA', 'STR', 'DET'].includes(stat)) && new Set(stats).size === stats.length, 'bad_stat');
    need(rank === 'NOTHING' ? stats.length === 0 : [1, 2].includes(stats.length), 'bad_stat');
    need(featsLeft(tx.state, date) > 0, 'feat_limit');
    const { xp, statXp } = verdictPay(rank, stats);
    const feat = { ...BLANK_TEMPLATE, id: FEAT, category: 'side' as const, name: title.trim(), description: details.trim(), xp };
    const day = { periodKey: id, periodStart: date, periodEnd: date, scheduledDate: date, lockAt: noonAfter(date) };
    const quest = { ...createInstance(feat, day, tx.state.settings), statXp, note: `${VERDICTS[rank].label}. ${reason}` };
    tx.insert('instances', quest);
    complete(tx, quest, at, null);
  });
}

export function recordExport(state: State, now: Now): Result {
  return act(state, now, (tx, at) => tx.audit(at, 'backup', dateOf(at), 'export', null));
}

export function recordImport(state: State, now: Now): Result {
  return act(state, now, (tx, at) => tx.audit(at, 'backup', dateOf(at), 'import', null));
}

// ── Money ───────────────────────────────────────────────────────────────────

/** `id` comes from the caller and is created with the form, so submitting twice records once. */
export type TransactionInput = {
  id: string;
  type: 'income' | 'expense' | 'transfer' | 'adjustment';
  amountPaise: number;
  fromWalletId: string | null;
  toWalletId: string | null;
  categoryKey?: string | null;
  note?: string | null;
  occurredOn?: LocalDate;
  futureConfirmed?: boolean;
};

type Links = Partial<Pick<Transaction, 'instanceId' | 'penaltyId'>>;

function addMoney(tx: Tx, at: Stamp, input: TransactionInput, links: Links = {}): void {
  const { type, amountPaise, fromWalletId: from, toWalletId: to } = input;
  need(Number.isSafeInteger(amountPaise) && amountPaise > 0 && amountPaise <= MAX_TRANSACTION_PAISE, 'bad_amount');

  const known = (id: string | null) => id === null || tx.get('wallets', id) !== undefined;
  const shape = {
    income: from === null && to !== null,
    expense: from !== null && to === null,
    transfer: from !== null && to !== null && from !== to,
    adjustment: (from === null) !== (to === null),
  };
  need(known(from) && known(to) && shape[type], 'bad_wallet');

  const categoryKey = input.categoryKey ?? null;
  need(categoryKey === null ? type !== 'expense' : tx.get('budgetCategories', categoryKey) !== undefined, 'bad_category');

  const occurredOn = input.occurredOn ?? dateOf(at);
  need(isDate(occurredOn), 'bad_date');
  need(daysBetween(occurredOn, dateOf(at)) >= 0 || input.futureConfirmed === true, 'future_date');
  // The opening balance already holds everything from before, and no month shows it.
  need(occurredOn >= startDay(tx.state.settings), 'before_start');

  const isSavings = (id: string | null) => id !== null && tx.get('wallets', id)?.kind === 'savings';
  const note = text(input.note);
  need(!isSavings(from) || isSavings(to) || note !== null, 'reason_required');

  tx.insert('transactions', {
    id: input.id,
    occurredOn,
    createdAt: at,
    type,
    amountPaise,
    fromWalletId: from,
    toWalletId: to,
    categoryKey,
    note,
    reversesId: null,
    instanceId: null,
    penaltyId: null,
    ...links,
  });
}

export function addTransaction(state: State, now: Now, input: TransactionInput): Result {
  return act(state, now, (tx, at) => addMoney(tx, at, input));
}

/** An entry of a quest or a penalty goes back with an undo. Once a quest is final, its payment can be reversed alone. */
export function isLinked(state: State, { id, instanceId, penaltyId }: Transaction, at: Stamp): boolean {
  if (instanceId === null) return penaltyId !== null;
  const quest = state.instances.find((instance) => instance.id === instanceId);
  return quest?.transactionId !== id || undoProblem(quest, at) !== 'locked';
}

export function reverseTransaction(state: State, now: Now, id: string): Result {
  return act(state, now, (tx, at) => {
    const original = tx.get('transactions', id);
    need(original !== undefined && original.type !== 'reversal', 'not_found');
    need(!isLinked(tx.state, original!, at), 'linked_transaction');
    startUndo(tx, at);
    reverse(tx, id, at);
  });
}

/** Changes a budget from this month on. Earlier months keep what they had. */
export function setBudget(state: State, now: Now, input: { categoryKey: string; limitPaise: number }): Result {
  return act(state, now, (tx, at) => {
    const { categoryKey, limitPaise } = input;
    const category = tx.get('budgetCategories', categoryKey);
    need(category !== undefined && category.kind !== 'unbudgeted', 'bad_category');
    need(Number.isSafeInteger(limitPaise) && limitPaise >= 0 && limitPaise <= MAX_TRANSACTION_PAISE, 'bad_amount');
    const month = monthOf(dateOf(at));
    const id = `${month}:${categoryKey}`;
    if (!tx.insert('budgets', { id, month, categoryKey, limitPaise })) tx.update('budgets', id, { limitPaise });
    tx.audit(at, 'budget', id, 'edit', String(limitPaise));
  });
}

/** Sets wallets to their real balances. Each difference becomes an adjustment. */
export function reconcile(state: State, now: Now, input: { id: string; balances: Record<string, number> }): Result {
  return act(state, now, (tx, at) => {
    for (const [walletId, real] of Object.entries(input.balances)) {
      need(tx.get('wallets', walletId) !== undefined, 'bad_wallet');
      need(Number.isSafeInteger(real) && real >= 0, 'bad_amount');
      const difference = real - walletBalance(tx.state, walletId);
      if (difference === 0) continue;
      addMoney(tx, at, {
        id: `reconcile:${input.id}:${walletId}`,
        type: 'adjustment',
        amountPaise: Math.abs(difference),
        fromWalletId: difference < 0 ? walletId : null,
        toWalletId: difference > 0 ? walletId : null,
        note: 'Reconcile',
      });
    }
    tx.audit(at, 'wallet', input.id, 'reconcile', null);
  });
}

function pendingPenalty(tx: Tx, id: string): Penalty {
  const penalty = tx.get('penalties', id);
  if (!penalty) throw new EngineError('not_found');
  need(penalty.status === 'pending', 'not_pending');
  return penalty;
}

export function confirmPenalty(state: State, now: Now, id: string): Result {
  return act(state, now, (tx, at) => {
    const penalty = pendingPenalty(tx, id);
    const spending = tx.state.wallets.find((w) => w.kind === 'spending')!.id;
    const savings = tx.state.wallets.find((w) => w.kind === 'savings')!.id;
    need(walletBalance(tx.state, spending) >= penalty.amountPaise, 'insufficient_spending');
    const attempt = tx.state.transactions.filter((t) => t.penaltyId === id && t.type !== 'reversal').length;
    const transactionId = `${id}:${attempt}`;
    addMoney(
      tx,
      at,
      { id: transactionId, type: 'transfer', amountPaise: penalty.amountPaise, fromWalletId: spending, toWalletId: savings },
      { penaltyId: id },
    );
    tx.update('penalties', id, { status: 'confirmed', transactionId });
  });
}

export function waivePenalty(state: State, now: Now, id: string, reason: WaiveReason): Result {
  return act(state, now, (tx, at) => {
    pendingPenalty(tx, id);
    tx.update('penalties', id, { status: 'waived', waiveReason: reason });
    tx.audit(at, 'penalty', id, 'waive', reason);
  });
}

// ── Records ─────────────────────────────────────────────────────────────────

export type RecordInput = {
  id: string;
  recordTypeId: string;
  weightG?: number;
  reps?: number;
  distanceM?: number;
  timeCs?: number;
};

export function logRecord(state: State, now: Now, input: RecordInput): Result {
  return act(state, now, (tx, at) => {
    const type = tx.get('recordTypes', input.recordTypeId);
    if (!type) throw new EngineError('not_found');
    need(type.active, 'archived');
    const entry = {
      id: input.id,
      recordTypeId: input.recordTypeId,
      date: dateOf(at),
      createdAt: at,
      weightG: input.weightG ?? null,
      reps: input.reps ?? null,
      distanceM: input.distanceM ?? null,
      timeCs: input.timeCs ?? null,
      voided: false,
    };
    const numbers = [entry.weightG, entry.reps, entry.distanceM, entry.timeCs].filter((n) => n !== null);
    need(numbers.every((n) => Number.isSafeInteger(n) && n > 0), 'bad_record');
    need(
      (Object.keys(RECORD_LIMITS) as (keyof typeof RECORD_LIMITS)[]).every((key) => (entry[key] ?? 0) <= RECORD_LIMITS[key]),
      'bad_record',
    );
    // A set above 10 reps is logged, but has no estimated max.
    const isLongSet = type.measure === 'e1rm' && entry.weightG !== null && entry.reps !== null;
    need(isLongSet || recordValue(type, entry) !== null, 'bad_record');
    tx.insert('recordEntries', entry);
  });
}

export function voidRecord(state: State, now: Now, id: string): Result {
  return act(state, now, (tx, at) => {
    const entry = tx.get('recordEntries', id);
    if (!entry) throw new EngineError('not_found');
    need(entry.date === dateOf(at), 'too_late');
    if (entry.voided) return;
    startUndo(tx, at);
    tx.voidedType = entry.recordTypeId;
    tx.update('recordEntries', id, { voided: true });
    tx.audit(at, 'record', id, 'void', null);
  });
}

/** Adds a record type, or changes the name, step or use of an existing one. */
export function saveRecordType(state: State, now: Now, input: RecordType): Result {
  return act(state, now, (tx, at) => {
    const name = text(input.name);
    if (name === null) throw new EngineError('name_required');
    need(Number.isSafeInteger(input.minStep) && input.minStep > 0, 'bad_step');
    const existing = tx.get('recordTypes', input.id);
    // Old entries would lose their meaning.
    need(!existing || existing.measure === input.measure, 'bad_measure');
    const { minStep, active } = input;
    if (existing) tx.update('recordTypes', input.id, { name, minStep, active });
    else tx.insert('recordTypes', { ...input, name });
    tx.audit(at, 'record_type', input.id, existing ? 'edit' : 'add', null);
  });
}

// ── Streaks ─────────────────────────────────────────────────────────────────

/** Tracks daily quests as a streak, or renames one or switches it off. Past days count. */
export function saveHabit(state: State, now: Now, input: StreakHabit): Result {
  return act(state, now, (tx, at) => {
    const { id, templateIds, active } = input;
    const name = text(input.name);
    if (name === null) throw new EngineError('name_required');
    const existing = tx.get('habits', id);
    if (existing) {
      need(existing.templateIds.join() === templateIds.join(), 'bad_quests');
      tx.update('habits', id, { name, active });
    } else {
      need(templateIds.length > 0 && templateIds.every((q) => tx.get('templates', q)?.category === 'daily'), 'bad_quests');
      // Also when that streak is off, or the same days would pay DET twice.
      need(!tx.state.habits.some((habit) => habit.templateIds.some((q) => templateIds.includes(q))), 'already_tracked');
      tx.insert('habits', { id, name, templateIds, active });
    }
    tx.audit(at, 'habit', id, existing ? 'edit' : 'add', null);
  });
}

// ── Settings ────────────────────────────────────────────────────────────────

/** Shows an unlocked title on STATUS. */
export function equipTitle(state: State, now: Now, id: string): Result {
  return act(state, now, (tx) => {
    need(tx.get('unlocks', id) !== undefined, 'not_unlocked');
    tx.setSettings({ equippedTitle: id });
  });
}

export type Options = Pick<Settings, 'sounds' | 'notifications' | 'reminderQuests' | 'appLock'>;
export const setOptions = (state: State, now: Now, options: Partial<Options>): Result =>
  act(state, now, (tx) => tx.setSettings(options));
