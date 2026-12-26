import { expect, it } from 'vitest';

import { OPENING, state, tx } from '../engine/testkit';
import { transactionsCsv } from './csv';

it('writes transactions with names, rupees and safe text', () => {
  const s = state({
    transactions: [
      OPENING[0],
      tx('e', { type: 'expense', amountPaise: 12_050, fromWalletId: 'spending', categoryKey: 'diet', note: 'Eggs, "big" pack' }),
      tx('f', { type: 'expense', amountPaise: 5, fromWalletId: 'spending', categoryKey: 'misc', note: '=1+1' }),
    ],
  });
  expect(transactionsCsv(s).split('\r\n')).toEqual([
    'Date,Type,Amount,From,To,Category,Note',
    '2027-01-01,opening,1000.00,,Savings,,',
    '2027-01-04,expense,120.50,Spending,,Diet,"Eggs, ""big"" pack"',
    "2027-01-04,expense,0.05,Spending,,Misc,'=1+1", // a spreadsheet must not run it as a formula
    '',
  ]);
});
