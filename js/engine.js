(function (globalScope) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const DEFAULT_EXCHANGE_RATE = 4000;

  const DEFAULT_CATEGORIES = [
    // Income
    { id: 'inc_salary', type: 'income', icon: '💼', color: '#10b981', nameKm: 'ប្រាក់ខែ', nameEn: 'Salary' },
    { id: 'inc_business', type: 'income', icon: '🏪', color: '#059669', nameKm: 'អាជីវកម្ម / លក់ដូរ', nameEn: 'Business' },
    { id: 'inc_bonus', type: 'income', icon: '🎁', color: '#14b8a6', nameKm: 'ប្រាក់រង្វាន់ / បន្ថែម', nameEn: 'Bonus' },
    { id: 'inc_invest', type: 'income', icon: '📈', color: '#0ea5e9', nameKm: 'ចំណូលវិនិយោគ', nameEn: 'Investment' },
    { id: 'inc_gift', type: 'income', icon: '🧧', color: '#8b5cf6', nameKm: 'អំណោយ / ផ្សេងៗ', nameEn: 'Gift & Other' },
    // Expense
    { id: 'exp_food', type: 'expense', icon: '🍜', color: '#f97316', nameKm: 'អាហារ និងភេសជ្ជៈ', nameEn: 'Food & Drinks' },
    { id: 'exp_home', type: 'expense', icon: '🏠', color: '#3b82f6', nameKm: 'ផ្ទះ និងទឹកភ្លើង', nameEn: 'Housing & Utilities' },
    { id: 'exp_transport', type: 'expense', icon: '🛵', color: '#eab308', nameKm: 'ធ្វើដំណើរ និងប្រេង', nameEn: 'Transport' },
    { id: 'exp_shopping', type: 'expense', icon: '🛍️', color: '#ec4899', nameKm: 'ទិញទំនិញ', nameEn: 'Shopping' },
    { id: 'exp_health', type: 'expense', icon: '🩺', color: '#ef4444', nameKm: 'សុខភាព', nameEn: 'Healthcare' },
    { id: 'exp_education', type: 'expense', icon: '📚', color: '#6366f1', nameKm: 'ការអប់រំ', nameEn: 'Education' },
    { id: 'exp_family', type: 'expense', icon: '👨‍👩‍👧', color: '#8b5cf6', nameKm: 'គ្រួសារ', nameEn: 'Family' },
    { id: 'exp_fun', type: 'expense', icon: '🎬', color: '#06b6d4', nameKm: 'កម្សាន្ត', nameEn: 'Entertainment' },
    { id: 'exp_other', type: 'expense', icon: '🧾', color: '#64748b', nameKm: 'ចំណាយផ្សេងៗ', nameEn: 'Other Expense' }
  ];

  const DEFAULT_WALLETS = [
    { id: 'wal_cash', name: 'សាច់ប្រាក់ (៛)', nameEn: 'Cash (KHR)', type: 'cash', currency: 'KHR', initialBalance: 0, icon: '💵', color: '#10b981' },
    { id: 'wal_cash_usd', name: 'សាច់ប្រាក់ ($)', nameEn: 'Cash (USD)', type: 'cash', currency: 'USD', initialBalance: 0, icon: '💵', color: '#059669' },
    { id: 'wal_bank_khr', name: 'ធនាគារ (ABA) (៛)', nameEn: 'ABA Bank (KHR)', type: 'bank', currency: 'KHR', initialBalance: 0, icon: '🏦', color: '#0284c7' },
    { id: 'wal_bank', name: 'ធនាគារ (ABA) ($)', nameEn: 'ABA Bank (USD)', type: 'bank', currency: 'USD', initialBalance: 0, icon: '🏦', color: '#2563eb' }
  ];

  function uid(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  function sanitizeExchangeRate(rate) {
    const num = Number(rate);
    return Number.isFinite(num) && num > 0 ? num : DEFAULT_EXCHANGE_RATE;
  }

  function normalizeCurrency(currency) {
    return currency === 'KHR' ? 'KHR' : 'USD';
  }

  function roundCurrency(amount, currency) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return 0;
    if (normalizeCurrency(currency) === 'KHR') {
      return Math.round(num);
    }
    return Math.round(num * 100) / 100;
  }

  function convertExact(amount, fromCurrency, toCurrency, exchangeRate) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return 0;
    const from = normalizeCurrency(fromCurrency);
    const to = normalizeCurrency(toCurrency);
    if (from === to) return num;
    const rate = sanitizeExchangeRate(exchangeRate);
    if (from === 'USD' && to === 'KHR') return num * rate;
    return num / rate;
  }

  function convertAmount(amount, fromCurrency, toCurrency, exchangeRate) {
    return roundCurrency(convertExact(amount, fromCurrency, toCurrency, exchangeRate), toCurrency);
  }

  function formatMoney(amount, currency, options) {
    const opts = options || {};
    const curr = normalizeCurrency(currency);
    const rounded = roundCurrency(amount, curr);
    const absVal = Math.abs(rounded);
    const sign = rounded < 0 ? '-' : (opts.showPlus && rounded > 0 ? '+' : '');

    if (curr === 'KHR') {
      const formatted = absVal.toLocaleString('en-US', { maximumFractionDigits: 0 });
      return `${sign}${formatted} ៛`;
    }
    const formatted = absVal.toLocaleString('en-US', {
      minimumFractionDigits: opts.compact ? 0 : 2,
      maximumFractionDigits: 2
    });
    return `${sign}$${formatted}`;
  }

  function parseDateParts(dateStr) {
    if (typeof dateStr !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { year, month, day };
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function makeMonthKey(year, month) {
    return `${year}-${pad2(month)}`;
  }

  function makeDateString(year, month, day) {
    const maxDay = daysInMonth(year, month);
    const clampedDay = Math.max(1, Math.min(maxDay, Number(day) || 1));
    return `${year}-${pad2(month)}-${pad2(clampedDay)}`;
  }

  function createEmptyState(options) {
    const opts = options || {};
    return {
      version: SCHEMA_VERSION,
      settings: {
        language: opts.language || 'km',
        displayCurrency: normalizeCurrency(opts.displayCurrency || 'USD'),
        exchangeRate: sanitizeExchangeRate(opts.exchangeRate || DEFAULT_EXCHANGE_RATE),
        theme: opts.theme === 'dark' ? 'dark' : 'light'
      },
      categories: DEFAULT_CATEGORIES.map((c) => Object.assign({}, c)),
      wallets: DEFAULT_WALLETS.map((w) => Object.assign({}, w)),
      transactions: [],
      budgets: {
        monthly: {},
        yearly: {}
      },
      recurring: []
    };
  }

  function createDemoState(referenceYear, referenceMonth) {
    const now = new Date();
    const year = referenceYear || now.getFullYear();
    const month = referenceMonth || (now.getMonth() + 1);
    const state = createEmptyState({ language: 'km', displayCurrency: 'USD', exchangeRate: 4000 });

    state.wallets = [
      { id: 'wal_cash', name: 'សាច់ប្រាក់ (៛)', nameEn: 'Cash (KHR)', type: 'cash', currency: 'KHR', initialBalance: 600000, icon: '💵', color: '#10b981' },
      { id: 'wal_cash_usd', name: 'សាច់ប្រាក់ ($)', nameEn: 'Cash (USD)', type: 'cash', currency: 'USD', initialBalance: 0, icon: '💵', color: '#059669' },
      { id: 'wal_aba_khr', name: 'ធនាគារ (ABA) (៛)', nameEn: 'ABA Bank (KHR)', type: 'bank', currency: 'KHR', initialBalance: 850000, icon: '🏦', color: '#0284c7' },
      { id: 'wal_aba', name: 'ធនាគារ (ABA) ($)', nameEn: 'ABA Bank (USD)', type: 'bank', currency: 'USD', initialBalance: 1250, icon: '🏦', color: '#2563eb' },
      { id: 'wal_wing', name: 'កាបូប Wing (៛)', nameEn: 'Wing E-Wallet (KHR)', type: 'ewallet', currency: 'KHR', initialBalance: 350000, icon: '📱', color: '#84cc16' }
    ];

    const txs = [];
    // Seed 6 months leading up to selected month + earlier months in the same year
    for (let m = 1; m <= 12; m++) {
      if (m > month && year === now.getFullYear()) continue;
      const isCurrent = m === month;
      const bonus = m === 4 || m === 11 ? 250 : 0;
      txs.push({
        id: uid('tx'),
        type: 'income',
        amount: 950,
        currency: 'USD',
        walletId: 'wal_aba',
        categoryId: 'inc_salary',
        date: makeDateString(year, m, 25),
        note: 'ប្រាក់ខែប្រចាំខែ'
      });
      if (bonus > 0) {
        txs.push({
          id: uid('tx'),
          type: 'income',
          amount: bonus,
          currency: 'USD',
          walletId: 'wal_aba',
          categoryId: 'inc_bonus',
          date: makeDateString(year, m, 15),
          note: 'ប្រាក់លើកទឹកចិត្ត'
        });
      }
      if (m % 2 === 0) {
        txs.push({
          id: uid('tx'),
          type: 'income',
          amount: 480000,
          currency: 'KHR',
          walletId: 'wal_cash',
          categoryId: 'inc_business',
          date: makeDateString(year, m, 18),
          note: 'ចំណូលបន្ថែម'
        });
      }
      // Monthly fixed & variable expenses
      txs.push({
        id: uid('tx'),
        type: 'expense',
        amount: 220,
        currency: 'USD',
        walletId: 'wal_aba',
        categoryId: 'exp_home',
        date: makeDateString(year, m, 2),
        note: 'ថ្លៃផ្ទះ និងទឹកភ្លើង'
      });
      txs.push({
        id: uid('tx'),
        type: 'expense',
        amount: (isCurrent ? 680000 : 760000 + (m % 3) * 60000),
        currency: 'KHR',
        walletId: 'wal_cash',
        categoryId: 'exp_food',
        date: makeDateString(year, m, 10),
        note: 'អាហារ និងភេសជ្ជៈប្រចាំខែ'
      });
      txs.push({
        id: uid('tx'),
        type: 'expense',
        amount: 160000 + (m % 2) * 40000,
        currency: 'KHR',
        walletId: 'wal_wing',
        categoryId: 'exp_transport',
        date: makeDateString(year, m, 12),
        note: 'ប្រេងម៉ូតូ និងការធ្វើដំណើរ'
      });
      txs.push({
        id: uid('tx'),
        type: 'expense',
        amount: 75 + (m % 4) * 18,
        currency: 'USD',
        walletId: 'wal_aba',
        categoryId: 'exp_shopping',
        date: makeDateString(year, m, 16),
        note: 'សម្ភារៈប្រើប្រាស់'
      });
      if (m % 3 === 0 || isCurrent) {
        txs.push({
          id: uid('tx'),
          type: 'expense',
          amount: 120000,
          currency: 'KHR',
          walletId: 'wal_cash',
          categoryId: 'exp_family',
          date: makeDateString(year, m, 20),
          note: 'ជួយគ្រួសារ'
        });
      }
      if (isCurrent) {
        txs.push({
          id: uid('tx'),
          type: 'transfer',
          amount: 150,
          currency: 'USD',
          walletId: 'wal_aba',
          toWalletId: 'wal_cash',
          toAmount: 600000,
          toCurrency: 'KHR',
          date: makeDateString(year, m, 5),
          note: 'ដកសាច់ប្រាក់ប្រើប្រចាំខែ'
        });
      }
    }

    state.transactions = txs;

    // Seed budgets for all months of this year up to current month + yearly target
    const mKey = makeMonthKey(year, month);
    state.budgets.monthly[mKey] = {
      overallLimit: { amount: 650, currency: 'USD' },
      incomeGoal: { amount: 1100, currency: 'USD' },
      categories: {
        exp_home: { amount: 240, currency: 'USD' },
        exp_food: { amount: 800000, currency: 'KHR' },
        exp_transport: { amount: 200000, currency: 'KHR' },
        exp_shopping: { amount: 100, currency: 'USD' },
        exp_family: { amount: 60, currency: 'USD' }
      }
    };

    state.budgets.yearly[String(year)] = {
      overallLimit: { amount: 7800, currency: 'USD' },
      incomeGoal: { amount: 13200, currency: 'USD' },
      categories: {
        exp_home: { amount: 2880, currency: 'USD' },
        exp_food: { amount: 2400, currency: 'USD' },
        exp_transport: { amount: 600, currency: 'USD' },
        exp_shopping: { amount: 1200, currency: 'USD' }
      }
    };

    state.recurring = [
      {
        id: 'rec_salary',
        title: 'ប្រាក់ខែប្រចាំខែ',
        type: 'income',
        amount: 950,
        currency: 'USD',
        walletId: 'wal_aba',
        categoryId: 'inc_salary',
        frequency: 'monthly',
        dayOfMonth: 25,
        active: true,
        lastAppliedPeriod: mKey
      },
      {
        id: 'rec_rent',
        title: 'ថ្លៃផ្ទះ និងទឹកភ្លើង',
        type: 'expense',
        amount: 220,
        currency: 'USD',
        walletId: 'wal_aba',
        categoryId: 'exp_home',
        frequency: 'monthly',
        dayOfMonth: 2,
        active: true,
        lastAppliedPeriod: mKey
      },
      {
        id: 'rec_insurance',
        title: 'ធានារ៉ាប់រងសុខភាពប្រចាំឆ្នាំ',
        type: 'expense',
        amount: 180,
        currency: 'USD',
        walletId: 'wal_aba',
        categoryId: 'exp_health',
        frequency: 'yearly',
        monthOfYear: 12,
        dayOfMonth: 10,
        active: true,
        lastAppliedPeriod: ''
      }
    ];

    return state;
  }

  function findWalletForCurrency(wallets, currency, preferredWalletId) {
    const list = Array.isArray(wallets) ? wallets : [];
    const curr = normalizeCurrency(currency);
    const pref = preferredWalletId ? list.find((w) => w.id === preferredWalletId) : null;
    if (pref && normalizeCurrency(pref.currency) === curr) {
      return pref;
    }
    if (pref) {
      const sameType = list.find((w) => normalizeCurrency(w.currency) === curr && w.type === pref.type);
      if (sameType) return sameType;
    }
    return list.find((w) => normalizeCurrency(w.currency) === curr) || null;
  }

  function ensureDualCurrencyAccounts(state) {
    if (!state || !Array.isArray(state.wallets)) return false;
    let changed = false;
    const wallets = state.wallets;
    const usedIds = new Set(wallets.map((w) => w.id));
    const nextId = (base) => {
      if (!usedIds.has(base)) {
        usedIds.add(base);
        return base;
      }
      let i = 2;
      while (usedIds.has(`${base}_${i}`)) i += 1;
      const candidate = `${base}_${i}`;
      usedIds.add(candidate);
      return candidate;
    };

    const isBankWallet = (w) => w.type === 'bank' || /aba|bank|ធនាគារ/i.test(String(w.name || '') + ' ' + String(w.nameEn || ''));
    const hasBankUsd = wallets.some((w) => isBankWallet(w) && normalizeCurrency(w.currency) === 'USD');
    const hasBankKhr = wallets.some((w) => isBankWallet(w) && normalizeCurrency(w.currency) === 'KHR');

    if (hasBankKhr && !hasBankUsd) {
      wallets.push({
        id: nextId(usedIds.has('wal_bank') ? 'wal_bank_usd' : 'wal_bank'),
        name: 'ធនាគារ (ABA) ($)',
        nameEn: 'ABA Bank (USD)',
        type: 'bank',
        currency: 'USD',
        initialBalance: 0,
        icon: '🏦',
        color: '#2563eb'
      });
      changed = true;
    }
    if (hasBankUsd && !hasBankKhr) {
      wallets.push({
        id: nextId('wal_bank_khr'),
        name: 'ធនាគារ (ABA) (៛)',
        nameEn: 'ABA Bank (KHR)',
        type: 'bank',
        currency: 'KHR',
        initialBalance: 0,
        icon: '🏦',
        color: '#0284c7'
      });
      changed = true;
    }

    const hasCashKhr = wallets.some((w) => w.type === 'cash' && normalizeCurrency(w.currency) === 'KHR');
    const hasCashUsd = wallets.some((w) => w.type === 'cash' && normalizeCurrency(w.currency) === 'USD');
    if (hasCashKhr && !hasCashUsd) {
      wallets.push({
        id: nextId('wal_cash_usd'),
        name: 'សាច់ប្រាក់ ($)',
        nameEn: 'Cash (USD)',
        type: 'cash',
        currency: 'USD',
        initialBalance: 0,
        icon: '💵',
        color: '#059669'
      });
      changed = true;
    }
    if (hasCashUsd && !hasCashKhr) {
      wallets.push({
        id: nextId('wal_cash'),
        name: 'សាច់ប្រាក់ (៛)',
        nameEn: 'Cash (KHR)',
        type: 'cash',
        currency: 'KHR',
        initialBalance: 0,
        icon: '💵',
        color: '#10b981'
      });
      changed = true;
    }

    if (!wallets.some((w) => normalizeCurrency(w.currency) === 'USD')) {
      wallets.push({
        id: nextId('wal_bank_usd'),
        name: 'ធនាគារ (ABA) ($)',
        nameEn: 'ABA Bank (USD)',
        type: 'bank',
        currency: 'USD',
        initialBalance: 0,
        icon: '🏦',
        color: '#2563eb'
      });
      changed = true;
    }
    if (!wallets.some((w) => normalizeCurrency(w.currency) === 'KHR')) {
      wallets.push({
        id: nextId('wal_cash'),
        name: 'សាច់ប្រាក់ (៛)',
        nameEn: 'Cash (KHR)',
        type: 'cash',
        currency: 'KHR',
        initialBalance: 0,
        icon: '💵',
        color: '#10b981'
      });
      changed = true;
    }

    // Migrate any existing mismatched income/expense transactions so USD stays strictly in USD accounts
    for (const tx of (state.transactions || [])) {
      if (tx.type !== 'income' && tx.type !== 'expense') continue;
      const curr = normalizeCurrency(tx.currency);
      const srcW = wallets.find((w) => w.id === tx.walletId);
      if (!srcW || normalizeCurrency(srcW.currency) !== curr) {
        const target = findWalletForCurrency(wallets, curr, tx.walletId);
        if (target && target.id !== tx.walletId) {
          tx.walletId = target.id;
          changed = true;
        }
      }
    }

    for (const rec of (state.recurring || [])) {
      const curr = normalizeCurrency(rec.currency);
      const srcW = wallets.find((w) => w.id === rec.walletId);
      if (!srcW || normalizeCurrency(srcW.currency) !== curr) {
        const target = findWalletForCurrency(wallets, curr, rec.walletId);
        if (target && target.id !== rec.walletId) {
          rec.walletId = target.id;
          changed = true;
        }
      }
    }

    return changed;
  }

  function getWalletBalances(state) {
    const map = {};
    const wallets = state.wallets || [];
    for (const w of wallets) {
      map[w.id] = Number(w.initialBalance) || 0;
    }

    for (const tx of (state.transactions || [])) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income' || tx.type === 'expense') {
        const sign = tx.type === 'income' ? 1 : -1;
        const srcW = wallets.find((item) => item.id === tx.walletId);
        const txCurr = normalizeCurrency(tx.currency || (srcW && srcW.currency));
        if (srcW && normalizeCurrency(srcW.currency) === txCurr && map[srcW.id] !== undefined) {
          map[srcW.id] += sign * amt;
        } else {
          const targetW = findWalletForCurrency(wallets, txCurr, tx.walletId);
          if (targetW && map[targetW.id] !== undefined) {
            map[targetW.id] += sign * amt;
          }
        }
      } else if (tx.type === 'transfer') {
        if (map[tx.walletId] !== undefined) {
          const srcW = wallets.find((item) => item.id === tx.walletId);
          const outAmt = convertExact(amt, tx.currency, srcW.currency, state.settings.exchangeRate);
          map[tx.walletId] -= outAmt;
        }
        if (tx.toWalletId && map[tx.toWalletId] !== undefined) {
          const dstW = wallets.find((item) => item.id === tx.toWalletId);
          const rawToAmt = tx.toAmount !== undefined ? Number(tx.toAmount) : convertExact(amt, tx.currency, dstW.currency, state.settings.exchangeRate);
          const toCurr = tx.toCurrency || dstW.currency;
          const inAmt = convertExact(rawToAmt, toCurr, dstW.currency, state.settings.exchangeRate);
          map[tx.toWalletId] += inAmt;
        }
      }
    }

    return wallets.map((w) => {
      const bal = roundCurrency(map[w.id], w.currency);
      const disp = normalizeCurrency(state.settings.displayCurrency);
      return {
        wallet: w,
        balance: bal,
        convertedBalance: convertExact(bal, w.currency, disp, state.settings.exchangeRate)
      };
    });
  }

  function getTotalNetBalance(state, targetCurrency) {
    const curr = normalizeCurrency(targetCurrency || state.settings.displayCurrency);
    const balances = getWalletBalances(state);
    let total = 0;
    for (const entry of balances) {
      total += convertExact(entry.balance, entry.wallet.currency, curr, state.settings.exchangeRate);
    }
    return roundCurrency(total, curr);
  }

  function getSeparateNetBalances(state) {
    const balances = getWalletBalances(state);
    let usd = 0;
    let khr = 0;
    for (const entry of balances) {
      if (entry.wallet.currency === 'KHR') khr += entry.balance;
      else usd += entry.balance;
    }
    return {
      USD: roundCurrency(usd, 'USD'),
      KHR: roundCurrency(khr, 'KHR')
    };
  }

  function createEmptyCurrencyBucket(totalDays) {
    return {
      income: 0,
      expense: 0,
      categoryTotals: { income: {}, expense: {} },
      dailyTotals: Array.from({ length: totalDays }, (_, idx) => ({
        day: idx + 1,
        income: 0,
        expense: 0
      }))
    };
  }

  function finalizeCurrencyBucket(bucket, curr) {
    const rIncome = roundCurrency(bucket.income, curr);
    const rExpense = roundCurrency(bucket.expense, curr);
    const net = roundCurrency(bucket.income - bucket.expense, curr);
    const savingsRate = bucket.income > 0 ? Math.round(((bucket.income - bucket.expense) / bucket.income) * 1000) / 10 : 0;
    return {
      currency: curr,
      income: rIncome,
      expense: rExpense,
      net,
      savingsRate,
      categoryTotals: {
        income: roundCategoryMap(bucket.categoryTotals.income, curr),
        expense: roundCategoryMap(bucket.categoryTotals.expense, curr)
      },
      dailyTotals: bucket.dailyTotals.map((d) => ({
        day: d.day,
        income: roundCurrency(d.income, curr),
        expense: roundCurrency(d.expense, curr)
      }))
    };
  }

  function getMonthlySummary(state, year, month, targetCurrency) {
    const curr = normalizeCurrency(targetCurrency || state.settings.displayCurrency);
    const rate = sanitizeExchangeRate(state.settings.exchangeRate);
    const totalDays = daysInMonth(year, month);

    let income = 0;
    let expense = 0;
    let txCount = 0;
    const categoryTotals = { income: {}, expense: {} };
    const dailyTotals = Array.from({ length: totalDays }, (_, idx) => ({
      day: idx + 1,
      income: 0,
      expense: 0
    }));
    const nativeBuckets = {
      USD: createEmptyCurrencyBucket(totalDays),
      KHR: createEmptyCurrencyBucket(totalDays)
    };

    for (const tx of (state.transactions || [])) {
      const parts = parseDateParts(tx.date);
      if (!parts || parts.year !== year || parts.month !== month) continue;
      if (tx.type !== 'income' && tx.type !== 'expense') continue;

      const txCurr = normalizeCurrency(tx.currency);
      const rawAmt = Number(tx.amount) || 0;
      const converted = convertExact(rawAmt, txCurr, curr, rate);
      const bucket = nativeBuckets[txCurr];
      txCount += 1;

      if (tx.type === 'income') {
        income += converted;
        categoryTotals.income[tx.categoryId] = (categoryTotals.income[tx.categoryId] || 0) + converted;
        if (dailyTotals[parts.day - 1]) dailyTotals[parts.day - 1].income += converted;

        bucket.income += rawAmt;
        bucket.categoryTotals.income[tx.categoryId] = (bucket.categoryTotals.income[tx.categoryId] || 0) + rawAmt;
        if (bucket.dailyTotals[parts.day - 1]) bucket.dailyTotals[parts.day - 1].income += rawAmt;
      } else {
        expense += converted;
        categoryTotals.expense[tx.categoryId] = (categoryTotals.expense[tx.categoryId] || 0) + converted;
        if (dailyTotals[parts.day - 1]) dailyTotals[parts.day - 1].expense += converted;

        bucket.expense += rawAmt;
        bucket.categoryTotals.expense[tx.categoryId] = (bucket.categoryTotals.expense[tx.categoryId] || 0) + rawAmt;
        if (bucket.dailyTotals[parts.day - 1]) bucket.dailyTotals[parts.day - 1].expense += rawAmt;
      }
    }

    const rIncome = roundCurrency(income, curr);
    const rExpense = roundCurrency(expense, curr);
    const net = roundCurrency(income - expense, curr);
    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0;

    return {
      year,
      month,
      currency: curr,
      income: rIncome,
      expense: rExpense,
      net,
      savingsRate,
      txCount,
      categoryTotals: {
        income: roundCategoryMap(categoryTotals.income, curr),
        expense: roundCategoryMap(categoryTotals.expense, curr)
      },
      dailyTotals: dailyTotals.map((d) => ({
        day: d.day,
        income: roundCurrency(d.income, curr),
        expense: roundCurrency(d.expense, curr)
      })),
      byCurrency: {
        USD: finalizeCurrencyBucket(nativeBuckets.USD, 'USD'),
        KHR: finalizeCurrencyBucket(nativeBuckets.KHR, 'KHR')
      }
    };
  }

  function roundCategoryMap(map, currency) {
    const out = {};
    for (const key of Object.keys(map)) {
      out[key] = roundCurrency(map[key], currency);
    }
    return out;
  }

  function getYearlySummary(state, year, targetCurrency) {
    const curr = normalizeCurrency(targetCurrency || state.settings.displayCurrency);
    const months = [];
    let totalIncome = 0;
    let totalExpense = 0;
    let totalTx = 0;
    const categoryTotals = { income: {}, expense: {} };
    const dual = {
      USD: { income: 0, expense: 0, categoryTotals: { income: {}, expense: {} }, activeMonths: 0 },
      KHR: { income: 0, expense: 0, categoryTotals: { income: {}, expense: {} }, activeMonths: 0 }
    };

    let bestMonth = null;
    let highestSpendMonth = null;
    let activeMonthsCount = 0;

    for (let m = 1; m <= 12; m++) {
      const mSum = getMonthlySummary(state, year, m, curr);
      months.push(mSum);
      totalIncome += mSum.income;
      totalExpense += mSum.expense;
      totalTx += mSum.txCount;

      if (mSum.txCount > 0) {
        activeMonthsCount += 1;
        if (!bestMonth || mSum.net > bestMonth.net) bestMonth = mSum;
        if (!highestSpendMonth || mSum.expense > highestSpendMonth.expense) highestSpendMonth = mSum;
      }

      for (const catId of Object.keys(mSum.categoryTotals.income)) {
        categoryTotals.income[catId] = (categoryTotals.income[catId] || 0) + mSum.categoryTotals.income[catId];
      }
      for (const catId of Object.keys(mSum.categoryTotals.expense)) {
        categoryTotals.expense[catId] = (categoryTotals.expense[catId] || 0) + mSum.categoryTotals.expense[catId];
      }

      for (const cCode of ['USD', 'KHR']) {
        const mb = mSum.byCurrency[cCode];
        dual[cCode].income += mb.income;
        dual[cCode].expense += mb.expense;
        if (mb.income > 0 || mb.expense > 0) dual[cCode].activeMonths += 1;
        for (const catId of Object.keys(mb.categoryTotals.income)) {
          dual[cCode].categoryTotals.income[catId] = (dual[cCode].categoryTotals.income[catId] || 0) + mb.categoryTotals.income[catId];
        }
        for (const catId of Object.keys(mb.categoryTotals.expense)) {
          dual[cCode].categoryTotals.expense[catId] = (dual[cCode].categoryTotals.expense[catId] || 0) + mb.categoryTotals.expense[catId];
        }
      }
    }

    const rIncome = roundCurrency(totalIncome, curr);
    const rExpense = roundCurrency(totalExpense, curr);
    const net = roundCurrency(totalIncome - totalExpense, curr);
    const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10 : 0;
    const divisor = activeMonthsCount || 12;

    const finalizeYearCurr = (cCode) => {
      const b = dual[cCode];
      const inc = roundCurrency(b.income, cCode);
      const exp = roundCurrency(b.expense, cCode);
      const cNet = roundCurrency(b.income - b.expense, cCode);
      const ratePct = b.income > 0 ? Math.round(((b.income - b.expense) / b.income) * 1000) / 10 : 0;
      const div = b.activeMonths || 12;
      return {
        currency: cCode,
        income: inc,
        expense: exp,
        net: cNet,
        savingsRate: ratePct,
        avgMonthlyIncome: roundCurrency(b.income / div, cCode),
        avgMonthlyExpense: roundCurrency(b.expense / div, cCode),
        categoryTotals: {
          income: roundCategoryMap(b.categoryTotals.income, cCode),
          expense: roundCategoryMap(b.categoryTotals.expense, cCode)
        }
      };
    };

    return {
      year,
      currency: curr,
      income: rIncome,
      expense: rExpense,
      net,
      savingsRate,
      txCount: totalTx,
      activeMonthsCount,
      avgMonthlyIncome: roundCurrency(totalIncome / divisor, curr),
      avgMonthlyExpense: roundCurrency(totalExpense / divisor, curr),
      bestMonth,
      highestSpendMonth,
      months,
      categoryTotals: {
        income: roundCategoryMap(categoryTotals.income, curr),
        expense: roundCategoryMap(categoryTotals.expense, curr)
      },
      byCurrency: {
        USD: finalizeYearCurr('USD'),
        KHR: finalizeYearCurr('KHR')
      }
    };
  }

  function budgetStatusFromPercent(limit, percent) {
    if (!(limit > 0)) return 'unset';
    if (percent >= 100) return 'over';
    if (percent >= 75) return 'warning';
    return 'safe';
  }

  function buildBudgetProgress(actualSummary, budgetSpec, categories, displayCurrency, exchangeRate, sourceMeta) {
    const curr = normalizeCurrency(displayCurrency);
    const rate = sanitizeExchangeRate(exchangeRate);
    const spec = budgetSpec || {};

    let overallLimit = 0;
    if (spec.overallLimit && Number(spec.overallLimit.amount) > 0) {
      overallLimit = convertExact(spec.overallLimit.amount, spec.overallLimit.currency, curr, rate);
    }

    let incomeGoal = 0;
    if (spec.incomeGoal && Number(spec.incomeGoal.amount) > 0) {
      incomeGoal = convertExact(spec.incomeGoal.amount, spec.incomeGoal.currency, curr, rate);
    }

    const catBudgets = spec.categories || {};
    const expenseCatIds = new Set([
      ...Object.keys(catBudgets),
      ...Object.keys(actualSummary.categoryTotals.expense)
    ]);

    const categoryItems = [];
    let categoryLimitsSum = 0;

    for (const catId of expenseCatIds) {
      const catDef = (categories || []).find((c) => c.id === catId);
      const limitObj = catBudgets[catId];
      const limitVal = limitObj && Number(limitObj.amount) > 0
        ? convertExact(limitObj.amount, limitObj.currency, curr, rate)
        : 0;
      const spentVal = actualSummary.categoryTotals.expense[catId] || 0;
      if (limitVal === 0 && spentVal === 0) continue;

      categoryLimitsSum += limitVal;
      const pct = limitVal > 0 ? Math.round((spentVal / limitVal) * 1000) / 10 : 0;
      categoryItems.push({
        categoryId: catId,
        category: catDef || { id: catId, icon: '🧾', color: '#64748b', nameKm: catId, nameEn: catId },
        limit: roundCurrency(limitVal, curr),
        spent: roundCurrency(spentVal, curr),
        remaining: roundCurrency(limitVal - spentVal, curr),
        percent: pct,
        status: budgetStatusFromPercent(limitVal, pct)
      });
    }

    // If overallLimit isn't explicitly set, fall back to sum of category budgets when present
    const effectiveOverallLimit = overallLimit > 0 ? overallLimit : categoryLimitsSum;
    const overallSpent = actualSummary.expense;
    const overallPct = effectiveOverallLimit > 0 ? Math.round((overallSpent / effectiveOverallLimit) * 1000) / 10 : 0;
    const incomePct = incomeGoal > 0 ? Math.round((actualSummary.income / incomeGoal) * 1000) / 10 : 0;

    categoryItems.sort((a, b) => {
      if ((a.limit > 0) !== (b.limit > 0)) return a.limit > 0 ? -1 : 1;
      return b.percent - a.percent || b.spent - a.spent;
    });

    return {
      currency: curr,
      source: sourceMeta || 'explicit',
      overallLimit: roundCurrency(effectiveOverallLimit, curr),
      explicitOverallLimit: roundCurrency(overallLimit, curr),
      spent: roundCurrency(overallSpent, curr),
      remaining: roundCurrency(effectiveOverallLimit - overallSpent, curr),
      percent: overallPct,
      status: budgetStatusFromPercent(effectiveOverallLimit, overallPct),
      incomeGoal: roundCurrency(incomeGoal, curr),
      actualIncome: roundCurrency(actualSummary.income, curr),
      incomePercent: incomePct,
      categories: categoryItems
    };
  }

  function getMonthlyBudgetProgress(state, year, month, targetCurrency) {
    const curr = normalizeCurrency(targetCurrency || state.settings.displayCurrency);
    const mKey = makeMonthKey(year, month);
    const summary = getMonthlySummary(state, year, month, curr);
    const budgetSpec = (state.budgets && state.budgets.monthly && state.budgets.monthly[mKey]) || {};
    return buildBudgetProgress(summary, budgetSpec, state.categories, curr, state.settings.exchangeRate, 'explicit');
  }

  function getYearlyBudgetProgress(state, year, targetCurrency) {
    const curr = normalizeCurrency(targetCurrency || state.settings.displayCurrency);
    const rate = sanitizeExchangeRate(state.settings.exchangeRate);
    const yKey = String(year);
    const summary = getYearlySummary(state, year, curr);
    const explicitYearly = (state.budgets && state.budgets.yearly && state.budgets.yearly[yKey]) || null;

    const hasExplicitValues = explicitYearly && (
      (explicitYearly.overallLimit && Number(explicitYearly.overallLimit.amount) > 0) ||
      (explicitYearly.incomeGoal && Number(explicitYearly.incomeGoal.amount) > 0) ||
      (explicitYearly.categories && Object.keys(explicitYearly.categories).length > 0)
    );

    if (hasExplicitValues) {
      return buildBudgetProgress(summary, explicitYearly, state.categories, curr, rate, 'explicit');
    }

    // Aggregate across all 12 monthly budgets of that year if no explicit yearly budget exists
    const aggregated = {
      overallLimit: { amount: 0, currency: curr },
      incomeGoal: { amount: 0, currency: curr },
      categories: {}
    };
    const monthlyMap = (state.budgets && state.budgets.monthly) || {};
    let hasDerived = false;

    for (let m = 1; m <= 12; m++) {
      const mSpec = monthlyMap[makeMonthKey(year, m)];
      if (!mSpec) continue;
      hasDerived = true;
      let mCatSum = 0;
      if (mSpec.categories) {
        for (const catId of Object.keys(mSpec.categories)) {
          const item = mSpec.categories[catId];
          if (!item || !(Number(item.amount) > 0)) continue;
          const conv = convertExact(item.amount, item.currency, curr, rate);
          mCatSum += conv;
          if (!aggregated.categories[catId]) {
            aggregated.categories[catId] = { amount: 0, currency: curr };
          }
          aggregated.categories[catId].amount += conv;
        }
      }
      if (mSpec.overallLimit && Number(mSpec.overallLimit.amount) > 0) {
        aggregated.overallLimit.amount += convertExact(mSpec.overallLimit.amount, mSpec.overallLimit.currency, curr, rate);
      } else {
        aggregated.overallLimit.amount += mCatSum;
      }
      if (mSpec.incomeGoal && Number(mSpec.incomeGoal.amount) > 0) {
        aggregated.incomeGoal.amount += convertExact(mSpec.incomeGoal.amount, mSpec.incomeGoal.currency, curr, rate);
      }
    }

    return buildBudgetProgress(
      summary,
      aggregated,
      state.categories,
      curr,
      rate,
      hasDerived ? 'derived' : 'unset'
    );
  }

  function extractNativeSpecForCurrency(rawSpec, cCode) {
    const spec = rawSpec || {};
    let overallLimit = 0;
    if (cCode === 'USD' && Number(spec.overallLimitUSD) > 0) overallLimit = Number(spec.overallLimitUSD);
    else if (cCode === 'KHR' && Number(spec.overallLimitKHR) > 0) overallLimit = Number(spec.overallLimitKHR);
    else if (spec.overallLimit && normalizeCurrency(spec.overallLimit.currency) === cCode && Number(spec.overallLimit.amount) > 0) {
      overallLimit = Number(spec.overallLimit.amount);
    }

    let incomeGoal = 0;
    if (cCode === 'USD' && Number(spec.incomeGoalUSD) > 0) incomeGoal = Number(spec.incomeGoalUSD);
    else if (cCode === 'KHR' && Number(spec.incomeGoalKHR) > 0) incomeGoal = Number(spec.incomeGoalKHR);
    else if (spec.incomeGoal && normalizeCurrency(spec.incomeGoal.currency) === cCode && Number(spec.incomeGoal.amount) > 0) {
      incomeGoal = Number(spec.incomeGoal.amount);
    }

    const categories = {};
    const catMap = spec.categories || {};
    for (const rawKey of Object.keys(catMap)) {
      const item = catMap[rawKey];
      if (!item || !(Number(item.amount) > 0)) continue;
      if (rawKey.includes('::')) {
        const [catId, keyCurr] = rawKey.split('::');
        if (normalizeCurrency(keyCurr) === cCode) {
          categories[catId] = { amount: Number(item.amount), currency: cCode };
        }
      } else if (normalizeCurrency(item.currency) === cCode) {
        categories[rawKey] = { amount: Number(item.amount), currency: cCode };
      }
    }

    return {
      overallLimit: overallLimit > 0 ? { amount: overallLimit, currency: cCode } : null,
      incomeGoal: incomeGoal > 0 ? { amount: incomeGoal, currency: cCode } : null,
      categories
    };
  }

  function getDualBudgetProgress(state, year, month, isYearly) {
    const summary = isYearly
      ? getYearlySummary(state, year, 'USD')
      : getMonthlySummary(state, year, month, 'USD');

    const result = {};
    for (const cCode of ['USD', 'KHR']) {
      let specForCurr = null;
      let sourceMeta = 'explicit';

      if (isYearly) {
        const ySpec = (state.budgets && state.budgets.yearly && state.budgets.yearly[String(year)]) || null;
        const explicitCurr = extractNativeSpecForCurrency(ySpec, cCode);
        const hasExplicit = Boolean(explicitCurr.overallLimit || explicitCurr.incomeGoal || Object.keys(explicitCurr.categories).length > 0);
        if (hasExplicit) {
          specForCurr = explicitCurr;
        } else {
          // Derive strictly from monthly budgets in this same currency
          const agg = { overallLimit: null, incomeGoal: null, categories: {} };
          let sumOverall = 0;
          let sumIncome = 0;
          let hasAny = false;
          const monthlyMap = (state.budgets && state.budgets.monthly) || {};
          for (let m = 1; m <= 12; m++) {
            const mRaw = monthlyMap[makeMonthKey(year, m)];
            if (!mRaw) continue;
            const mSpec = extractNativeSpecForCurrency(mRaw, cCode);
            let mCatSum = 0;
            for (const cid of Object.keys(mSpec.categories)) {
              hasAny = true;
              const v = mSpec.categories[cid].amount;
              mCatSum += v;
              if (!agg.categories[cid]) agg.categories[cid] = { amount: 0, currency: cCode };
              agg.categories[cid].amount += v;
            }
            if (mSpec.overallLimit) {
              hasAny = true;
              sumOverall += mSpec.overallLimit.amount;
            } else if (mCatSum > 0) {
              sumOverall += mCatSum;
            }
            if (mSpec.incomeGoal) {
              hasAny = true;
              sumIncome += mSpec.incomeGoal.amount;
            }
          }
          if (sumOverall > 0) agg.overallLimit = { amount: sumOverall, currency: cCode };
          if (sumIncome > 0) agg.incomeGoal = { amount: sumIncome, currency: cCode };
          specForCurr = agg;
          sourceMeta = hasAny ? 'derived' : 'unset';
        }
      } else {
        const mSpec = (state.budgets && state.budgets.monthly && state.budgets.monthly[makeMonthKey(year, month)]) || {};
        specForCurr = extractNativeSpecForCurrency(mSpec, cCode);
      }

      result[cCode] = buildBudgetProgress(
        summary.byCurrency[cCode],
        specForCurr,
        state.categories,
        cCode,
        state.settings.exchangeRate,
        sourceMeta
      );
    }

    return result;
  }

  function getPendingRecurringForMonth(state, year, month) {
    const mKey = makeMonthKey(year, month);
    const yKey = String(year);
    const pending = [];

    for (const rec of (state.recurring || [])) {
      if (!rec.active) continue;
      if (rec.frequency === 'yearly') {
        if (Number(rec.monthOfYear) !== month) continue;
        if (rec.lastAppliedPeriod === yKey) continue;
      } else {
        if (rec.lastAppliedPeriod === mKey) continue;
      }
      pending.push(rec);
    }
    return pending;
  }

  function applyRecurringToMonth(state, year, month, onlyIds) {
    const mKey = makeMonthKey(year, month);
    const yKey = String(year);
    const pending = getPendingRecurringForMonth(state, year, month);
    const filterSet = Array.isArray(onlyIds) ? new Set(onlyIds) : null;
    let appliedCount = 0;

    for (const rec of pending) {
      if (filterSet && !filterSet.has(rec.id)) continue;
      state.transactions.push({
        id: uid('tx'),
        type: rec.type === 'income' ? 'income' : 'expense',
        amount: Number(rec.amount),
        currency: normalizeCurrency(rec.currency),
        walletId: rec.walletId,
        categoryId: rec.categoryId,
        date: makeDateString(year, month, rec.dayOfMonth || 1),
        note: rec.title || '',
        recurringId: rec.id
      });
      rec.lastAppliedPeriod = rec.frequency === 'yearly' ? yKey : mKey;
      appliedCount += 1;
    }

    return appliedCount;
  }

  function getRecurringProjections(state, targetCurrency) {
    const curr = normalizeCurrency(targetCurrency || state.settings.displayCurrency);
    const rate = sanitizeExchangeRate(state.settings.exchangeRate);
    let monthlyIncome = 0;
    let monthlyExpense = 0;
    let yearlyIncome = 0;
    let yearlyExpense = 0;

    for (const rec of (state.recurring || [])) {
      if (!rec.active) continue;
      const conv = convertExact(rec.amount, rec.currency, curr, rate);
      if (rec.frequency === 'yearly') {
        if (rec.type === 'income') yearlyIncome += conv;
        else yearlyExpense += conv;
      } else {
        if (rec.type === 'income') {
          monthlyIncome += conv;
          yearlyIncome += conv * 12;
        } else {
          monthlyExpense += conv;
          yearlyExpense += conv * 12;
        }
      }
    }

    return {
      currency: curr,
      monthlyIncome: roundCurrency(monthlyIncome, curr),
      monthlyExpense: roundCurrency(monthlyExpense, curr),
      yearlyIncome: roundCurrency(yearlyIncome, curr),
      yearlyExpense: roundCurrency(yearlyExpense, curr)
    };
  }

  function getRecurringProjectionsDual(state) {
    const out = {
      USD: { monthlyIncome: 0, monthlyExpense: 0, yearlyIncome: 0, yearlyExpense: 0 },
      KHR: { monthlyIncome: 0, monthlyExpense: 0, yearlyIncome: 0, yearlyExpense: 0 }
    };
    for (const rec of (state.recurring || [])) {
      if (!rec.active) continue;
      const cCode = normalizeCurrency(rec.currency);
      const amt = Number(rec.amount) || 0;
      const target = out[cCode];
      if (rec.frequency === 'yearly') {
        if (rec.type === 'income') target.yearlyIncome += amt;
        else target.yearlyExpense += amt;
      } else {
        if (rec.type === 'income') {
          target.monthlyIncome += amt;
          target.yearlyIncome += amt * 12;
        } else {
          target.monthlyExpense += amt;
          target.yearlyExpense += amt * 12;
        }
      }
    }
    return {
      USD: {
        monthlyIncome: roundCurrency(out.USD.monthlyIncome, 'USD'),
        monthlyExpense: roundCurrency(out.USD.monthlyExpense, 'USD'),
        yearlyIncome: roundCurrency(out.USD.yearlyIncome, 'USD'),
        yearlyExpense: roundCurrency(out.USD.yearlyExpense, 'USD')
      },
      KHR: {
        monthlyIncome: roundCurrency(out.KHR.monthlyIncome, 'KHR'),
        monthlyExpense: roundCurrency(out.KHR.monthlyExpense, 'KHR'),
        yearlyIncome: roundCurrency(out.KHR.yearlyIncome, 'KHR'),
        yearlyExpense: roundCurrency(out.KHR.yearlyExpense, 'KHR')
      }
    };
  }

  function copyPreviousMonthBudget(state, year, month) {
    let prevYear = year;
    let prevMonth = month - 1;
    if (prevMonth < 1) {
      prevMonth = 12;
      prevYear -= 1;
    }
    const prevKey = makeMonthKey(prevYear, prevMonth);
    const curKey = makeMonthKey(year, month);
    const prevSpec = state.budgets && state.budgets.monthly && state.budgets.monthly[prevKey];
    if (!prevSpec) return false;

    if (!state.budgets) state.budgets = { monthly: {}, yearly: {} };
    if (!state.budgets.monthly) state.budgets.monthly = {};
    state.budgets.monthly[curKey] = JSON.parse(JSON.stringify(prevSpec));
    return true;
  }

  function applyMonthlyBudgetToAllMonths(state, year, sourceMonth) {
    const srcKey = makeMonthKey(year, sourceMonth);
    const srcSpec = state.budgets && state.budgets.monthly && state.budgets.monthly[srcKey];
    if (!srcSpec) return false;
    for (let m = 1; m <= 12; m++) {
      state.budgets.monthly[makeMonthKey(year, m)] = JSON.parse(JSON.stringify(srcSpec));
    }
    return true;
  }

  function filterTransactions(state, filters) {
    const f = filters || {};
    const search = (f.search || '').trim().toLowerCase();
    const list = (state.transactions || []).filter((tx) => {
      const parts = parseDateParts(tx.date);
      if (!parts) return false;
      if (f.year && parts.year !== Number(f.year)) return false;
      if (f.month && parts.month !== Number(f.month)) return false;
      if (f.type && f.type !== 'all' && tx.type !== f.type) return false;
      if (f.currency && f.currency !== 'all' && normalizeCurrency(tx.currency) !== f.currency) return false;
      if (f.walletId && f.walletId !== 'all') {
        if (tx.walletId !== f.walletId && tx.toWalletId !== f.walletId) return false;
      }
      if (f.categoryId && f.categoryId !== 'all' && tx.categoryId !== f.categoryId) return false;
      if (search) {
        const cat = (state.categories || []).find((c) => c.id === tx.categoryId);
        const wallet = (state.wallets || []).find((w) => w.id === tx.walletId);
        const hay = [
          tx.note || '',
          cat ? `${cat.nameKm} ${cat.nameEn}` : '',
          wallet ? `${wallet.name} ${wallet.nameEn || ''}` : ''
        ].join(' ').toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    return list;
  }

  function csvEscape(val) {
    const str = String(val === undefined || val === null ? '' : val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportTransactionsCSV(state, filters) {
    const rate = sanitizeExchangeRate(state.settings.exchangeRate);
    const txs = filterTransactions(state, filters);
    const headers = [
      'Date',
      'Type',
      'Category (KM)',
      'Category (EN)',
      'Wallet',
      'Amount',
      'Currency',
      'Equivalent USD',
      'Equivalent KHR',
      'Note'
    ];
    const rows = [headers.map(csvEscape).join(',')];

    for (const tx of txs) {
      const cat = (state.categories || []).find((c) => c.id === tx.categoryId);
      const wal = (state.wallets || []).find((w) => w.id === tx.walletId);
      const usdVal = roundCurrency(convertExact(tx.amount, tx.currency, 'USD', rate), 'USD');
      const khrVal = roundCurrency(convertExact(tx.amount, tx.currency, 'KHR', rate), 'KHR');
      rows.push([
        tx.date,
        tx.type,
        cat ? cat.nameKm : (tx.type === 'transfer' ? 'ផ្ទេរប្រាក់' : ''),
        cat ? cat.nameEn : (tx.type === 'transfer' ? 'Transfer' : ''),
        wal ? wal.name : '',
        tx.amount,
        tx.currency,
        usdVal.toFixed(2),
        khrVal,
        tx.note || ''
      ].map(csvEscape).join(','));
    }

    return '\uFEFF' + rows.join('\r\n');
  }

  function exportBackupJSON(state) {
    return JSON.stringify(state, null, 2);
  }

  function parseAndValidateBackup(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid backup object');
    }
    if (!Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
      throw new Error('Missing wallets or transactions arrays');
    }

    const clean = createEmptyState(parsed.settings || {});
    if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
      clean.categories = parsed.categories.map((c) => ({
        id: String(c.id || uid('cat')),
        type: c.type === 'income' ? 'income' : 'expense',
        icon: String(c.icon || '🧾'),
        color: String(c.color || '#64748b'),
        nameKm: String(c.nameKm || c.nameEn || 'Category'),
        nameEn: String(c.nameEn || c.nameKm || 'Category')
      }));
    }

    clean.wallets = parsed.wallets.map((w) => ({
      id: String(w.id || uid('wal')),
      name: String(w.name || w.nameEn || 'Wallet'),
      nameEn: String(w.nameEn || w.name || 'Wallet'),
      type: String(w.type || 'cash'),
      currency: normalizeCurrency(w.currency),
      initialBalance: Number.isFinite(Number(w.initialBalance)) ? Number(w.initialBalance) : 0,
      icon: String(w.icon || '💵'),
      color: String(w.color || '#10b981')
    }));
    if (clean.wallets.length === 0) {
      clean.wallets = DEFAULT_WALLETS.map((w) => Object.assign({}, w));
    }

    clean.transactions = parsed.transactions
      .filter((tx) => tx && parseDateParts(tx.date) && Number.isFinite(Number(tx.amount)) && Number(tx.amount) > 0)
      .map((tx) => ({
        id: String(tx.id || uid('tx')),
        type: tx.type === 'income' || tx.type === 'transfer' ? tx.type : 'expense',
        amount: Number(tx.amount),
        currency: normalizeCurrency(tx.currency),
        walletId: String(tx.walletId || (clean.wallets[0] && clean.wallets[0].id) || ''),
        toWalletId: tx.toWalletId ? String(tx.toWalletId) : undefined,
        toAmount: tx.toAmount !== undefined && Number.isFinite(Number(tx.toAmount)) ? Number(tx.toAmount) : undefined,
        toCurrency: tx.toCurrency ? normalizeCurrency(tx.toCurrency) : undefined,
        categoryId: String(tx.categoryId || ''),
        date: tx.date,
        note: String(tx.note || ''),
        recurringId: tx.recurringId ? String(tx.recurringId) : undefined
      }));

    if (parsed.budgets && typeof parsed.budgets === 'object') {
      clean.budgets = {
        monthly: parsed.budgets.monthly && typeof parsed.budgets.monthly === 'object' ? parsed.budgets.monthly : {},
        yearly: parsed.budgets.yearly && typeof parsed.budgets.yearly === 'object' ? parsed.budgets.yearly : {}
      };
    }

    if (Array.isArray(parsed.recurring)) {
      clean.recurring = parsed.recurring
        .filter((r) => r && Number.isFinite(Number(r.amount)) && Number(r.amount) > 0)
        .map((r) => ({
          id: String(r.id || uid('rec')),
          title: String(r.title || ''),
          type: r.type === 'income' ? 'income' : 'expense',
          amount: Number(r.amount),
          currency: normalizeCurrency(r.currency),
          walletId: String(r.walletId || ''),
          categoryId: String(r.categoryId || ''),
          frequency: r.frequency === 'yearly' ? 'yearly' : 'monthly',
          dayOfMonth: Math.max(1, Math.min(31, Number(r.dayOfMonth) || 1)),
          monthOfYear: r.monthOfYear ? Math.max(1, Math.min(12, Number(r.monthOfYear))) : 1,
          active: r.active !== false,
          lastAppliedPeriod: String(r.lastAppliedPeriod || '')
        }));
    }

    return clean;
  }

  const WalletEngine = {
    SCHEMA_VERSION,
    DEFAULT_EXCHANGE_RATE,
    DEFAULT_CATEGORIES,
    DEFAULT_WALLETS,
    uid,
    sanitizeExchangeRate,
    normalizeCurrency,
    roundCurrency,
    convertExact,
    convertAmount,
    formatMoney,
    parseDateParts,
    daysInMonth,
    pad2,
    makeMonthKey,
    makeDateString,
    createEmptyState,
    createDemoState,
    findWalletForCurrency,
    ensureDualCurrencyAccounts,
    getWalletBalances,
    getTotalNetBalance,
    getSeparateNetBalances,
    getMonthlySummary,
    getYearlySummary,
    getMonthlyBudgetProgress,
    getYearlyBudgetProgress,
    getDualBudgetProgress,
    getPendingRecurringForMonth,
    applyRecurringToMonth,
    getRecurringProjections,
    getRecurringProjectionsDual,
    copyPreviousMonthBudget,
    applyMonthlyBudgetToAllMonths,
    filterTransactions,
    exportTransactionsCSV,
    exportBackupJSON,
    parseAndValidateBackup
  };

  globalScope.WalletEngine = WalletEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WalletEngine;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
