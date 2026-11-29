(() => {
  'use strict';

  const TOKEN_KEY = 'my_wallet_admin_token';
  const LANG_KEY = 'my_wallet_admin_lang';

  const STRINGS = {
    km: {
      title: 'ផ្ទាំងគ្រប់គ្រងអេតមីន',
      subtitle: 'គ្រប់គ្រងអ្នកប្រើប្រាស់ និងប្រព័ន្ធផ្ញើកូដស្វ័យប្រវត្តិ',
      backToApp: 'ត្រឡប់ទៅកម្មវិធី',
      logout: 'ចាកចេញ',
      refresh: 'ផ្ទុកឡើងវិញ',
      changePass: 'ប្តូរលេខកូដអេតមីន',
      setupTitle: 'បង្កើតគណនីអេតមីនដំបូង',
      setupHint: 'បញ្ចូលកូដដំឡើងពីឯកសារ .wallet-data/admin-setup-code.txt នៅលើម៉ាស៊ីនមេ ដើម្បីបង្កើតសិទ្ធិអេតមីនតែមួយគត់។',
      setupCodeLabel: 'កូដដំឡើង (Setup Code)',
      setupCodePlaceholder: 'បញ្ចូលកូដដំឡើងពី Server',
      usernameLabel: 'ឈ្មោះគណនីអេតមីន',
      usernamePlaceholder: 'ឧ. admin',
      displayNameLabel: 'ឈ្មោះបង្ហាញ',
      displayNamePlaceholder: 'ឧ. អ្នកគ្រប់គ្រងប្រព័ន្ធ',
      passwordLabel: 'លេខសម្ងាត់អេតមីន',
      passwordPlaceholder: 'យ៉ាងតិច 4 ខ្ទង់',
      setupBtn: 'បង្កើតគណនីអេតមីន',
      loginTitle: 'ចូលប្រើប្រាស់ផ្ទាំងអេតមីន',
      loginSubtitle: 'ចូលសម្រាប់អ្នកគ្រប់គ្រងប្រព័ន្ធតែប៉ុណ្ណោះ។',
      loginBtn: 'ចូលផ្ទាំងអេតមីន',
      totalUsers: 'អ្នកប្រើប្រាស់សរុប',
      autoResets: 'ផ្ញើកូដអូតូសរុប',
      smtpStatus: 'ស្ថានភាព Gmail អូតូ',
      usersWithAvatar: 'មានរូបភាពប្រវត្តិរូប',
      smtpReady: 'ភ្ជាប់រួចរាល់',
      smtpMissing: 'មិនទាន់ភ្ជាប់',
      privacyNote: '🔒 ដើម្បីភាពឯកជនភាព អេតមីនមិនអាចមើលឃើញសមតុល្យលុយ កាបូប ឬប្រតិបត្តិការរបស់អ្នកប្រើប្រាស់ឡើយ។',
      smtpCardTitle: 'ប្រព័ន្ធផ្ញើលេខកូដសម្ងាត់អូតូ (Gmail SMTP)',
      smtpCardSub: 'កំណត់ Gmail ម្តងជាស្រេច ដើម្បីឱ្យកម្មវិធីបង្កើតលេខកូដ 8 ខ្ទង់ខុសៗគ្នា ហើយផ្ញើទៅ Gmail អតិថិជនដោយស្វ័យប្រវត្តិ (មិនបាច់ចុច Accept ទេ)។',
      smtpUserLabel: 'Gmail សម្រាប់ផ្ញើចេញ (Sender Gmail)',
      smtpUserPlaceholder: 'ឧ. mywallet.service@gmail.com',
      smtpPassLabel: 'Google App Password (16 ខ្ទង់)',
      smtpPassPlaceholder: 'បញ្ចូល App Password (ឧ. abcd efgh ijkl mnop)',
      smtpSenderLabel: 'ឈ្មោះអ្នកផ្ញើ (Sender Name)',
      smtpSenderPlaceholder: 'កាបូបលុយខ្ញុំ',
      smtpSaveBtn: 'រក្សាទុកការកំណត់ Gmail',
      smtpTestLabel: 'សាកល្បងផ្ញើអ៊ីមែល (មិនប៉ះពាល់ទិន្នន័យ)',
      smtpTestPlaceholder: 'Gmail ទទួលសាកល្បង (ទុកទំនេរដើម្បីផ្ញើទៅ Sender Gmail)',
      smtpTestBtn: 'ផ្ញើសាកល្បង',
      smtpSaved: 'បានរក្សាទុកការកំណត់ Gmail SMTP រួចរាល់!',
      smtpTestSent: 'បានផ្ញើអ៊ីមែលសាកល្បងជោគជ័យទៅ {email}',
      smtpHelpTitle: 'វិធីយក Google App Password',
      smtpHelpSteps: '1) បើក 2-Step Verification នៅលើគណនី Google > Security។ 2) ចូល App passwords > បង្កើតឈ្មោះ "My Wallet" > ចម្លងកូដ 16 តួមកដាក់ទីនេះ។',
      usersTitle: 'បញ្ជីអ្នកប្រើប្រាស់កម្មវិធី',
      searchPlaceholder: 'ស្វែងរកតាមឈ្មោះ លេខទូរស័ព្ទ ឬ Gmail...',
      noUsers: 'មិនទាន់មានអ្នកប្រើប្រាស់ចុះឈ្មោះនៅឡើយទេ',
      noMatch: 'រកមិនឃើញអ្នកប្រើប្រាស់ត្រូវនឹងពាក្យស្វែងរកទេ',
      joinedAt: 'ចុះឈ្មោះ៖',
      lastAutoReset: 'ផ្ញើកូដអូតូចុងក្រោយ៖',
      noContact: 'មិនទាន់មានព័ត៌មាន',
      deleteUser: 'លុប',
      confirmDeleteTitle: 'បញ្ជាក់ការលុបអ្នកប្រើប្រាស់',
      confirmDeleteText: 'តើអ្នកប្រាកដជាចង់លុបគណនី {user} និងទិន្នន័យរបស់គាត់មែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។',
      cancel: 'បោះបង់',
      confirmDeleteBtn: 'បាទ/ចាស លុបចោល',
      userDeleted: 'បានលុបគណនីអ្នកប្រើប្រាស់រួចរាល់',
      oldPassLabel: 'លេខសម្ងាត់បច្ចុប្បន្ន',
      newPassLabel: 'លេខសម្ងាត់ថ្មី (យ៉ាងតិច 4 ខ្ទង់)',
      savePassBtn: 'ប្តូរលេខសម្ងាត់',
      passChanged: 'បានប្តូរលេខសម្ងាត់អេតមីនរួចរាល់!',
      err_ERR_INVALID_SETUP_CODE: 'កូដដំឡើង (Setup Code) មិនត្រឹមត្រូវទេ',
      err_ERR_ADMIN_ALREADY_SET: 'គណនីអេតមីនត្រូវបានបង្កើតរួចហើយ',
      err_ERR_USERNAME_SHORT: 'ឈ្មោះគណនីត្រូវមានយ៉ាងតិច 3 តួអក្សរ',
      err_ERR_PASSWORD_SHORT: 'លេខសម្ងាត់ត្រូវមានយ៉ាងតិច 4 តួអក្សរ',
      err_ERR_INVALID_CREDENTIALS: 'ឈ្មោះគណនី ឬលេខសម្ងាត់អេតមីនមិនត្រឹមត្រូវទេ',
      err_ERR_UNAUTHORIZED: 'សម័យចូលប្រើផុតកំណត់ សូមចូលម្តងទៀត',
      err_ERR_GMAIL_INVALID: 'សូមបញ្ចូលអាសយដ្ឋាន @gmail.com ឱ្យបានត្រឹមត្រូវ',
      err_ERR_SMTP_PASS_INVALID: 'សូមបញ្ចូល Google App Password ឱ្យបានត្រឹមត្រូវ',
      err_ERR_SMTP_NOT_CONFIGURED: 'មិនទាន់បានកំណត់ Gmail SMTP នៅឡើយទេ',
      err_ERR_SMTP_SEND_FAILED: 'បរាជ័យក្នុងការផ្ញើអ៊ីមែល៖ ',
      err_ERR_WRONG_OLD_PASSWORD: 'លេខសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវទេ',
      err_ERR_NOT_FOUND: 'រកមិនឃើញគណនីនេះទេ',
      err_GENERIC: 'មានបញ្ហាក្នុងការភ្ជាប់ទៅម៉ាស៊ីនមេ'
    },
    en: {
      title: 'Admin Console',
      subtitle: 'User Directory & Automatic Passcode Email Service',
      backToApp: 'Open App',
      logout: 'Log Out',
      refresh: 'Refresh',
      changePass: 'Admin Password',
      setupTitle: 'Initial Admin Setup',
      setupHint: 'Enter the one-time setup code printed in .wallet-data/admin-setup.txt on the server host.',
      setupCodeLabel: 'Setup Code',
      setupCodePlaceholder: 'Enter setup code from server',
      usernameLabel: 'Admin Username',
      usernamePlaceholder: 'e.g., admin',
      displayNameLabel: 'Display Name',
      displayNamePlaceholder: 'e.g., System Administrator',
      passwordLabel: 'Admin Password',
      passwordPlaceholder: 'At least 4 characters',
      setupBtn: 'Create Admin Account',
      loginTitle: 'Administrator Sign In',
      loginSubtitle: 'Restricted to authorized administrators only.',
      loginBtn: 'Sign In as Admin',
      totalUsers: 'Total Users',
      autoResets: 'Auto-Resets Sent',
      smtpStatus: 'Auto Gmail Status',
      usersWithAvatar: 'With Profile Photo',
      smtpReady: 'Configured',
      smtpMissing: 'Not Set',
      privacyNote: '🔒 Privacy enforced: user balances, wallets, and transactions are hidden from Admin.',
      smtpCardTitle: 'Automatic Passcode Emailer (Gmail SMTP)',
      smtpCardSub: 'Configure Gmail once so forgotten passcodes automatically generate a unique 8-digit password and email the user directly (no admin approval needed).',
      smtpUserLabel: 'Sender Gmail Address',
      smtpUserPlaceholder: 'e.g., mywallet.service@gmail.com',
      smtpPassLabel: 'Google App Password (16 chars)',
      smtpPassPlaceholder: 'Enter Google App Password (e.g., abcd efgh ijkl mnop)',
      smtpSenderLabel: 'Email Sender Name',
      smtpSenderPlaceholder: 'My Wallet',
      smtpSaveBtn: 'Save Gmail SMTP Config',
      smtpTestLabel: 'Send Test Email (does not alter any account)',
      smtpTestPlaceholder: 'Test recipient Gmail (leave blank to send to Sender Gmail)',
      smtpTestBtn: 'Send Test Email',
      smtpSaved: 'Gmail SMTP settings saved!',
      smtpTestSent: 'Test email sent successfully to {email}',
      smtpHelpTitle: 'How to get a Google App Password',
      smtpHelpSteps: '1) Enable 2-Step Verification in Google Account > Security. 2) Open App passwords > create "My Wallet" > paste the 16-character code here.',
      usersTitle: 'Registered Users',
      searchPlaceholder: 'Search by name, username, phone, or Gmail...',
      noUsers: 'No registered users yet',
      noMatch: 'No users match your search',
      joinedAt: 'Joined:',
      lastAutoReset: 'Last auto-reset:',
      noContact: 'Not provided',
      deleteUser: 'Delete',
      confirmDeleteTitle: 'Confirm User Deletion',
      confirmDeleteText: 'Are you sure you want to permanently delete {user} and all their wallet data?',
      cancel: 'Cancel',
      confirmDeleteBtn: 'Delete User',
      userDeleted: 'User account deleted',
      oldPassLabel: 'Current Admin Password',
      newPassLabel: 'New Admin Password (min 4 chars)',
      savePassBtn: 'Update Password',
      passChanged: 'Admin password updated!',
      err_ERR_INVALID_SETUP_CODE: 'Invalid setup code',
      err_ERR_ADMIN_ALREADY_SET: 'Admin account is already configured',
      err_ERR_USERNAME_SHORT: 'Username must be at least 3 characters',
      err_ERR_PASSWORD_SHORT: 'Password must be at least 4 characters',
      err_ERR_INVALID_CREDENTIALS: 'Invalid admin username or password',
      err_ERR_UNAUTHORIZED: 'Session expired — please sign in again',
      err_ERR_GMAIL_INVALID: 'Please enter a valid @gmail.com address',
      err_ERR_SMTP_PASS_INVALID: 'Please enter a valid Google App Password',
      err_ERR_SMTP_NOT_CONFIGURED: 'Gmail SMTP is not configured yet',
      err_ERR_SMTP_SEND_FAILED: 'SMTP send failed: ',
      err_ERR_WRONG_OLD_PASSWORD: 'Current password is incorrect',
      err_ERR_NOT_FOUND: 'Account not found',
      err_GENERIC: 'Unable to reach server'
    }
  };

  const state = {
    lang: localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'km',
    token: sessionStorage.getItem(TOKEN_KEY) || '',
    configured: false,
    admin: null,
    overview: null,
    search: '',
    error: ''
  };

  function t(key) {
    return (STRINGS[state.lang] && STRINGS[state.lang][key]) || STRINGS.km[key] || key;
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(state.lang === 'km' ? 'km-KH' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function errorMessage(errCode, detail) {
    const key = `err_${errCode}`;
    const base = (STRINGS[state.lang] && STRINGS[state.lang][key]) || t('err_GENERIC');
    if (errCode === 'ERR_SMTP_SEND_FAILED' && detail) return `${base}${detail}`;
    return base;
  }

  function showToast(msg) {
    const el = document.getElementById('admin-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function openModal(html) {
    const backdrop = document.getElementById('admin-modal-backdrop');
    const sheet = document.getElementById('admin-modal-sheet');
    if (!backdrop || !sheet) return;
    sheet.innerHTML = html;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    const backdrop = document.getElementById('admin-modal-backdrop');
    if (backdrop) backdrop.classList.add('hidden');
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(path, { ...options, headers, cache: 'no-store' });
    let data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `HTTP_${res.status}`);
      err.detail = data.detail || '';
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function setToken(token) {
    state.token = token || '';
    if (state.token) sessionStorage.setItem(TOKEN_KEY, state.token);
    else sessionStorage.removeItem(TOKEN_KEY);
  }

  async function loadInitial() {
    try {
      const status = await api('./api/admin/status');
      state.configured = !!status.configured;
      state.admin = status.admin || null;
      if (state.configured && state.token) {
        try {
          state.overview = await api('./api/admin/overview');
          state.error = '';
        } catch (err) {
          if (err.status === 401) {
            setToken('');
            state.admin = null;
            state.overview = null;
          } else {
            state.error = errorMessage(err.message, err.detail);
          }
        }
      } else {
        state.overview = null;
      }
    } catch (err) {
      state.error = errorMessage(err.message, err.detail);
    }
    render();
  }

  function filterUsers() {
    const users = (state.overview && state.overview.users) || [];
    const q = state.search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      return (
        String(u.displayName || '').toLowerCase().includes(q) ||
        String(u.username || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q) ||
        String(u.gmail || '').toLowerCase().includes(q)
      );
    });
  }

  function renderUserRowsHtml() {
    const allUsers = (state.overview && state.overview.users) || [];
    const users = filterUsers();
    if (allUsers.length === 0) {
      return `<p class="auth-note" style="padding:14px 0;">${escapeHtml(t('noUsers'))}</p>`;
    }
    if (users.length === 0) {
      return `<p class="auth-note" style="padding:14px 0;">${escapeHtml(t('noMatch'))}</p>`;
    }
    return users.map((u) => {
      const initial = escapeHtml((u.displayName || u.username || '?').trim().charAt(0).toUpperCase());
      return `
        <div class="admin-user-row">
          <div class="admin-user-head">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <div class="avatar-circle" style="width:38px;height:38px;font-size:0.95rem;flex-shrink:0;">
                ${u.hasAvatar ? '🖼️' : initial}
              </div>
              <div style="min-width:0;">
                <div style="font-weight:800;font-size:0.92rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(u.displayName || u.username)}</div>
                <div style="font-size:0.75rem;color:var(--text-muted);">@${escapeHtml(u.username)} · ${escapeHtml(t('joinedAt'))} ${escapeHtml(formatDate(u.createdAt))}</div>
              </div>
            </div>
            <button class="btn btn-danger btn-sm" type="button" data-del-user="${escapeHtml(u.id)}" data-del-name="${escapeHtml(u.displayName || u.username)}">
              🗑️ ${escapeHtml(t('deleteUser'))}
            </button>
          </div>
          <div class="admin-user-meta">
            <span class="admin-code-pill">📞 ${escapeHtml(u.phone || t('noContact'))}</span>
            <span class="admin-code-pill">📧 ${escapeHtml(u.gmail || t('noContact'))}</span>
            ${u.lastAutoResetAt ? `<span class="badge badge-primary">🔑 ${escapeHtml(t('lastAutoReset'))} ${escapeHtml(formatDate(u.lastAutoResetAt))}</span>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function wireDeleteButtons() {
    document.querySelectorAll('[data-del-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const userId = btn.getAttribute('data-del-user');
        const userName = btn.getAttribute('data-del-name');
        openModal(`
          <div class="modal-header">
            <h3 class="modal-title">⚠️ ${escapeHtml(t('confirmDeleteTitle'))}</h3>
            <button class="icon-btn" data-close-modal="1" type="button">✕</button>
          </div>
          <p style="font-size:0.86rem;line-height:1.5;color:var(--text-secondary);margin:0 0 14px;">
            ${escapeHtml(t('confirmDeleteText').replace('{user}', userName))}
          </p>
          <div class="modal-footer">
            <button class="btn btn-secondary" data-close-modal="1" type="button">${escapeHtml(t('cancel'))}</button>
            <button id="btn-confirm-del" class="btn btn-danger" type="button">${escapeHtml(t('confirmDeleteBtn'))}</button>
          </div>
        `);
        document.querySelectorAll('[data-close-modal]').forEach((c) => c.addEventListener('click', closeModal));
        document.getElementById('btn-confirm-del').addEventListener('click', async () => {
          const confirmBtn = document.getElementById('btn-confirm-del');
          confirmBtn.disabled = true;
          try {
            await api('./api/admin/delete-user', {
              method: 'POST',
              body: JSON.stringify({ userId })
            });
            closeModal();
            showToast(`✅ ${t('userDeleted')}`);
            await loadInitial();
          } catch (err) {
            confirmBtn.disabled = false;
            showToast(`⚠️ ${errorMessage(err.message, err.detail)}`);
          }
        });
      });
    });
  }

  function renderAuthGate() {
    const root = document.getElementById('admin-root');
    const isSetup = !state.configured;
    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-card">
          <div class="auth-head">
            <div class="auth-brand">
              <div class="auth-logo"><img src="./icons/khmer-crest.png?v=20" alt="Admin" /></div>
              <div>
                <h2 style="margin:0;font-size:1.05rem;">🛡️ ${escapeHtml(t('title'))}</h2>
                <p style="margin:2px 0 0;font-size:0.75rem;color:var(--text-muted);">${escapeHtml(isSetup ? t('setupTitle') : t('loginSubtitle'))}</p>
              </div>
            </div>
            <button id="adm-lang-toggle" class="chip-btn" type="button">${state.lang === 'km' ? 'EN' : 'ខ្មែរ'}</button>
          </div>

          ${isSetup ? `<p style="margin:0;font-size:0.8rem;color:var(--text-secondary);background:var(--primary-soft);padding:10px 12px;border-radius:10px;line-height:1.45;">${escapeHtml(t('setupHint'))}</p>` : ''}
          ${state.error ? `<div class="auth-error">${escapeHtml(state.error)}</div>` : ''}

          <form id="adm-auth-form" class="form-stack">
            ${isSetup ? `
              <div class="form-group">
                <label for="adm-setup-code">${escapeHtml(t('setupCodeLabel'))}</label>
                <input id="adm-setup-code" class="input" type="text" required placeholder="${escapeHtml(t('setupCodePlaceholder'))}" />
              </div>
              <div class="form-group">
                <label for="adm-display-name">${escapeHtml(t('displayNameLabel'))}</label>
                <input id="adm-display-name" class="input" type="text" placeholder="${escapeHtml(t('displayNamePlaceholder'))}" />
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
            <button id="adm-auth-submit" class="btn btn-primary" type="submit">🔐 ${escapeHtml(isSetup ? t('setupBtn') : t('loginBtn'))}</button>
          </form>

          <p class="auth-note"><a href="./" style="color:var(--primary);text-decoration:none;font-weight:700;">← ${escapeHtml(t('backToApp'))}</a></p>
        </div>
      </div>
    `;

    document.getElementById('adm-lang-toggle').addEventListener('click', () => {
      state.lang = state.lang === 'km' ? 'en' : 'km';
      localStorage.setItem(LANG_KEY, state.lang);
      render();
    });

    document.getElementById('adm-auth-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = document.getElementById('adm-auth-submit');
      btn.disabled = true;
      state.error = '';
      try {
        if (isSetup) {
          const res = await api('./api/admin/setup', {
            method: 'POST',
            body: JSON.stringify({
              setupCode: document.getElementById('adm-setup-code').value,
              displayName: document.getElementById('adm-display-name').value,
              username: document.getElementById('adm-user').value,
              password: document.getElementById('adm-pass').value
            })
          });
          setToken(res.token);
          state.configured = true;
          state.admin = res.admin;
        } else {
          const res = await api('./api/admin/login', {
            method: 'POST',
            body: JSON.stringify({
              username: document.getElementById('adm-user').value,
              password: document.getElementById('adm-pass').value
            })
          });
          setToken(res.token);
          state.admin = res.admin;
        }
        await loadInitial();
      } catch (err) {
        btn.disabled = false;
        state.error = errorMessage(err.message, err.detail);
        render();
      }
    });
  }

  function openChangePasswordModal() {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">🔐 ${escapeHtml(t('changePass'))}</h3>
        <button class="icon-btn" data-close-modal="1" type="button">✕</button>
      </div>
      <div id="adm-pass-msg" class="auth-error hidden" style="margin-bottom:10px;"></div>
      <form id="adm-pass-form" class="form-stack">
        <div class="form-group">
          <label for="adm-old-pass">${escapeHtml(t('oldPassLabel'))}</label>
          <input id="adm-old-pass" class="input" type="password" autocomplete="current-password" required />
        </div>
        <div class="form-group">
          <label for="adm-new-pass">${escapeHtml(t('newPassLabel'))}</label>
          <input id="adm-new-pass" class="input" type="password" autocomplete="new-password" minlength="4" required />
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-modal="1" type="button">${escapeHtml(t('cancel'))}</button>
          <button id="adm-pass-submit" class="btn btn-primary" type="submit">${escapeHtml(t('savePassBtn'))}</button>
        </div>
      </form>
    `);
    document.querySelectorAll('[data-close-modal]').forEach((c) => c.addEventListener('click', closeModal));
    document.getElementById('adm-pass-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = document.getElementById('adm-pass-submit');
      const msgEl = document.getElementById('adm-pass-msg');
      btn.disabled = true;
      msgEl.className = 'auth-error hidden';
      try {
        await api('./api/admin/password', {
          method: 'POST',
          body: JSON.stringify({
            oldPassword: document.getElementById('adm-old-pass').value,
            newPassword: document.getElementById('adm-new-pass').value
          })
        });
        closeModal();
        showToast(`✅ ${t('passChanged')}`);
      } catch (err) {
        btn.disabled = false;
        msgEl.className = 'auth-error';
        msgEl.textContent = errorMessage(err.message, err.detail);
      }
    });
  }

  function renderDashboard() {
    const root = document.getElementById('admin-root');
    const ov = state.overview || {};
    const summary = ov.summary || { totalUsers: 0, autoResetCount: 0, usersWithAvatar: 0, smtpConfigured: false };
    const smtp = ov.smtp || { configured: false, smtpUser: '', senderName: '' };
    const adminName = (state.admin && (state.admin.displayName || state.admin.username)) || 'Admin';

    root.innerHTML = `
      <div class="app-shell">
        <header class="app-header">
          <div class="brand-area">
            <div class="brand-logo"><img src="./icons/khmer-crest.png?v=20" alt="Admin" width="40" height="40" /></div>
            <div class="brand-text">
              <h1>🛡️ ${escapeHtml(t('title'))}</h1>
              <p>${escapeHtml(adminName)} · ${escapeHtml(t('subtitle'))}</p>
            </div>
          </div>
          <div class="header-actions">
            <button id="adm-refresh" class="icon-btn" type="button" title="${escapeHtml(t('refresh'))}">🔄</button>
            <button id="adm-chpass" class="icon-btn" type="button" title="${escapeHtml(t('changePass'))}">🔐</button>
            <button id="adm-lang" class="chip-btn" type="button">${state.lang === 'km' ? 'EN' : 'ខ្មែរ'}</button>
            <button id="adm-logout" class="icon-btn" type="button" title="${escapeHtml(t('logout'))}">🚪</button>
          </div>
        </header>

        <main class="main-content" style="padding-bottom:28px;">
          <div class="kpi-grid-2" style="margin-bottom:12px;">
            <div class="stat-box">
              <div style="font-size:0.74rem;color:var(--text-muted);font-weight:600;">👥 ${escapeHtml(t('totalUsers'))}</div>
              <div id="kpi-total-users" style="font-size:1.35rem;font-weight:800;margin-top:4px;color:var(--primary);">${Number(summary.totalUsers) || 0}</div>
            </div>
            <div class="stat-box">
              <div style="font-size:0.74rem;color:var(--text-muted);font-weight:600;">🔑 ${escapeHtml(t('autoResets'))}</div>
              <div id="kpi-auto-resets" style="font-size:1.35rem;font-weight:800;margin-top:4px;color:var(--income-color);">${Number(summary.autoResetCount) || 0}</div>
            </div>
            <div class="stat-box">
              <div style="font-size:0.74rem;color:var(--text-muted);font-weight:600;">📧 ${escapeHtml(t('smtpStatus'))}</div>
              <div id="kpi-smtp-status" style="font-size:0.95rem;font-weight:800;margin-top:6px;color:${smtp.configured ? 'var(--income-color)' : 'var(--warning-color)'};">
                ${smtp.configured ? `✅ ${escapeHtml(t('smtpReady'))}` : `⚠️ ${escapeHtml(t('smtpMissing'))}`}
              </div>
            </div>
            <div class="stat-box">
              <div style="font-size:0.74rem;color:var(--text-muted);font-weight:600;">🖼️ ${escapeHtml(t('usersWithAvatar'))}</div>
              <div style="font-size:1.35rem;font-weight:800;margin-top:4px;">${Number(summary.usersWithAvatar) || 0}</div>
            </div>
          </div>

          <div class="card" style="padding:11px 13px;margin-bottom:12px;background:var(--primary-soft);">
            <div style="font-size:0.78rem;font-weight:600;color:var(--primary);line-height:1.45;">
              ${escapeHtml(t('privacyNote'))}
            </div>
          </div>

          <section class="card" style="margin-bottom:12px;">
            <div class="card-header">
              <h2 class="card-title">📧 ${escapeHtml(t('smtpCardTitle'))}</h2>
              <span class="badge ${smtp.configured ? 'badge-safe' : 'badge-warning'}">${escapeHtml(smtp.configured ? t('smtpReady') : t('smtpMissing'))}</span>
            </div>
            <p style="margin:0 0 10px;font-size:0.78rem;color:var(--text-secondary);line-height:1.45;">
              ${escapeHtml(t('smtpCardSub'))}
            </p>
            <div id="adm-smtp-feedback" class="auth-error hidden" style="margin-bottom:10px;"></div>
            <form id="adm-smtp-form" class="form-stack">
              <div class="form-group">
                <label for="adm-smtp-user">${escapeHtml(t('smtpUserLabel'))}</label>
                <input id="adm-smtp-user" class="input" type="email" required value="${escapeHtml(smtp.smtpUser || '')}" placeholder="${escapeHtml(t('smtpUserPlaceholder'))}" />
              </div>
              <div class="form-group">
                <label for="adm-smtp-pass">${escapeHtml(t('smtpPassLabel'))}</label>
                <input id="adm-smtp-pass" class="input" type="password" autocomplete="new-password" required placeholder="${escapeHtml(t('smtpPassPlaceholder'))}" />
              </div>
              <div class="form-group">
                <label for="adm-smtp-sender">${escapeHtml(t('smtpSenderLabel'))}</label>
                <input id="adm-smtp-sender" class="input" type="text" value="${escapeHtml(smtp.senderName || 'កាបូបលុយខ្ញុំ')}" placeholder="${escapeHtml(t('smtpSenderPlaceholder'))}" />
              </div>
              <button id="adm-smtp-save" class="btn btn-primary" type="submit">💾 ${escapeHtml(t('smtpSaveBtn'))}</button>
            </form>

            <div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--border-subtle);">
              <label for="adm-smtp-test-to" style="display:block;font-size:0.76rem;font-weight:700;margin-bottom:6px;color:var(--text-secondary);">${escapeHtml(t('smtpTestLabel'))}</label>
              <div style="display:flex;gap:8px;">
                <input id="adm-smtp-test-to" class="input" type="email" value="${escapeHtml(smtp.smtpUser || '')}" placeholder="${escapeHtml(t('smtpTestPlaceholder'))}" style="flex:1;min-width:0;" />
                <button id="adm-smtp-test-btn" class="btn btn-secondary btn-sm" type="button" style="white-space:nowrap;">✉️ ${escapeHtml(t('smtpTestBtn'))}</button>
              </div>
            </div>

            <div style="margin-top:10px;padding:9px 11px;border-radius:10px;background:var(--bg-card-alt);font-size:0.74rem;color:var(--text-muted);line-height:1.45;">
              <strong>💡 ${escapeHtml(t('smtpHelpTitle'))}:</strong> ${escapeHtml(t('smtpHelpSteps'))}
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <h2 class="card-title">📋 ${escapeHtml(t('usersTitle'))} (<span id="adm-user-count">${Number(summary.totalUsers) || 0}</span>)</h2>
            </div>
            <div class="form-group" style="margin-bottom:10px;">
              <input id="adm-search" class="input" type="search" value="${escapeHtml(state.search)}" placeholder="${escapeHtml(t('searchPlaceholder'))}" />
            </div>
            <div id="adm-user-list" style="display:flex;flex-direction:column;gap:9px;">
              ${renderUserRowsHtml()}
            </div>
          </section>

          <p class="auth-note" style="margin-top:14px;">
            <a href="./" style="color:var(--primary);text-decoration:none;font-weight:700;">← ${escapeHtml(t('backToApp'))}</a>
          </p>
        </main>
      </div>
    `;

    document.getElementById('adm-refresh').addEventListener('click', loadInitial);
    document.getElementById('adm-chpass').addEventListener('click', openChangePasswordModal);
    document.getElementById('adm-lang').addEventListener('click', () => {
      state.lang = state.lang === 'km' ? 'en' : 'km';
      localStorage.setItem(LANG_KEY, state.lang);
      render();
    });
    document.getElementById('adm-logout').addEventListener('click', async () => {
      try { await api('./api/admin/logout', { method: 'POST' }); } catch (_) {}
      setToken('');
      state.admin = null;
      state.overview = null;
      render();
    });

    document.getElementById('adm-smtp-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const saveBtn = document.getElementById('adm-smtp-save');
      const fb = document.getElementById('adm-smtp-feedback');
      saveBtn.disabled = true;
      fb.className = 'auth-error hidden';
      try {
        await api('./api/admin/smtp', {
          method: 'POST',
          body: JSON.stringify({
            smtpUser: document.getElementById('adm-smtp-user').value,
            smtpPass: document.getElementById('adm-smtp-pass').value,
            senderName: document.getElementById('adm-smtp-sender').value
          })
        });
        showToast(`✅ ${t('smtpSaved')}`);
        await loadInitial();
      } catch (err) {
        saveBtn.disabled = false;
        fb.className = 'auth-error';
        fb.textContent = errorMessage(err.message, err.detail);
      }
    });

    document.getElementById('adm-smtp-test-btn').addEventListener('click', async () => {
      const testBtn = document.getElementById('adm-smtp-test-btn');
      const fb = document.getElementById('adm-smtp-feedback');
      testBtn.disabled = true;
      fb.className = 'auth-error hidden';
      try {
        const toEmail = document.getElementById('adm-smtp-test-to').value.trim();
        const res = await api('./api/admin/smtp-test', {
          method: 'POST',
          body: JSON.stringify({ toEmail })
        });
        fb.className = 'auth-success';
        fb.textContent = `✅ ${t('smtpTestSent').replace('{email}', res.sentTo || toEmail)}`;
      } catch (err) {
        fb.className = 'auth-error';
        fb.textContent = errorMessage(err.message, err.detail);
      } finally {
        testBtn.disabled = false;
      }
    });

    document.getElementById('adm-search').addEventListener('input', (ev) => {
      state.search = ev.target.value;
      const listEl = document.getElementById('adm-user-list');
      if (listEl) {
        listEl.innerHTML = renderUserRowsHtml();
        wireDeleteButtons();
      }
    });

    wireDeleteButtons();
  }

  function render() {
    if (state.token && state.overview) {
      renderDashboard();
    } else {
      renderAuthGate();
    }
  }

  const modalBackdrop = document.getElementById('admin-modal-backdrop');
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (ev) => {
      if (ev.target === modalBackdrop) closeModal();
    });
  }

  loadInitial();
})();
