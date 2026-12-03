import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../js/engine.js');
const I18n = require('../js/i18n.js');
const Charts = require('../js/charts.js');
const Pdf = require('../js/pdf.js');
const Auth = require('../js/auth.js');

test('fresh empty state starts completely from zero', () => {
  const empty = Engine.createEmptyState({ language: 'km', displayCurrency: 'USD', exchangeRate: 4000 });
  assert.equal(Engine.getTotalNetBalance(empty, 'USD'), 0);
  assert.equal(Engine.getTotalNetBalance(empty, 'KHR'), 0);
  for (const wb of Engine.getWalletBalances(empty)) {
    assert.equal(wb.balance, 0);
  }
  assert.equal(empty.transactions.length, 0);
  assert.equal(empty.recurring.length, 0);
  assert.equal(Object.keys(empty.budgets.monthly).length, 0);
  assert.equal(Object.keys(empty.budgets.yearly).length, 0);
  const mSum = Engine.getMonthlySummary(empty, 2026, 11, 'USD');
  const ySum = Engine.getYearlySummary(empty, 2026, 'USD');
  assert.equal(mSum.income, 0);
  assert.equal(mSum.expense, 0);
  assert.equal(ySum.income, 0);
  assert.equal(ySum.expense, 0);
});

test('currency conversion USD <-> KHR and formatting', () => {
  assert.equal(Engine.convertAmount(10, 'USD', 'KHR', 4100), 41000);
  assert.equal(Engine.convertAmount(82000, 'KHR', 'USD', 4100), 20);
  assert.equal(Engine.convertAmount(50, 'USD', 'USD', 4100), 50);
  assert.equal(Engine.formatMoney(1250.5, 'USD'), '$1,250.50');
  assert.equal(Engine.formatMoney(450000, 'KHR'), '450,000 ៛');
  assert.equal(Engine.formatMoney(-25, 'USD'), '-$25.00');
});

test('multi-wallet balances and cross-currency transfers do not inflate income/expense', () => {
  const state = Engine.createEmptyState({ displayCurrency: 'USD', exchangeRate: 4000 });
  state.wallets = [
    { id: 'w_usd', name: 'Bank', type: 'bank', currency: 'USD', initialBalance: 1000 },
    { id: 'w_khr', name: 'Cash', type: 'cash', currency: 'KHR', initialBalance: 200000 }
  ];
  state.transactions = [
    { id: 't1', type: 'income', amount: 500, currency: 'USD', walletId: 'w_usd', categoryId: 'inc_salary', date: '2026-11-01' },
    { id: 't2', type: 'expense', amount: 40000, currency: 'KHR', walletId: 'w_khr', categoryId: 'exp_food', date: '2026-11-05' },
    { id: 't3', type: 'transfer', amount: 100, currency: 'USD', walletId: 'w_usd', toWalletId: 'w_khr', toAmount: 400000, toCurrency: 'KHR', date: '2026-11-10' }
  ];

  const balances = Engine.getWalletBalances(state);
  const usdBal = balances.find((b) => b.wallet.id === 'w_usd').balance;
  const khrBal = balances.find((b) => b.wallet.id === 'w_khr').balance;

  assert.equal(usdBal, 1400); // 1000 + 500 - 100
  assert.equal(khrBal, 560000); // 200000 - 40000 + 400000

  // Total net balance in USD: 1400 + (560000 / 4000 = 140) = 1540
  assert.equal(Engine.getTotalNetBalance(state, 'USD'), 1540);

  const mSum = Engine.getMonthlySummary(state, 2026, 11, 'USD');
  assert.equal(mSum.income, 500);
  assert.equal(mSum.expense, 10); // 40000 KHR = $10
  assert.equal(mSum.net, 490);
});

