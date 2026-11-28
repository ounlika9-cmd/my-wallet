(function () {
  'use strict';

  const E = window.WalletEngine;
  const I = window.WalletI18n;
  const C = window.WalletCharts;

  const STORAGE_KEY = 'my_wallet_app_state_v2';
  let deferredInstallPrompt = null;

  const now = new Date();
  const ui = {
    activeTab: 'home',
    selectedYear: now.getFullYear(),
    selectedMonth: now.getMonth() + 1,
    budgetMode: 'monthly',
    reportMode: 'monthly',
    reportCatType: 'expense',
    historyPeriod: 'month',
    historyType: 'all',
    historyWalletId: 'all',
    historyCategoryId: 'all',
    historySearch: ''
  };

  let state = loadState();
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return E.parseAndValidateBackup(raw);
      }
    } catch (err) {
      console.warn('Could not load saved state, initializing empty state:', err);
    }
    const fresh = E.createEmptyState({
      language: 'km',
      displayCurrency: 'USD',
      exchangeRate: E.DEFAULT_EXCHANGE_RATE,
      theme: 'light'
    });
    try {
      localStorage.removeItem('my_wallet_app_state_v1');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch (_) {
      // Ignore storage quota errors
    }
    return fresh;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Failed to save state:', err);
    }
  }

  function lang() {
    return state.settings.language === 'en' ? 'en' : 'km';
  }

  function t(key) {
    return I.t(lang(), key);
  }

  function dispCurr() {
    return E.normalizeCurrency(state.settings.displayCurrency);
  }

  function altCurr() {
    return dispCurr() === 'USD' ? 'KHR' : 'USD';
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(amount, currency, opts) {
    return E.formatMoney(amount, currency || dispCurr(), opts);
  }

  function fmtConv(amount, fromCurr, toCurr) {
    const conv = E.convertAmount(amount, fromCurr, toCurr, state.settings.exchangeRate);
    return fmt(conv, toCurr);
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 2400);
  }

  function applyThemeAndLangAttributes() {
    document.documentElement.setAttribute('data-theme', state.settings.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.setAttribute('lang', lang());
  }

  function shiftMonth(delta) {
    let m = ui.selectedMonth + delta;
    let y = ui.selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    ui.selectedMonth = m;
    ui.selectedYear = y;
    render();
  }

  function shiftYear(delta) {
    ui.selectedYear += delta;
    render();
  }

  function updateChrome() {
    applyThemeAndLangAttributes();
    document.getElementById('header-title').textContent = t('appName');
    document.getElementById('header-subtitle').textContent = t('appSubtitle');
    document.getElementById('btn-toggle-currency').textContent = dispCurr() === 'USD' ? 'USD $' : 'KHR ៛';
    document.getElementById('btn-toggle-lang').textContent = lang() === 'km' ? 'ខ្មែរ' : 'EN';
    document.getElementById('lbl-install-short').textContent = t('installBtn');

    document.querySelectorAll('.nav-item').forEach((btn) => {
      const tab = btn.getAttribute('data-tab');
      btn.classList.toggle('active', tab === ui.activeTab);
      const labelEl = btn.querySelector('[data-i18n]');
      if (labelEl) labelEl.textContent = t(labelEl.getAttribute('data-i18n'));
    });
  }

  function renderPeriodBar(mode) {
    const label = mode === 'year'
      ? `${ui.selectedYear}`
      : I.getMonthLabel(lang(), ui.selectedMonth, ui.selectedYear);
    return `
      <div class="period-bar">
        <button class="period-nav-btn" data-action="${mode === 'year' ? 'prev-year' : 'prev-month'}" type="button" aria-label="Previous">‹</button>
        <div class="period-label">${escapeHtml(label)}</div>
        <button class="period-nav-btn" data-action="${mode === 'year' ? 'next-year' : 'next-month'}" type="button" aria-label="Next">›</button>
      </div>
    `;
  }

  function renderProgressBlock(labelLeft, spent, limit, percent, status, currency) {
    const hasLimit = limit > 0;
    const fillClass = status === 'over' ? 'fill-over' : (status === 'warning' ? 'fill-warning' : 'fill-safe');
    const badgeClass = status === 'over' ? 'badge-over' : (status === 'warning' ? 'badge-warning' : (hasLimit ? 'badge-safe' : 'badge-neutral'));
    const widthPct = hasLimit ? Math.min(100, Math.max(0, percent)) : 0;
    const statusText = hasLimit ? `${percent.toFixed(0)}% • ${t(status)}` : t('unset');

    return `
      <div class="progress-wrap">
        <div class="progress-meta">
          <span>${escapeHtml(labelLeft)}</span>
          <span class="badge ${badgeClass}">${escapeHtml(statusText)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${fillClass}" style="width: ${widthPct}%"></div>
        </div>
        <div class="progress-meta" style="margin-top:5px; color: var(--text-muted); font-size:0.74rem;">
          <span>${escapeHtml(fmt(spent, currency))} ${hasLimit ? `${escapeHtml(t('of'))} ${escapeHtml(fmt(limit, currency))}` : ''}</span>
          ${hasLimit ? `<span>${limit - spent >= 0 ? `${escapeHtml(t('budgetRemaining'))}: ${escapeHtml(fmt(limit - spent, currency))}` : `${escapeHtml(t('budgetOver'))}: ${escapeHtml(fmt(Math.abs(limit - spent), currency))}`}</span>` : ''}
        </div>
      </div>
    `;
  }

  function renderTxItem(tx) {
    const cat = state.categories.find((c) => c.id === tx.categoryId);
    const wallet = state.wallets.find((w) => w.id === tx.walletId);
    const toWallet = tx.toWalletId ? state.wallets.find((w) => w.id === tx.toWalletId) : null;

    let icon = '💸';
    let iconBg = 'var(--expense-soft)';
    let title = '';
    let amountClass = 'text-expense';
    let amountPrefix = '-';

    if (tx.type === 'income') {
      icon = cat ? cat.icon : '💰';
      iconBg = 'var(--income-soft)';
      title = cat ? I.getCategoryLabel(cat, lang()) : t('income');
      amountClass = 'text-income';
      amountPrefix = '+';
    } else if (tx.type === 'transfer') {
      icon = '🔁';
      iconBg = 'var(--transfer-soft)';
      title = t('transfer');
      amountClass = 'text-transfer';
      amountPrefix = '';
    } else {
      icon = cat ? cat.icon : '🧾';
      iconBg = 'var(--expense-soft)';
      title = cat ? I.getCategoryLabel(cat, lang()) : t('expense');
      amountClass = 'text-expense';
      amountPrefix = '-';
    }

    const walletDesc = tx.type === 'transfer'
      ? `${wallet ? I.getWalletLabel(wallet, lang()) : ''} → ${toWallet ? I.getWalletLabel(toWallet, lang()) : ''}`
      : (wallet ? I.getWalletLabel(wallet, lang()) : '');

    const showSecondary = tx.currency !== dispCurr();
    const secondaryHtml = showSecondary
      ? `<div class="tx-conv">≈ ${escapeHtml(fmtConv(tx.amount, tx.currency, dispCurr()))}</div>`
      : (tx.type === 'transfer' && tx.toCurrency && tx.toCurrency !== tx.currency
        ? `<div class="tx-conv">→ ${escapeHtml(fmt(tx.toAmount || 0, tx.toCurrency))}</div>`
        : '');

    return `
      <div class="tx-item" data-action="edit-tx" data-id="${escapeHtml(tx.id)}">
        <div class="tx-icon" style="background:${iconBg}">${escapeHtml(icon)}</div>
        <div class="tx-main">
          <div class="tx-title">${escapeHtml(title)}${tx.note ? ` · <span style="font-weight:500;color:var(--text-secondary)">${escapeHtml(tx.note)}</span>` : ''}</div>
          <div class="tx-meta">
            <span>${escapeHtml(tx.date)}</span>
            <span>•</span>
            <span>${escapeHtml(walletDesc)}</span>
            ${tx.recurringId ? `<span class="badge badge-primary">↻</span>` : ''}
          </div>
        </div>
        <div class="tx-amount-col">
          <div class="tx-amount ${amountClass}">${amountPrefix}${escapeHtml(fmt(tx.amount, tx.currency))}</div>
          ${secondaryHtml}
        </div>
      </div>
    `;
  }

  function renderHome() {
    const curr = dispCurr();
    const other = altCurr();
    const totalBal = E.getTotalNetBalance(state, curr);
    const totalOther = E.getTotalNetBalance(state, other);
    const walletBalances = E.getWalletBalances(state);
    const mSum = E.getMonthlySummary(state, ui.selectedYear, ui.selectedMonth, curr);
    const ySum = E.getYearlySummary(state, ui.selectedYear, curr);
    const mBudget = E.getMonthlyBudgetProgress(state, ui.selectedYear, ui.selectedMonth, curr);
    const yBudget = E.getYearlyBudgetProgress(state, ui.selectedYear, curr);
    const pendingRec = E.getPendingRecurringForMonth(state, ui.selectedYear, ui.selectedMonth);
    const recentTxs = E.filterTransactions(state, { year: ui.selectedYear, month: ui.selectedMonth }).slice(0, 6);

    const walletPillsHtml = walletBalances.map((entry) => `
      <button class="wallet-pill" data-action="open-wallets" type="button">
        <div class="wallet-pill-top">
          <span>${escapeHtml(entry.wallet.icon || '💳')}</span>
          <span>${escapeHtml(I.getWalletLabel(entry.wallet, lang()))}</span>
        </div>
        <div class="wallet-pill-bal">${escapeHtml(fmt(entry.balance, entry.wallet.currency))}</div>
      </button>
    `).join('');

    const pendingBannerHtml = pendingRec.length > 0 ? `
      <div class="alert-banner">
        <div>
          <div style="font-weight:700;font-size:0.84rem;">⏰ ${escapeHtml(t('pendingRecurring'))} (${pendingRec.length})</div>
          <div style="font-size:0.75rem;color:var(--text-secondary);">${escapeHtml(pendingRec.map((r) => r.title).join(', '))}</div>
        </div>
        <button class="btn btn-primary btn-sm" data-action="apply-all-recurring" type="button">${escapeHtml(t('postAllPending'))}</button>
      </div>
    ` : '';

    return `
      <section class="hero-card">
        <div class="hero-top">
          <div class="hero-label">${escapeHtml(t('totalBalance'))}</div>
          <button class="hero-rate-pill" data-action="edit-rate" type="button">
            $1 = ${Number(state.settings.exchangeRate).toLocaleString('en-US')} ៛
          </button>
        </div>
        <div class="hero-balance">${escapeHtml(fmt(totalBal, curr))}</div>
        <div class="hero-secondary">≈ ${escapeHtml(fmt(totalOther, other))}</div>
        <div class="wallet-strip">
          ${walletPillsHtml}
          <button class="wallet-pill-add" data-action="add-wallet" type="button">＋ ${escapeHtml(t('addWallet'))}</button>
        </div>
      </section>

      ${renderPeriodBar('month')}
      ${pendingBannerHtml}

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📅 ${escapeHtml(t('monthlyOverview'))} — ${escapeHtml(I.getMonthLabel(lang(), ui.selectedMonth))}</h2>
          <button class="link-btn" data-action="goto-budgets" type="button">${escapeHtml(t('navBudgets'))} ›</button>
        </div>
        <div class="kpi-grid-3">
          <div class="stat-box">
            <div class="stat-label">↗ ${escapeHtml(t('income'))}</div>
            <div class="stat-val text-income">${escapeHtml(fmt(mSum.income, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">↘ ${escapeHtml(t('expense'))}</div>
            <div class="stat-val text-expense">${escapeHtml(fmt(mSum.expense, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">💰 ${escapeHtml(t('netBalance'))}</div>
            <div class="stat-val ${mSum.net >= 0 ? 'text-income' : 'text-expense'}">${escapeHtml(fmt(mSum.net, curr))}</div>
            <div class="stat-sub">${escapeHtml(t('savingsRate'))}: ${mSum.savingsRate}%</div>
          </div>
        </div>
        ${renderProgressBlock(t('monthlyBudget'), mBudget.spent, mBudget.overallLimit, mBudget.percent, mBudget.status, curr)}
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🗓️ ${escapeHtml(t('yearlyOverview'))} — ${ui.selectedYear}</h2>
          <button class="link-btn" data-action="goto-yearly-report" type="button">${escapeHtml(t('reportsYearly'))} ›</button>
        </div>
        <div class="kpi-grid-3">
          <div class="stat-box">
            <div class="stat-label">↗ ${escapeHtml(t('yearlyIncome'))}</div>
            <div class="stat-val text-income">${escapeHtml(fmt(ySum.income, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">↘ ${escapeHtml(t('yearlyExpense'))}</div>
            <div class="stat-val text-expense">${escapeHtml(fmt(ySum.expense, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">💰 ${escapeHtml(t('netBalance'))}</div>
            <div class="stat-val ${ySum.net >= 0 ? 'text-income' : 'text-expense'}">${escapeHtml(fmt(ySum.net, curr))}</div>
            <div class="stat-sub">${escapeHtml(t('savingsRate'))}: ${ySum.savingsRate}%</div>
          </div>
        </div>
        ${yBudget.overallLimit > 0 ? renderProgressBlock(t('yearlyBudget'), yBudget.spent, yBudget.overallLimit, yBudget.percent, yBudget.status, curr) : ''}
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🧾 ${escapeHtml(t('recentTransactions'))}</h2>
          <button class="link-btn" data-action="goto-history" type="button">${escapeHtml(t('viewAll'))} ›</button>
        </div>
        ${recentTxs.length > 0
          ? `<div class="tx-list">${recentTxs.map(renderTxItem).join('')}</div>`
          : `<div class="empty-state">
              <div class="empty-state-icon">📝</div>
              <div style="font-weight:700;margin-bottom:4px;">${escapeHtml(t('noTransactions'))}</div>
              <div style="font-size:0.8rem;">${escapeHtml(t('addFirstTx'))}</div>
            </div>`
        }
      </section>
    `;
  }

  function renderHistory() {
    const curr = dispCurr();
    const rate = state.settings.exchangeRate;
    const filters = {
      year: ui.historyPeriod === 'all' ? undefined : ui.selectedYear,
      month: ui.historyPeriod === 'month' ? ui.selectedMonth : undefined,
      type: ui.historyType,
      walletId: ui.historyWalletId,
      categoryId: ui.historyCategoryId,
      search: ui.historySearch
    };

    const txs = E.filterTransactions(state, filters);
    let sumIncome = 0;
    let sumExpense = 0;
    for (const tx of txs) {
      if (tx.type === 'income') sumIncome += E.convertExact(tx.amount, tx.currency, curr, rate);
      else if (tx.type === 'expense') sumExpense += E.convertExact(tx.amount, tx.currency, curr, rate);
    }

    const groups = {};
    for (const tx of txs) {
      if (!groups[tx.date]) groups[tx.date] = [];
      groups[tx.date].push(tx);
    }
    const groupHtml = Object.keys(groups).map((dateStr) => `
      <div class="tx-group-header">${escapeHtml(dateStr)}</div>
      <div class="tx-list">${groups[dateStr].map(renderTxItem).join('')}</div>
    `).join('');

    const walletOptions = state.wallets.map((w) =>
      `<option value="${escapeHtml(w.id)}" ${ui.historyWalletId === w.id ? 'selected' : ''}>${escapeHtml(w.icon)} ${escapeHtml(I.getWalletLabel(w, lang()))}</option>`
    ).join('');

    const catOptions = state.categories.map((c) =>
      `<option value="${escapeHtml(c.id)}" ${ui.historyCategoryId === c.id ? 'selected' : ''}>${escapeHtml(c.icon)} ${escapeHtml(I.getCategoryLabel(c, lang()))}</option>`
    ).join('');

    return `
      <div class="segmented">
        <button class="seg-btn ${ui.historyPeriod === 'month' ? 'active' : ''}" data-action="hist-period" data-val="month" type="button">${escapeHtml(t('periodMonth'))}</button>
        <button class="seg-btn ${ui.historyPeriod === 'year' ? 'active' : ''}" data-action="hist-period" data-val="year" type="button">${escapeHtml(t('periodYear'))}</button>
        <button class="seg-btn ${ui.historyPeriod === 'all' ? 'active' : ''}" data-action="hist-period" data-val="all" type="button">${escapeHtml(t('periodAll'))}</button>
      </div>

      ${ui.historyPeriod === 'month' ? renderPeriodBar('month') : (ui.historyPeriod === 'year' ? renderPeriodBar('year') : '')}

      <section class="card" style="display:flex;flex-direction:column;gap:10px;">
        <input id="hist-search-input" class="input" type="search" value="${escapeHtml(ui.historySearch)}" placeholder="${escapeHtml(t('searchPlaceholder'))}" />

        <div class="pill-filters">
          ${['all', 'income', 'expense', 'transfer'].map((tp) => `
            <button class="filter-pill ${ui.historyType === tp ? 'active' : ''}" data-action="hist-type" data-val="${tp}" type="button">
              ${escapeHtml(t(tp === 'all' ? 'filterAll' : (tp === 'income' ? 'filterIncome' : (tp === 'expense' ? 'filterExpense' : 'filterTransfer'))))}
            </button>
          `).join('')}
        </div>

        <div class="form-row-2">
          <select id="hist-wallet-filter" class="select">
            <option value="all">${escapeHtml(t('allWallets'))}</option>
            ${walletOptions}
          </select>
          <select id="hist-category-filter" class="select">
            <option value="all">${escapeHtml(t('category'))}: ${escapeHtml(t('filterAll'))}</option>
            ${catOptions}
          </select>
        </div>

        <div class="kpi-grid-3">
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('income'))}</div>
            <div class="stat-val text-income" style="font-size:0.88rem;">${escapeHtml(fmt(sumIncome, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('expense'))}</div>
            <div class="stat-val text-expense" style="font-size:0.88rem;">${escapeHtml(fmt(sumExpense, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${txs.length} ${escapeHtml(t('transactionsCount'))}</div>
            <div class="stat-val ${sumIncome - sumExpense >= 0 ? 'text-income' : 'text-expense'}" style="font-size:0.88rem;">${escapeHtml(fmt(sumIncome - sumExpense, curr))}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;">
          <button class="btn btn-secondary btn-sm" data-action="export-filtered-csv" type="button">📤 ${escapeHtml(t('exportCSV'))}</button>
        </div>
      </section>

      <section class="card">
        ${txs.length > 0
          ? groupHtml
          : `<div class="empty-state">
              <div class="empty-state-icon">🔍</div>
              <div>${escapeHtml(t('noTransactions'))}</div>
            </div>`
        }
      </section>
    `;
  }

  function renderBudgetCategoryCard(item, scopeMode, curr) {
    const hasLimit = item.limit > 0;
    const fillClass = item.status === 'over' ? 'fill-over' : (item.status === 'warning' ? 'fill-warning' : 'fill-safe');
    const badgeClass = item.status === 'over' ? 'badge-over' : (item.status === 'warning' ? 'badge-warning' : (hasLimit ? 'badge-safe' : 'badge-neutral'));
    const widthPct = hasLimit ? Math.min(100, Math.max(0, item.percent)) : 0;

    return `
      <div class="budget-item">
        <div class="budget-item-top">
          <div class="budget-cat-name">
            <span>${escapeHtml(item.category.icon)}</span>
            <span>${escapeHtml(I.getCategoryLabel(item.category, lang()))}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="badge ${badgeClass}">${hasLimit ? `${item.percent.toFixed(0)}%` : t('unset')}</span>
            <button class="btn btn-secondary btn-sm" data-action="edit-cat-budget" data-scope="${scopeMode}" data-cat="${escapeHtml(item.categoryId)}" type="button">✏️</button>
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${fillClass}" style="width:${widthPct}%"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-muted);">
          <span>${escapeHtml(fmt(item.spent, curr))}${hasLimit ? ` / ${escapeHtml(fmt(item.limit, curr))}` : ''}</span>
          ${hasLimit ? `<span>${item.remaining >= 0 ? `${escapeHtml(t('budgetRemaining'))}: ${escapeHtml(fmt(item.remaining, curr))}` : `${escapeHtml(t('budgetOver'))}: ${escapeHtml(fmt(Math.abs(item.remaining), curr))}`}</span>` : ''}
        </div>
      </div>
    `;
  }

  function renderBudgets() {
    const curr = dispCurr();
    const segmented = `
      <div class="segmented">
        <button class="seg-btn ${ui.budgetMode === 'monthly' ? 'active' : ''}" data-action="budget-mode" data-val="monthly" type="button">${escapeHtml(t('monthlyBudget'))}</button>
        <button class="seg-btn ${ui.budgetMode === 'yearly' ? 'active' : ''}" data-action="budget-mode" data-val="yearly" type="button">${escapeHtml(t('yearlyBudget'))}</button>
        <button class="seg-btn ${ui.budgetMode === 'recurring' ? 'active' : ''}" data-action="budget-mode" data-val="recurring" type="button">${escapeHtml(t('recurringTitle').split(' ')[0])}</button>
      </div>
    `;

    if (ui.budgetMode === 'monthly') {
      const mBudget = E.getMonthlyBudgetProgress(state, ui.selectedYear, ui.selectedMonth, curr);
      const catsHtml = mBudget.categories.length > 0
        ? mBudget.categories.map((item) => renderBudgetCategoryCard(item, 'monthly', curr)).join('')
        : `<div class="empty-state">${escapeHtml(t('noBudgetSet'))}</div>`;

      return `
        ${segmented}
        ${renderPeriodBar('month')}

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">🎯 ${escapeHtml(t('monthlyBudget'))}</h2>
            <button class="btn btn-primary btn-sm" data-action="edit-overall-budget" data-scope="monthly" type="button">${escapeHtml(t('editOverallBudget'))}</button>
          </div>
          ${renderProgressBlock(t('spendingLimit'), mBudget.spent, mBudget.overallLimit, mBudget.percent, mBudget.status, curr)}
          ${mBudget.incomeGoal > 0
            ? `<div class="progress-wrap">
                <div class="progress-meta">
                  <span>${escapeHtml(t('incomeGoal'))}</span>
                  <span class="badge badge-primary">${mBudget.incomePercent.toFixed(0)}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-primary" style="width:${Math.min(100, mBudget.incomePercent)}%"></div>
                </div>
                <div style="font-size:0.74rem;color:var(--text-muted);margin-top:4px;">
                  ${escapeHtml(fmt(mBudget.actualIncome, curr))} / ${escapeHtml(fmt(mBudget.incomeGoal, curr))}
                </div>
              </div>`
            : ''
          }
          <div class="action-chips" style="margin-top:12px;">
            <button class="btn btn-secondary btn-sm" data-action="copy-prev-budget" type="button">📋 ${escapeHtml(t('copyPrevMonth'))}</button>
            <button class="btn btn-secondary btn-sm" data-action="fill-all-months" type="button">🗓️ ${escapeHtml(t('fillAllMonths'))}</button>
            <button class="btn btn-secondary btn-sm" data-action="apply-month-to-year" type="button">⚡ ${escapeHtml(t('applyToYear'))}</button>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📂 ${escapeHtml(t('categoryBudgets'))}</h2>
            <button class="btn btn-primary btn-sm" data-action="add-cat-budget" data-scope="monthly" type="button">＋ ${escapeHtml(t('addCategoryBudget'))}</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${catsHtml}
          </div>
        </section>
      `;
    }

    if (ui.budgetMode === 'yearly') {
      const yBudget = E.getYearlyBudgetProgress(state, ui.selectedYear, curr);
      const sourceBadge = yBudget.source === 'derived' ? t('derivedFromMonths') : (yBudget.source === 'explicit' ? t('explicitYearly') : t('unset'));
      const catsHtml = yBudget.categories.length > 0
        ? yBudget.categories.map((item) => renderBudgetCategoryCard(item, 'yearly', curr)).join('')
        : `<div class="empty-state">${escapeHtml(t('noBudgetSet'))}</div>`;

      return `
        ${segmented}
        ${renderPeriodBar('year')}

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🗓️ ${escapeHtml(t('yearlyBudget'))} (${ui.selectedYear})</h2>
              <span class="badge badge-neutral" style="margin-top:4px;">${escapeHtml(sourceBadge)}</span>
            </div>
            <button class="btn btn-primary btn-sm" data-action="edit-overall-budget" data-scope="yearly" type="button">${escapeHtml(t('editOverallBudget'))}</button>
          </div>
          ${renderProgressBlock(t('spendingLimit'), yBudget.spent, yBudget.overallLimit, yBudget.percent, yBudget.status, curr)}
          ${yBudget.incomeGoal > 0
            ? `<div class="progress-wrap">
                <div class="progress-meta">
                  <span>${escapeHtml(t('incomeGoal'))}</span>
                  <span class="badge badge-primary">${yBudget.incomePercent.toFixed(0)}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-primary" style="width:${Math.min(100, yBudget.incomePercent)}%"></div>
                </div>
                <div style="font-size:0.74rem;color:var(--text-muted);margin-top:4px;">
                  ${escapeHtml(fmt(yBudget.actualIncome, curr))} / ${escapeHtml(fmt(yBudget.incomeGoal, curr))}
                </div>
              </div>`
            : ''
          }
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📂 ${escapeHtml(t('categoryBudgets'))} (${ui.selectedYear})</h2>
            <button class="btn btn-primary btn-sm" data-action="add-cat-budget" data-scope="yearly" type="button">＋ ${escapeHtml(t('addCategoryBudget'))}</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${catsHtml}
          </div>
        </section>
      `;
    }

    // Recurring tab inside Budgets
    const proj = E.getRecurringProjections(state, curr);
    const pending = E.getPendingRecurringForMonth(state, ui.selectedYear, ui.selectedMonth);
    const recItemsHtml = state.recurring.length > 0
      ? state.recurring.map((r) => {
          const cat = state.categories.find((c) => c.id === r.categoryId);
          const wal = state.wallets.find((w) => w.id === r.walletId);
          const isPending = pending.some((p) => p.id === r.id);
          return `
            <div class="budget-item">
              <div class="budget-item-top">
                <div class="budget-cat-name">
                  <span>${escapeHtml(cat ? cat.icon : '🔄')}</span>
                  <div>
                    <div>${escapeHtml(r.title || (cat ? I.getCategoryLabel(cat, lang()) : ''))}</div>
                    <div style="font-size:0.72rem;font-weight:500;color:var(--text-muted);">
                      ${escapeHtml(r.frequency === 'yearly' ? `${t('yearly')} (${I.getShortMonthLabel(lang(), r.monthOfYear || 1)} ${r.dayOfMonth})` : `${t('monthly')} (${r.dayOfMonth})`)}
                      · ${escapeHtml(wal ? I.getWalletLabel(wal, lang()) : '')}
                    </div>
                  </div>
                </div>
                <div style="text-align:right;">
                  <div class="tx-amount ${r.type === 'income' ? 'text-income' : 'text-expense'}">
                    ${r.type === 'income' ? '+' : '-'}${escapeHtml(fmt(r.amount, r.currency))}
                  </div>
                  <span class="badge ${r.active ? 'badge-safe' : 'badge-neutral'}">${escapeHtml(r.active ? t('active') : t('paused'))}</span>
                </div>
              </div>
              <div class="action-chips" style="justify-content:flex-end;">
                ${isPending ? `<button class="btn btn-primary btn-sm" data-action="apply-one-recurring" data-id="${escapeHtml(r.id)}" type="button">${escapeHtml(t('postOne'))}</button>` : ''}
                <button class="btn btn-secondary btn-sm" data-action="toggle-recurring" data-id="${escapeHtml(r.id)}" type="button">${r.active ? '⏸' : '▶️'}</button>
                <button class="btn btn-secondary btn-sm" data-action="edit-recurring" data-id="${escapeHtml(r.id)}" type="button">✏️</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="empty-state">${escapeHtml(t('noRecurring'))}</div>`;

    return `
      ${segmented}
      ${renderPeriodBar('month')}

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🔄 ${escapeHtml(t('recurringTitle'))}</h2>
          <button class="btn btn-primary btn-sm" data-action="add-recurring" type="button">＋ ${escapeHtml(t('addRecurring'))}</button>
        </div>
        <div class="kpi-grid-2">
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('projectedMonthlyRecurring'))}</div>
            <div class="stat-val text-income" style="font-size:0.86rem;">+${escapeHtml(fmt(proj.monthlyIncome, curr))}</div>
            <div class="stat-val text-expense" style="font-size:0.86rem;">-${escapeHtml(fmt(proj.monthlyExpense, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('projectedYearlyRecurring'))}</div>
            <div class="stat-val text-income" style="font-size:0.86rem;">+${escapeHtml(fmt(proj.yearlyIncome, curr))}</div>
            <div class="stat-val text-expense" style="font-size:0.86rem;">-${escapeHtml(fmt(proj.yearlyExpense, curr))}</div>
          </div>
        </div>
        ${pending.length > 0 ? `
          <div class="alert-banner" style="margin-top:12px;">
            <span style="font-size:0.82rem;font-weight:700;">⏰ ${pending.length} ${escapeHtml(t('pendingRecurring'))}</span>
            <button class="btn btn-primary btn-sm" data-action="apply-all-recurring" type="button">${escapeHtml(t('postAllPending'))}</button>
          </div>
        ` : ''}
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:9px;">
        ${recItemsHtml}
      </section>
    `;
  }

  function renderCategoryBreakdownCard(catMap, total, curr) {
    const items = Object.keys(catMap)
      .map((catId) => {
        const cat = state.categories.find((c) => c.id === catId) || { id: catId, icon: '🧾', color: '#64748b', nameKm: catId, nameEn: catId };
        return {
          categoryId: catId,
          label: `${cat.icon} ${I.getCategoryLabel(cat, lang())}`,
          color: cat.color || '#64748b',
          amount: catMap[catId]
        };
      })
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const centerText = ui.reportCatType === 'income' ? t('income') : t('expense');
    const donutSvg = C.renderCategoryDonut(items, total, curr, centerText);
    const legendHtml = items.length > 0
      ? items.map((item) => {
          const pct = total > 0 ? ((item.amount / total) * 100).toFixed(1) : '0.0';
          return `
            <div class="legend-item">
              <div class="legend-left">
                <span class="legend-dot" style="background:${escapeHtml(item.color)}"></span>
                <span class="legend-name">${escapeHtml(item.label)}</span>
              </div>
              <div style="font-weight:700;white-space:nowrap;">${escapeHtml(fmt(item.amount, curr))} <span style="color:var(--text-muted);font-weight:500;">(${pct}%)</span></div>
            </div>
          `;
        }).join('')
      : `<div style="color:var(--text-muted);font-size:0.82rem;">${escapeHtml(t('noTransactions'))}</div>`;

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🍩 ${escapeHtml(t('categoryBreakdown'))}</h2>
          <div class="pill-filters">
            <button class="filter-pill ${ui.reportCatType === 'expense' ? 'active' : ''}" data-action="report-cat-type" data-val="expense" type="button">${escapeHtml(t('expense'))}</button>
            <button class="filter-pill ${ui.reportCatType === 'income' ? 'active' : ''}" data-action="report-cat-type" data-val="income" type="button">${escapeHtml(t('income'))}</button>
          </div>
        </div>
        <div class="donut-layout">
          <div class="donut-box">${donutSvg}</div>
          <div class="legend-list">${legendHtml}</div>
        </div>
      </section>
    `;
  }

  function renderReports() {
    const curr = dispCurr();
    const seg = `
      <div class="segmented">
        <button class="seg-btn ${ui.reportMode === 'monthly' ? 'active' : ''}" data-action="report-mode" data-val="monthly" type="button">${escapeHtml(t('reportsMonthly'))}</button>
        <button class="seg-btn ${ui.reportMode === 'yearly' ? 'active' : ''}" data-action="report-mode" data-val="yearly" type="button">${escapeHtml(t('reportsYearly'))}</button>
      </div>
    `;

    if (ui.reportMode === 'monthly') {
      const mSum = E.getMonthlySummary(state, ui.selectedYear, ui.selectedMonth, curr);
      const catMap = ui.reportCatType === 'income' ? mSum.categoryTotals.income : mSum.categoryTotals.expense;
      const catTotal = ui.reportCatType === 'income' ? mSum.income : mSum.expense;

      return `
        ${seg}
        ${renderPeriodBar('month')}

        <section class="kpi-grid-2">
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('monthlyIncome'))}</div>
            <div class="stat-val text-income">${escapeHtml(fmt(mSum.income, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('monthlyExpense'))}</div>
            <div class="stat-val text-expense">${escapeHtml(fmt(mSum.expense, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('netBalance'))}</div>
            <div class="stat-val ${mSum.net >= 0 ? 'text-income' : 'text-expense'}">${escapeHtml(fmt(mSum.net, curr))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('savingsRate'))}</div>
            <div class="stat-val">${mSum.savingsRate}%</div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📉 ${escapeHtml(t('dailySpending'))}</h2>
          </div>
          ${C.renderDailyBarChart(mSum.dailyTotals, curr, lang())}
        </section>

        ${renderCategoryBreakdownCard(catMap, catTotal, curr)}
      `;
    }

    // Yearly Analytics
    const ySum = E.getYearlySummary(state, ui.selectedYear, curr);
    const catMap = ui.reportCatType === 'income' ? ySum.categoryTotals.income : ySum.categoryTotals.expense;
    const catTotal = ui.reportCatType === 'income' ? ySum.income : ySum.expense;

    const tableRows = ySum.months.map((m) => `
      <tr data-action="jump-month" data-month="${m.month}">
        <td>${escapeHtml(I.getShortMonthLabel(lang(), m.month))}</td>
        <td class="text-income">${escapeHtml(fmt(m.income, curr))}</td>
        <td class="text-expense">${escapeHtml(fmt(m.expense, curr))}</td>
        <td class="${m.net >= 0 ? 'text-income' : 'text-expense'}" style="font-weight:700;">${escapeHtml(fmt(m.net, curr))}</td>
        <td>${m.savingsRate}%</td>
      </tr>
    `).join('');

    return `
      ${seg}
      ${renderPeriodBar('year')}

      <section class="kpi-grid-2">
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('yearlyIncome'))}</div>
          <div class="stat-val text-income">${escapeHtml(fmt(ySum.income, curr))}</div>
          <div class="stat-sub">${escapeHtml(t('avgMonthlyIncome'))}: ${escapeHtml(fmt(ySum.avgMonthlyIncome, curr))}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('yearlyExpense'))}</div>
          <div class="stat-val text-expense">${escapeHtml(fmt(ySum.expense, curr))}</div>
          <div class="stat-sub">${escapeHtml(t('avgMonthlyExpense'))}: ${escapeHtml(fmt(ySum.avgMonthlyExpense, curr))}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('bestMonth'))}</div>
          <div class="stat-val text-income" style="font-size:0.9rem;">${ySum.bestMonth ? `${escapeHtml(I.getShortMonthLabel(lang(), ySum.bestMonth.month))} (${escapeHtml(fmt(ySum.bestMonth.net, curr))})` : '—'}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('highestSpendMonth'))}</div>
          <div class="stat-val text-expense" style="font-size:0.9rem;">${ySum.highestSpendMonth ? `${escapeHtml(I.getShortMonthLabel(lang(), ySum.highestSpendMonth.month))} (${escapeHtml(fmt(ySum.highestSpendMonth.expense, curr))})` : '—'}</div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📊 ${escapeHtml(t('incomeVsExpense12M'))} (${ui.selectedYear})</h2>
        </div>
        <div class="chart-legend-inline">
          <span><i class="legend-dot" style="background:var(--income-color)"></i>${escapeHtml(t('income'))}</span>
          <span><i class="legend-dot" style="background:var(--expense-color)"></i>${escapeHtml(t('expense'))}</span>
        </div>
        ${C.renderMonthlyBarChart(ySum.months, curr, lang(), { selectedMonth: ui.selectedMonth })}
      </section>

      ${renderCategoryBreakdownCard(catMap, catTotal, curr)}

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📋 ${escapeHtml(t('monthlyTable'))} (${ui.selectedYear})</h2>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(t('monthCol'))}</th>
                <th>${escapeHtml(t('income'))}</th>
                <th>${escapeHtml(t('expense'))}</th>
                <th>${escapeHtml(t('netBalance'))}</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </section>
    `;
  }

  function render() {
    updateChrome();
    const main = document.getElementById('main-content');
    if (ui.activeTab === 'home') main.innerHTML = renderHome();
    else if (ui.activeTab === 'history') main.innerHTML = renderHistory();
    else if (ui.activeTab === 'budgets') main.innerHTML = renderBudgets();
    else if (ui.activeTab === 'reports') main.innerHTML = renderReports();
  }

  // ---------- Modals ----------
  function openModal(innerHtml) {
    const backdrop = document.getElementById('modal-backdrop');
    const sheet = document.getElementById('modal-sheet');
    sheet.innerHTML = innerHtml;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
    document.getElementById('modal-sheet').innerHTML = '';
  }

  function openConfirmModal(message, onConfirm) {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">⚠️</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <p style="margin:0 0 16px;font-size:0.9rem;line-height:1.5;">${escapeHtml(message)}</p>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
        <button id="btn-confirm-ok" class="btn btn-danger" type="button">${escapeHtml(t('delete'))}</button>
      </div>
    `);
    document.getElementById('btn-confirm-ok').addEventListener('click', () => {
      closeModal();
      onConfirm();
    });
  }

  function openTransactionModal(txId) {
    const editing = txId ? state.transactions.find((item) => item.id === txId) : null;
    const defaultWallet = state.wallets[0];
    const secondWallet = state.wallets[1] || state.wallets[0];

    let draftType = editing ? editing.type : 'expense';
    let draftCat = editing ? editing.categoryId : '';
    let draftAmount = editing ? String(editing.amount) : '';
    let draftDate = editing ? editing.date : E.makeDateString(ui.selectedYear, ui.selectedMonth, new Date().getDate());
    let draftWalletId = editing ? editing.walletId : (defaultWallet ? defaultWallet.id : '');
    let draftToWalletId = editing && editing.toWalletId ? editing.toWalletId : (secondWallet ? secondWallet.id : '');
    let draftCurr = editing ? editing.currency : (defaultWallet ? defaultWallet.currency : 'USD');
    let draftNote = editing ? (editing.note || '') : '';

    function syncDraftFromDom() {
      const amtEl = document.getElementById('tx-amount');
      const currEl = document.getElementById('tx-currency');
      const walEl = document.getElementById('tx-wallet');
      const toWalEl = document.getElementById('tx-to-wallet');
      const dateEl = document.getElementById('tx-date');
      const noteEl = document.getElementById('tx-note');
      if (amtEl) draftAmount = amtEl.value;
      if (currEl) draftCurr = currEl.value;
      if (walEl) draftWalletId = walEl.value;
      if (toWalEl) draftToWalletId = toWalEl.value;
      if (dateEl) draftDate = dateEl.value;
      if (noteEl) draftNote = noteEl.value;
    }

    function renderTxForm() {
      const filteredCats = state.categories.filter((c) => c.type === (draftType === 'income' ? 'income' : 'expense'));
      if (draftType !== 'transfer' && !filteredCats.some((c) => c.id === draftCat)) {
        draftCat = filteredCats[0] ? filteredCats[0].id : '';
      }

      const walletOptions = state.wallets.map((w) =>
        `<option value="${escapeHtml(w.id)}">${escapeHtml(w.icon)} ${escapeHtml(I.getWalletLabel(w, lang()))} (${w.currency})</option>`
      ).join('');

      const catChips = filteredCats.map((c) => `
        <button class="cat-chip ${draftCat === c.id ? 'selected' : ''}" data-pick-cat="${escapeHtml(c.id)}" type="button">
          <span style="font-size:1.2rem;">${escapeHtml(c.icon)}</span>
          <span>${escapeHtml(I.getCategoryLabel(c, lang()))}</span>
        </button>
      `).join('');

      openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(editing ? t('edit') : t('addTransaction'))}</h3>
          <button class="icon-btn" data-action="close-modal" type="button">✕</button>
        </div>
        <form id="tx-form" class="form-stack">
          <div class="segmented">
            <button class="seg-btn ${draftType === 'expense' ? 'active' : ''}" data-tx-type="expense" type="button">${escapeHtml(t('expense'))}</button>
            <button class="seg-btn ${draftType === 'income' ? 'active' : ''}" data-tx-type="income" type="button">${escapeHtml(t('income'))}</button>
            <button class="seg-btn ${draftType === 'transfer' ? 'active' : ''}" data-tx-type="transfer" type="button">${escapeHtml(t('transfer'))}</button>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label for="tx-amount">${escapeHtml(t('amount'))}</label>
              <input id="tx-amount" class="input amount-input-lg" type="number" step="any" min="0.01" required value="${escapeHtml(draftAmount)}" placeholder="0" />
            </div>
            <div class="form-group">
              <label for="tx-currency">${escapeHtml(t('currency'))}</label>
              <select id="tx-currency" class="select">
                <option value="USD" ${draftCurr === 'USD' ? 'selected' : ''}>USD ($)</option>
                <option value="KHR" ${draftCurr === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
              </select>
            </div>
          </div>
          <div id="tx-conv-preview" style="font-size:0.78rem;color:var(--text-muted);margin-top:-6px;"></div>

          ${draftType === 'transfer' ? `
            <div class="form-row-2">
              <div class="form-group">
                <label for="tx-wallet">${escapeHtml(t('fromWallet'))}</label>
                <select id="tx-wallet" class="select">${walletOptions}</select>
              </div>
              <div class="form-group">
                <label for="tx-to-wallet">${escapeHtml(t('toWallet'))}</label>
                <select id="tx-to-wallet" class="select">${walletOptions}</select>
              </div>
            </div>
            <div class="form-group">
              <label for="tx-to-amount">${escapeHtml(t('receivedAmount'))}</label>
              <input id="tx-to-amount" class="input" type="number" step="any" min="0" value="${editing && editing.toAmount ? editing.toAmount : ''}" />
            </div>
          ` : `
            <div class="form-group">
              <label for="tx-wallet">${escapeHtml(t('wallet'))}</label>
              <select id="tx-wallet" class="select">${walletOptions}</select>
            </div>
            <div class="form-group">
              <label>${escapeHtml(t('category'))}</label>
              <div class="category-grid">${catChips}</div>
            </div>
          `}

          <div class="form-row-2">
            <div class="form-group">
              <label for="tx-date">${escapeHtml(t('date'))}</label>
              <input id="tx-date" class="input" type="date" required value="${escapeHtml(draftDate)}" />
            </div>
            <div class="form-group">
              <label for="tx-note">${escapeHtml(t('note'))}</label>
              <input id="tx-note" class="input" type="text" value="${escapeHtml(draftNote)}" placeholder="${escapeHtml(t('noteOptional'))}" />
            </div>
          </div>

          <div class="modal-footer">
            ${editing ? `<button id="btn-delete-tx" class="btn btn-danger" type="button">${escapeHtml(t('delete'))}</button>` : ''}
            <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
            <button class="btn btn-primary" type="submit">${escapeHtml(t('save'))}</button>
          </div>
        </form>
      `);

      const walletSel = document.getElementById('tx-wallet');
      walletSel.value = draftWalletId;
      if (draftType === 'transfer') {
        if (draftToWalletId === draftWalletId && state.wallets.length > 1) {
          const altWal = state.wallets.find((w) => w.id !== draftWalletId);
          if (altWal) draftToWalletId = altWal.id;
        }
        document.getElementById('tx-to-wallet').value = draftToWalletId;
      }

      const amountEl = document.getElementById('tx-amount');
      const currEl = document.getElementById('tx-currency');
      const previewEl = document.getElementById('tx-conv-preview');

      function updatePreview() {
        const val = Number(amountEl.value) || 0;
        const c = currEl.value;
        const other = c === 'USD' ? 'KHR' : 'USD';
        previewEl.textContent = val > 0 ? `≈ ${fmtConv(val, c, other)}` : '';
        if (draftType === 'transfer') {
          const toWId = document.getElementById('tx-to-wallet').value;
          const toW = state.wallets.find((w) => w.id === toWId);
          const toAmtEl = document.getElementById('tx-to-amount');
          if (toW && toAmtEl && !toAmtEl.dataset.manual) {
            toAmtEl.value = val > 0 ? E.convertAmount(val, c, toW.currency, state.settings.exchangeRate) : '';
          }
        }
      }

      amountEl.addEventListener('input', updatePreview);
      currEl.addEventListener('change', updatePreview);
      walletSel.addEventListener('change', () => {
        if (!editing) {
          const w = state.wallets.find((item) => item.id === walletSel.value);
          if (w) {
            currEl.value = w.currency;
            updatePreview();
          }
        }
      });

      if (draftType === 'transfer') {
        const toAmtEl = document.getElementById('tx-to-amount');
        toAmtEl.addEventListener('input', () => { toAmtEl.dataset.manual = '1'; });
        document.getElementById('tx-to-wallet').addEventListener('change', () => {
          delete toAmtEl.dataset.manual;
          updatePreview();
        });
      }

      updatePreview();

      document.querySelectorAll('[data-tx-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncDraftFromDom();
          draftType = btn.getAttribute('data-tx-type');
          renderTxForm();
        });
      });

      document.querySelectorAll('[data-pick-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          draftCat = btn.getAttribute('data-pick-cat');
          document.querySelectorAll('[data-pick-cat]').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });

      if (editing) {
        document.getElementById('btn-delete-tx').addEventListener('click', () => {
          openConfirmModal(t('confirmDelete'), () => {
            state.transactions = state.transactions.filter((item) => item.id !== editing.id);
            saveState();
            render();
            showToast(t('toastDeleted'));
          });
        });
      }

      document.getElementById('tx-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const amt = Number(amountEl.value);
        if (!Number.isFinite(amt) || amt <= 0) {
          showToast(t('validationAmount'));
          return;
        }
        const selectedWalletId = walletSel.value;
        const selectedDate = document.getElementById('tx-date').value;
        const parts = E.parseDateParts(selectedDate);
        if (!parts) return;

        if (draftType === 'transfer') {
          const toId = document.getElementById('tx-to-wallet').value;
          if (selectedWalletId === toId) {
            showToast(t('validationWalletsDiff'));
            return;
          }
          const toW = state.wallets.find((w) => w.id === toId);
          const toAmtVal = Number(document.getElementById('tx-to-amount').value);
          const finalToAmt = Number.isFinite(toAmtVal) && toAmtVal > 0
            ? toAmtVal
            : E.convertAmount(amt, currEl.value, toW.currency, state.settings.exchangeRate);

          const payload = {
            id: editing ? editing.id : E.uid('tx'),
            type: 'transfer',
            amount: amt,
            currency: currEl.value,
            walletId: selectedWalletId,
            toWalletId: toId,
            toAmount: finalToAmt,
            toCurrency: toW.currency,
            categoryId: '',
            date: selectedDate,
            note: document.getElementById('tx-note').value.trim(),
            createdAt: editing ? editing.createdAt : Date.now()
          };
          if (editing) {
            const idx = state.transactions.findIndex((x) => x.id === editing.id);
            state.transactions[idx] = payload;
          } else {
            state.transactions.push(payload);
          }
        } else {
          const payload = {
            id: editing ? editing.id : E.uid('tx'),
            type: draftType,
            amount: amt,
            currency: currEl.value,
            walletId: selectedWalletId,
            categoryId: draftCat,
            date: selectedDate,
            note: document.getElementById('tx-note').value.trim(),
            createdAt: editing ? editing.createdAt : Date.now()
          };
          if (editing) {
            const idx = state.transactions.findIndex((x) => x.id === editing.id);
            state.transactions[idx] = payload;
          } else {
            state.transactions.push(payload);
          }
        }

        ui.selectedYear = parts.year;
        ui.selectedMonth = parts.month;
        saveState();
        closeModal();
        render();
        showToast(t('toastSaved'));
      });
    }

    renderTxForm();
  }

  function openOverallBudgetModal(scopeMode) {
    const isYearly = scopeMode === 'yearly';
    const key = isYearly ? String(ui.selectedYear) : E.makeMonthKey(ui.selectedYear, ui.selectedMonth);
    const map = isYearly ? state.budgets.yearly : state.budgets.monthly;
    const spec = map[key] || { overallLimit: null, incomeGoal: null, categories: {} };

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">🎯 ${escapeHtml(isYearly ? t('yearlyBudget') : t('monthlyBudget'))} (${escapeHtml(key)})</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <form id="overall-budget-form" class="form-stack">
        <div class="form-row-2">
          <div class="form-group">
            <label for="ob-spend">${escapeHtml(t('spendingLimit'))}</label>
            <input id="ob-spend" class="input" type="number" step="any" min="0" value="${spec.overallLimit ? spec.overallLimit.amount : ''}" placeholder="0" />
          </div>
          <div class="form-group">
            <label for="ob-spend-curr">${escapeHtml(t('currency'))}</label>
            <select id="ob-spend-curr" class="select">
              <option value="USD" ${(spec.overallLimit ? spec.overallLimit.currency : dispCurr()) === 'USD' ? 'selected' : ''}>USD ($)</option>
              <option value="KHR" ${(spec.overallLimit ? spec.overallLimit.currency : dispCurr()) === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="ob-inc">${escapeHtml(t('incomeGoal'))}</label>
            <input id="ob-inc" class="input" type="number" step="any" min="0" value="${spec.incomeGoal ? spec.incomeGoal.amount : ''}" placeholder="0" />
          </div>
          <div class="form-group">
            <label for="ob-inc-curr">${escapeHtml(t('currency'))}</label>
            <select id="ob-inc-curr" class="select">
              <option value="USD" ${(spec.incomeGoal ? spec.incomeGoal.currency : dispCurr()) === 'USD' ? 'selected' : ''}>USD ($)</option>
              <option value="KHR" ${(spec.incomeGoal ? spec.incomeGoal.currency : dispCurr()) === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
          <button class="btn btn-primary" type="submit">${escapeHtml(t('save'))}</button>
        </div>
      </form>
    `);

    document.getElementById('overall-budget-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const spendVal = Number(document.getElementById('ob-spend').value) || 0;
      const spendCurr = document.getElementById('ob-spend-curr').value;
      const incVal = Number(document.getElementById('ob-inc').value) || 0;
      const incCurr = document.getElementById('ob-inc-curr').value;

      if (!map[key]) map[key] = { categories: {} };
      map[key].overallLimit = spendVal > 0 ? { amount: spendVal, currency: spendCurr } : null;
      map[key].incomeGoal = incVal > 0 ? { amount: incVal, currency: incCurr } : null;

      saveState();
      closeModal();
      render();
      showToast(t('toastSaved'));
    });
  }

  function openCategoryBudgetModal(scopeMode, preselectCatId) {
    const isYearly = scopeMode === 'yearly';
    const key = isYearly ? String(ui.selectedYear) : E.makeMonthKey(ui.selectedYear, ui.selectedMonth);
    const map = isYearly ? state.budgets.yearly : state.budgets.monthly;
    const spec = map[key] || { categories: {} };
    const expenseCats = state.categories.filter((c) => c.type === 'expense');
    const selectedId = preselectCatId || (expenseCats[0] && expenseCats[0].id);
    const currentLimit = spec.categories && spec.categories[selectedId];

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">📂 ${escapeHtml(t('addCategoryBudget'))} (${escapeHtml(key)})</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <form id="cat-budget-form" class="form-stack">
        <div class="form-group">
          <label for="cb-cat">${escapeHtml(t('category'))}</label>
          <select id="cb-cat" class="select">
            ${expenseCats.map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.icon)} ${escapeHtml(I.getCategoryLabel(c, lang()))}</option>`).join('')}
          </select>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="cb-amount">${escapeHtml(t('spendingLimit'))}</label>
            <input id="cb-amount" class="input" type="number" step="any" min="0" value="${currentLimit ? currentLimit.amount : ''}" placeholder="0" />
          </div>
          <div class="form-group">
            <label for="cb-curr">${escapeHtml(t('currency'))}</label>
            <select id="cb-curr" class="select">
              <option value="USD" ${(currentLimit ? currentLimit.currency : dispCurr()) === 'USD' ? 'selected' : ''}>USD ($)</option>
              <option value="KHR" ${(currentLimit ? currentLimit.currency : dispCurr()) === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          ${currentLimit ? `<button id="btn-remove-cb" class="btn btn-danger" type="button">${escapeHtml(t('delete'))}</button>` : ''}
          <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
          <button class="btn btn-primary" type="submit">${escapeHtml(t('save'))}</button>
        </div>
      </form>
    `);

    const catSel = document.getElementById('cb-cat');
    catSel.addEventListener('change', () => {
      const existing = spec.categories && spec.categories[catSel.value];
      document.getElementById('cb-amount').value = existing ? existing.amount : '';
      document.getElementById('cb-curr').value = existing ? existing.currency : dispCurr();
    });

    const delBtn = document.getElementById('btn-remove-cb');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (map[key] && map[key].categories) {
          delete map[key].categories[catSel.value];
        }
        saveState();
        closeModal();
        render();
        showToast(t('toastDeleted'));
      });
    }

    document.getElementById('cat-budget-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const amt = Number(document.getElementById('cb-amount').value) || 0;
      const c = document.getElementById('cb-curr').value;
      const cid = catSel.value;
      if (!map[key]) map[key] = { categories: {} };
      if (!map[key].categories) map[key].categories = {};
      if (amt > 0) {
        map[key].categories[cid] = { amount: amt, currency: c };
      } else {
        delete map[key].categories[cid];
      }
      saveState();
      closeModal();
      render();
      showToast(t('toastSaved'));
    });
  }

  function openRecurringModal(recId) {
    const editing = recId ? state.recurring.find((r) => r.id === recId) : null;
    let draftType = editing ? editing.type : 'expense';
    let draftFreq = editing ? editing.frequency : 'monthly';

    function renderForm() {
      const cats = state.categories.filter((c) => c.type === draftType);
      const selectedCat = editing && editing.type === draftType ? editing.categoryId : (cats[0] && cats[0].id);
      const selectedWal = editing ? editing.walletId : (state.wallets[0] && state.wallets[0].id);

      openModal(`
        <div class="modal-header">
          <h3 class="modal-title">🔄 ${escapeHtml(editing ? t('edit') : t('addRecurring'))}</h3>
          <button class="icon-btn" data-action="close-modal" type="button">✕</button>
        </div>
        <form id="rec-form" class="form-stack">
          <div class="segmented">
            <button class="seg-btn ${draftType === 'expense' ? 'active' : ''}" data-rec-type="expense" type="button">${escapeHtml(t('expense'))}</button>
            <button class="seg-btn ${draftType === 'income' ? 'active' : ''}" data-rec-type="income" type="button">${escapeHtml(t('income'))}</button>
          </div>
          <div class="form-group">
            <label for="rec-title">${escapeHtml(t('note'))}</label>
            <input id="rec-title" class="input" type="text" required value="${editing ? escapeHtml(editing.title) : ''}" placeholder="e.g., ប្រាក់ខែ / ថ្លៃផ្ទះ" />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="rec-amount">${escapeHtml(t('amount'))}</label>
              <input id="rec-amount" class="input" type="number" step="any" min="0.01" required value="${editing ? editing.amount : ''}" />
            </div>
            <div class="form-group">
              <label for="rec-curr">${escapeHtml(t('currency'))}</label>
              <select id="rec-curr" class="select">
                <option value="USD" ${(editing ? editing.currency : dispCurr()) === 'USD' ? 'selected' : ''}>USD ($)</option>
                <option value="KHR" ${(editing ? editing.currency : dispCurr()) === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="rec-wallet">${escapeHtml(t('wallet'))}</label>
              <select id="rec-wallet" class="select">
                ${state.wallets.map((w) => `<option value="${escapeHtml(w.id)}" ${w.id === selectedWal ? 'selected' : ''}>${escapeHtml(w.icon)} ${escapeHtml(I.getWalletLabel(w, lang()))}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="rec-cat">${escapeHtml(t('category'))}</label>
              <select id="rec-cat" class="select">
                ${cats.map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === selectedCat ? 'selected' : ''}>${escapeHtml(c.icon)} ${escapeHtml(I.getCategoryLabel(c, lang()))}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="rec-freq">${escapeHtml(t('frequency'))}</label>
              <select id="rec-freq" class="select">
                <option value="monthly" ${draftFreq === 'monthly' ? 'selected' : ''}>${escapeHtml(t('monthly'))}</option>
                <option value="yearly" ${draftFreq === 'yearly' ? 'selected' : ''}>${escapeHtml(t('yearly'))}</option>
              </select>
            </div>
            <div class="form-group">
              <label for="rec-day">${escapeHtml(t('dayOfMonth'))}</label>
              <input id="rec-day" class="input" type="number" min="1" max="31" value="${editing ? editing.dayOfMonth : 1}" />
            </div>
          </div>
          ${draftFreq === 'yearly' ? `
            <div class="form-group">
              <label for="rec-month">${escapeHtml(t('monthOfYear'))}</label>
              <select id="rec-month" class="select">
                ${Array.from({ length: 12 }, (_, idx) => `<option value="${idx + 1}" ${(editing && editing.monthOfYear === idx + 1) ? 'selected' : ''}>${escapeHtml(I.getMonthLabel(lang(), idx + 1))}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <div class="modal-footer">
            ${editing ? `<button id="btn-del-rec" class="btn btn-danger" type="button">${escapeHtml(t('delete'))}</button>` : ''}
            <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
            <button class="btn btn-primary" type="submit">${escapeHtml(t('save'))}</button>
          </div>
        </form>
      `);

      document.querySelectorAll('[data-rec-type]').forEach((b) => {
        b.addEventListener('click', () => {
          draftType = b.getAttribute('data-rec-type');
          renderForm();
        });
      });

      document.getElementById('rec-freq').addEventListener('change', (e) => {
        draftFreq = e.target.value;
        renderForm();
      });

      if (editing) {
        document.getElementById('btn-del-rec').addEventListener('click', () => {
          state.recurring = state.recurring.filter((r) => r.id !== editing.id);
          saveState();
          closeModal();
          render();
          showToast(t('toastDeleted'));
        });
      }

      document.getElementById('rec-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('rec-title').value.trim();
        const amt = Number(document.getElementById('rec-amount').value);
        if (!title || !(amt > 0)) {
          showToast(t('validationAmount'));
          return;
        }
        const payload = {
          id: editing ? editing.id : E.uid('rec'),
          title,
          type: draftType,
          amount: amt,
          currency: document.getElementById('rec-curr').value,
          walletId: document.getElementById('rec-wallet').value,
          categoryId: document.getElementById('rec-cat').value,
          frequency: draftFreq,
          dayOfMonth: Math.max(1, Math.min(31, Number(document.getElementById('rec-day').value) || 1)),
          monthOfYear: draftFreq === 'yearly' ? Number(document.getElementById('rec-month').value) : 1,
          active: editing ? editing.active : true,
          lastAppliedPeriod: editing ? editing.lastAppliedPeriod : ''
        };
        if (editing) {
          const idx = state.recurring.findIndex((r) => r.id === editing.id);
          state.recurring[idx] = payload;
        } else {
          state.recurring.push(payload);
        }
        saveState();
        closeModal();
        render();
        showToast(t('toastSaved'));
      });
    }

    renderForm();
  }

  function openWalletsModal(initialEditId) {
    const balances = E.getWalletBalances(state);

    function renderWalletForm(walletId) {
      const editing = walletId ? state.wallets.find((w) => w.id === walletId) : null;
      const icons = ['💵', '🏦', '📱', '💳', '🪙', '💎'];
      openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(editing ? t('editWallet') : t('addWallet'))}</h3>
          <button class="icon-btn" data-action="close-modal" type="button">✕</button>
        </div>
        <form id="wallet-form" class="form-stack">
          <div class="form-group">
            <label for="wal-name">${escapeHtml(t('walletName'))}</label>
            <input id="wal-name" class="input" type="text" required value="${editing ? escapeHtml(editing.name) : ''}" placeholder="e.g., ABA / សាច់ប្រាក់" />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="wal-type">${escapeHtml(t('walletType'))}</label>
              <select id="wal-type" class="select">
                ${['cash', 'bank', 'ewallet', 'savings', 'other'].map((tp) => `<option value="${tp}" ${editing && editing.type === tp ? 'selected' : ''}>${escapeHtml(t(tp))}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="wal-curr">${escapeHtml(t('currency'))}</label>
              <select id="wal-curr" class="select">
                <option value="USD" ${(!editing || editing.currency === 'USD') ? 'selected' : ''}>USD ($)</option>
                <option value="KHR" ${editing && editing.currency === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="wal-init">${escapeHtml(t('initialBalance'))}</label>
              <input id="wal-init" class="input" type="number" step="any" value="${editing ? editing.initialBalance : 0}" />
            </div>
            <div class="form-group">
              <label for="wal-icon">Icon</label>
              <select id="wal-icon" class="select">
                ${icons.map((ic) => `<option value="${ic}" ${editing && editing.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="modal-footer">
            ${editing && state.wallets.length > 1 ? `<button id="btn-del-wal" class="btn btn-danger" type="button">${escapeHtml(t('delete'))}</button>` : ''}
            <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
            <button class="btn btn-primary" type="submit">${escapeHtml(t('save'))}</button>
          </div>
        </form>
      `);

      if (editing && state.wallets.length > 1) {
        document.getElementById('btn-del-wal').addEventListener('click', () => {
          openConfirmModal(t('confirmDelete'), () => {
            state.wallets = state.wallets.filter((w) => w.id !== editing.id);
            saveState();
            render();
            showToast(t('toastDeleted'));
          });
        });
      }

      document.getElementById('wallet-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('wal-name').value.trim();
        if (!name) {
          showToast(t('validationName'));
          return;
        }
        const payload = {
          id: editing ? editing.id : E.uid('wal'),
          name,
          nameEn: name,
          type: document.getElementById('wal-type').value,
          currency: document.getElementById('wal-curr').value,
          initialBalance: Number(document.getElementById('wal-init').value) || 0,
          icon: document.getElementById('wal-icon').value,
          color: '#0f766e'
        };
        if (editing) {
          const idx = state.wallets.findIndex((w) => w.id === editing.id);
          state.wallets[idx] = payload;
        } else {
          state.wallets.push(payload);
        }
        saveState();
        closeModal();
        render();
        showToast(t('toastSaved'));
      });
    }

    if (initialEditId === 'NEW') {
      renderWalletForm(null);
      return;
    }

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">👛 ${escapeHtml(t('manageWallets'))}</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <div class="form-stack">
        ${balances.map((entry) => `
          <div class="budget-item">
            <div class="budget-item-top">
              <div class="budget-cat-name">
                <span style="font-size:1.25rem;">${escapeHtml(entry.wallet.icon)}</span>
                <div>
                  <div>${escapeHtml(I.getWalletLabel(entry.wallet, lang()))}</div>
                  <div style="font-size:0.72rem;font-weight:500;color:var(--text-muted);">${escapeHtml(t(entry.wallet.type))} · ${entry.wallet.currency}</div>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:800;">${escapeHtml(fmt(entry.balance, entry.wallet.currency))}</div>
                ${entry.wallet.currency !== dispCurr() ? `<div style="font-size:0.72rem;color:var(--text-muted);">≈ ${escapeHtml(fmt(entry.convertedBalance, dispCurr()))}</div>` : ''}
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button class="btn btn-secondary btn-sm" data-edit-wal="${escapeHtml(entry.wallet.id)}" type="button">✏️ ${escapeHtml(t('edit'))}</button>
            </div>
          </div>
        `).join('')}
        <button id="btn-new-wallet" class="btn btn-primary" type="button">＋ ${escapeHtml(t('addWallet'))}</button>
      </div>
    `);

    document.getElementById('btn-new-wallet').addEventListener('click', () => renderWalletForm(null));
    document.querySelectorAll('[data-edit-wal]').forEach((btn) => {
      btn.addEventListener('click', () => renderWalletForm(btn.getAttribute('data-edit-wal')));
    });
  }

  function openExchangeRateModal() {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">💱 ${escapeHtml(t('exchangeRateLabel'))}</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <form id="rate-form" class="form-stack">
        <div class="form-group">
          <label for="rate-input">1 USD = ____ KHR (៛)</label>
          <input id="rate-input" class="input amount-input-lg" type="number" step="1" min="100" required value="${state.settings.exchangeRate}" />
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
          <button class="btn btn-primary" type="submit">${escapeHtml(t('save'))}</button>
        </div>
      </form>
    `);
    document.getElementById('rate-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.settings.exchangeRate = E.sanitizeExchangeRate(document.getElementById('rate-input').value);
      saveState();
      closeModal();
      render();
      showToast(t('toastSaved'));
    });
  }

  function openSettingsModal() {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">⚙️ ${escapeHtml(t('settings'))}</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>

      <div class="form-stack">
        <div class="setting-row">
          <span style="font-weight:700;font-size:0.86rem;">🌐 ${escapeHtml(t('language'))}</span>
          <div class="pill-filters">
            <button class="filter-pill ${lang() === 'km' ? 'active' : ''}" data-set-lang="km" type="button">ខ្មែរ</button>
            <button class="filter-pill ${lang() === 'en' ? 'active' : ''}" data-set-lang="en" type="button">English</button>
          </div>
        </div>

        <div class="setting-row">
          <span style="font-weight:700;font-size:0.86rem;">💱 ${escapeHtml(t('displayCurrency'))}</span>
          <div class="pill-filters">
            <button class="filter-pill ${dispCurr() === 'USD' ? 'active' : ''}" data-set-curr="USD" type="button">USD ($)</button>
            <button class="filter-pill ${dispCurr() === 'KHR' ? 'active' : ''}" data-set-curr="KHR" type="button">KHR (៛)</button>
          </div>
        </div>

        <div class="setting-row">
          <span style="font-weight:700;font-size:0.86rem;">🌗 ${escapeHtml(t('theme'))}</span>
          <div class="pill-filters">
            <button class="filter-pill ${state.settings.theme === 'light' ? 'active' : ''}" data-set-theme="light" type="button">${escapeHtml(t('lightMode'))}</button>
            <button class="filter-pill ${state.settings.theme === 'dark' ? 'active' : ''}" data-set-theme="dark" type="button">${escapeHtml(t('darkMode'))}</button>
          </div>
        </div>

        <div class="setting-row">
          <span style="font-weight:700;font-size:0.86rem;">🏦 ${escapeHtml(t('exchangeRateLabel'))}</span>
          <button id="btn-set-rate-inline" class="btn btn-secondary btn-sm" type="button">$1 = ${Number(state.settings.exchangeRate).toLocaleString('en-US')} ៛</button>
        </div>

        <div class="card" style="padding:12px;">
          <div style="font-weight:700;font-size:0.86rem;margin-bottom:8px;">🏷️ ${escapeHtml(t('addCategory'))}</div>
          <form id="add-cat-form" class="form-stack" style="gap:8px;">
            <div class="form-row-2">
              <select id="new-cat-type" class="select">
                <option value="expense">${escapeHtml(t('expense'))}</option>
                <option value="income">${escapeHtml(t('income'))}</option>
              </select>
              <input id="new-cat-icon" class="input" type="text" value="⭐" maxlength="4" />
            </div>
            <div style="display:flex;gap:8px;">
              <input id="new-cat-name" class="input" type="text" placeholder="${escapeHtml(t('categoryName'))}" required />
              <button class="btn btn-primary btn-sm" type="submit">＋</button>
            </div>
          </form>
        </div>

        <div class="card" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:700;font-size:0.86rem;">💾 ${escapeHtml(t('backupRestore'))}</div>
          <div class="form-row-2">
            <button id="btn-export-csv" class="btn btn-secondary btn-sm" type="button">📊 ${escapeHtml(t('exportCSV'))}</button>
            <button id="btn-export-json" class="btn btn-secondary btn-sm" type="button">📦 ${escapeHtml(t('exportJSON'))}</button>
          </div>
          <div class="form-row-2">
            <button id="btn-import-json" class="btn btn-secondary btn-sm" type="button">📥 ${escapeHtml(t('importJSON'))}</button>
            <button id="btn-load-demo" class="btn btn-secondary btn-sm" type="button">✨ ${escapeHtml(t('loadDemo'))}</button>
          </div>
          <button id="btn-clear-all" class="btn btn-danger btn-sm" type="button">🗑️ ${escapeHtml(t('clearAllData'))}</button>
        </div>
      </div>
    `);

    document.querySelectorAll('[data-set-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.language = b.getAttribute('data-set-lang');
        saveState();
        render();
        openSettingsModal();
      });
    });

    document.querySelectorAll('[data-set-curr]').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.displayCurrency = b.getAttribute('data-set-curr');
        saveState();
        render();
        openSettingsModal();
      });
    });

    document.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.theme = b.getAttribute('data-set-theme');
        saveState();
        render();
        openSettingsModal();
      });
    });

    document.getElementById('btn-set-rate-inline').addEventListener('click', openExchangeRateModal);

    document.getElementById('add-cat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('new-cat-name').value.trim();
      const icon = document.getElementById('new-cat-icon').value.trim() || '⭐';
      const type = document.getElementById('new-cat-type').value;
      if (!name) return;
      state.categories.push({
        id: E.uid('cat'),
        type,
        icon,
        color: '#0d9488',
        nameKm: name,
        nameEn: name
      });
      saveState();
      render();
      openSettingsModal();
      showToast(t('toastSaved'));
    });

    document.getElementById('btn-export-csv').addEventListener('click', () => {
      downloadFile(`my-wallet-${ui.selectedYear}.csv`, E.exportTransactionsCSV(state, {}), 'text/csv;charset=utf-8;');
    });

    document.getElementById('btn-export-json').addEventListener('click', () => {
      downloadFile(`my-wallet-backup-${new Date().toISOString().slice(0, 10)}.json`, E.exportBackupJSON(state), 'application/json');
    });

    document.getElementById('btn-import-json').addEventListener('click', () => {
      document.getElementById('input-import-json').click();
    });

    document.getElementById('btn-load-demo').addEventListener('click', () => {
      openConfirmModal(t('confirmLoadDemo'), () => {
        state = E.createDemoState(ui.selectedYear, ui.selectedMonth);
        saveState();
        render();
        showToast(t('toastSaved'));
      });
    });

    document.getElementById('btn-clear-all').addEventListener('click', () => {
      openConfirmModal(t('confirmClearAll'), () => {
        state = E.createEmptyState({
          language: state.settings.language,
          displayCurrency: state.settings.displayCurrency,
          exchangeRate: state.settings.exchangeRate,
          theme: state.settings.theme
        });
        saveState();
        render();
        showToast(t('toastDeleted'));
      });
    });
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Global Event Delegation ----------
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    document.getElementById('btn-fab-add').addEventListener('click', () => openTransactionModal(null));
    document.getElementById('btn-open-wallets').addEventListener('click', () => openWalletsModal(null));
    document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);

    document.getElementById('btn-toggle-currency').addEventListener('click', () => {
      state.settings.displayCurrency = altCurr();
      saveState();
      render();
    });

    document.getElementById('btn-toggle-lang').addEventListener('click', () => {
      state.settings.language = lang() === 'km' ? 'en' : 'km';
      saveState();
      render();
    });

    document.getElementById('btn-install-pwa').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      document.getElementById('btn-install-pwa').classList.add('hidden');
    });

    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
      const closeBtn = e.target.closest('[data-action="close-modal"]');
      if (closeBtn) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = E.parseAndValidateBackup(String(reader.result));
          saveState();
          closeModal();
          render();
          showToast(t('toastImported'));
        } catch (err) {
          console.error(err);
          showToast(t('toastInvalidFile'));
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    const main = document.getElementById('main-content');
    main.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (target) {
        const act = target.getAttribute('data-action');
        if (act === 'prev-month') return shiftMonth(-1);
        if (act === 'next-month') return shiftMonth(1);
        if (act === 'prev-year') return shiftYear(-1);
        if (act === 'next-year') return shiftYear(1);
        if (act === 'open-wallets') return openWalletsModal(null);
        if (act === 'add-wallet') return openWalletsModal('NEW');
        if (act === 'edit-rate') return openExchangeRateModal();
        if (act === 'goto-budgets') { ui.activeTab = 'budgets'; return render(); }
        if (act === 'goto-history') { ui.activeTab = 'history'; return render(); }
        if (act === 'goto-yearly-report') { ui.activeTab = 'reports'; ui.reportMode = 'yearly'; return render(); }
        if (act === 'edit-tx') return openTransactionModal(target.getAttribute('data-id'));
        if (act === 'hist-period') { ui.historyPeriod = target.getAttribute('data-val'); return render(); }
        if (act === 'hist-type') { ui.historyType = target.getAttribute('data-val'); return render(); }
        if (act === 'budget-mode') { ui.budgetMode = target.getAttribute('data-val'); return render(); }
        if (act === 'report-mode') { ui.reportMode = target.getAttribute('data-val'); return render(); }
        if (act === 'report-cat-type') { ui.reportCatType = target.getAttribute('data-val'); return render(); }
        if (act === 'edit-overall-budget') return openOverallBudgetModal(target.getAttribute('data-scope'));
        if (act === 'add-cat-budget') return openCategoryBudgetModal(target.getAttribute('data-scope'), null);
        if (act === 'edit-cat-budget') return openCategoryBudgetModal(target.getAttribute('data-scope'), target.getAttribute('data-cat'));
        if (act === 'add-recurring') return openRecurringModal(null);
        if (act === 'edit-recurring') return openRecurringModal(target.getAttribute('data-id'));
        if (act === 'toggle-recurring') {
          const item = state.recurring.find((r) => r.id === target.getAttribute('data-id'));
          if (item) { item.active = !item.active; saveState(); render(); }
          return;
        }
        if (act === 'apply-one-recurring') {
          const count = E.applyRecurringToMonth(state, ui.selectedYear, ui.selectedMonth, [target.getAttribute('data-id')]);
          if (count > 0) { saveState(); render(); showToast(t('toastAppliedRecurring')); }
          return;
        }
        if (act === 'apply-all-recurring') {
          const count = E.applyRecurringToMonth(state, ui.selectedYear, ui.selectedMonth);
          if (count > 0) { saveState(); render(); showToast(t('toastAppliedRecurring')); }
          return;
        }
        if (act === 'copy-prev-budget') {
          if (E.copyPreviousMonthBudget(state, ui.selectedYear, ui.selectedMonth)) {
            saveState(); render(); showToast(t('toastCopiedBudget'));
          } else {
            showToast(t('toastNoPrevBudget'));
          }
          return;
        }
        if (act === 'fill-all-months') {
          if (E.applyMonthlyBudgetToAllMonths(state, ui.selectedYear, ui.selectedMonth)) {
            saveState(); render(); showToast(t('toastCopiedBudget'));
          } else {
            showToast(t('toastNoMonthBudget'));
          }
          return;
        }
        if (act === 'apply-month-to-year') {
          const mBudget = E.getMonthlyBudgetProgress(state, ui.selectedYear, ui.selectedMonth, dispCurr());
          const hasAnyBudget = mBudget.overallLimit > 0 || mBudget.incomeGoal > 0 || mBudget.categories.some((c) => c.limit > 0);
          if (!hasAnyBudget) {
            showToast(t('toastNoMonthBudget'));
            return;
          }
          const yKey = String(ui.selectedYear);
          const cats = {};
          for (const c of mBudget.categories) {
            if (c.limit > 0) cats[c.categoryId] = { amount: E.roundCurrency(c.limit * 12, dispCurr()), currency: dispCurr() };
          }
          state.budgets.yearly[yKey] = {
            overallLimit: mBudget.overallLimit > 0 ? { amount: E.roundCurrency(mBudget.overallLimit * 12, dispCurr()), currency: dispCurr() } : null,
            incomeGoal: mBudget.incomeGoal > 0 ? { amount: E.roundCurrency(mBudget.incomeGoal * 12, dispCurr()), currency: dispCurr() } : null,
            categories: cats
          };
          saveState();
          ui.budgetMode = 'yearly';
          render();
          showToast(t('toastCopiedBudget'));
          return;
        }
        if (act === 'export-filtered-csv') {
          const csv = E.exportTransactionsCSV(state, {
            year: ui.historyPeriod === 'all' ? undefined : ui.selectedYear,
            month: ui.historyPeriod === 'month' ? ui.selectedMonth : undefined,
            type: ui.historyType,
            walletId: ui.historyWalletId,
            categoryId: ui.historyCategoryId,
            search: ui.historySearch
          });
          downloadFile(`my-wallet-transactions-${ui.selectedYear}.csv`, csv, 'text/csv;charset=utf-8;');
          return;
        }
        if (act === 'jump-month') {
          ui.selectedMonth = Number(target.getAttribute('data-month')) || ui.selectedMonth;
          ui.reportMode = 'monthly';
          return render();
        }
      }

      const monthBar = e.target.closest('.chart-month-group');
      if (monthBar) {
        ui.selectedMonth = Number(monthBar.getAttribute('data-month')) || ui.selectedMonth;
        render();
      }
    });

    main.addEventListener('input', (e) => {
      if (e.target.id === 'hist-search-input') {
        ui.historySearch = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const el = document.getElementById('hist-search-input');
        if (el) {
          el.focus();
          el.setSelectionRange(pos, pos);
        }
      }
    });

    main.addEventListener('change', (e) => {
      if (e.target.id === 'hist-wallet-filter') {
        ui.historyWalletId = e.target.value;
        render();
      } else if (e.target.id === 'hist-category-filter') {
        ui.historyCategoryId = e.target.value;
        render();
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      let swRefreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swRefreshing) return;
        swRefreshing = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
        reg.update().catch(() => {});
      }).catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      document.getElementById('btn-install-pwa').classList.remove('hidden');
    });
  }

  bindEvents();
  registerServiceWorker();
  render();
})();
