(function () {
  'use strict';

  const TOKEN_KEY = 'my_wallet_admin_token_v1';
  const LANG_KEY = 'my_wallet_admin_lang_v1';

  const STRINGS = {
    km: {
      adminTitle: 'ផ្ទាំងគ្រប់គ្រងអេតមីន',
      adminSubtitle: 'សម្រាប់តែអេតមីនផ្តាច់មុខ',
      adminOnlyBadge: '🛡️ សម្រាប់តែអេតមីនប៉ុណ្ណោះ',
      adminOnlyNote: 'អ្នកប្រើប្រាស់ផ្សេងៗមិនអាចចូលប្រើ ឬមើលទំព័រនេះបានឡើយ',
      setupTitle: 'កំណត់គណនីអេតមីនដំបូង',
      setupHintLocal: 'បង្កើតឈ្មោះ និងលេខសម្ងាត់អេតមីនសម្រាប់ការពារផ្ទាំងនេះ។ ការកំណត់ដំបូងអាចធ្វើបានតែលើកដំបូងប៉ុណ្ណោះ។',
      setupHintLan: 'សូមបញ្ចូលកូដបើកសិទ្ធិអេតមីន (Setup Code) ដែលបង្ហាញលើកុំព្យូទ័រ Server ឬក្នុងឯកសារ .wallet-data/admin-setup-code.txt។',
      setupCodeLabel: 'កូដបើកសិទ្ធិអេតមីន (Setup Code)',
      setupCodePlaceholder: 'ឧ. A1B2C3D4',
      displayNameLabel: 'ឈ្មោះអេតមីន',
      displayNamePlaceholder: 'ឧ. Admin',
      usernameLabel: 'ឈ្មោះគណនីអេតមីន',
      usernamePlaceholder: 'ឧ. admin',
      passwordLabel: 'លេខសម្ងាត់ (យ៉ាងតិច ៤ ខ្ទង់)',
      passwordPlaceholder: 'បញ្ចូលលេខសម្ងាត់...',
      createAdminBtn: 'បង្កើតគណនីអេតមីន',
      loginBtn: 'ចូលផ្ទាំងអេតមីន',
      backToApp: 'ត្រឡប់ទៅកម្មវិធី',
      refreshBtn: 'ផ្ទុកឡើងវិញ',
      logoutBtn: 'ចាកចេញ',
      totalUsers: 'អ្នកប្រើប្រាស់សរុប',
      pendingResets: 'សំណើសុំលេខកូដ',
      activeTempCodes: 'លេខកូដបណ្តោះអាសន្ន',
      withAvatar: 'មានរូបប្រវត្តិរូប',
      userListTitle: 'បញ្ជីអ្នកប្រើប្រាស់កម្មវិធី',
      filterAll: 'ទាំងអស់',
      filterPending: 'កំពុងស្នើលេខកូដ',
      searchUsers: 'ស្វែងរកតាមឈ្មោះ ឬឈ្មោះគណនី...',
      noUsersYet: 'មិនទាន់មានអ្នកប្រើប្រាស់ចុះឈ្មោះនៅឡើយទេ',
      noPendingYet: 'មិនមានសំណើសុំលេខកូដថ្មីនៅឡើយទេ',
      joinedLabel: 'ចុះឈ្មោះ',
      requestedAtLabel: 'បានស្នើ',
      noteLabel: 'កំណត់ចំណាំ',
      resetPendingBadge: 'កំពុងស្នើសុំលេខកូដថ្មី',
      tempCodeLabel: 'លេខកូដបណ្តោះអាសន្ន',
      privateCodeBadge: 'លេខកូដផ្ទាល់ខ្លួន (ឯកជន)',
      copyCodeBtn: 'ចម្លង',
      issueCodeBtn: 'ចេញលេខកូដថ្មី',
      issueCodeModalTitle: 'ចេញលេខកូដថ្មីសម្រាប់អ្នកប្រើ',
      issueCodeDesc: 'លេខកូដថ្មីនេះនឹងជំនួសលេខសម្ងាត់ចាស់ ដើម្បីអោយអ្នកប្រើចូលកម្មវិធីវិញបានភ្លាម (ពួកគេអាចប្តូរលេខកូដផ្ទាល់ខ្លួនវិញនៅក្នុង Settings)។',
      issueCodeInputLabel: 'លេខកូដថ្មី (ទុកទំនេរដើម្បីបង្កើតស្វ័យប្រវត្តិ ៦ ខ្ទង់)',
      issueCodePlaceholder: 'ទុកទំនេរ = បង្កើតស្វ័យប្រវត្តិ ឬវាយយ៉ាងតិច ៤ ខ្ទង់',
      issueCodeConfirm: 'បង្កើត និងផ្តល់លេខកូដ',
      deleteUserBtn: 'លុប',
      confirmDeleteUser: 'តើអ្នកប្រាកដថាចង់លុបគណនីអ្នកប្រើប្រាស់នេះ និងទិន្នន័យទាំងអស់របស់គាត់មែនទេ?',
      cancel: 'បោះបង់',
      confirmDeleteBtn: 'លុបគណនី',
      changePassTitle: 'ផ្លាស់ប្តូរលេខសម្ងាត់អេតមីន',
      oldPass: 'លេខសម្ងាត់ចាស់',
      newPass: 'លេខសម្ងាត់ថ្មី',
      updatePassBtn: 'ផ្លាស់ប្តូរលេខសម្ងាត់',
      serverRequiredTitle: 'មិនអាចភ្ជាប់ទៅ Server អេតមីនបានទេ',
      serverRequiredDesc: 'ទំព័រអេតមីនត្រូវការដំណើរការ Server (server.ps1)។ សូមបើកតាម http://localhost:4173/admin ឬ http://LAN-IP:4173/admin។',
      toastPassUpdated: 'បានផ្លាស់ប្តូរលេខសម្ងាត់អេតមីនជោគជ័យ',
      toastUserDeleted: 'បានលុបគណនីអ្នកប្រើប្រាស់រួចរាល់',
      toastRefreshed: 'បានផ្ទុកទិន្នន័យថ្មីរួចរាល់',
      toastCodeIssued: 'បានចេញលេខកូដថ្មីជោគជ័យ',
      toastCodeCopied: 'បានចម្លងលេខកូដរួចរាល់',
      errInvalidCredentials: 'ឈ្មោះគណនី ឬលេខសម្ងាត់អេតមីនមិនត្រឹមត្រូវទេ',
      errInvalidSetupCode: 'កូដបើកសិទ្ធិអេតមីន (Setup Code) មិនត្រឹមត្រូវទេ',
      errUsernameShort: 'ឈ្មោះគណនីត្រូវមានយ៉ាងតិច ៣ តួអក្សរ',
      errPasswordShort: 'លេខសម្ងាត់ត្រូវមានយ៉ាងតិច ៤ ខ្ទង់',
      errWrongOldPassword: 'លេខសម្ងាត់ចាស់មិនត្រឹមត្រូវទេ',
      errAdminAlreadySet: 'គណនីអេតមីនត្រូវបានបង្កើតរួចហើយ — សូមចូលប្រើវិញ',
      errGeneric: 'មានបញ្ហាក្នុងការតភ្ជាប់ សូមព្យាយាមម្តងទៀត'
    },
    en: {
      adminTitle: 'Admin Console',
      adminSubtitle: 'Administrator Access Only',
      adminOnlyBadge: '🛡️ Admin Access Only',
      adminOnlyNote: 'Regular wallet users cannot view or access this page',
      setupTitle: 'Initial Admin Setup',
      setupHintLocal: 'Create the sole administrator username and password. This setup can only run once.',
      setupHintLan: 'Enter the Admin Setup Code shown in the server terminal or .wallet-data/admin-setup-code.txt.',
      setupCodeLabel: 'Admin Setup Code',
      setupCodePlaceholder: 'e.g. A1B2C3D4',
      displayNameLabel: 'Admin Name',
      displayNamePlaceholder: 'e.g. Admin',
      usernameLabel: 'Admin Username',
      usernamePlaceholder: 'e.g. admin',
      passwordLabel: 'Password (min 4 characters)',
      passwordPlaceholder: 'Enter password...',
      createAdminBtn: 'Create Admin Account',
      loginBtn: 'Sign In as Admin',
      backToApp: 'Back to Wallet',
      refreshBtn: 'Refresh',
      logoutBtn: 'Log Out',
      totalUsers: 'Total Users',
      pendingResets: 'Reset Requests',
      activeTempCodes: 'Temp Codes Active',
      withAvatar: 'With Avatar',
      userListTitle: 'Registered Users',
      filterAll: 'All',
      filterPending: 'Reset Requested',
      searchUsers: 'Search by name or username...',
      noUsersYet: 'No registered users yet',
      noPendingYet: 'No pending passcode reset requests',
      joinedLabel: 'Joined',
      requestedAtLabel: 'Requested',
      noteLabel: 'Note',
      resetPendingBadge: 'Passcode Reset Requested',
      tempCodeLabel: 'Temporary Passcode',
      privateCodeBadge: 'Personal Passcode (Private)',
      copyCodeBtn: 'Copy',
      issueCodeBtn: 'Issue New Code',
      issueCodeModalTitle: 'Issue New Passcode',
      issueCodeDesc: 'This new temporary passcode replaces the forgotten one so the user can log straight back in (and change it later in Settings).',
      issueCodeInputLabel: 'New Passcode (leave blank for random 6 digits)',
      issueCodePlaceholder: 'Blank = auto 6-digit code, or enter 4+ chars',
      issueCodeConfirm: 'Issue Passcode',
      deleteUserBtn: 'Delete',
      confirmDeleteUser: 'Permanently delete this user account and all their wallet data?',
      cancel: 'Cancel',
      confirmDeleteBtn: 'Delete User',
      changePassTitle: 'Change Admin Password',
      oldPass: 'Current password',
      newPass: 'New password',
      updatePassBtn: 'Update Password',
      serverRequiredTitle: 'Admin Server Unavailable',
      serverRequiredDesc: 'The Admin Console requires the local PowerShell server (server.ps1). Open via /admin while the server is running.',
      toastPassUpdated: 'Admin password updated',
      toastUserDeleted: 'User account removed',
      toastRefreshed: 'Data refreshed',
      toastCodeIssued: 'New passcode issued',
      toastCodeCopied: 'Passcode copied',
      errInvalidCredentials: 'Invalid admin username or password',
      errInvalidSetupCode: 'Invalid Admin Setup Code',
      errUsernameShort: 'Username must be at least 3 characters',
      errPasswordShort: 'Password must be at least 4 characters',
      errWrongOldPassword: 'Current password is incorrect',
      errAdminAlreadySet: 'Admin account is already configured — please sign in',
      errGeneric: 'Connection error, please try again'
    }
  };

  let state = {
    lang: sessionStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'km',
    token: sessionStorage.getItem(TOKEN_KEY) || '',
    loading: true,
    reachable: true,
    configured: true,
    isLocal: false,
    authenticated: false,
    admin: null,
    summary: { totalUsers: 0, pendingResets: 0, activeTempCodes: 0, usersWithAvatar: 0 },
    users: [],
    filter: 'all',
    search: '',
    error: ''
  };

  let toastTimer = null;

  function t(key) {
    const dict = STRINGS[state.lang] || STRINGS.km;
    return dict[key] || STRINGS.en[key] || key;
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = document.getElementById('admin-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function errMsg(code) {
    const map = {
      ERR_INVALID_CREDENTIALS: 'errInvalidCredentials',
      ERR_INVALID_SETUP_CODE: 'errInvalidSetupCode',
      ERR_USERNAME_SHORT: 'errUsernameShort',
      ERR_PASSWORD_SHORT: 'errPasswordShort',
      ERR_WRONG_OLD_PASSWORD: 'errWrongOldPassword',
      ERR_ADMIN_ALREADY_SET: 'errAdminAlreadySet'
    };
    return t(map[code] || 'errGeneric');
  }

  function lockMobileViewport() {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });
    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    document.addEventListener('touchmove', (e) => {
      if ((e.touches && e.touches.length > 1) || (typeof e.scale === 'number' && e.scale !== 1)) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  async function api(path, method, body) {
    const headers = {};
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const opts = {
      method: method || 'GET',
      headers,
      cache: 'no-store'
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(path, opts);
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('SERVER_UNREACHABLE');
    }
    if (!data || typeof data !== 'object' || typeof data.ok !== 'boolean') {
      throw new Error('SERVER_UNREACHABLE');
    }
    return { status: res.status, ok: res.ok && data.ok, data };
  }

  function formatDate(ms) {
    if (!ms) return '—';
    try {
      return new Date(Number(ms)).toLocaleString(state.lang === 'km' ? 'km-KH' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return String(ms);
    }
  }

  function closeModal() {
    document.getElementById('admin-modal-backdrop').classList.add('hidden');
    document.getElementById('admin-modal-sheet').innerHTML = '';
  }

  function openConfirm(msg, onYes) {
    const backdrop = document.getElementById('admin-modal-backdrop');
    const sheet = document.getElementById('admin-modal-sheet');
    sheet.innerHTML = `
      <div class="modal-header">
        <h3 class="modal-title">⚠️</h3>
        <button class="icon-btn" id="btn-adm-modal-close" type="button">✕</button>
      </div>
      <p style="margin:0 0 16px;font-size:0.9rem;line-height:1.5;">${escapeHtml(msg)}</p>
      <div class="modal-footer">
        <button class="btn btn-secondary" id="btn-adm-modal-cancel" type="button">${escapeHtml(t('cancel'))}</button>
        <button class="btn btn-danger" id="btn-adm-modal-ok" type="button">${escapeHtml(t('confirmDeleteBtn'))}</button>
      </div>
    `;
    backdrop.classList.remove('hidden');
    document.getElementById('btn-adm-modal-close').onclick = closeModal;
    document.getElementById('btn-adm-modal-cancel').onclick = closeModal;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeModal();
    };
    document.getElementById('btn-adm-modal-ok').onclick = () => {
      closeModal();
      onYes();
    };
  }

  function openIssueCodeModal(userId, displayName, username) {
    const backdrop = document.getElementById('admin-modal-backdrop');
    const sheet = document.getElementById('admin-modal-sheet');
    sheet.innerHTML = `
      <div class="modal-header">
        <h3 class="modal-title">🔑 ${escapeHtml(t('issueCodeModalTitle'))}</h3>
        <button class="icon-btn" id="btn-issue-close" type="button">✕</button>
      </div>
      <div style="font-weight:700;font-size:0.88rem;margin-bottom:4px;">${escapeHtml(displayName)} <span style="color:var(--text-muted);font-weight:600;">(@${escapeHtml(username)})</span></div>
      <p style="margin:0 0 12px;font-size:0.8rem;color:var(--text-secondary);line-height:1.45;">
        ${escapeHtml(t('issueCodeDesc'))}
      </p>
      <form id="issue-code-form" class="form-stack">
        <div class="form-group">
          <label for="adm-custom-code">${escapeHtml(t('issueCodeInputLabel'))}</label>
          <input id="adm-custom-code" class="input" type="text" placeholder="${escapeHtml(t('issueCodePlaceholder'))}" />
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="btn-issue-cancel" type="button">${escapeHtml(t('cancel'))}</button>
          <button class="btn btn-primary" type="submit">🔑 ${escapeHtml(t('issueCodeConfirm'))}</button>
        </div>
      </form>
    `;
    backdrop.classList.remove('hidden');
    document.getElementById('btn-issue-close').onclick = closeModal;
    document.getElementById('btn-issue-cancel').onclick = closeModal;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeModal();
    };
    document.getElementById('issue-code-form').onsubmit = async (e) => {
      e.preventDefault();
      const customCode = document.getElementById('adm-custom-code').value.trim();
      try {
        const res = await api('./api/admin/issue-reset-code', 'POST', { userId, customCode });
        if (res.ok) {
          closeModal();
          showToast(`${t('toastCodeIssued')}: ${res.data.code}`);
          await refreshStatusAndOverview();
        } else {
          showToast(errMsg(res.data.error));
        }
      } catch (_) {
        showToast(t('errGeneric'));
      }
    };
  }

  async function refreshStatusAndOverview() {
    state.loading = true;
    render();
    try {
      const st = await api('./api/admin/status', 'GET');
      state.reachable = true;
      state.configured = Boolean(st.data.configured);
      state.isLocal = Boolean(st.data.isLocal);
      state.authenticated = Boolean(st.data.authenticated);
      state.admin = st.data.admin || null;

      if (!state.authenticated && state.token) {
        state.token = '';
        sessionStorage.removeItem(TOKEN_KEY);
      }

      if (state.authenticated) {
        const ov = await api('./api/admin/overview', 'GET');
        if (ov.ok) {
          state.summary = ov.data.summary || state.summary;
          state.users = Array.isArray(ov.data.users) ? ov.data.users : [];
        } else if (ov.status === 401) {
          state.token = '';
          sessionStorage.removeItem(TOKEN_KEY);
          state.authenticated = false;
        }
      }
    } catch (_) {
      state.reachable = false;
    }
    state.loading = false;
    render();
  }

  function renderAuthGate() {
    const isSetup = !state.configured;
    const errHtml = state.error ? `<div class="auth-error">${escapeHtml(state.error)}</div>` : '';
    const root = document.getElementById('admin-root');

    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-card khmer-ornate-card">
          <div class="auth-head">
            <div class="auth-brand">
              <div class="auth-logo">
                <img src="./icons/khmer-crest.png?v=20" alt="Admin" width="50" height="50" />
              </div>
              <div>
                <h1 style="margin:0;font-size:1.05rem;font-weight:800;">${escapeHtml(t('adminTitle'))}</h1>
                <div style="font-size:0.74rem;color:var(--text-muted);">${escapeHtml(t('adminOnlyBadge'))}</div>
              </div>
            </div>
            <button id="btn-adm-lang" class="chip-btn" type="button">${state.lang === 'km' ? 'ខ្មែរ' : 'EN'}</button>
          </div>

          <p style="margin:0;font-size:0.8rem;color:var(--text-secondary);line-height:1.45;">
            🔒 ${escapeHtml(isSetup ? (state.isLocal ? t('setupHintLocal') : t('setupHintLan')) : t('adminOnlyNote'))}
          </p>

          ${errHtml}

          <form id="admin-auth-form" class="form-stack">
            ${isSetup && !state.isLocal ? `
              <div class="form-group">
                <label for="adm-setup-code">${escapeHtml(t('setupCodeLabel'))}</label>
                <input id="adm-setup-code" class="input" type="text" required placeholder="${escapeHtml(t('setupCodePlaceholder'))}" />
              </div>
            ` : ''}

            ${isSetup ? `
              <div class="form-group">
                <label for="adm-name">${escapeHtml(t('displayNameLabel'))}</label>
                <input id="adm-name" class="input" type="text" value="Admin" required placeholder="${escapeHtml(t('displayNamePlaceholder'))}" />
              </div>
            ` : ''}

            <div class="form-group">
              <label for="adm-user">${escapeHtml(t('usernameLabel'))}</label>
              <input id="adm-user" class="input" type="text" autocomplete="username" required placeholder="${escapeHtml(t('usernamePlaceholder'))}" />
            </div>

            <div class="form-group">
              <label for="adm-pass">${escapeHtml(t('passwordLabel'))}</label>
              <input id="adm-pass" class="input" type="password" autocomplete="${isSetup ? 'new-password' : 'current-password'}" required placeholder="${escapeHtml(t('passwordPlaceholder'))}" />
            </div>

            <button class="btn btn-primary" type="submit" style="padding:12px;">
              ${escapeHtml(isSetup ? t('createAdminBtn') : t('loginBtn'))}
            </button>
          </form>

          <a href="./" class="btn btn-secondary btn-sm" style="text-decoration:none;">
            ← ${escapeHtml(t('backToApp'))}
          </a>
        </div>
      </div>
    `;

    document.getElementById('btn-adm-lang').onclick = () => {
      state.lang = state.lang === 'km' ? 'en' : 'km';
      sessionStorage.setItem(LANG_KEY, state.lang);
      document.documentElement.setAttribute('lang', state.lang);
      render();
    };

    document.getElementById('admin-auth-form').onsubmit = async (e) => {
      e.preventDefault();
      state.error = '';
      const username = document.getElementById('adm-user').value.trim();
      const password = document.getElementById('adm-pass').value;
      try {
        let res;
        if (isSetup) {
          const displayName = document.getElementById('adm-name').value.trim();
          const codeEl = document.getElementById('adm-setup-code');
          const setupCode = codeEl ? codeEl.value.trim() : '';
          res = await api('./api/admin/setup', 'POST', { username, displayName, password, setupCode });
        } else {
          res = await api('./api/admin/login', 'POST', { username, password });
        }

        if (res.ok && res.data.token) {
          state.token = res.data.token;
          sessionStorage.setItem(TOKEN_KEY, state.token);
          await refreshStatusAndOverview();
        } else {
          state.error = errMsg(res.data.error);
          render();
        }
      } catch (_) {
        state.error = t('errGeneric');
        render();
      }
    };
  }

  function renderDashboard() {
    const root = document.getElementById('admin-root');
    const q = state.search.trim().toLowerCase();
    const filteredUsers = state.users
      .filter((u) => {
        if (state.filter === 'pending' && u.resetStatus !== 'pending') return false;
        if (!q) return true;
        return String(u.displayName || '').toLowerCase().includes(q) ||
          String(u.username || '').toLowerCase().includes(q);
      })
      .sort((a, b) => {
        // Pending reset requests float to the top so Admin sees them first
        const aPend = a.resetStatus === 'pending' ? 1 : 0;
        const bPend = b.resetStatus === 'pending' ? 1 : 0;
        if (aPend !== bPend) return bPend - aPend;
        return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
      });

    const userCardsHtml = filteredUsers.length > 0
      ? filteredUsers.map((u) => {
          const initial = (String(u.displayName || u.username || '?').trim()[0] || '?').toUpperCase();
          const isPending = u.resetStatus === 'pending';
          const hasTemp = Boolean(u.issuedCode);

          const pendingBanner = isPending ? `
            <div class="alert-banner" style="padding:8px 10px;">
              <div style="font-size:0.76rem;line-height:1.4;">
                <div style="font-weight:800;color:#92400e;">🔔 ${escapeHtml(t('resetPendingBadge'))}</div>
                <div style="color:var(--text-secondary);">
                  ${escapeHtml(t('requestedAtLabel'))}: ${escapeHtml(formatDate(u.requestedAt))}
                  ${u.resetNote ? ` · ${escapeHtml(t('noteLabel'))}: <strong>${escapeHtml(u.resetNote)}</strong>` : ''}
                </div>
              </div>
            </div>
          ` : '';

          const codeStatusHtml = hasTemp
            ? `<div class="admin-code-pill">
                <span>🔑 ${escapeHtml(t('tempCodeLabel'))}:</span>
                <strong style="letter-spacing:0.06em;font-size:0.9rem;">${escapeHtml(u.issuedCode)}</strong>
                <button class="btn btn-secondary btn-sm" data-copy-code="${escapeHtml(u.issuedCode)}" type="button" style="padding:3px 8px;font-size:0.7rem;">📋 ${escapeHtml(t('copyCodeBtn'))}</button>
              </div>`
            : `<span class="badge badge-neutral">🔒 ${escapeHtml(t('privateCodeBadge'))}</span>`;

          return `
            <div class="admin-user-row">
              <div class="admin-user-head">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <div class="avatar-circle" style="width:40px;height:40px;font-size:0.95rem;">
                    <span>${escapeHtml(initial)}</span>
                  </div>
                  <div style="min-width:0;">
                    <div style="font-weight:800;font-size:0.92rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      ${escapeHtml(u.displayName || u.username)}
                      ${u.hasAvatar ? '<span title="Profile Photo">🖼️</span>' : ''}
                    </div>
                    <div style="font-size:0.75rem;color:var(--text-muted);">@${escapeHtml(u.username)} · ${escapeHtml(t('joinedLabel'))}: ${escapeHtml(formatDate(u.createdAt))}</div>
                  </div>
                </div>
              </div>
              ${pendingBanner}
              <div class="admin-user-meta" style="align-items:center;justify-content:space-between;">
                ${codeStatusHtml}
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-primary btn-sm" data-issue-user="${escapeHtml(u.id)}" data-issue-name="${escapeHtml(u.displayName || u.username)}" data-issue-username="${escapeHtml(u.username)}" type="button">🔑 ${escapeHtml(t('issueCodeBtn'))}</button>
                  <button class="btn btn-danger btn-sm" data-del-user="${escapeHtml(u.id)}" data-del-name="${escapeHtml(u.displayName || u.username)}" type="button">🗑️ ${escapeHtml(t('deleteUserBtn'))}</button>
                </div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="empty-state" style="padding:18px 8px;">${escapeHtml(state.filter === 'pending' ? t('noPendingYet') : t('noUsersYet'))}</div>`;

    root.innerHTML = `
      <div class="app-shell">
        <header class="app-header">
          <div class="brand-area">
            <div class="brand-logo" aria-hidden="true">
              <img src="./icons/khmer-crest.png?v=20" alt="Admin" width="40" height="40" />
            </div>
            <div class="brand-text">
              <h1>${escapeHtml(t('adminTitle'))}</h1>
              <p>🛡️ ${escapeHtml(state.admin ? state.admin.displayName : 'Admin')} · ${escapeHtml(t('adminSubtitle'))}</p>
            </div>
          </div>
          <div class="header-actions">
            <button id="btn-adm-dash-lang" class="chip-btn" type="button">${state.lang === 'km' ? 'ខ្មែរ' : 'EN'}</button>
            <button id="btn-adm-refresh" class="icon-btn" type="button" title="${escapeHtml(t('refreshBtn'))}">🔄</button>
            <button id="btn-adm-logout" class="icon-btn" type="button" title="${escapeHtml(t('logoutBtn'))}">🚪</button>
          </div>
        </header>

        <main class="main-content" style="padding-bottom:28px;">
          <section class="kpi-grid-2">
            <div class="stat-box">
              <div class="stat-label">👥 ${escapeHtml(t('totalUsers'))}</div>
              <div class="stat-val" style="font-size:1.5rem;color:var(--primary);">${state.summary.totalUsers || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">🔔 ${escapeHtml(t('pendingResets'))}</div>
              <div class="stat-val" style="font-size:1.5rem;color:${state.summary.pendingResets > 0 ? 'var(--warning-color)' : 'var(--text-primary)'};">${state.summary.pendingResets || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">🔑 ${escapeHtml(t('activeTempCodes'))}</div>
              <div class="stat-val" style="font-size:1.35rem;">${state.summary.activeTempCodes || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">🖼️ ${escapeHtml(t('withAvatar'))}</div>
              <div class="stat-val" style="font-size:1.35rem;">${state.summary.usersWithAvatar || 0}</div>
            </div>
          </section>

          <section class="card" style="display:flex;flex-direction:column;gap:10px;">
            <div class="card-header" style="margin-bottom:2px;">
              <h2 class="card-title">📋 ${escapeHtml(t('userListTitle'))} (${filteredUsers.length})</h2>
              <a href="./" class="link-btn" style="text-decoration:none;">← ${escapeHtml(t('backToApp'))}</a>
            </div>
            <div class="pill-filters">
              <button class="filter-pill ${state.filter === 'all' ? 'active' : ''}" data-adm-filter="all" type="button">${escapeHtml(t('filterAll'))} (${state.summary.totalUsers || 0})</button>
              <button class="filter-pill ${state.filter === 'pending' ? 'active' : ''}" data-adm-filter="pending" type="button">🔔 ${escapeHtml(t('filterPending'))} (${state.summary.pendingResets || 0})</button>
            </div>
            <input id="adm-search" class="input" type="search" value="${escapeHtml(state.search)}" placeholder="${escapeHtml(t('searchUsers'))}" />
            <div style="display:flex;flex-direction:column;gap:9px;">
              ${userCardsHtml}
            </div>
          </section>

          <section class="card" style="display:flex;flex-direction:column;gap:10px;">
            <h2 class="card-title">🔒 ${escapeHtml(t('changePassTitle'))}</h2>
            <form id="adm-pass-form" class="form-stack">
              <div class="form-row-2">
                <input id="adm-old-pass" class="input" type="password" required placeholder="${escapeHtml(t('oldPass'))}" />
                <input id="adm-new-pass" class="input" type="password" required placeholder="${escapeHtml(t('newPass'))}" />
              </div>
              <button class="btn btn-primary btn-sm" type="submit">${escapeHtml(t('updatePassBtn'))}</button>
            </form>
          </section>
        </main>
      </div>
    `;

    document.getElementById('btn-adm-dash-lang').onclick = () => {
      state.lang = state.lang === 'km' ? 'en' : 'km';
      sessionStorage.setItem(LANG_KEY, state.lang);
      document.documentElement.setAttribute('lang', state.lang);
      render();
    };

    document.getElementById('btn-adm-refresh').onclick = async () => {
      await refreshStatusAndOverview();
      showToast(t('toastRefreshed'));
    };

    document.getElementById('btn-adm-logout').onclick = async () => {
      try {
        await api('./api/admin/logout', 'POST', {});
      } catch (_) {}
      state.token = '';
      state.authenticated = false;
      state.users = [];
      sessionStorage.removeItem(TOKEN_KEY);
      render();
    };

    document.querySelectorAll('[data-adm-filter]').forEach((b) => {
      b.onclick = () => {
        state.filter = b.getAttribute('data-adm-filter');
        render();
      };
    });

    const searchEl = document.getElementById('adm-search');
    searchEl.oninput = (e) => {
      state.search = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const next = document.getElementById('adm-search');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    };

    document.querySelectorAll('[data-copy-code]').forEach((btn) => {
      btn.onclick = () => {
        const code = btn.getAttribute('data-copy-code');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(() => showToast(t('toastCodeCopied'))).catch(() => {});
        } else {
          showToast(`${t('tempCodeLabel')}: ${code}`);
        }
      };
    });

    document.querySelectorAll('[data-issue-user]').forEach((btn) => {
      btn.onclick = () => {
        openIssueCodeModal(
          btn.getAttribute('data-issue-user'),
          btn.getAttribute('data-issue-name'),
          btn.getAttribute('data-issue-username')
        );
      };
    });

    document.querySelectorAll('[data-del-user]').forEach((btn) => {
      btn.onclick = () => {
        const uid = btn.getAttribute('data-del-user');
        const uname = btn.getAttribute('data-del-name');
        openConfirm(`${t('confirmDeleteUser')} (${uname})`, async () => {
          try {
            const res = await api('./api/admin/delete-user', 'POST', { userId: uid });
            if (res.ok) {
              showToast(t('toastUserDeleted'));
              await refreshStatusAndOverview();
            } else {
              showToast(errMsg(res.data.error));
            }
          } catch (_) {
            showToast(t('errGeneric'));
          }
        });
      };
    });

    document.getElementById('adm-pass-form').onsubmit = async (e) => {
      e.preventDefault();
      const oldPassword = document.getElementById('adm-old-pass').value;
      const newPassword = document.getElementById('adm-new-pass').value;
      try {
        const res = await api('./api/admin/password', 'POST', { oldPassword, newPassword });
        if (res.ok) {
          document.getElementById('adm-old-pass').value = '';
          document.getElementById('adm-new-pass').value = '';
          showToast(t('toastPassUpdated'));
        } else {
          showToast(errMsg(res.data.error));
        }
      } catch (_) {
        showToast(t('errGeneric'));
      }
    };
  }

  function render() {
    document.documentElement.setAttribute('lang', state.lang);
    const root = document.getElementById('admin-root');
    if (state.loading) {
      root.innerHTML = `<div class="auth-screen"><div class="card" style="text-align:center;width:100%;">⏳ Loading...</div></div>`;
      return;
    }
    if (!state.reachable) {
      root.innerHTML = `
        <div class="auth-screen">
          <div class="auth-card khmer-ornate-card">
            <h1 style="margin:0;font-size:1.05rem;">🛡️ ${escapeHtml(t('serverRequiredTitle'))}</h1>
            <p style="margin:0;font-size:0.84rem;color:var(--text-secondary);line-height:1.5;">${escapeHtml(t('serverRequiredDesc'))}</p>
            <a href="./" class="btn btn-primary" style="text-decoration:none;">← ${escapeHtml(t('backToApp'))}</a>
          </div>
        </div>
      `;
      return;
    }
    if (!state.authenticated) {
      renderAuthGate();
      return;
    }
    renderDashboard();
  }

  lockMobileViewport();
  refreshStatusAndOverview();
})();