test('monthly and yearly aggregations avoid timezone off-by-one and compute averages', () => {
  const state = Engine.createEmptyState({ displayCurrency: 'USD', exchangeRate: 4000 });
  state.transactions = [
    { id: 'a1', type: 'income', amount: 1000, currency: 'USD', walletId: 'wal_bank', categoryId: 'inc_salary', date: '2026-01-01' },
    { id: 'a2', type: 'expense', amount: 400, currency: 'USD', walletId: 'wal_bank', categoryId: 'exp_home', date: '2026-01-31' },
    { id: 'a3', type: 'income', amount: 1200, currency: 'USD', walletId: 'wal_bank', categoryId: 'inc_salary', date: '2026-12-31' },
    { id: 'a4', type: 'expense', amount: 800000, currency: 'KHR', walletId: 'wal_cash', categoryId: 'exp_food', date: '2026-12-01' }
  ];

  const jan = Engine.getMonthlySummary(state, 2026, 1, 'USD');
  const dec = Engine.getMonthlySummary(state, 2026, 12, 'USD');
  const yr = Engine.getYearlySummary(state, 2026, 'USD');

  assert.equal(jan.income, 1000);
  assert.equal(jan.expense, 400);
  assert.equal(dec.income, 1200);
  assert.equal(dec.expense, 200);
  assert.equal(yr.income, 2200);
  assert.equal(yr.expense, 600);
  assert.equal(yr.net, 1600);
  assert.equal(yr.activeMonthsCount, 2);
  assert.equal(yr.bestMonth.month, 12);
  assert.equal(yr.highestSpendMonth.month, 1);
});

test('monthly and yearly budget progress status & derived yearly sum', () => {
  const state = Engine.createEmptyState({ displayCurrency: 'USD', exchangeRate: 4000 });
  state.transactions = [
    { id: 'b1', type: 'expense', amount: 90, currency: 'USD', walletId: 'wal_bank', categoryId: 'exp_food', date: '2026-03-10' },
    { id: 'b2', type: 'expense', amount: 220, currency: 'USD', walletId: 'wal_bank', categoryId: 'exp_home', date: '2026-03-12' }
  ];
  state.budgets.monthly['2026-03'] = {
    overallLimit: { amount: 300, currency: 'USD' },
    incomeGoal: { amount: 1000, currency: 'USD' },
    categories: {
      exp_food: { amount: 100, currency: 'USD' },
      exp_home: { amount: 200, currency: 'USD' }
    }
  };

  const mProg = Engine.getMonthlyBudgetProgress(state, 2026, 3, 'USD');
  assert.equal(mProg.spent, 310);
  assert.equal(mProg.status, 'over');
  const foodCat = mProg.categories.find((c) => c.categoryId === 'exp_food');
  const homeCat = mProg.categories.find((c) => c.categoryId === 'exp_home');
  assert.equal(foodCat.status, 'warning'); // 90%
  assert.equal(homeCat.status, 'over'); // 110%

  // Derived yearly budget from monthly budgets when no explicit yearly budget exists
  const yProg = Engine.getYearlyBudgetProgress(state, 2026, 'USD');
  assert.equal(yProg.source, 'derived');
  assert.equal(yProg.overallLimit, 300);
  assert.equal(yProg.spent, 310);
});

test('recurring items apply cleanly without duplicates and project annual totals', () => {
  const state = Engine.createEmptyState({ displayCurrency: 'USD', exchangeRate: 4000 });
  state.recurring = [
    { id: 'r1', title: 'Salary', type: 'income', amount: 1000, currency: 'USD', walletId: 'wal_bank', categoryId: 'inc_salary', frequency: 'monthly', dayOfMonth: 31, active: true, lastAppliedPeriod: '' },
    { id: 'r2', title: 'Insurance', type: 'expense', amount: 120, currency: 'USD', walletId: 'wal_bank', categoryId: 'exp_health', frequency: 'yearly', monthOfYear: 2, dayOfMonth: 29, active: true, lastAppliedPeriod: '' }
  ];

  const proj = Engine.getRecurringProjections(state, 'USD');
  assert.equal(proj.monthlyIncome, 1000);
  assert.equal(proj.yearlyIncome, 12000);
  assert.equal(proj.yearlyExpense, 120);

  // Apply to Feb 2026 (non-leap year -> day 31 & 29 clamp to Feb 28!)
  const pendingFeb = Engine.getPendingRecurringForMonth(state, 2026, 2);
  assert.equal(pendingFeb.length, 2);

  const count1 = Engine.applyRecurringToMonth(state, 2026, 2);
  assert.equal(count1, 2);
  assert.equal(state.transactions.length, 2);
  assert.equal(state.transactions[0].date, '2026-02-28');
  assert.equal(state.transactions[1].date, '2026-02-28');

  // Re-applying same month should apply 0
  const count2 = Engine.applyRecurringToMonth(state, 2026, 2);
  assert.equal(count2, 0);
});

