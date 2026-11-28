(function (globalScope) {
  'use strict';

  const ACCOUNTS_KEY = 'my_wallet_accounts_v1';
  const SESSION_KEY = 'my_wallet_session_v1';
  const USER_DATA_PREFIX = 'my_wallet_user_data_v1_';
  const USER_AVATAR_PREFIX = 'my_wallet_user_avatar_v1_';

  function userDataKey(userId) {
    return `${USER_DATA_PREFIX}${userId}`;
  }

  function userAvatarKey(userId) {
    return `${USER_AVATAR_PREFIX}${userId}`;
  }

  function getUserAvatar(storage, userId) {
    if (!userId) return '';
    try {
      const val = storage.getItem(userAvatarKey(userId));
      return val && val.startsWith('data:image/') ? val : '';
    } catch (_) {
      return '';
    }
  }

  function setUserAvatar(storage, userId, dataUrl) {
    if (!userId) return '';
    if (!dataUrl) {
      storage.removeItem(userAvatarKey(userId));
      return '';
    }
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      throw new Error('ERR_INVALID_IMAGE');
    }
    storage.setItem(userAvatarKey(userId), dataUrl);
    return dataUrl;
  }

  function normalizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function randomHex(byteLen) {
    const bytes = new Uint8Array(byteLen);
    if (globalScope.crypto && typeof globalScope.crypto.getRandomValues === 'function') {
      globalScope.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < byteLen; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function fallbackDigestHex(input) {
    // Pure JS fallback when crypto.subtle is unavailable (e.g. non-HTTPS LAN IP)
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + (i << 1);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  }

  async function hashPassword(password, salt) {
    const payload = `${salt}:${String(password || '')}`;
    if (globalScope.crypto && globalScope.crypto.subtle && typeof TextEncoder !== 'undefined') {
      try {
        const encoded = new TextEncoder().encode(payload);
        const buf = await globalScope.crypto.subtle.digest('SHA-256', encoded);
        return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      } catch (_) {
        // Fallback below
      }
    }
    return `fb_${fallbackDigestHex(payload)}`;
  }

  function readAccounts(storage) {
    try {
      const raw = storage.getItem(ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeAccounts(storage, list) {
    storage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  }

  function hasAnyAccount(storage) {
    return readAccounts(storage).length > 0;
  }

  function sanitizePublicAccount(acc, storage) {
    if (!acc) return null;
    return {
      id: acc.id,
      username: acc.username,
      displayName: acc.displayName,
      avatar: storage ? getUserAvatar(storage, acc.id) : '',
      createdAt: acc.createdAt
    };
  }

  function loadUserState(storage, Engine, userId) {
    try {
      const raw = storage.getItem(userDataKey(userId));
      if (raw) {
        return Engine.parseAndValidateBackup(raw);
      }
    } catch (_) {
      // Fall back to empty state
    }
    return Engine.createEmptyState({
      language: 'km',
      displayCurrency: 'USD',
      exchangeRate: Engine.DEFAULT_EXCHANGE_RATE,
      theme: 'light'
    });
  }

  function saveUserState(storage, userId, state) {
    storage.setItem(userDataKey(userId), JSON.stringify(state));
  }

  async function registerAccount(storage, Engine, payload) {
    const p = payload || {};
    const displayName = String(p.displayName || '').trim();
    const username = normalizeUsername(p.username);
    const password = String(p.password || '');
    const initialUSD = Number(p.initialUSD);
    const initialKHR = Number(p.initialKHR);

    if (!displayName) throw new Error('ERR_DISPLAY_NAME');
    if (username.length < 3) throw new Error('ERR_USERNAME_SHORT');
    if (password.length < 4) throw new Error('ERR_PASSWORD_SHORT');
    if ((Number.isFinite(initialUSD) && initialUSD < 0) || (Number.isFinite(initialKHR) && initialKHR < 0)) {
      throw new Error('ERR_NEGATIVE_BALANCE');
    }

    const accounts = readAccounts(storage);
    if (accounts.some((a) => normalizeUsername(a.username) === username)) {
      throw new Error('ERR_USER_EXISTS');
    }

    const salt = randomHex(16);
    const passwordHash = await hashPassword(password, salt);
    const userId = Engine.uid('usr');
    const account = {
      id: userId,
      username,
      displayName,
      salt,
      passwordHash,
      createdAt: Date.now()
    };
    accounts.push(account);
    writeAccounts(storage, accounts);

    const state = Engine.createEmptyState({
      language: p.language === 'en' ? 'en' : 'km',
      displayCurrency: 'USD',
      exchangeRate: Engine.DEFAULT_EXCHANGE_RATE,
      theme: p.theme === 'dark' ? 'dark' : 'light'
    });

    const khrInit = Engine.roundCurrency(Math.max(0, Number.isFinite(initialKHR) ? initialKHR : 0), 'KHR');
    const usdInit = Engine.roundCurrency(Math.max(0, Number.isFinite(initialUSD) ? initialUSD : 0), 'USD');
    const cashW = state.wallets.find((w) => w.currency === 'KHR');
    const bankW = state.wallets.find((w) => w.currency === 'USD');
    if (cashW) cashW.initialBalance = khrInit;
    if (bankW) bankW.initialBalance = usdInit;

    if (p.avatarDataUrl) {
      try {
        setUserAvatar(storage, userId, p.avatarDataUrl);
      } catch (_) {
        // Ignore invalid optional avatar during registration
      }
    }

    saveUserState(storage, userId, state);
    storage.setItem(SESSION_KEY, JSON.stringify({ userId, loggedInAt: Date.now() }));

    return {
      account: sanitizePublicAccount(account, storage),
      state
    };
  }

  async function loginAccount(storage, Engine, credentials) {
    const creds = credentials || {};
    const username = normalizeUsername(creds.username);
    const password = String(creds.password || '');

    if (!username || !password) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    const accounts = readAccounts(storage);
    const found = accounts.find((a) => normalizeUsername(a.username) === username);
    if (!found) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    const candidateHash = await hashPassword(password, found.salt);
    if (candidateHash !== found.passwordHash) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    storage.setItem(SESSION_KEY, JSON.stringify({ userId: found.id, loggedInAt: Date.now() }));
    const state = loadUserState(storage, Engine, found.id);

    return {
      account: sanitizePublicAccount(found, storage),
      state
    };
  }

  function restoreSession(storage, Engine) {
    try {
      const rawSession = storage.getItem(SESSION_KEY);
      if (!rawSession) return null;
      const session = JSON.parse(rawSession);
      if (!session || !session.userId) return null;

      const accounts = readAccounts(storage);
      const found = accounts.find((a) => a.id === session.userId);
      if (!found) return null;

      const state = loadUserState(storage, Engine, found.id);
      return {
        account: sanitizePublicAccount(found, storage),
        state
      };
    } catch (_) {
      return null;
    }
  }

  function logoutSession(storage) {
    storage.removeItem(SESSION_KEY);
  }

  async function changePassword(storage, userId, oldPassword, newPassword) {
    if (String(newPassword || '').length < 4) {
      throw new Error('ERR_PASSWORD_SHORT');
    }
    const accounts = readAccounts(storage);
    const idx = accounts.findIndex((a) => a.id === userId);
    if (idx < 0) throw new Error('ERR_INVALID_CREDENTIALS');

    const acc = accounts[idx];
    const checkHash = await hashPassword(String(oldPassword || ''), acc.salt);
    if (checkHash !== acc.passwordHash) {
      throw new Error('ERR_WRONG_OLD_PASSWORD');
    }

    const newSalt = randomHex(16);
    const newHash = await hashPassword(newPassword, newSalt);
    accounts[idx] = Object.assign({}, acc, { salt: newSalt, passwordHash: newHash });
    writeAccounts(storage, accounts);
    return true;
  }

  const WalletAuth = {
    ACCOUNTS_KEY,
    SESSION_KEY,
    USER_DATA_PREFIX,
    USER_AVATAR_PREFIX,
    userDataKey,
    userAvatarKey,
    getUserAvatar,
    setUserAvatar,
    normalizeUsername,
    hashPassword,
    hasAnyAccount,
    registerAccount,
    loginAccount,
    restoreSession,
    logoutSession,
    loadUserState,
    saveUserState,
    changePassword
  };

  globalScope.WalletAuth = WalletAuth;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WalletAuth;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
