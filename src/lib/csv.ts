import type { State } from '../engine/types';

/** Quotes a cell when needed, and stops a spreadsheet from running text as a formula. */
function cell(text: string): string {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Every transaction in the order it was entered, for a spreadsheet. */
export function transactionsCsv(state: State): string {
  const names = new Map([...state.wallets, ...state.budgetCategories].map(({ id, name }) => [id, name]));
  const name = (id: string | null) => (id === null ? '' : (names.get(id) ?? id));
  const rows = state.transactions.map((t) => [
    t.occurredOn,
    t.type,
    (t.amountPaise / 100).toFixed(2),
    name(t.fromWalletId),
    name(t.toWalletId),
    name(t.categoryKey),
    t.note ?? '',
  ]);
  return [['Date', 'Type', 'Amount', 'From', 'To', 'Category', 'Note'], ...rows].map((row) => `${row.map(cell).join(',')}\r\n`).join('');
}