test('CSV export includes UTF-8 BOM and JSON backup round-trips safely', () => {
  const demo = Engine.createDemoState(2026, 11);
  const csv = Engine.exportTransactionsCSV(demo, { year: 2026, month: 11 });
  assert.ok(csv.startsWith('\uFEFFDate,Type,'));

  const json = Engine.exportBackupJSON(demo);
  const restored = Engine.parseAndValidateBackup(json);
  assert.equal(restored.wallets.length, demo.wallets.length);
  assert.equal(restored.transactions.length, demo.transactions.length);
});

test('Khmer & English i18n keys exist for core labels', () => {
  assert.ok(I18n.t('km', 'monthlyIncome').length > 0);
  assert.ok(I18n.t('en', 'yearlyExpense').length > 0);
  assert.equal(I18n.getMonthLabel('km', 11, 2026), 'ខែវិច្ឆិកា 2026');
  assert.equal(I18n.getMonthLabel('en', 11, 2026), 'November 2026');
});

test('separated USD and KHR balances, summaries, and dual budgets keep currencies isolated', () => {
  const state = Engine.createEmptyState({ exchangeRate: 4000 });
  state.wallets = [
    { id: 'w_khr', name: 'Cash', type: 'cash', currency: 'KHR', initialBalance: 0 },
    { id: 'w_usd', name: 'ABA', type: 'bank', currency: 'USD', initialBalance: 100 }
  ];
  state.transactions = [
    { id: 'tx1', type: 'income', amount: 20000, currency: 'KHR', walletId: 'w_khr', categoryId: 'inc_salary', date: '2026-11-10' },
    { id: 'tx2', type: 'expense', amount: 5000, currency: 'KHR', walletId: 'w_khr', categoryId: 'exp_food', date: '2026-11-11' },
    { id: 'tx3', type: 'income', amount: 250, currency: 'USD', walletId: 'w_usd', categoryId: 'inc_salary', date: '2026-11-15' },
    { id: 'tx4', type: 'expense', amount: 40, currency: 'USD', walletId: 'w_usd', categoryId: 'exp_food', date: '2026-11-16' }
  ];
  state.budgets.monthly['2026-11'] = {
    overallLimitUSD: 100,
    overallLimitKHR: 20000,
    categories: {
      'exp_food::USD': { amount: 50, currency: 'USD' },
      'exp_food::KHR': { amount: 10000, currency: 'KHR' }
    }
  };

  const sep = Engine.getSeparateNetBalances(state);
  assert.equal(sep.USD, 310); // 100 + 250 - 40
  assert.equal(sep.KHR, 15000); // 20000 - 5000

  const mSum = Engine.getMonthlySummary(state, 2026, 11, 'USD');
  assert.equal(mSum.byCurrency.USD.income, 250);
  assert.equal(mSum.byCurrency.USD.expense, 40);
  assert.equal(mSum.byCurrency.USD.net, 210);
  assert.equal(mSum.byCurrency.KHR.income, 20000);
  assert.equal(mSum.byCurrency.KHR.expense, 5000);
  assert.equal(mSum.byCurrency.KHR.net, 15000);

  const dualB = Engine.getDualBudgetProgress(state, 2026, 11, false);
  assert.equal(dualB.USD.spent, 40);
  assert.equal(dualB.USD.overallLimit, 100);
  assert.equal(dualB.KHR.spent, 5000);
  assert.equal(dualB.KHR.overallLimit, 20000);
  assert.equal(dualB.USD.categories[0].spent, 40);
  assert.equal(dualB.KHR.categories[0].spent, 5000);
});

