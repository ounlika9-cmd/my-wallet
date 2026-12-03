(function () {
  'use strict';

  const E = window.WalletEngine;
  const I = window.WalletI18n;
  const C = window.WalletCharts;
  const P = window.WalletPdf;
  const A = window.WalletAuth;

  let deferredInstallPrompt = null;

  const now = new Date();
  const ui = {
    activeTab: 'home',
    selectedYear: now.getFullYear(),
    selectedMonth: now.getMonth() + 1,
    budgetMode: 'monthly',
    reportMode: 'monthly',
    reportFocus: 'all',
    reportCatType: 'expense',
    historyPeriod: 'month',
    historyType: 'all',
    historyCurrency: 'all',
    historyWalletId: 'all',
    historyCategoryId: 'all',
    historySearch: ''
  };

  let currentAccount = null;
  let state = null;
  let toastTimer = null;
  let welcomeTimer = null;
  let welcomeFadeTimer = null;
  let pendingAvatarTarget = null;
  const authUi = {
    mode: 'register',
    lang: 'km',
    error: '',
    avatarDataUrl: '',
    draftName: '',
    draftUser: '',
    draftPhone: '',
    draftGmail: '',
    draftUSD: '0',
    draftKHR: '0'
  };

  function saveState() {
    if (!currentAccount || !state) return;
    try {
      A.saveUserState(localStorage, currentAccount.id, state);
    } catch (err) {
      console.warn('Failed to save user state:', err);
    }
    A.pushStateRemote(currentAccount.id, state);
  }

  function lang() {
    if (state && state.settings) {
      return state.settings.language === 'en' ? 'en' : 'km';
    }
    return authUi.lang === 'en' ? 'en' : 'km';
  }

  function t(key) {
    return I.t(lang(), key);
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderAvatarInner(displayName, avatarUrl) {
    if (typeof avatarUrl === 'string' && avatarUrl.startsWith('data:image/')) {
      return `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(displayName || 'Profile')}" />`;
    }
    const trimmed = String(displayName || '').trim();
    const initial = trimmed ? ([...trimmed][0] || '👤') : '👤';
    return `<span>${escapeHtml(initial.toUpperCase())}</span>`;
  }

  function compressAvatarFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || (file.type && !file.type.startsWith('image/'))) {
        reject(new Error('ERR_INVALID_IMAGE'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ERR_INVALID_IMAGE'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('ERR_INVALID_IMAGE'));
        img.onload = () => {
          if (!img.naturalWidth || !img.naturalHeight) {
            reject(new Error('ERR_INVALID_IMAGE'));
            return;
          }
          const size = 192;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('ERR_INVALID_IMAGE'));
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
          const side = Math.min(img.naturalWidth, img.naturalHeight);
          const sx = Math.floor((img.naturalWidth - side) / 2);
          const sy = Math.floor((img.naturalHeight - side) / 2);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function triggerAvatarPicker(target) {
    const input = document.getElementById('input-avatar-file');
    if (!input) return;
    pendingAvatarTarget = target;
    input.value = '';
    input.click();
  }

  function captureAuthDrafts() {
    const nameEl = document.getElementById('auth-name');
    const userEl = document.getElementById('auth-user');
    const phoneEl = document.getElementById('auth-phone');
    const gmailEl = document.getElementById('auth-gmail');
    const usdEl = document.getElementById('auth-init-usd');
    const khrEl = document.getElementById('auth-init-khr');
    if (nameEl) authUi.draftName = nameEl.value;
    if (userEl) authUi.draftUser = userEl.value;
    if (phoneEl) authUi.draftPhone = phoneEl.value;
    if (gmailEl) authUi.draftGmail = gmailEl.value;
    if (usdEl) authUi.draftUSD = usdEl.value;
    if (khrEl) authUi.draftKHR = khrEl.value;
  }

  function resetAuthDrafts() {
    authUi.avatarDataUrl = '';
    authUi.draftName = '';
    authUi.draftUser = '';
    authUi.draftPhone = '';
    authUi.draftGmail = '';
    authUi.draftUSD = '0';
    authUi.draftKHR = '0';
  }

  function isSettingsModalOpen() {
    const backdrop = document.getElementById('modal-backdrop');
    return Boolean(
      backdrop &&
      !backdrop.classList.contains('hidden') &&
      document.getElementById('btn-settings-pick-avatar')
    );
  }

  function syncAuthAvatarSlot() {
    const slot = document.getElementById('auth-avatar-slot');
    if (!slot) return;
    const nameEl = document.getElementById('auth-name');
    const previewName = nameEl ? nameEl.value : authUi.draftName;
    const hasImg = Boolean(authUi.avatarDataUrl);
    slot.innerHTML = `
      <div class="avatar-circle">${renderAvatarInner(previewName, authUi.avatarDataUrl)}</div>
      <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0;">
        <div style="font-size:0.78rem;font-weight:700;color:var(--text-secondary);">${escapeHtml(t('profilePhotoOptional'))}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="btn-auth-pick-avatar" class="btn btn-secondary btn-sm" type="button">📷 ${escapeHtml(t(hasImg ? 'changePhoto' : 'uploadPhoto'))}</button>
          ${hasImg ? `<button id="btn-auth-remove-avatar" class="btn btn-danger btn-sm" type="button">🗑️ ${escapeHtml(t('removePhoto'))}</button>` : ''}
        </div>
      </div>
    `;
    const pickBtn = document.getElementById('btn-auth-pick-avatar');
    if (pickBtn) {
      pickBtn.addEventListener('click', () => triggerAvatarPicker('auth'));
    }
    const remBtn = document.getElementById('btn-auth-remove-avatar');
    if (remBtn) {
      remBtn.addEventListener('click', () => {
        authUi.avatarDataUrl = '';
        syncAuthAvatarSlot();
      });
    }
  }

  function fmt(amount, currency, opts) {
    return E.formatMoney(amount, currency || 'USD', opts);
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
    const activeTheme = state && state.settings ? state.settings.theme : 'light';
    document.documentElement.setAttribute('data-theme', activeTheme === 'dark' ? 'dark' : 'light');
    document.documentElement.setAttribute('lang', lang());
  }

  function authErrorToMessage(code) {
    const map = {
      ERR_DISPLAY_NAME: 'errDisplayName',
      ERR_USERNAME_SHORT: 'errUsernameShort',
      ERR_PHONE_INVALID: 'errPhoneInvalid',
      ERR_GMAIL_INVALID: 'errGmailInvalid',
      ERR_PASSWORD_SHORT: 'errPasswordShort',
      ERR_NEGATIVE_BALANCE: 'errNegativeBalance',
      ERR_USER_EXISTS: 'errUserExists',
      ERR_PHONE_EXISTS: 'errPhoneExists',
      ERR_GMAIL_EXISTS: 'errGmailExists',
      ERR_INVALID_CREDENTIALS: 'errInvalidCredentials',
      ERR_WRONG_OLD_PASSWORD: 'errWrongOldPassword',
      ERR_USER_NOT_FOUND: 'errUserNotFound',
      ERR_ACCOUNT_CONTACT_MISMATCH: 'errAccountContactMismatch',
      ERR_SERVER_UNAVAILABLE: 'errServerUnavailable'
    };
    return t(map[code] || 'errInvalidCredentials');
  }

  function resetUiForSession() {
    const n = new Date();
    ui.activeTab = 'home';
    ui.selectedYear = n.getFullYear();
    ui.selectedMonth = n.getMonth() + 1;
    ui.budgetMode = 'monthly';
    ui.reportMode = 'monthly';
    ui.reportFocus = 'all';
    ui.reportCatType = 'expense';
    ui.historyPeriod = 'month';
    ui.historyType = 'all';
    ui.historyCurrency = 'all';
    ui.historyWalletId = 'all';
    ui.historyCategoryId = 'all';
    ui.historySearch = '';
  }

  function closeWelcomeSplash(immediate) {
    clearTimeout(welcomeTimer);
    clearTimeout(welcomeFadeTimer);
    welcomeTimer = null;
    welcomeFadeTimer = null;
    const el = document.getElementById('welcome-overlay');
    if (!el || el.classList.contains('hidden')) return;
    if (immediate) {
      el.classList.remove('is-closing');
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.add('is-closing');
    welcomeFadeTimer = setTimeout(() => {
      el.classList.remove('is-closing');
      el.classList.add('hidden');
      el.innerHTML = '';
    }, 220);
  }

  function showWelcomeSplash() {
    if (!currentAccount) return;
    const el = document.getElementById('welcome-overlay');
    if (!el) return;
    closeWelcomeSplash(true);
    el.innerHTML = `
      <div class="welcome-card">
        <div class="welcome-halo-wrap">
          <div class="welcome-rays" aria-hidden="true"></div>
          <div class="welcome-ring" aria-hidden="true"></div>
          <div class="welcome-avatar-circle">
            ${renderAvatarInner(currentAccount.displayName, currentAccount.avatar)}
          </div>
        </div>
        <div class="welcome-badge">✨ ${escapeHtml(t('appName'))}</div>
        <h2 class="welcome-title">
          ${escapeHtml(t('welcomePrefix'))}
          <span class="welcome-name">${escapeHtml(currentAccount.displayName)}</span>
          ${escapeHtml(t('welcomeSuffix'))}
        </h2>
        <p class="welcome-subnote">${escapeHtml(t('welcomeSubnote'))}</p>
        <button id="btn-welcome-continue" class="btn btn-primary welcome-cta" type="button">
          ✨ ${escapeHtml(t('welcomeContinueBtn'))}
        </button>
      </div>
    `;
    el.classList.remove('hidden');

    const cta = document.getElementById('btn-welcome-continue');
    if (cta) {
      cta.addEventListener('click', () => closeWelcomeSplash(false));
    }
    el.onclick = (e) => {
      if (e.target === el) closeWelcomeSplash(false);
    };
    welcomeTimer = setTimeout(() => closeWelcomeSplash(false), 4500);
  }

  function formatWalletOptionLabel(w) {
    if (!w) return '';
    const raw = I.getWalletLabel(w, lang());
    const badge = w.currency === 'USD' ? '($)' : '(៛)';
    return /\((៛|\$|KHR|USD)\)\s*$/i.test(raw) ? raw : `${raw} ${badge}`;
  }

  function enterAuthenticatedApp(sessionResult) {
    currentAccount = sessionResult.account;
    state = sessionResult.state;
    const repaired = typeof E.ensureDualCurrencyAccounts === 'function' && E.ensureDualCurrencyAccounts(state);
    resetAuthDrafts();
    resetUiForSession();
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('auth-screen').innerHTML = '';
    document.getElementById('app').classList.remove('hidden');
    if (repaired) saveState();
    render();
    showWelcomeSplash();
  }

  function handleLogout() {
    A.logoutSession(localStorage);
    currentAccount = null;
    state = null;
    resetAuthDrafts();
    closeWelcomeSplash(true);
    closeModal();
    document.getElementById('main-content').innerHTML = '';
    document.getElementById('app').classList.add('hidden');
    authUi.mode = A.hasAnyAccount(localStorage) ? 'login' : 'register';
    authUi.error = '';
    renderAuthScreen();
    showToast(t('toastLoggedOut'));
  }

  function renderAuthScreen() {
    applyThemeAndLangAttributes();
    const authEl = document.getElementById('auth-screen');
    const appEl = document.getElementById('app');
    appEl.classList.add('hidden');
    authEl.classList.remove('hidden');

    const isReg = authUi.mode !== 'login';
    const errHtml = authUi.error ? `<div class="auth-error">${escapeHtml(authUi.error)}</div>` : '';

    authEl.innerHTML = `
      <div class="auth-card khmer-ornate-card">
        <div class="auth-head">
          <div class="auth-brand">
            <div class="auth-logo">
              <img src="./icons/khmer-crest.png?v=20" alt="${escapeHtml(t('appName'))}" width="50" height="50" />
            </div>
            <div>
              <h1 style="margin:0;font-size:1.08rem;font-weight:800;">${escapeHtml(t('appName'))}</h1>
              <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(t('authTitle'))}</div>
            </div>
          </div>
          <button id="btn-auth-lang" class="chip-btn" type="button">${lang() === 'km' ? 'ខ្មែរ' : 'EN'}</button>
        </div>

        <p style="margin:0;font-size:0.8rem;color:var(--text-secondary);line-height:1.45;">
          🔒 ${escapeHtml(t('authSubtitle'))}
        </p>

        <div class="segmented">
          <button class="seg-btn ${isReg ? 'active' : ''}" data-auth-tab="register" type="button">${escapeHtml(t('registerTab'))}</button>
          <button class="seg-btn ${!isReg ? 'active' : ''}" data-auth-tab="login" type="button">${escapeHtml(t('loginTab'))}</button>
        </div>

        ${errHtml}

        <form id="auth-form" class="form-stack">
          ${isReg ? `
            <div class="avatar-upload-row" id="auth-avatar-slot"></div>
            <div class="form-group">
              <label for="auth-name">${escapeHtml(t('fullNameLabel'))}</label>
              <input id="auth-name" class="input" type="text" required value="${escapeHtml(authUi.draftName)}" placeholder="${escapeHtml(t('fullNamePlaceholder'))}" />
            </div>
          ` : ''}

          <div class="form-group">
            <label for="auth-user">${escapeHtml(isReg ? t('usernameLabel') : t('loginIdLabel'))}</label>
            <input id="auth-user" class="input" type="text" autocomplete="username" required value="${escapeHtml(authUi.draftUser)}" placeholder="${escapeHtml(isReg ? t('usernamePlaceholder') : t('loginIdPlaceholder'))}" />
          </div>

          ${isReg ? `
            <div class="form-group">
              <label for="auth-phone">📞 ${escapeHtml(t('phoneLabel'))}</label>
              <input id="auth-phone" class="input" type="tel" autocomplete="tel" required value="${escapeHtml(authUi.draftPhone)}" placeholder="${escapeHtml(t('phonePlaceholder'))}" />
            </div>
            <div class="form-group">
              <label for="auth-gmail">📧 ${escapeHtml(t('gmailLabel'))}</label>
              <input id="auth-gmail" class="input" type="email" autocomplete="email" required value="${escapeHtml(authUi.draftGmail)}" placeholder="${escapeHtml(t('gmailPlaceholder'))}" />
            </div>
          ` : ''}

          <div class="form-group">
            <label for="auth-pass">${escapeHtml(t('passwordLabel'))}</label>
            <input id="auth-pass" class="input" type="password" autocomplete="${isReg ? 'new-password' : 'current-password'}" required placeholder="${escapeHtml(t('passwordPlaceholder'))}" />
          </div>

          ${isReg ? `
            <div class="card" style="padding:11px;background:var(--bg-card-alt);">
              <div style="font-size:0.78rem;font-weight:700;margin-bottom:8px;">💰 ${escapeHtml(t('startingBalancesTitle'))}</div>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="auth-init-khr">${escapeHtml(t('startingKhrLabel'))}</label>
                  <input id="auth-init-khr" class="input" type="number" step="100" min="0" value="${escapeHtml(authUi.draftKHR)}" placeholder="0" />
                </div>
                <div class="form-group">
                  <label for="auth-init-usd">${escapeHtml(t('startingUsdLabel'))}</label>
                  <input id="auth-init-usd" class="input" type="number" step="any" min="0" value="${escapeHtml(authUi.draftUSD)}" placeholder="0" />
                </div>
              </div>
            </div>
          ` : ''}

          <button class="btn btn-primary" type="submit" style="padding:12px;">
            ${escapeHtml(isReg ? t('registerSubmitBtn') : t('loginSubmitBtn'))}
          </button>
        </form>

        ${!isReg ? `
          <button id="btn-forgot-password" class="link-btn" type="button" style="text-align:center;font-size:0.8rem;padding:4px 0;">
            🔑 ${escapeHtml(t('forgotPasswordLink'))}
          </button>
        ` : ''}

        <p class="auth-note">${escapeHtml(t('authRememberNote'))}</p>
      </div>
    `;

    if (isReg) {
      syncAuthAvatarSlot();
      const nameInput = document.getElementById('auth-name');
      if (nameInput) {
        nameInput.addEventListener('input', () => {
          if (!authUi.avatarDataUrl) syncAuthAvatarSlot();
        });
      }
    }

    const forgotBtn = document.getElementById('btn-forgot-password');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', () => {
        const typedLogin = ((document.getElementById('auth-user') && document.getElementById('auth-user').value) || '').trim();
        const prefillGmail = typedLogin.includes('@') ? typedLogin : '';
        const prefillPhone = (!typedLogin.includes('@') && /[0-9០-៩]{6,}/.test(typedLogin)) ? typedLogin : '';
        const prefillUser = (!typedLogin.includes('@') && !prefillPhone) ? typedLogin : '';
        openModal(`
          <div class="modal-header">
            <h3 class="modal-title">🔑 ${escapeHtml(t('forgotTitle'))}</h3>
            <button class="icon-btn" data-action="close-modal" type="button">✕</button>
          </div>
          <p style="margin:0 0 12px;font-size:0.82rem;color:var(--text-secondary);line-height:1.45;">
            ${escapeHtml(t('forgotSubtitle'))}
          </p>
          <div id="forgot-msg" class="auth-error hidden" style="margin-bottom:10px;"></div>
          <div id="forgot-result-box" class="hidden" style="margin-bottom:12px;padding:14px;border-radius:14px;background:var(--primary-soft);border:1.5px dashed var(--primary);text-align:center;">
            <div id="forgot-new-passcode" style="font-size:1.65rem;font-weight:800;letter-spacing:4px;color:var(--primary);user-select:all;margin-bottom:10px;"></div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button id="btn-copy-passcode" class="btn btn-secondary btn-sm" type="button">📋 ${escapeHtml(t('copyCodeBtn'))}</button>
              <button id="btn-fill-login" class="btn btn-primary btn-sm" type="button">➡️ ${escapeHtml(t('useCodeToLoginBtn'))}</button>
            </div>
          </div>
          <form id="forgot-form" class="form-stack">
            <div class="form-group">
              <label for="forgot-user">👤 ${escapeHtml(t('usernameLabel'))}</label>
              <input id="forgot-user" class="input" type="text" autocomplete="username" required value="${escapeHtml(prefillUser)}" placeholder="${escapeHtml(t('usernamePlaceholder'))}" />
            </div>
            <div class="form-group">
              <label for="forgot-phone">📞 ${escapeHtml(t('phoneLabel'))}</label>
              <input id="forgot-phone" class="input" type="tel" autocomplete="tel" required value="${escapeHtml(prefillPhone)}" placeholder="${escapeHtml(t('phonePlaceholder'))}" />
            </div>
            <div class="form-group">
              <label for="forgot-gmail">📧 ${escapeHtml(t('gmailLabel'))}</label>
              <input id="forgot-gmail" class="input" type="email" autocomplete="email" required value="${escapeHtml(prefillGmail)}" placeholder="${escapeHtml(t('gmailPlaceholder'))}" />
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" data-action="close-modal" type="button">${escapeHtml(t('cancel'))}</button>
              <button id="btn-forgot-submit" class="btn btn-primary" type="submit">🔑 ${escapeHtml(t('forgotSubmitBtn'))}</button>
            </div>
          </form>
        `);

        document.getElementById('forgot-form').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const btn = document.getElementById('btn-forgot-submit');
          const msgEl = document.getElementById('forgot-msg');
          const resBox = document.getElementById('forgot-result-box');
          if (btn) btn.disabled = true;
          if (msgEl) {
            msgEl.className = 'auth-error hidden';
            msgEl.textContent = '';
          }
          if (resBox) resBox.classList.add('hidden');
          try {
            const uname = document.getElementById('forgot-user').value;
            const phone = document.getElementById('forgot-phone').value;
            const gmail = document.getElementById('forgot-gmail').value;
            const res = await A.requestAutoPasswordReset(uname, phone, gmail);
            const code = (res && res.newPasscode) || '';
            if (msgEl) {
              msgEl.className = 'auth-success';
              msgEl.textContent = `✅ ${t('forgotSuccessMsg')}`;
            }
            const codeEl = document.getElementById('forgot-new-passcode');
            if (codeEl) codeEl.textContent = code;
            if (resBox) resBox.classList.remove('hidden');
            if (btn) btn.classList.add('hidden');
            const copyBtn = document.getElementById('btn-copy-passcode');
            if (copyBtn) {
              copyBtn.onclick = async () => {
                try {
                  if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(code);
                  }
                } catch (_) {}
                showToast(`✅ ${t('codeCopiedToast')}`);
              };
            }
            const fillBtn = document.getElementById('btn-fill-login');
            if (fillBtn) {
              fillBtn.onclick = () => {
                const authUserInput = document.getElementById('auth-user');
                const authPassInput = document.getElementById('auth-pass');
                if (authUserInput) authUserInput.value = (res && res.username) || uname.trim();
                if (authPassInput) authPassInput.value = code;
                closeModal();
                if (authPassInput) authPassInput.focus();
              };
            }
          } catch (err) {
            if (btn) btn.disabled = false;
            if (msgEl) {
              msgEl.className = 'auth-error';
              msgEl.textContent = authErrorToMessage(err && err.message);
            }
          }
        });
      });
    }

    document.getElementById('btn-auth-lang').addEventListener('click', () => {
      captureAuthDrafts();
      authUi.lang = authUi.lang === 'km' ? 'en' : 'km';
      authUi.error = '';
      renderAuthScreen();
    });

    authEl.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authUi.mode = btn.getAttribute('data-auth-tab');
        authUi.error = '';
        resetAuthDrafts();
        renderAuthScreen();
      });
    });

    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formEl = e.currentTarget;
      const submitBtn = formEl.querySelector('button[type="submit"]');
      if (submitBtn && submitBtn.disabled) return;
      if (submitBtn) submitBtn.disabled = true;
      authUi.error = '';
      const username = document.getElementById('auth-user').value;
      const password = document.getElementById('auth-pass').value;
      try {
        if (isReg) {
          const displayName = document.getElementById('auth-name').value;
          const phone = document.getElementById('auth-phone').value;
          const gmail = document.getElementById('auth-gmail').value;
          const initialUSD = Number(document.getElementById('auth-init-usd').value) || 0;
          const initialKHR = Number(document.getElementById('auth-init-khr').value) || 0;
          const res = await A.registerWithSync(localStorage, E, {
            displayName,
            username,
            phone,
            gmail,
            password,
            initialUSD,
            initialKHR,
            avatarDataUrl: authUi.avatarDataUrl,
            language: authUi.lang,
            theme: 'light'
          });
          enterAuthenticatedApp(res);
        } else {
          const res = await A.loginWithSync(localStorage, E, { username, password });
          enterAuthenticatedApp(res);
        }
      } catch (err) {
        if (submitBtn) submitBtn.disabled = false;
        captureAuthDrafts();
        authUi.error = authErrorToMessage(err && err.message);
        renderAuthScreen();
      }
    });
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
    if (!state || !currentAccount) return;
    applyThemeAndLangAttributes();
    document.getElementById('header-title').textContent = t('appName');
    document.getElementById('header-subtitle').textContent = `👤 ${currentAccount.displayName} · ${t('appSubtitle')}`;
    document.getElementById('btn-toggle-lang').textContent = lang() === 'km' ? 'ខ្មែរ' : 'EN';
    document.getElementById('btn-toggle-theme').textContent = state.settings.theme === 'dark' ? '☀️' : '🌙';
    document.getElementById('lbl-install-short').textContent = t('installBtn');

    document.querySelectorAll('.nav-item').forEach((btn) => {
      const tab = btn.getAttribute('data-tab');
      btn.classList.toggle('active', tab === ui.activeTab);
      const labelEl = btn.querySelector('[data-i18n]');
      if (labelEl) labelEl.textContent = t(labelEl.getAttribute('data-i18n'));
    });
  }

  function renderKbachWing(flip) {
    return `
      <svg class="kbach-wing${flip ? ' flip' : ''}" viewBox="0 0 64 24" aria-hidden="true">
        <defs>
          <linearGradient id="kbGold${flip ? 'R' : 'L'}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fae59f"/>
            <stop offset="55%" stop-color="#d7a440"/>
            <stop offset="100%" stop-color="#9e6d1c"/>
          </linearGradient>
        </defs>
        <path fill="url(#kbGold${flip ? 'R' : 'L'})" d="M62,13 C52,13 46,6 37,5 C30,4 26,8 22,11 C27,9 32,9 37,11 C31,12 24,13 15,11 C19,7 22,4 27,3 C18,2 11,7 4,12 C11,16 20,19 31,18 C25,16 21,15 18,14 C27,15 35,15 43,14 C48,14 54,15 62,13 Z"/>
        <circle cx="57" cy="13" r="2.1" fill="#fae59f"/>
      </svg>
    `;
  }

  function renderPeriodBar(mode) {
    const label = mode === 'year'
      ? `${ui.selectedYear}`
      : I.getMonthLabel(lang(), ui.selectedMonth, ui.selectedYear);
    return `
      <div class="period-bar khmer-period-bar">
        <button class="period-nav-btn" data-action="${mode === 'year' ? 'prev-year' : 'prev-month'}" type="button" aria-label="Previous">‹</button>
        <div class="period-label-wrap">
          ${renderKbachWing(false)}
          <div class="period-label">${escapeHtml(label)}</div>
          ${renderKbachWing(true)}
        </div>
        <button class="period-nav-btn" data-action="${mode === 'year' ? 'next-year' : 'next-month'}" type="button" aria-label="Next">›</button>
      </div>
    `;
  }

  function renderDualValStack(usdVal, khrVal, mode) {
    const clsFor = (val) => {
      if (mode === 'income') return 'text-income';
      if (mode === 'expense') return 'text-expense';
      if (mode === 'signed') return val >= 0 ? 'text-income' : 'text-expense';
      return '';
    };
    return `
      <div class="dual-val-stack">
        <div class="dual-val-main ${clsFor(khrVal)}">${escapeHtml(fmt(khrVal, 'KHR'))}</div>
        <div class="dual-val-sub ${clsFor(usdVal)}">${escapeHtml(fmt(usdVal, 'USD'))}</div>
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

  function renderDualBudgetSummaryBlocks(dualBudget, titlePrefix) {
    const usd = dualBudget.USD;
    const khr = dualBudget.KHR;
    const hasUSD = usd.overallLimit > 0;
    const hasKHR = khr.overallLimit > 0;
    if (!hasUSD && !hasKHR) {
      return `
        <div class="progress-wrap">
          <div class="progress-meta">
            <span>${escapeHtml(titlePrefix)}</span>
            <span class="badge badge-neutral">${escapeHtml(t('unset'))}</span>
          </div>
          <div class="progress-track"><div class="progress-fill fill-safe" style="width:0%"></div></div>
        </div>
      `;
    }
    let html = '';
    if (hasKHR) html += renderProgressBlock(`${titlePrefix} (៛)`, khr.spent, khr.overallLimit, khr.percent, khr.status, 'KHR');
    if (hasUSD) html += renderProgressBlock(`${titlePrefix} ($)`, usd.spent, usd.overallLimit, usd.percent, usd.status, 'USD');
    return html;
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

    const transferTargetHtml = (tx.type === 'transfer' && tx.toCurrency && tx.toCurrency !== tx.currency)
      ? `<div class="tx-conv">→ ${escapeHtml(fmt(tx.toAmount || 0, tx.toCurrency))}</div>`
      : '';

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
          ${transferTargetHtml}
        </div>
      </div>
    `;
  }

  function renderHome() {
    const sepBal = E.getSeparateNetBalances(state);
    const walletBalances = E.getWalletBalances(state);
    const mSum = E.getMonthlySummary(state, ui.selectedYear, ui.selectedMonth, 'USD');
    const mDualBudget = E.getDualBudgetProgress(state, ui.selectedYear, ui.selectedMonth, false);
    const pendingRec = E.getPendingRecurringForMonth(state, ui.selectedYear, ui.selectedMonth);

    const mUsd = mSum.byCurrency.USD;
    const mKhr = mSum.byCurrency.KHR;

    const walletPillsHtml = walletBalances.map((entry) => `
      <button class="wallet-pill" data-action="open-wallets" type="button">
        <div class="wallet-pill-top">
          <span>${escapeHtml(entry.wallet.icon || '💳')}</span>
          <span>${escapeHtml(formatWalletOptionLabel(entry.wallet))}</span>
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
      <section class="hero-card khmer-hero-card">
        <img class="hero-goddess-art" src="./icons/khmer-apsara.png?v=17" alt="" aria-hidden="true" />
        <div class="hero-top">
          <div class="hero-profile-row">
            <button id="btn-hero-avatar" class="hero-avatar-btn" data-action="pick-avatar" type="button" title="${escapeHtml(t(currentAccount && currentAccount.avatar ? 'changePhoto' : 'uploadPhoto'))}" aria-label="${escapeHtml(t(currentAccount && currentAccount.avatar ? 'changePhoto' : 'uploadPhoto'))}">
              ${renderAvatarInner(currentAccount ? currentAccount.displayName : '', currentAccount ? currentAccount.avatar : '')}
              <span class="hero-avatar-cam" aria-hidden="true">📷</span>
            </button>
            <div style="min-width:0;">
              <div class="hero-greeting">👋 ${escapeHtml(t('greetingPrefix'))} ${escapeHtml(currentAccount ? currentAccount.displayName : '')}</div>
              <div class="hero-label">${escapeHtml(t('totalBalance'))}</div>
            </div>
          </div>
        </div>
        <div class="hero-dual-grid">
          <div class="hero-curr-box">
            <div class="hero-curr-tag">🇰🇭 ${escapeHtml(t('khrBalance'))}</div>
            <div class="hero-curr-val">${escapeHtml(fmt(sepBal.KHR, 'KHR'))}</div>
          </div>
          <div class="hero-curr-box">
            <div class="hero-curr-tag">💵 ${escapeHtml(t('usdBalance'))}</div>
            <div class="hero-curr-val">${escapeHtml(fmt(sepBal.USD, 'USD'))}</div>
          </div>
        </div>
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
          <div class="stat-box stat-box-clickable" data-action="goto-monthly-income" role="button" tabindex="0">
            <div class="stat-label">↗ ${escapeHtml(t('income'))} ›</div>
            ${renderDualValStack(mUsd.income, mKhr.income, 'income')}
          </div>
          <div class="stat-box stat-box-clickable is-expense" data-action="goto-monthly-expense" role="button" tabindex="0">
            <div class="stat-label">↘ ${escapeHtml(t('expense'))} ›</div>
            ${renderDualValStack(mUsd.expense, mKhr.expense, 'expense')}
          </div>
          <div class="stat-box stat-box-clickable is-combined" data-action="goto-monthly-combined" role="button" tabindex="0">
            <div class="stat-label">💰 ${escapeHtml(t('netBalance'))} ›</div>
            ${renderDualValStack(mUsd.net, mKhr.net, 'signed')}
          </div>
        </div>
        <div class="panel-quick-strip">
          <button class="panel-quick-btn quick-inc" data-action="goto-monthly-income" type="button">↗ ${escapeHtml(t('incomePanel'))}</button>
          <button class="panel-quick-btn quick-exp" data-action="goto-monthly-expense" type="button">↘ ${escapeHtml(t('expensePanel'))}</button>
          <button class="panel-quick-btn quick-all" data-action="goto-monthly-combined" type="button">📊 ${escapeHtml(t('combinedAnalysisPanel'))}</button>
        </div>
        ${renderDualBudgetSummaryBlocks(mDualBudget, t('monthlyBudget'))}
      </section>
    `;
  }

  function renderHistory() {
    const filters = {
      year: ui.historyPeriod === 'all' ? undefined : ui.selectedYear,
      month: ui.historyPeriod === 'month' ? ui.selectedMonth : undefined,
      type: ui.historyType,
      currency: ui.historyCurrency,
      walletId: ui.historyWalletId,
      categoryId: ui.historyCategoryId,
      search: ui.historySearch
    };

    const txs = E.filterTransactions(state, filters);
    let usdIncome = 0;
    let usdExpense = 0;
    let khrIncome = 0;
    let khrExpense = 0;
    for (const tx of txs) {
      const amt = Number(tx.amount) || 0;
      const isKHR = E.normalizeCurrency(tx.currency) === 'KHR';
      if (tx.type === 'income') {
        if (isKHR) khrIncome += amt; else usdIncome += amt;
      } else if (tx.type === 'expense') {
        if (isKHR) khrExpense += amt; else usdExpense += amt;
      }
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

        <div class="pill-filters">
          ${['all', 'KHR', 'USD'].map((cc) => `
            <button class="filter-pill ${ui.historyCurrency === cc ? 'active' : ''}" data-action="hist-curr" data-val="${cc}" type="button">
              ${cc === 'all' ? escapeHtml(t('allCurrencies')) : (cc === 'KHR' ? 'KHR (៛)' : 'USD ($)')}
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
            ${renderDualValStack(usdIncome, khrIncome, 'income')}
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('expense'))}</div>
            ${renderDualValStack(usdExpense, khrExpense, 'expense')}
          </div>
          <div class="stat-box">
            <div class="stat-label">${txs.length} ${escapeHtml(t('transactionsCount'))}</div>
            ${renderDualValStack(usdIncome - usdExpense, khrIncome - khrExpense, 'signed')}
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
            <span class="badge badge-neutral">${curr === 'USD' ? '$' : '៛'}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="badge ${badgeClass}">${hasLimit ? `${item.percent.toFixed(0)}%` : t('unset')}</span>
            <button class="btn btn-secondary btn-sm" data-action="edit-cat-budget" data-scope="${scopeMode}" data-cat="${escapeHtml(item.categoryId)}" data-curr="${curr}" type="button">✏️</button>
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

  function renderCurrencyBudgetBlock(prog, cCode) {
    const tag = cCode === 'USD' ? t('usdSection') : t('khrSection');
    const hasSpend = prog.overallLimit > 0 || prog.spent > 0;
    const hasIncome = prog.incomeGoal > 0;
    if (!hasSpend && !hasIncome) return '';
    return `
      <div class="curr-split-block">
        <div class="section-curr-head">
          <span style="font-size:0.8rem;font-weight:700;color:var(--text-secondary);">${escapeHtml(tag)}</span>
        </div>
        ${renderProgressBlock(t('spendingLimit'), prog.spent, prog.overallLimit, prog.percent, prog.status, cCode)}
        ${hasIncome ? `
          <div class="progress-wrap">
            <div class="progress-meta">
              <span>${escapeHtml(t('incomeGoal'))}</span>
              <span class="badge badge-primary">${prog.incomePercent.toFixed(0)}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill fill-primary" style="width:${Math.min(100, prog.incomePercent)}%"></div>
            </div>
            <div style="font-size:0.74rem;color:var(--text-muted);margin-top:4px;">
              ${escapeHtml(fmt(prog.actualIncome, cCode))} / ${escapeHtml(fmt(prog.incomeGoal, cCode))}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderBudgets() {
    const segmented = `
      <div class="segmented">
        <button class="seg-btn ${ui.budgetMode === 'monthly' ? 'active' : ''}" data-action="budget-mode" data-val="monthly" type="button">${escapeHtml(t('monthlyBudget'))}</button>
        <button class="seg-btn ${ui.budgetMode === 'yearly' ? 'active' : ''}" data-action="budget-mode" data-val="yearly" type="button">${escapeHtml(t('yearlyBudget'))}</button>
        <button class="seg-btn ${ui.budgetMode === 'recurring' ? 'active' : ''}" data-action="budget-mode" data-val="recurring" type="button">${escapeHtml(t('recurringTitle').split(' ')[0])}</button>
      </div>
    `;

    if (ui.budgetMode === 'monthly' || ui.budgetMode === 'yearly') {
      const isYearly = ui.budgetMode === 'yearly';
      const dual = E.getDualBudgetProgress(state, ui.selectedYear, ui.selectedMonth, isYearly);
      const usdBlock = renderCurrencyBudgetBlock(dual.USD, 'USD');
      const khrBlock = renderCurrencyBudgetBlock(dual.KHR, 'KHR');
      const overallHtml = (khrBlock || usdBlock)
        ? `${khrBlock}${usdBlock}`
        : `<div class="empty-state" style="padding:14px 8px;">${escapeHtml(t('noBudgetSet'))}</div>`;

      const catCards = [
        ...dual.KHR.categories.map((item) => renderBudgetCategoryCard(item, ui.budgetMode, 'KHR')),
        ...dual.USD.categories.map((item) => renderBudgetCategoryCard(item, ui.budgetMode, 'USD'))
      ];

      const sourceBadge = isYearly
        ? `<span class="badge badge-neutral" style="margin-top:4px;">${escapeHtml(dual.USD.source === 'derived' || dual.KHR.source === 'derived' ? t('derivedFromMonths') : (dual.USD.source === 'explicit' || dual.KHR.source === 'explicit' ? t('explicitYearly') : t('unset')))}</span>`
        : '';

      return `
        ${segmented}
        ${renderPeriodBar(isYearly ? 'year' : 'month')}

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${isYearly ? '🗓️' : '🎯'} ${escapeHtml(isYearly ? `${t('yearlyBudget')} (${ui.selectedYear})` : t('monthlyBudget'))}</h2>
              ${sourceBadge}
            </div>
            <button class="btn btn-primary btn-sm" data-action="edit-overall-budget" data-scope="${ui.budgetMode}" type="button">${escapeHtml(t('editOverallBudget'))}</button>
          </div>
          ${overallHtml}
          ${!isYearly ? `
            <div class="action-chips" style="margin-top:12px;">
              <button class="btn btn-secondary btn-sm" data-action="copy-prev-budget" type="button">📋 ${escapeHtml(t('copyPrevMonth'))}</button>
              <button class="btn btn-secondary btn-sm" data-action="fill-all-months" type="button">🗓️ ${escapeHtml(t('fillAllMonths'))}</button>
              <button class="btn btn-secondary btn-sm" data-action="apply-month-to-year" type="button">⚡ ${escapeHtml(t('applyToYear'))}</button>
            </div>
          ` : ''}
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📂 ${escapeHtml(t('categoryBudgets'))}</h2>
            <button class="btn btn-primary btn-sm" data-action="add-cat-budget" data-scope="${ui.budgetMode}" type="button">＋ ${escapeHtml(t('addCategoryBudget'))}</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${catCards.length > 0 ? catCards.join('') : `<div class="empty-state">${escapeHtml(t('noBudgetSet'))}</div>`}
          </div>
        </section>
      `;
    }

    // Recurring tab inside Budgets
    const proj = E.getRecurringProjectionsDual(state);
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
            <div class="stat-val text-income" style="font-size:0.84rem;">+${escapeHtml(fmt(proj.USD.monthlyIncome, 'USD'))} · +${escapeHtml(fmt(proj.KHR.monthlyIncome, 'KHR'))}</div>
            <div class="stat-val text-expense" style="font-size:0.84rem;">-${escapeHtml(fmt(proj.USD.monthlyExpense, 'USD'))} · -${escapeHtml(fmt(proj.KHR.monthlyExpense, 'KHR'))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('projectedYearlyRecurring'))}</div>
            <div class="stat-val text-income" style="font-size:0.84rem;">+${escapeHtml(fmt(proj.USD.yearlyIncome, 'USD'))} · +${escapeHtml(fmt(proj.KHR.yearlyIncome, 'KHR'))}</div>
            <div class="stat-val text-expense" style="font-size:0.84rem;">-${escapeHtml(fmt(proj.USD.yearlyExpense, 'USD'))} · -${escapeHtml(fmt(proj.KHR.yearlyExpense, 'KHR'))}</div>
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

  function renderCategoryBreakdownForCurrency(catMap, total, curr, fixedType) {
    const activeType = fixedType || ui.reportCatType;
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

    const centerText = `${curr === 'USD' ? '$' : '៛'} ${activeType === 'income' ? t('income') : t('expense')}`;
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
      <div class="curr-split-block">
        <div class="section-curr-head">
          <span class="badge badge-neutral">${escapeHtml(curr === 'USD' ? t('usdSection') : t('khrSection'))}</span>
          <span style="font-weight:800;font-size:0.86rem;">${escapeHtml(fmt(total, curr))}</span>
        </div>
        <div class="donut-layout">
          <div class="donut-box">${donutSvg}</div>
          <div class="legend-list">${legendHtml}</div>
        </div>
      </div>
    `;
  }

  function renderDualCategoryBreakdownCard(usdData, khrData, fixedType) {
    const activeType = fixedType || ui.reportCatType;
    const usdMap = activeType === 'income' ? usdData.categoryTotals.income : usdData.categoryTotals.expense;
    const usdTotal = activeType === 'income' ? usdData.income : usdData.expense;
    const khrMap = activeType === 'income' ? khrData.categoryTotals.income : khrData.categoryTotals.expense;
    const khrTotal = activeType === 'income' ? khrData.income : khrData.expense;

    const toggleHtml = fixedType
      ? ''
      : `<div class="pill-filters">
          <button class="filter-pill ${ui.reportCatType === 'expense' ? 'active' : ''}" data-action="report-cat-type" data-val="expense" type="button">${escapeHtml(t('expense'))}</button>
          <button class="filter-pill ${ui.reportCatType === 'income' ? 'active' : ''}" data-action="report-cat-type" data-val="income" type="button">${escapeHtml(t('income'))}</button>
        </div>`;

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🍩 ${escapeHtml(t('categoryBreakdown'))} (៛ &amp; $)</h2>
          ${toggleHtml}
        </div>
        ${renderCategoryBreakdownForCurrency(khrMap, khrTotal, 'KHR', activeType)}
        ${renderCategoryBreakdownForCurrency(usdMap, usdTotal, 'USD', activeType)}
      </section>
    `;
  }

  function renderCombinedComparisonCard(usd, khr) {
    const renderBlock = (data, curr) => {
      const maxVal = Math.max(data.income, data.expense, 1);
      const incPct = (data.income / maxVal) * 100;
      const expPct = (data.expense / maxVal) * 100;
      const ratio = data.income > 0 ? Math.round((data.expense / data.income) * 1000) / 10 : (data.expense > 0 ? 100 : 0);
      return `
        <div class="curr-split-block">
          <div class="section-curr-head">
            <span class="badge badge-neutral">${escapeHtml(curr === 'USD' ? t('usdSection') : t('khrSection'))}</span>
            <span style="font-size:0.76rem;color:var(--text-muted);">
              ${escapeHtml(t('savingsRate'))}: <strong>${data.savingsRate}%</strong> · ${escapeHtml(t('expenseRatio'))}: <strong>${ratio}%</strong>
            </span>
          </div>
          <div class="progress-wrap" style="margin-top:4px;">
            <div class="progress-meta">
              <span class="text-income" style="font-weight:700;">↗ ${escapeHtml(t('income'))}</span>
              <span class="text-income" style="font-weight:800;">${escapeHtml(fmt(data.income, curr))}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill fill-safe" style="width:${data.income > 0 ? Math.max(2, incPct) : 0}%"></div>
            </div>
          </div>
          <div class="progress-wrap" style="margin-top:8px;">
            <div class="progress-meta">
              <span class="text-expense" style="font-weight:700;">↘ ${escapeHtml(t('expense'))}</span>
              <span class="text-expense" style="font-weight:800;">${escapeHtml(fmt(data.expense, curr))}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill fill-over" style="width:${data.expense > 0 ? Math.max(2, expPct) : 0}%"></div>
            </div>
          </div>
        </div>
      `;
    };

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">⚖️ ${escapeHtml(t('combinedCompareTitle'))} (៛ &amp; $)</h2>
        </div>
        ${renderBlock(khr, 'KHR')}
        ${renderBlock(usd, 'USD')}
      </section>
    `;
  }

  function renderReports() {
    const seg = `
      <div class="segmented">
        <button class="seg-btn ${ui.reportMode === 'monthly' ? 'active' : ''}" data-action="report-mode" data-val="monthly" type="button">${escapeHtml(t('reportsMonthly'))}</button>
        <button class="seg-btn ${ui.reportMode === 'yearly' ? 'active' : ''}" data-action="report-mode" data-val="yearly" type="button">${escapeHtml(t('reportsYearly'))}</button>
      </div>
    `;

    const focusTabs = `
      <div class="segmented">
        <button class="seg-btn ${ui.reportFocus === 'income' ? 'active' : ''}" data-action="report-focus" data-val="income" type="button">↗ ${escapeHtml(t('incomePanel'))}</button>
        <button class="seg-btn ${ui.reportFocus === 'expense' ? 'active' : ''}" data-action="report-focus" data-val="expense" type="button">↘ ${escapeHtml(t('expensePanel'))}</button>
        <button class="seg-btn ${ui.reportFocus === 'all' ? 'active' : ''}" data-action="report-focus" data-val="all" type="button">📊 ${escapeHtml(t('combinedAnalysisPanel'))}</button>
      </div>
    `;

    const pdfBtnLabel = ui.reportFocus === 'income'
      ? t('downloadIncomePdf')
      : (ui.reportFocus === 'expense' ? t('downloadExpensePdf') : t('downloadPdf'));
    const pdfBtnClass = ui.reportFocus === 'income'
      ? 'btn-income'
      : (ui.reportFocus === 'expense' ? 'btn-danger' : 'btn-primary');

    const actionsBar = `
      <div class="report-actions">
        <button class="btn ${pdfBtnClass} btn-sm" data-action="download-pdf" type="button">📄 ${escapeHtml(pdfBtnLabel)}</button>
        <button class="btn btn-secondary btn-sm" data-action="print-report" type="button">🖨️ ${escapeHtml(t('printReport'))}</button>
        <button class="btn btn-secondary btn-sm" data-action="export-report-csv" type="button">📊 ${escapeHtml(t('exportCSV'))}</button>
      </div>
    `;

    if (ui.reportMode === 'monthly') {
      const mSum = E.getMonthlySummary(state, ui.selectedYear, ui.selectedMonth, 'USD');
      const usd = mSum.byCurrency.USD;
      const khr = mSum.byCurrency.KHR;

      if (ui.reportFocus !== 'all') {
        const isInc = ui.reportFocus === 'income';
        const valUSD = isInc ? usd.income : usd.expense;
        const valKHR = isInc ? khr.income : khr.expense;
        const valClass = isInc ? 'text-income' : 'text-expense';
        const txs = E.filterTransactions(state, { year: ui.selectedYear, month: ui.selectedMonth, type: ui.reportFocus });

        return `
          ${seg}
          ${renderPeriodBar('month')}
          ${focusTabs}
          ${actionsBar}

          <section class="kpi-grid-3">
            <div class="stat-box">
              <div class="stat-label">${escapeHtml(t('khrBalance'))}</div>
              <div class="stat-val ${valClass}">${escapeHtml(fmt(valKHR, 'KHR'))}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">${escapeHtml(t('usdBalance'))}</div>
              <div class="stat-val ${valClass}">${escapeHtml(fmt(valUSD, 'USD'))}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">${escapeHtml(t(isInc ? 'incomeTransactions' : 'expenseTransactions'))}</div>
              <div class="stat-val">${txs.length}</div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${isInc ? '📈' : '📉'} ${escapeHtml(t(isInc ? 'dailyIncome' : 'dailySpending'))} (៛ &amp; $)</h2>
            </div>
            <div class="curr-split-block">
              <div class="section-curr-head">
                <span class="badge badge-neutral">${escapeHtml(t('khrSection'))}</span>
                <span class="${valClass}" style="font-weight:700;font-size:0.82rem;">${escapeHtml(fmt(valKHR, 'KHR'))}</span>
              </div>
              ${C.renderDailyBarChart(khr.dailyTotals, 'KHR', lang(), { field: ui.reportFocus })}
            </div>
            <div class="curr-split-block">
              <div class="section-curr-head">
                <span class="badge badge-neutral">${escapeHtml(t('usdSection'))}</span>
                <span class="${valClass}" style="font-weight:700;font-size:0.82rem;">${escapeHtml(fmt(valUSD, 'USD'))}</span>
              </div>
              ${C.renderDailyBarChart(usd.dailyTotals, 'USD', lang(), { field: ui.reportFocus })}
            </div>
          </section>

          ${renderDualCategoryBreakdownCard(usd, khr, ui.reportFocus)}

          <section class="card">
            <div class="card-header">
              <h2 class="card-title">🧾 ${escapeHtml(t(isInc ? 'incomeTransactions' : 'expenseTransactions'))} (${txs.length})</h2>
              <button class="btn ${isInc ? 'btn-income' : 'btn-danger'} btn-sm" data-action="${isInc ? 'add-income-tx' : 'add-expense-tx'}" type="button">＋ ${escapeHtml(t(isInc ? 'addIncomeBtn' : 'addExpenseBtn'))}</button>
            </div>
            ${txs.length > 0
              ? `<div class="tx-list">${txs.map(renderTxItem).join('')}</div>`
              : `<div class="empty-state"><div>${escapeHtml(t('noTransactions'))}</div></div>`
            }
          </section>
        `;
      }

      return `
        ${seg}
        ${renderPeriodBar('month')}
        ${focusTabs}
        ${actionsBar}

        <section class="kpi-grid-3">
          <div class="stat-box stat-box-clickable" data-action="report-focus" data-val="income">
            <div class="stat-label">↗ ${escapeHtml(t('monthlyIncome'))} ›</div>
            ${renderDualValStack(usd.income, khr.income, 'income')}
          </div>
          <div class="stat-box stat-box-clickable is-expense" data-action="report-focus" data-val="expense">
            <div class="stat-label">↘ ${escapeHtml(t('monthlyExpense'))} ›</div>
            ${renderDualValStack(usd.expense, khr.expense, 'expense')}
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('netBalance'))}</div>
            ${renderDualValStack(usd.net, khr.net, 'signed')}
          </div>
        </section>

        ${renderCombinedComparisonCard(usd, khr)}

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📉 ${escapeHtml(t('dailySpending'))} (៛ &amp; $)</h2>
          </div>
          <div class="curr-split-block">
            <div class="section-curr-head">
              <span class="badge badge-neutral">${escapeHtml(t('khrSection'))}</span>
              <span class="text-expense" style="font-weight:700;font-size:0.82rem;">${escapeHtml(fmt(khr.expense, 'KHR'))}</span>
            </div>
            ${C.renderDailyBarChart(khr.dailyTotals, 'KHR', lang(), { field: 'expense' })}
          </div>
          <div class="curr-split-block">
            <div class="section-curr-head">
              <span class="badge badge-neutral">${escapeHtml(t('usdSection'))}</span>
              <span class="text-expense" style="font-weight:700;font-size:0.82rem;">${escapeHtml(fmt(usd.expense, 'USD'))}</span>
            </div>
            ${C.renderDailyBarChart(usd.dailyTotals, 'USD', lang(), { field: 'expense' })}
          </div>
        </section>

        ${renderDualCategoryBreakdownCard(usd, khr)}
      `;
    }

    // Yearly Analytics showing BOTH USD ($) and KHR (៛) separately
    const ySum = E.getYearlySummary(state, ui.selectedYear, 'USD');
    const yUsd = ySum.byCurrency.USD;
    const yKhr = ySum.byCurrency.KHR;
    const usdMonths = ySum.months.map((m) => ({ month: m.month, income: m.byCurrency.USD.income, expense: m.byCurrency.USD.expense }));
    const khrMonths = ySum.months.map((m) => ({ month: m.month, income: m.byCurrency.KHR.income, expense: m.byCurrency.KHR.expense }));

    if (ui.reportFocus !== 'all') {
      const isInc = ui.reportFocus === 'income';
      const valUSD = isInc ? yUsd.income : yUsd.expense;
      const valKHR = isInc ? yKhr.income : yKhr.expense;
      const avgUSD = isInc ? yUsd.avgMonthlyIncome : yUsd.avgMonthlyExpense;
      const avgKHR = isInc ? yKhr.avgMonthlyIncome : yKhr.avgMonthlyExpense;
      const valClass = isInc ? 'text-income' : 'text-expense';

      const focusedTableRows = ySum.months.map((m) => {
        const mu = m.byCurrency.USD[ui.reportFocus];
        const mk = m.byCurrency.KHR[ui.reportFocus];
        return `
          <tr data-action="jump-month" data-month="${m.month}">
            <td>${escapeHtml(I.getShortMonthLabel(lang(), m.month))}</td>
            <td class="${valClass}" style="font-weight:700;">${escapeHtml(fmt(mk, 'KHR'))}</td>
            <td class="${valClass}" style="font-weight:700;">${escapeHtml(fmt(mu, 'USD'))}</td>
          </tr>
        `;
      }).join('');

      return `
        ${seg}
        ${renderPeriodBar('year')}
        ${focusTabs}
        ${actionsBar}

        <section class="kpi-grid-3">
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('khrBalance'))}</div>
            <div class="stat-val ${valClass}">${escapeHtml(fmt(valKHR, 'KHR'))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t('usdBalance'))}</div>
            <div class="stat-val ${valClass}">${escapeHtml(fmt(valUSD, 'USD'))}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${escapeHtml(t(isInc ? 'avgMonthlyIncome' : 'avgMonthlyExpense'))}</div>
            ${renderDualValStack(avgUSD, avgKHR, ui.reportFocus)}
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📊 ${escapeHtml(t(isInc ? 'income12M' : 'expense12M'))} (${ui.selectedYear})</h2>
            <button class="btn ${isInc ? 'btn-income' : 'btn-danger'} btn-sm" data-action="${isInc ? 'add-income-tx' : 'add-expense-tx'}" type="button">＋ ${escapeHtml(t(isInc ? 'addIncomeBtn' : 'addExpenseBtn'))}</button>
          </div>
          <div class="curr-split-block">
            <div class="section-curr-head">
              <span class="badge badge-neutral">${escapeHtml(t('khrSection'))}</span>
            </div>
            ${C.renderMonthlyBarChart(khrMonths, 'KHR', lang(), { selectedMonth: ui.selectedMonth, seriesMode: ui.reportFocus })}
          </div>
          <div class="curr-split-block">
            <div class="section-curr-head">
              <span class="badge badge-neutral">${escapeHtml(t('usdSection'))}</span>
            </div>
            ${C.renderMonthlyBarChart(usdMonths, 'USD', lang(), { selectedMonth: ui.selectedMonth, seriesMode: ui.reportFocus })}
          </div>
        </section>

        ${renderDualCategoryBreakdownCard(yUsd, yKhr, ui.reportFocus)}

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">📋 ${escapeHtml(t('monthlyTable'))} — ${escapeHtml(t(isInc ? 'income' : 'expense'))} (${ui.selectedYear})</h2>
          </div>
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>${escapeHtml(t('monthCol'))}</th>
                  <th>${escapeHtml(t('khrBalance'))}</th>
                  <th>${escapeHtml(t('usdBalance'))}</th>
                </tr>
              </thead>
              <tbody>${focusedTableRows}</tbody>
            </table>
          </div>
        </section>
      `;
    }

    const tableRows = ySum.months.map((m) => {
      const mu = m.byCurrency.USD;
      const mk = m.byCurrency.KHR;
      return `
        <tr data-action="jump-month" data-month="${m.month}">
          <td>${escapeHtml(I.getShortMonthLabel(lang(), m.month))}</td>
          <td>
            <div class="text-income">${escapeHtml(fmt(mk.income, 'KHR'))}</div>
            <div class="text-income" style="font-size:0.7rem;">${escapeHtml(fmt(mu.income, 'USD'))}</div>
          </td>
          <td>
            <div class="text-expense">${escapeHtml(fmt(mk.expense, 'KHR'))}</div>
            <div class="text-expense" style="font-size:0.7rem;">${escapeHtml(fmt(mu.expense, 'USD'))}</div>
          </td>
          <td style="font-weight:700;">
            <div class="${mk.net >= 0 ? 'text-income' : 'text-expense'}">${escapeHtml(fmt(mk.net, 'KHR'))}</div>
            <div class="${mu.net >= 0 ? 'text-income' : 'text-expense'}" style="font-size:0.7rem;">${escapeHtml(fmt(mu.net, 'USD'))}</div>
          </td>
        </tr>
      `;
    }).join('');

    return `
      ${seg}
      ${renderPeriodBar('year')}
      ${focusTabs}
      ${actionsBar}

      <section class="kpi-grid-3">
        <div class="stat-box stat-box-clickable" data-action="report-focus" data-val="income">
          <div class="stat-label">↗ ${escapeHtml(t('yearlyIncome'))} ›</div>
          ${renderDualValStack(yUsd.income, yKhr.income, 'income')}
        </div>
        <div class="stat-box stat-box-clickable is-expense" data-action="report-focus" data-val="expense">
          <div class="stat-label">↘ ${escapeHtml(t('yearlyExpense'))} ›</div>
          ${renderDualValStack(yUsd.expense, yKhr.expense, 'expense')}
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('netBalance'))}</div>
          ${renderDualValStack(yUsd.net, yKhr.net, 'signed')}
        </div>
      </section>

      ${renderCombinedComparisonCard(yUsd, yKhr)}

      <section class="kpi-grid-2">
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('avgMonthlyIncome'))}</div>
          ${renderDualValStack(yUsd.avgMonthlyIncome, yKhr.avgMonthlyIncome, 'income')}
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(t('avgMonthlyExpense'))}</div>
          ${renderDualValStack(yUsd.avgMonthlyExpense, yKhr.avgMonthlyExpense, 'expense')}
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
        <div class="curr-split-block">
          <div class="section-curr-head">
            <span class="badge badge-neutral">${escapeHtml(t('khrSection'))}</span>
          </div>
          ${C.renderMonthlyBarChart(khrMonths, 'KHR', lang(), { selectedMonth: ui.selectedMonth })}
        </div>
        <div class="curr-split-block">
          <div class="section-curr-head">
            <span class="badge badge-neutral">${escapeHtml(t('usdSection'))}</span>
          </div>
          ${C.renderMonthlyBarChart(usdMonths, 'USD', lang(), { selectedMonth: ui.selectedMonth })}
        </div>
      </section>

      ${renderDualCategoryBreakdownCard(yUsd, yKhr)}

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

  function openTransactionModal(txId, presetType) {
    if (typeof E.ensureDualCurrencyAccounts === 'function' && E.ensureDualCurrencyAccounts(state)) {
      saveState();
    }
    const editing = txId ? state.transactions.find((item) => item.id === txId) : null;
    const defaultWallet = state.wallets[0];
    const secondWallet = state.wallets[1] || state.wallets[0];

    let draftType = editing ? editing.type : (presetType || 'expense');
    let draftCat = editing ? editing.categoryId : '';
    let draftAmount = editing ? String(editing.amount) : '';
    let draftDate = editing ? editing.date : E.makeDateString(ui.selectedYear, ui.selectedMonth, new Date().getDate());
    let draftCurr = editing ? editing.currency : (defaultWallet ? defaultWallet.currency : 'USD');
    let draftWalletId = editing ? editing.walletId : (defaultWallet ? defaultWallet.id : '');
    if (draftType !== 'transfer' && typeof E.findWalletForCurrency === 'function') {
      const matchedInit = E.findWalletForCurrency(state.wallets, draftCurr, draftWalletId);
      if (matchedInit) draftWalletId = matchedInit.id;
    }
    let draftToWalletId = editing && editing.toWalletId ? editing.toWalletId : (secondWallet ? secondWallet.id : '');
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
      if (draftType !== 'transfer' && typeof E.findWalletForCurrency === 'function') {
        const syncedW = E.findWalletForCurrency(state.wallets, draftCurr, draftWalletId);
        if (syncedW) draftWalletId = syncedW.id;
      }

      const walletOptions = state.wallets.map((w) =>
        `<option value="${escapeHtml(w.id)}">${escapeHtml(w.icon)} ${escapeHtml(formatWalletOptionLabel(w))}</option>`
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
                <option value="KHR" ${draftCurr === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
                <option value="USD" ${draftCurr === 'USD' ? 'selected' : ''}>USD ($)</option>
              </select>
            </div>
          </div>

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
              <div id="tx-curr-isolation-hint" style="margin-top:4px;font-size:0.74rem;font-weight:600;color:var(--primary);"></div>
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

      function syncIsolationHint() {
        const hintEl = document.getElementById('tx-curr-isolation-hint');
        if (!hintEl || draftType === 'transfer') return;
        hintEl.textContent = currEl.value === 'USD' ? `💵 ${t('usdIsolatedHint')}` : `🇰🇭 ${t('khrIsolatedHint')}`;
      }

      function updateTransferPreview() {
        if (draftType !== 'transfer') return;
        const val = Number(amountEl.value) || 0;
        const c = currEl.value;
        const toWId = document.getElementById('tx-to-wallet').value;
        const toW = state.wallets.find((w) => w.id === toWId);
        const toAmtEl = document.getElementById('tx-to-amount');
        if (toW && toAmtEl && !toAmtEl.dataset.manual) {
          toAmtEl.value = val > 0 ? E.convertAmount(val, c, toW.currency, state.settings.exchangeRate) : '';
        }
      }

      amountEl.addEventListener('input', updateTransferPreview);
      currEl.addEventListener('change', () => {
        if (draftType !== 'transfer' && typeof E.findWalletForCurrency === 'function') {
          const matchedW = E.findWalletForCurrency(state.wallets, currEl.value, walletSel.value);
          if (matchedW) {
            walletSel.value = matchedW.id;
            draftWalletId = matchedW.id;
          }
          draftCurr = currEl.value;
          syncIsolationHint();
        }
        updateTransferPreview();
      });
      walletSel.addEventListener('change', () => {
        const w = state.wallets.find((item) => item.id === walletSel.value);
        if (w && (draftType !== 'transfer' || !editing)) {
          currEl.value = w.currency;
          draftCurr = w.currency;
          draftWalletId = w.id;
          syncIsolationHint();
          updateTransferPreview();
        }
      });

      if (draftType === 'transfer') {
        const toAmtEl = document.getElementById('tx-to-amount');
        toAmtEl.addEventListener('input', () => { toAmtEl.dataset.manual = '1'; });
        document.getElementById('tx-to-wallet').addEventListener('change', () => {
          delete toAmtEl.dataset.manual;
          updateTransferPreview();
        });
      }

      syncIsolationHint();
      updateTransferPreview();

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
          const chosenCurr = E.normalizeCurrency(currEl.value);
          let targetW = state.wallets.find((w) => w.id === selectedWalletId);
          if ((!targetW || targetW.currency !== chosenCurr) && typeof E.findWalletForCurrency === 'function') {
            targetW = E.findWalletForCurrency(state.wallets, chosenCurr, selectedWalletId) || targetW;
          }
          const payload = {
            id: editing ? editing.id : E.uid('tx'),
            type: draftType,
            amount: amt,
            currency: targetW ? targetW.currency : chosenCurr,
            walletId: targetW ? targetW.id : selectedWalletId,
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
    const rawSpec = map[key] || {};

    const getVal = (fieldDual, legacyField, curr) => {
      if (Number(rawSpec[fieldDual]) > 0) return rawSpec[fieldDual];
      if (rawSpec[legacyField] && E.normalizeCurrency(rawSpec[legacyField].currency) === curr && Number(rawSpec[legacyField].amount) > 0) {
        return rawSpec[legacyField].amount;
      }
      return '';
    };

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">🎯 ${escapeHtml(isYearly ? t('yearlyBudget') : t('monthlyBudget'))} (${escapeHtml(key)})</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>
      <form id="overall-budget-form" class="form-stack">
        <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(t('dualCurrencyHint'))}</div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="ob-spend-khr">${escapeHtml(t('spendingLimitKHR'))}</label>
            <input id="ob-spend-khr" class="input" type="number" step="100" min="0" value="${getVal('overallLimitKHR', 'overallLimit', 'KHR')}" placeholder="0" />
          </div>
          <div class="form-group">
            <label for="ob-spend-usd">${escapeHtml(t('spendingLimitUSD'))}</label>
            <input id="ob-spend-usd" class="input" type="number" step="any" min="0" value="${getVal('overallLimitUSD', 'overallLimit', 'USD')}" placeholder="0" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="ob-inc-khr">${escapeHtml(t('incomeGoalKHR'))}</label>
            <input id="ob-inc-khr" class="input" type="number" step="100" min="0" value="${getVal('incomeGoalKHR', 'incomeGoal', 'KHR')}" placeholder="0" />
          </div>
          <div class="form-group">
            <label for="ob-inc-usd">${escapeHtml(t('incomeGoalUSD'))}</label>
            <input id="ob-inc-usd" class="input" type="number" step="any" min="0" value="${getVal('incomeGoalUSD', 'incomeGoal', 'USD')}" placeholder="0" />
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
      const spendUSD = Number(document.getElementById('ob-spend-usd').value) || 0;
      const spendKHR = Number(document.getElementById('ob-spend-khr').value) || 0;
      const incUSD = Number(document.getElementById('ob-inc-usd').value) || 0;
      const incKHR = Number(document.getElementById('ob-inc-khr').value) || 0;

      if (!map[key]) map[key] = { categories: {} };
      map[key].overallLimitUSD = spendUSD > 0 ? spendUSD : 0;
      map[key].overallLimitKHR = spendKHR > 0 ? spendKHR : 0;
      map[key].incomeGoalUSD = incUSD > 0 ? incUSD : 0;
      map[key].incomeGoalKHR = incKHR > 0 ? incKHR : 0;
      delete map[key].overallLimit;
      delete map[key].incomeGoal;

      saveState();
      closeModal();
      render();
      showToast(t('toastSaved'));
    });
  }

  function openCategoryBudgetModal(scopeMode, preselectCatId, preselectCurr) {
    const isYearly = scopeMode === 'yearly';
    const key = isYearly ? String(ui.selectedYear) : E.makeMonthKey(ui.selectedYear, ui.selectedMonth);
    const map = isYearly ? state.budgets.yearly : state.budgets.monthly;
    const spec = map[key] || { categories: {} };
    const expenseCats = state.categories.filter((c) => c.type === 'expense');
    const selectedId = preselectCatId || (expenseCats[0] && expenseCats[0].id);
    const selectedCurr = preselectCurr || 'KHR';

    function findCatLimit(catId, curr) {
      const cats = spec.categories || {};
      const compositeKey = `${catId}::${curr}`;
      if (cats[compositeKey] && Number(cats[compositeKey].amount) > 0) return cats[compositeKey];
      if (cats[catId] && E.normalizeCurrency(cats[catId].currency) === curr && Number(cats[catId].amount) > 0) return cats[catId];
      return null;
    }

    const currentLimit = findCatLimit(selectedId, selectedCurr);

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
              <option value="KHR" ${selectedCurr === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
              <option value="USD" ${selectedCurr === 'USD' ? 'selected' : ''}>USD ($)</option>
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
    const currSel = document.getElementById('cb-curr');
    function refreshExisting() {
      const existing = findCatLimit(catSel.value, currSel.value);
      document.getElementById('cb-amount').value = existing ? existing.amount : '';
    }
    catSel.addEventListener('change', refreshExisting);
    currSel.addEventListener('change', refreshExisting);

    const delBtn = document.getElementById('btn-remove-cb');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (map[key] && map[key].categories) {
          delete map[key].categories[`${catSel.value}::${currSel.value}`];
          if (map[key].categories[catSel.value] && E.normalizeCurrency(map[key].categories[catSel.value].currency) === currSel.value) {
            delete map[key].categories[catSel.value];
          }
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
      const c = currSel.value;
      const cid = catSel.value;
      const compKey = `${cid}::${c}`;
      if (!map[key]) map[key] = { categories: {} };
      if (!map[key].categories) map[key].categories = {};
      if (map[key].categories[cid] && E.normalizeCurrency(map[key].categories[cid].currency) === c) {
        delete map[key].categories[cid];
      }
      if (amt > 0) {
        map[key].categories[compKey] = { amount: amt, currency: c };
      } else {
        delete map[key].categories[compKey];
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
                <option value="KHR" ${(editing ? editing.currency : 'KHR') === 'KHR' ? 'selected' : ''}>KHR (៛)</option>
                <option value="USD" ${(editing ? editing.currency : 'KHR') === 'USD' ? 'selected' : ''}>USD ($)</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="rec-wallet">${escapeHtml(t('wallet'))}</label>
              <select id="rec-wallet" class="select">
                ${state.wallets.map((w) => `<option value="${escapeHtml(w.id)}" ${w.id === selectedWal ? 'selected' : ''}>${escapeHtml(w.icon)} ${escapeHtml(formatWalletOptionLabel(w))}</option>`).join('')}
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

      const recCurrEl = document.getElementById('rec-curr');
      const recWalEl = document.getElementById('rec-wallet');
      if (recCurrEl && recWalEl && typeof E.findWalletForCurrency === 'function') {
        const initMatched = E.findWalletForCurrency(state.wallets, recCurrEl.value, recWalEl.value);
        if (initMatched) recWalEl.value = initMatched.id;
        recCurrEl.addEventListener('change', () => {
          const matched = E.findWalletForCurrency(state.wallets, recCurrEl.value, recWalEl.value);
          if (matched) recWalEl.value = matched.id;
        });
        recWalEl.addEventListener('change', () => {
          const w = state.wallets.find((item) => item.id === recWalEl.value);
          if (w) recCurrEl.value = w.currency;
        });
      }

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
        const recChosenCurr = E.normalizeCurrency(document.getElementById('rec-curr').value);
        const recRawWalId = document.getElementById('rec-wallet').value;
        let recTargetW = state.wallets.find((w) => w.id === recRawWalId);
        if ((!recTargetW || recTargetW.currency !== recChosenCurr) && typeof E.findWalletForCurrency === 'function') {
          recTargetW = E.findWalletForCurrency(state.wallets, recChosenCurr, recRawWalId) || recTargetW;
        }
        const payload = {
          id: editing ? editing.id : E.uid('rec'),
          title,
          type: draftType,
          amount: amt,
          currency: recTargetW ? recTargetW.currency : recChosenCurr,
          walletId: recTargetW ? recTargetW.id : recRawWalId,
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
                <option value="KHR" ${(!editing || editing.currency === 'KHR') ? 'selected' : ''}>KHR (៛)</option>
                <option value="USD" ${editing && editing.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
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
                  <div>${escapeHtml(formatWalletOptionLabel(entry.wallet))}</div>
                  <div style="font-size:0.72rem;font-weight:500;color:var(--text-muted);">${escapeHtml(t(entry.wallet.type))} · ${entry.wallet.currency}</div>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:800;">${escapeHtml(fmt(entry.balance, entry.wallet.currency))}</div>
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

  function openSettingsModal() {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">⚙️ ${escapeHtml(t('settings'))}</h3>
        <button class="icon-btn" data-action="close-modal" type="button">✕</button>
      </div>

      <div class="form-stack">
        <div class="card" style="padding:12px;background:var(--bg-card-alt);display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <div class="avatar-circle">${renderAvatarInner(currentAccount ? currentAccount.displayName : '', currentAccount ? currentAccount.avatar : '')}</div>
              <div style="min-width:0;">
                <div style="font-weight:800;font-size:0.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(currentAccount ? currentAccount.displayName : '')}</div>
                <div style="font-size:0.74rem;color:var(--text-muted);">@${escapeHtml(currentAccount ? currentAccount.username : '')} · ${escapeHtml(t('accountSection'))}</div>
                ${(currentAccount && (currentAccount.phone || currentAccount.gmail)) ? `
                  <div style="font-size:0.72rem;color:var(--text-secondary);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    ${currentAccount.phone ? `📞 ${escapeHtml(currentAccount.phone)}` : ''}${(currentAccount.phone && currentAccount.gmail) ? ' · ' : ''}${currentAccount.gmail ? `📧 ${escapeHtml(currentAccount.gmail)}` : ''}
                  </div>
                ` : ''}
              </div>
            </div>
            <button id="btn-logout" class="btn btn-danger btn-sm" type="button">🚪 ${escapeHtml(t('logoutBtn'))}</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="btn-settings-pick-avatar" class="btn btn-secondary btn-sm" type="button">📷 ${escapeHtml(t(currentAccount && currentAccount.avatar ? 'changePhoto' : 'uploadPhoto'))}</button>
            ${currentAccount && currentAccount.avatar ? `<button id="btn-settings-remove-avatar" class="btn btn-danger btn-sm" type="button">🗑️ ${escapeHtml(t('removePhoto'))}</button>` : ''}
          </div>
          <form id="change-pass-form" class="form-stack" style="gap:7px;">
            <div style="font-size:0.76rem;font-weight:700;color:var(--text-secondary);">🔒 ${escapeHtml(t('changePasswordTitle'))}</div>
            <div class="form-row-2">
              <input id="cp-old" class="input" type="password" required placeholder="${escapeHtml(t('oldPasswordLabel'))}" />
              <input id="cp-new" class="input" type="password" required placeholder="${escapeHtml(t('newPasswordLabel'))}" />
            </div>
            <button class="btn btn-secondary btn-sm" type="submit">${escapeHtml(t('updatePasswordBtn'))}</button>
          </form>
        </div>

        <div class="setting-row">
          <span style="font-weight:700;font-size:0.86rem;">🌐 ${escapeHtml(t('language'))}</span>
          <div class="pill-filters">
            <button class="filter-pill ${lang() === 'km' ? 'active' : ''}" data-set-lang="km" type="button">ខ្មែរ</button>
            <button class="filter-pill ${lang() === 'en' ? 'active' : ''}" data-set-lang="en" type="button">English</button>
          </div>
        </div>

        <div class="setting-row">
          <span style="font-weight:700;font-size:0.86rem;">🌗 ${escapeHtml(t('theme'))}</span>
          <div class="pill-filters">
            <button class="filter-pill ${state.settings.theme === 'light' ? 'active' : ''}" data-set-theme="light" type="button">${escapeHtml(t('lightMode'))}</button>
            <button class="filter-pill ${state.settings.theme === 'dark' ? 'active' : ''}" data-set-theme="dark" type="button">${escapeHtml(t('darkMode'))}</button>
          </div>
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

    document.getElementById('btn-logout').addEventListener('click', handleLogout);

    const pickSettingsAvatar = document.getElementById('btn-settings-pick-avatar');
    if (pickSettingsAvatar) {
      pickSettingsAvatar.addEventListener('click', () => triggerAvatarPicker('profile'));
    }

    const remSettingsAvatar = document.getElementById('btn-settings-remove-avatar');
    if (remSettingsAvatar) {
      remSettingsAvatar.addEventListener('click', () => {
        if (!currentAccount) return;
        A.setUserAvatar(localStorage, currentAccount.id, '');
        A.pushAvatarRemote(currentAccount.id, '');
        currentAccount.avatar = '';
        render();
        openSettingsModal();
        showToast(t('toastPhotoSaved'));
      });
    }

    document.getElementById('change-pass-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await A.changePasswordWithSync(
          localStorage,
          currentAccount.id,
          document.getElementById('cp-old').value,
          document.getElementById('cp-new').value
        );
        document.getElementById('cp-old').value = '';
        document.getElementById('cp-new').value = '';
        showToast(t('toastPasswordUpdated'));
      } catch (err) {
        showToast(authErrorToMessage(err && err.message));
      }
    });

    document.querySelectorAll('[data-set-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.language = b.getAttribute('data-set-lang');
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
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function lockMobileViewport() {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        e.preventDefault();
      }, { passive: false });
    });
    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });
    document.addEventListener('touchmove', (e) => {
      if ((e.touches && e.touches.length > 1) || (typeof e.scale === 'number' && e.scale !== 1)) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  // ---------- Global Event Delegation ----------
  function bindEvents() {
    lockMobileViewport();
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    document.getElementById('btn-fab-add').addEventListener('click', () => openTransactionModal(null));
    document.getElementById('btn-open-wallets').addEventListener('click', () => openWalletsModal(null));
    document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);

    document.getElementById('btn-toggle-theme').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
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
      if (e.key === 'Escape') {
        closeWelcomeSplash(false);
        closeModal();
      }
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = E.parseAndValidateBackup(String(reader.result));
          if (typeof E.ensureDualCurrencyAccounts === 'function') {
            E.ensureDualCurrencyAccounts(state);
          }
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

    const avatarInput = document.getElementById('input-avatar-file');
    if (avatarInput) {
      avatarInput.addEventListener('change', async (e) => {
        const input = e.target;
        const file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        const target = pendingAvatarTarget;
        pendingAvatarTarget = null;
        try {
          const dataUrl = await compressAvatarFile(file);
          if (target === 'auth') {
            authUi.avatarDataUrl = dataUrl;
            syncAuthAvatarSlot();
            showToast(t('toastPhotoSaved'));
            return;
          }
          if (currentAccount) {
            const saved = A.setUserAvatar(localStorage, currentAccount.id, dataUrl);
            A.pushAvatarRemote(currentAccount.id, saved);
            currentAccount.avatar = saved;
            const reopenSettings = isSettingsModalOpen();
            render();
            if (reopenSettings) openSettingsModal();
            showToast(t('toastPhotoSaved'));
          }
        } catch (err) {
          showToast(t('toastInvalidImage'));
        }
      });
    }

    const main = document.getElementById('main-content');
    main.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (target) {
        const act = target.getAttribute('data-action');
        if (act === 'pick-avatar') return triggerAvatarPicker('profile');
        if (act === 'prev-month') return shiftMonth(-1);
        if (act === 'next-month') return shiftMonth(1);
        if (act === 'prev-year') return shiftYear(-1);
        if (act === 'next-year') return shiftYear(1);
        if (act === 'open-wallets') return openWalletsModal(null);
        if (act === 'add-wallet') return openWalletsModal('NEW');
        if (act === 'goto-budgets') { ui.activeTab = 'budgets'; return render(); }
        if (act === 'goto-monthly-combined') { ui.activeTab = 'reports'; ui.reportMode = 'monthly'; ui.reportFocus = 'all'; return render(); }
        if (act === 'goto-monthly-income') { ui.activeTab = 'reports'; ui.reportMode = 'monthly'; ui.reportFocus = 'income'; return render(); }
        if (act === 'goto-monthly-expense') { ui.activeTab = 'reports'; ui.reportMode = 'monthly'; ui.reportFocus = 'expense'; return render(); }
        if (act === 'add-income-tx') return openTransactionModal(null, 'income');
        if (act === 'add-expense-tx') return openTransactionModal(null, 'expense');
        if (act === 'edit-tx') return openTransactionModal(target.getAttribute('data-id'));
        if (act === 'hist-period') { ui.historyPeriod = target.getAttribute('data-val'); return render(); }
        if (act === 'hist-type') { ui.historyType = target.getAttribute('data-val'); return render(); }
        if (act === 'hist-curr') { ui.historyCurrency = target.getAttribute('data-val'); return render(); }
        if (act === 'budget-mode') { ui.budgetMode = target.getAttribute('data-val'); return render(); }
        if (act === 'report-mode') { ui.reportMode = target.getAttribute('data-val'); return render(); }
        if (act === 'report-focus') { ui.reportFocus = target.getAttribute('data-val'); return render(); }
        if (act === 'report-cat-type') { ui.reportCatType = target.getAttribute('data-val'); return render(); }
        if (act === 'edit-overall-budget') return openOverallBudgetModal(target.getAttribute('data-scope'));
        if (act === 'add-cat-budget') return openCategoryBudgetModal(target.getAttribute('data-scope'), null, 'KHR');
        if (act === 'edit-cat-budget') return openCategoryBudgetModal(target.getAttribute('data-scope'), target.getAttribute('data-cat'), target.getAttribute('data-curr'));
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
          const dual = E.getDualBudgetProgress(state, ui.selectedYear, ui.selectedMonth, false);
          const hasAny = dual.USD.overallLimit > 0 || dual.KHR.overallLimit > 0 || dual.USD.incomeGoal > 0 || dual.KHR.incomeGoal > 0 || dual.USD.categories.length > 0 || dual.KHR.categories.length > 0;
          if (!hasAny) {
            showToast(t('toastNoMonthBudget'));
            return;
          }
          const yKey = String(ui.selectedYear);
          const cats = {};
          for (const c of dual.USD.categories) {
            if (c.limit > 0) cats[`${c.categoryId}::USD`] = { amount: E.roundCurrency(c.limit * 12, 'USD'), currency: 'USD' };
          }
          for (const c of dual.KHR.categories) {
            if (c.limit > 0) cats[`${c.categoryId}::KHR`] = { amount: E.roundCurrency(c.limit * 12, 'KHR'), currency: 'KHR' };
          }
          state.budgets.yearly[yKey] = {
            overallLimitUSD: dual.USD.overallLimit > 0 ? E.roundCurrency(dual.USD.overallLimit * 12, 'USD') : 0,
            overallLimitKHR: dual.KHR.overallLimit > 0 ? E.roundCurrency(dual.KHR.overallLimit * 12, 'KHR') : 0,
            incomeGoalUSD: dual.USD.incomeGoal > 0 ? E.roundCurrency(dual.USD.incomeGoal * 12, 'USD') : 0,
            incomeGoalKHR: dual.KHR.incomeGoal > 0 ? E.roundCurrency(dual.KHR.incomeGoal * 12, 'KHR') : 0,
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
            currency: ui.historyCurrency,
            walletId: ui.historyWalletId,
            categoryId: ui.historyCategoryId,
            search: ui.historySearch
          });
          downloadFile(`my-wallet-transactions-${ui.selectedYear}.csv`, csv, 'text/csv;charset=utf-8;');
          return;
        }
        if (act === 'export-report-csv') {
          const isYearly = ui.reportMode === 'yearly';
          const csv = E.exportTransactionsCSV(state, {
            year: ui.selectedYear,
            month: isYearly ? undefined : ui.selectedMonth,
            type: ui.reportFocus === 'all' ? 'all' : ui.reportFocus
          });
          const prefix = ui.reportFocus === 'all' ? 'report' : ui.reportFocus;
          const suffix = isYearly ? `${ui.selectedYear}` : `${ui.selectedYear}-${E.pad2(ui.selectedMonth)}`;
          downloadFile(`my-wallet-${prefix}-${suffix}.csv`, csv, 'text/csv;charset=utf-8;');
          return;
        }
        if (act === 'download-pdf') {
          const isYearly = ui.reportMode === 'yearly';
          const prefix = ui.reportFocus === 'all' ? 'report' : ui.reportFocus;
          const suffix = isYearly ? `${ui.selectedYear}` : `${ui.selectedYear}-${E.pad2(ui.selectedMonth)}`;
          showToast(t('generatingPdf'));
          P.generateReportPdfBlob(state, {
            mode: ui.reportMode,
            focus: ui.reportFocus,
            year: ui.selectedYear,
            month: ui.selectedMonth,
            accountName: currentAccount ? currentAccount.displayName : '',
            avatarDataUrl: currentAccount ? currentAccount.avatar : ''
          }).then((blob) => {
            downloadFile(`my-wallet-${prefix}-${suffix}.pdf`, blob, 'application/pdf');
            showToast(t('toastPdfReady'));
          }).catch((err) => {
            console.warn('PDF canvas generation fell back to print:', err);
            window.print();
          });
          return;
        }
        if (act === 'print-report') {
          const prevTitle = document.title;
          const prefix = ui.reportFocus === 'all' ? 'report' : ui.reportFocus;
          const suffix = ui.reportMode === 'yearly' ? `${ui.selectedYear}` : `${ui.selectedYear}-${E.pad2(ui.selectedMonth)}`;
          document.title = `my-wallet-${prefix}-${suffix}`;
          window.print();
          document.title = prevTitle;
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
  const restoredSession = A.restoreSession(localStorage, E);
  if (restoredSession) {
    enterAuthenticatedApp(restoredSession);
    A.syncLocalAccountToServer(localStorage, E, restoredSession.account.id);
  } else {
    (async function initAuthScreen() {
      if (A.hasAnyAccount(localStorage)) {
        authUi.mode = 'login';
      } else {
        const srv = await A.fetchServerStatus(900);
        authUi.mode = srv.hasAccounts ? 'login' : 'register';
      }
      renderAuthScreen();
    })();
  }
})();
