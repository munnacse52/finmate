import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const match = html.match(/<script id="finmate-core">([\s\S]*?)<\/script>/);
assert.ok(match, 'Could not locate <script id="finmate-core"> in index.html');

function loadCore() {
  const ctx: Record<string, any> = {
    Date, Math, JSON, Set, Array, Object, Number, String, Boolean, RegExp, parseFloat, isFinite, isNaN,
    console
  };
  vm.createContext(ctx);
  vm.runInContext(match![1] + `
    this.__exports = {
      APP_VERSION, STORE_KEY, defaultDB, migrateDB, effects,
      computeBalances, computeSummary, computePersonOutstanding,
      computeGoalSaved, validateLedgerFor, txSignature,
      hasGuestFinancialData, analyzeMigrationMerge, applyConflictDecisions
    };
  `, ctx);
  return ctx.__exports;
}

const core = loadCore();

test('computeSummary accurately calculates cash, bank, total, loans, and savings', () => {
  const db = core.defaultDB();
  db.transactions = [
    { id: 't1', type: 'opening', amount: 5000, accountId: 'cash', date: '2026-12-01', time: '09:00', createdAt: 1 },
    { id: 't2', type: 'add', amount: 15000, accountId: 'bkash', date: '2026-12-02', time: '10:00', source: 'Salary', createdAt: 2 },
    { id: 't3', type: 'expense', amount: 1200, accountId: 'cash', date: '2026-12-03', time: '12:00', categoryId: 'food', createdAt: 3 },
    { id: 't4', type: 'savings_deposit', amount: 3000, accountId: 'bkash', date: '2026-12-04', time: '14:00', createdAt: 4 },
    { id: 't5', type: 'borrow', amount: 2000, accountId: 'cash', date: '2026-12-05', time: '15:00', personId: 'p1', createdAt: 5 },
    { id: 't6', type: 'borrow_repay', amount: 500, accountId: 'cash', date: '2026-12-06', time: '16:00', personId: 'p1', createdAt: 6 },
    { id: 't7', type: 'lend', amount: 1000, accountId: 'nagad', date: '2026-12-07', time: '17:00', personId: 'p2', createdAt: 7 },
    { id: 't8', type: 'lend_repay', amount: 400, accountId: 'nagad', date: '2026-12-08', time: '18:00', personId: 'p2', createdAt: 8 },
    { id: 't9', type: 'savings_withdraw', amount: 500, accountId: 'cash', date: '2026-12-09', time: '19:00', createdAt: 9 }
  ];
  const s = core.computeSummary(db);
  // Cash: 5000 - 1200 + 2000 - 500 + 500 = 5800
  // bKash: 15000 - 3000 = 12000; Nagad: -1000 + 400 = -600; Bank = 11400
  assert.equal(s.cash, 5800);
  assert.equal(s.bank, 11400);
  assert.equal(s.total, 17200);
  assert.equal(s.savings, 2500);
  assert.equal(s.payable, 1500);
  assert.equal(s.receivable, 600);
});

test('validateLedgerFor prevents negative balances, negative savings, and over-repayments', () => {
  const db = core.defaultDB();
  db.persons = [{ id: 'p1', name: 'Amina' }];
  const base = [
    { id: 't1', type: 'add', amount: 1000, accountId: 'cash', date: '2026-12-01', time: '09:00', createdAt: 1 },
    { id: 't2', type: 'borrow', amount: 500, accountId: 'cash', date: '2026-12-02', time: '09:00', personId: 'p1', createdAt: 2 }
  ];
  assert.equal(core.validateLedgerFor(db, base), null);

  const overSpend = [...base, { id: 't3', type: 'expense', amount: 2000, accountId: 'cash', date: '2026-12-03', time: '09:00', createdAt: 3 }];
  assert.match(core.validateLedgerFor(db, overSpend), /below zero/);

  const overRepay = [...base, { id: 't4', type: 'borrow_repay', amount: 700, accountId: 'cash', date: '2026-12-03', time: '09:00', personId: 'p1', createdAt: 4 }];
  assert.match(core.validateLedgerFor(db, overRepay), /more than you owe/);

  const overSav = [...base, { id: 't5', type: 'savings_withdraw', amount: 100, accountId: 'cash', date: '2026-12-03', time: '09:00', createdAt: 5 }];
  assert.match(core.validateLedgerFor(db, overSav), /Savings would go below zero/);
});

test('computeGoalSaved only counts net savings inside goal date window', () => {
  const db = core.defaultDB();
  db.transactions = [
    { id: 't1', type: 'savings_deposit', amount: 1000, accountId: 'cash', date: '2026-11-30', time: '10:00', createdAt: 1 },
    { id: 't2', type: 'savings_deposit', amount: 2500, accountId: 'cash', date: '2026-12-05', time: '10:00', createdAt: 2 },
    { id: 't3', type: 'savings_withdraw', amount: 500, accountId: 'cash', date: '2026-12-10', time: '10:00', createdAt: 3 },
    { id: 't4', type: 'savings_deposit', amount: 4000, accountId: 'cash', date: '2027-01-02', time: '10:00', createdAt: 4 }
  ];
  const saved = core.computeGoalSaved(db, { id: 'g1', name: 'Laptop', target: 5000, start: '2026-12-01', end: '2026-12-31' });
  assert.equal(saved, 2000);
});

test('analyzeMigrationMerge deduplicates identical records and flags genuine conflicts', () => {
  const local = core.defaultDB();
  local.transactions = [
    { id: 'dup_sig_local', type: 'expense', amount: 150, accountId: 'cash', categoryId: 'food', date: '2026-12-10', time: '12:00', note: 'Lunch', createdAt: 10 },
    { id: 'new_local', type: 'add', amount: 800, accountId: 'cash', source: 'Gift', date: '2026-12-11', time: '09:00', note: '', createdAt: 20 },
    { id: 'shared_id', type: 'expense', amount: 300, accountId: 'bkash', categoryId: 'transport', date: '2026-12-11', time: '10:00', note: 'Local edit', createdAt: 30 }
  ];

  const cloud = core.defaultDB();
  cloud.transactions = [
    { id: 'dup_sig_cloud', type: 'expense', amount: 150, accountId: 'cash', categoryId: 'food', date: '2026-12-10', time: '12:00', note: 'Lunch', createdAt: 10 },
    { id: 'shared_id', type: 'expense', amount: 450, accountId: 'bkash', categoryId: 'transport', date: '2026-12-11', time: '10:00', note: 'Cloud edit', createdAt: 30 }
  ];

  const plan = core.analyzeMigrationMerge(local, cloud);
  assert.equal(plan.toUpload.transactions.length, 1);
  assert.equal(plan.toUpload.transactions[0].id, 'new_local');
  assert.equal(plan.conflicts.length, 1);
  assert.equal(plan.conflicts[0].id, 'shared_id');

  const resolvedBoth = core.applyConflictDecisions(plan, { 'transaction:shared_id': 'both' });
  assert.equal(resolvedBoth.merged.transactions.length, 4); // 2 cloud + 1 new_local + 1 cloned conflict
  assert.equal(resolvedBoth.uploads.transactions.length, 2); // new_local + cloned conflict

  const resolvedLocal = core.applyConflictDecisions(plan, { 'transaction:shared_id': 'local' });
  const updatedShared = resolvedLocal.merged.transactions.find((t: any) => t.id === 'shared_id');
  assert.equal(updatedShared.amount, 300);
});