test('PDF generator emits valid PDF 1.4 multi-page structure with xref and EOF', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const bytes = Pdf.buildPdfFromJpegPages([
    { width: 1240, height: 1754, jpegBytes: fakeJpeg },
    { width: 1240, height: 1754, jpegBytes: fakeJpeg }
  ]);
  const text = Buffer.from(bytes).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Count 2'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('xref\n0 9\n'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});

test('Charts support income-only and expense-only series modes', () => {
  const demo = Engine.createDemoState(2026, 11);
  const ySum = Engine.getYearlySummary(demo, 2026, 'USD');
  const mSum = Engine.getMonthlySummary(demo, 2026, 11, 'USD');
  const yrIncSvg = Charts.renderMonthlyBarChart(ySum.months, 'USD', 'km', { seriesMode: 'income' });
  const dayIncSvg = Charts.renderDailyBarChart(mSum.byCurrency.USD.dailyTotals, 'USD', 'km', { field: 'income' });
  assert.ok(yrIncSvg.includes('var(--income-color)'));
  assert.ok(!yrIncSvg.includes('var(--expense-color)'));
  assert.ok(dayIncSvg.includes('var(--income-color)'));
});

test('Auth isolates per-user balances, prevents duplicates, and persists session', async () => {
  const map = new Map();
  const memStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };

  assert.equal(Auth.restoreSession(memStorage, Engine), null);

  const userA = await Auth.registerAccount(memStorage, Engine, {
    displayName: 'Dara',
    username: 'Dara01',
    phone: '012345678',
    gmail: 'dara01@gmail.com',
    password: 'secret123',
    initialUSD: 250,
    initialKHR: 80000
  });
  assert.deepEqual(Engine.getSeparateNetBalances(userA.state), { USD: 250, KHR: 80000 });

  // Session persists automatically on revisit
  const restoredA = Auth.restoreSession(memStorage, Engine);
  assert.equal(restoredA.account.username, 'dara01');
  assert.deepEqual(Engine.getSeparateNetBalances(restoredA.state), { USD: 250, KHR: 80000 });

  // Duplicate username rejected
  await assert.rejects(
    Auth.registerAccount(memStorage, Engine, { displayName: 'Dara2', username: 'dara01', phone: '015111222', gmail: 'dara2@gmail.com', password: 'abcd' }),
    /ERR_USER_EXISTS/
  );

  // Logout hides session
  Auth.logoutSession(memStorage);
  assert.equal(Auth.restoreSession(memStorage, Engine), null);

  // User B registers with completely isolated balances
  const userB = await Auth.registerAccount(memStorage, Engine, {
    displayName: 'Bopha',
    username: 'bopha',
    phone: '098765432',
    gmail: 'bopha@gmail.com',
    password: 'pass999',
    initialUSD: 15,
    initialKHR: 12000
  });
  assert.deepEqual(Engine.getSeparateNetBalances(userB.state), { USD: 15, KHR: 12000 });

  // Wrong password rejected
  await assert.rejects(
    Auth.loginAccount(memStorage, Engine, { username: 'dara01', password: 'wrong' }),
    /ERR_INVALID_CREDENTIALS/
  );

  // Logging back in as User A restores only User A's balances
  const loggedInA = await Auth.loginAccount(memStorage, Engine, { username: 'dara01', password: 'secret123' });
  assert.deepEqual(Engine.getSeparateNetBalances(loggedInA.state), { USD: 250, KHR: 80000 });

  // Avatar is strictly isolated per user and survives re-login
  Auth.setUserAvatar(memStorage, loggedInA.account.id, 'data:image/jpeg;base64,USER_A_IMG');
  assert.equal(Auth.getUserAvatar(memStorage, loggedInA.account.id), 'data:image/jpeg;base64,USER_A_IMG');
  assert.equal(Auth.getUserAvatar(memStorage, userB.account.id), '');
  assert.throws(
    () => Auth.setUserAvatar(memStorage, loggedInA.account.id, 'javascript:alert(1)'),
    /ERR_INVALID_IMAGE/
  );
  const reLoggedA = await Auth.loginAccount(memStorage, Engine, { username: 'dara01', password: 'secret123' });
  assert.equal(reLoggedA.account.avatar, 'data:image/jpeg;base64,USER_A_IMG');
  Auth.setUserAvatar(memStorage, loggedInA.account.id, '');
  assert.equal(Auth.getUserAvatar(memStorage, loggedInA.account.id), '');
});

test('Auth enforces unique phone/gmail (incl. Khmer numerals) and supports phone/gmail login', async () => {
  const map = new Map();
  const storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };

  assert.equal(Auth.normalizePhone('០១២-៣៤៥-៦៧៨'), '012345678');
  assert.equal(Auth.normalizePhone('+855 12 345 678'), '012345678');
  assert.equal(Auth.normalizeGmail('  Sokha.Test@Gmail.com '), 'sokha.test@gmail.com');

  await Auth.registerAccount(storage, Engine, {
    displayName: 'Sokha',
    username: 'sokha01',
    phone: '012345678',
    gmail: 'sokha@gmail.com',
    password: 'pass1234'
  });

  await assert.rejects(
    Auth.registerAccount(storage, Engine, {
      displayName: 'BadPhone', username: 'bad01', phone: '123', gmail: 'bad01@gmail.com', password: 'pass1234'
    }),
    /ERR_PHONE_INVALID/
  );
  await assert.rejects(
    Auth.registerAccount(storage, Engine, {
      displayName: 'BadGmail', username: 'bad02', phone: '099888777', gmail: 'bad@yahoo.com', password: 'pass1234'
    }),
    /ERR_GMAIL_INVALID/
  );
  await assert.rejects(
    Auth.registerAccount(storage, Engine, {
      displayName: 'DupPhone', username: 'other01', phone: '០១២៣៤៥៦៧៨', gmail: 'other01@gmail.com', password: 'pass1234'
    }),
    /ERR_PHONE_EXISTS/
  );
  await assert.rejects(
    Auth.registerAccount(storage, Engine, {
      displayName: 'DupGmail', username: 'other02', phone: '077111222', gmail: 'SOKHA@gmail.com', password: 'pass1234'
    }),
    /ERR_GMAIL_EXISTS/
  );

  Auth.logoutSession(storage);
  const byPhone = await Auth.loginAccount(storage, Engine, { username: '០១២៣៤៥៦៧៨', password: 'pass1234' });
  assert.equal(byPhone.account.username, 'sokha01');

  Auth.logoutSession(storage);
  const byGmail = await Auth.loginAccount(storage, Engine, { username: 'SOKHA@gmail.com', password: 'pass1234' });
  assert.equal(byGmail.account.username, 'sokha01');
});

test('Dual ABA/Cash wallets keep USD income strictly isolated from Khmer Riel', () => {
  const legacy = Engine.createEmptyState();
  legacy.wallets = [
    { id: 'wal_cash', name: 'សាច់ប្រាក់', type: 'cash', currency: 'KHR', initialBalance: 3770000, icon: '💵', color: '#10b981' },
    { id: 'wal_bank', name: 'ធនាគារ (ABA)', type: 'bank', currency: 'KHR', initialBalance: 4049000, icon: '🏦', color: '#2563eb' }
  ];
  legacy.transactions = [
    { id: 'u1', type: 'income', amount: 20, currency: 'USD', walletId: 'wal_cash', categoryId: 'inc_salary', date: '2026-12-03' }
  ];
  assert.equal(Engine.ensureDualCurrencyAccounts(legacy), true);
  assert.equal(legacy.wallets.some((w) => w.type === 'bank' && w.currency === 'USD'), true);
  assert.equal(legacy.wallets.some((w) => w.type === 'bank' && w.currency === 'KHR'), true);
  const sep = Engine.getSeparateNetBalances(legacy);
  assert.deepEqual(sep, { USD: 20, KHR: 7819000 });
});
