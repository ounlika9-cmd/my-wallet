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

  function normalizePhone(raw) {
    let s = '';
    const input = String(raw || '');
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      if (code >= 0x17e0 && code <= 0x17e9) {
        s += String.fromCharCode(code - 0x17e0 + 0x30);
      } else {
        s += input[i];
      }
    }
    s = s.replace(/[\s\-\.\(\)]/g, '');
    if (s.startsWith('+855')) {
      const rest = s.slice(4);
      s = rest.startsWith('0') ? rest : `0${rest}`;
    } else if (s.startsWith('855') && s.length >= 11) {
      const rest = s.slice(3);
      s = rest.startsWith('0') ? rest : `0${rest}`;
    }
    return /^\d{8,15}$/.test(s) ? s : '';
  }

  function normalizeGmail(raw) {
    const s = String(raw || '').trim().toLowerCase();
    return /^[a-z0-9][a-z0-9._%+-]*@(?:gmail|googlemail)\.com$/.test(s) ? s : '';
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
    // Legacy hash support for accounts created under HTTP before pure-JS SHA-256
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

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    const encoded = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i++) {
      arr[i] = encoded.charCodeAt(i);
    }
    return arr;
  }

  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256HexPureJs(str) {
    // Pure-JS SHA-256 ensures identical hashes across localhost (HTTPS) and non-HTTPS LAN IPs
    const src = utf8Bytes(String(str || ''));
    const bitLen = src.length * 8;
    const paddedLen = Math.ceil((src.length + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(src);
    buf[src.length] = 0x80;
    const hiBits = Math.floor(bitLen / 0x100000000);
    const loBits = bitLen >>> 0;
    buf[paddedLen - 8] = (hiBits >>> 24) & 0xff;
    buf[paddedLen - 7] = (hiBits >>> 16) & 0xff;
    buf[paddedLen - 6] = (hiBits >>> 8) & 0xff;
    buf[paddedLen - 5] = hiBits & 0xff;
    buf[paddedLen - 4] = (loBits >>> 24) & 0xff;
    buf[paddedLen - 3] = (loBits >>> 16) & 0xff;
    buf[paddedLen - 2] = (loBits >>> 8) & 0xff;
    buf[paddedLen - 1] = loBits & 0xff;

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Int32Array(64);
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) {
        const idx = off + i * 4;
        w[i] = (buf[idx] << 24) | (buf[idx + 1] << 16) | (buf[idx + 2] << 8) | buf[idx + 3];
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
        const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;

        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((val) => (val >>> 0).toString(16).padStart(8, '0'))
      .join('');
  }

  async function hashPassword(password, salt) {
    const payload = `${salt}:${String(password || '')}`;
    if (globalScope.crypto && globalScope.crypto.subtle && typeof TextEncoder !== 'undefined') {
      try {
        const encoded = new TextEncoder().encode(payload);
        const buf = await globalScope.crypto.subtle.digest('SHA-256', encoded);
        return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      } catch (_) {
        // Fall through to pure-JS SHA-256
      }
    }
    return sha256HexPureJs(payload);
  }

  async function verifyStoredPassword(password, acc) {
    const payload = `${acc.salt}:${String(password || '')}`;
    if (String(acc.passwordHash || '').startsWith('fb_')) {
      return `fb_${fallbackDigestHex(payload)}` === acc.passwordHash;
    }
    const digest = await hashPassword(password, acc.salt);
    return digest === acc.passwordHash;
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
      phone: acc.phone || '',
      gmail: acc.gmail || '',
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

  function buildInitialRegistrationData(Engine, payload) {
    const p = payload || {};
    const displayName = String(p.displayName || '').trim();
    const username = normalizeUsername(p.username);
    const phone = normalizePhone(p.phone);
    const gmail = normalizeGmail(p.gmail);
    const password = String(p.password || '');
    const initialUSD = Number(p.initialUSD);
    const initialKHR = Number(p.initialKHR);

    if (!displayName) throw new Error('ERR_DISPLAY_NAME');
    if (username.length < 3) throw new Error('ERR_USERNAME_SHORT');
    if (!phone) throw new Error('ERR_PHONE_INVALID');
    if (!gmail) throw new Error('ERR_GMAIL_INVALID');
    if (password.length < 4) throw new Error('ERR_PASSWORD_SHORT');
    if ((Number.isFinite(initialUSD) && initialUSD < 0) || (Number.isFinite(initialKHR) && initialKHR < 0)) {
      throw new Error('ERR_NEGATIVE_BALANCE');
    }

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

    const avatar = (typeof p.avatarDataUrl === 'string' && p.avatarDataUrl.startsWith('data:image/')) ? p.avatarDataUrl : '';
    return { displayName, username, phone, gmail, password, state, avatar };
  }

  function cacheSyncedAccount(storage, Engine, record) {
    const accounts = readAccounts(storage);
    const idx = accounts.findIndex((a) => a.id === record.id || normalizeUsername(a.username) === normalizeUsername(record.username));
    const storedRec = {
      id: record.id,
      username: normalizeUsername(record.username),
      displayName: record.displayName,
      phone: record.phone ? normalizePhone(record.phone) : '',
      gmail: record.gmail ? normalizeGmail(record.gmail) : '',
      salt: record.salt,
      passwordHash: record.passwordHash,
      createdAt: record.createdAt || Date.now()
    };
    if (idx >= 0) {
      accounts[idx] = storedRec;
    } else {
      accounts.push(storedRec);
    }
    writeAccounts(storage, accounts);

    if (record.avatar) {
      try {
        setUserAvatar(storage, record.id, record.avatar);
      } catch (_) {
        // Ignore invalid avatar
      }
    } else {
      setUserAvatar(storage, record.id, '');
    }

    let validState;
    try {
      validState = record.state ? Engine.parseAndValidateBackup(JSON.stringify(record.state)) : loadUserState(storage, Engine, record.id);
    } catch (_) {
      validState = loadUserState(storage, Engine, record.id);
    }
    saveUserState(storage, record.id, validState);
    storage.setItem(SESSION_KEY, JSON.stringify({ userId: record.id, loggedInAt: Date.now() }));

    return {
      account: sanitizePublicAccount(storedRec, storage),
      state: validState
    };
  }

  async function registerAccount(storage, Engine, payload) {
    const { displayName, username, phone, gmail, password, state, avatar } = buildInitialRegistrationData(Engine, payload);

    const accounts = readAccounts(storage);
    if (accounts.some((a) => normalizeUsername(a.username) === username)) {
      throw new Error('ERR_USER_EXISTS');
    }
    if (accounts.some((a) => a.phone && normalizePhone(a.phone) === phone)) {
      throw new Error('ERR_PHONE_EXISTS');
    }
    if (accounts.some((a) => a.gmail && normalizeGmail(a.gmail) === gmail)) {
      throw new Error('ERR_GMAIL_EXISTS');
    }

    const salt = randomHex(16);
    const passwordHash = await hashPassword(password, salt);
    const userId = Engine.uid('usr');
    const account = {
      id: userId,
      username,
      displayName,
      phone,
      gmail,
      salt,
      passwordHash,
      createdAt: Date.now()
    };
    accounts.push(account);
    writeAccounts(storage, accounts);

    if (avatar) {
      try {
        setUserAvatar(storage, userId, avatar);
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
    const rawId = String(creds.username || '');
    const username = normalizeUsername(rawId);
    const normPhone = normalizePhone(rawId);
    const normGmail = normalizeGmail(rawId);
    const password = String(creds.password || '');

    if (!username || !password) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    const accounts = readAccounts(storage);
    const found = accounts.find((a) =>
      normalizeUsername(a.username) === username ||
      (normPhone && a.phone && normalizePhone(a.phone) === normPhone) ||
      (normGmail && a.gmail && normalizeGmail(a.gmail) === normGmail)
    );
    if (!found) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    if (!(await verifyStoredPassword(password, found))) {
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
    if (!(await verifyStoredPassword(String(oldPassword || ''), acc))) {
      throw new Error('ERR_WRONG_OLD_PASSWORD');
    }

    const newSalt = randomHex(16);
    const newHash = await hashPassword(newPassword, newSalt);
    accounts[idx] = Object.assign({}, acc, { salt: newSalt, passwordHash: newHash });
    writeAccounts(storage, accounts);
    return true;
  }

  // ---------- Optional Server Persistence Sync ----------
  async function apiRequest(path, method, bodyObj, opts) {
    if (typeof fetch !== 'function' || (typeof location !== 'undefined' && location.protocol === 'file:')) {
      return { reached: false };
    }
    const options = opts || {};
    const timeoutMs = options.timeoutMs || 4500;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : undefined;
      const fetchOpts = {
        method: method || 'GET',
        cache: 'no-store'
      };
      if (controller) fetchOpts.signal = controller.signal;
      if (bodyStr !== undefined) {
        fetchOpts.headers = { 'Content-Type': 'application/json' };
        fetchOpts.body = bodyStr;
        if (options.keepalive && bodyStr.length < 60000) {
          fetchOpts.keepalive = true;
        }
      }
      const res = await fetch(path, fetchOpts);
      const text = await res.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch (_) {
        return { reached: false };
      }
      if (!data || typeof data !== 'object' || typeof data.ok !== 'boolean') {
        return { reached: false };
      }
      return { reached: true, status: res.status, ok: res.ok && data.ok, data };
    } catch (_) {
      return { reached: false };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchServerStatus(timeoutMs) {
    const res = await apiRequest('./api/auth/status', 'GET', undefined, { timeoutMs: timeoutMs || 1200 });
    if (!res.reached || !res.ok) {
      return { reachable: false, hasAccounts: false };
    }
    return { reachable: true, hasAccounts: Boolean(res.data.hasAccounts) };
  }

  async function pushStateRemote(userId, state) {
    if (!userId || !state) return false;
    const res = await apiRequest('./api/auth/state', 'POST', { userId, state }, { keepalive: true });
    return Boolean(res.reached && res.ok);
  }

  async function pushAvatarRemote(userId, avatar) {
    if (!userId) return false;
    const res = await apiRequest('./api/auth/avatar', 'POST', { userId, avatar: avatar || '' });
    return Boolean(res.reached && res.ok);
  }

  async function syncLocalAccountToServer(storage, Engine, userId) {
    if (!userId) return;
    const acc = readAccounts(storage).find((a) => a.id === userId);
    if (!acc) return;
    const state = loadUserState(storage, Engine, userId);
    const avatar = getUserAvatar(storage, userId);
    await apiRequest('./api/auth/upsert-local', 'POST', { account: acc, state, avatar });
  }

  async function registerWithSync(storage, Engine, payload) {
    const { displayName, username, phone, gmail, password, state, avatar } = buildInitialRegistrationData(Engine, payload);
    const salt = randomHex(16);
    const passwordHash = await hashPassword(password, salt);
    const userId = Engine.uid('usr');
    const createdAt = Date.now();

    const remote = await apiRequest('./api/auth/register', 'POST', {
      id: userId,
      username,
      displayName,
      phone,
      gmail,
      salt,
      passwordHash,
      createdAt,
      state,
      avatar
    });

    if (remote.reached) {
      if (['ERR_USER_EXISTS', 'ERR_PHONE_EXISTS', 'ERR_GMAIL_EXISTS', 'ERR_PHONE_INVALID', 'ERR_GMAIL_INVALID'].includes(remote.data.error)) {
        throw new Error(remote.data.error);
      }
      if (!remote.ok) {
        throw new Error(remote.data.error || 'ERR_INVALID_CREDENTIALS');
      }
      return cacheSyncedAccount(storage, Engine, {
        id: remote.data.account.id,
        username: remote.data.account.username,
        displayName: remote.data.account.displayName,
        phone: remote.data.account.phone || phone,
        gmail: remote.data.account.gmail || gmail,
        avatar: remote.data.account.avatar || '',
        salt,
        passwordHash,
        createdAt: remote.data.account.createdAt || createdAt,
        state: remote.data.state || state
      });
    }

    return registerAccount(storage, Engine, payload);
  }

  async function loginWithSync(storage, Engine, credentials) {
    const creds = credentials || {};
    const username = normalizeUsername(creds.username);
    const password = String(creds.password || '');
    if (!username || !password) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    const remote = await apiRequest('./api/auth/login', 'POST', { username, password });
    if (remote.reached) {
      if (remote.ok && remote.data.account) {
        return cacheSyncedAccount(storage, Engine, {
          id: remote.data.account.id,
          username: remote.data.account.username,
          displayName: remote.data.account.displayName,
          phone: remote.data.account.phone || '',
          gmail: remote.data.account.gmail || '',
          avatar: remote.data.account.avatar || '',
          salt: remote.data.salt,
          passwordHash: remote.data.passwordHash,
          createdAt: remote.data.account.createdAt,
          state: remote.data.state
        });
      }
      if (remote.data.reason === 'WRONG_PASSWORD') {
        throw new Error('ERR_INVALID_CREDENTIALS');
      }
      // If not yet on server (pre-sync account), try local login and back it up
      const localRes = await loginAccount(storage, Engine, creds);
      await syncLocalAccountToServer(storage, Engine, localRes.account.id);
      return localRes;
    }

    return loginAccount(storage, Engine, creds);
  }

  async function changePasswordWithSync(storage, userId, oldPassword, newPassword) {
    if (String(newPassword || '').length < 4) {
      throw new Error('ERR_PASSWORD_SHORT');
    }
    const remote = await apiRequest('./api/auth/password', 'POST', {
      userId,
      oldPassword: String(oldPassword || ''),
      newPassword: String(newPassword || '')
    });

    if (remote.reached) {
      if (remote.ok) {
        const accounts = readAccounts(storage);
        const idx = accounts.findIndex((a) => a.id === userId);
        if (idx >= 0) {
          accounts[idx] = Object.assign({}, accounts[idx], {
            salt: remote.data.salt,
            passwordHash: remote.data.passwordHash
          });
          writeAccounts(storage, accounts);
        }
        return true;
      }
      if (remote.data.error === 'ERR_WRONG_OLD_PASSWORD' || remote.data.error === 'ERR_PASSWORD_SHORT') {
        throw new Error(remote.data.error);
      }
      throw new Error('ERR_INVALID_CREDENTIALS');
    }

    return changePassword(storage, userId, oldPassword, newPassword);
  }

  async function requestAutoPasswordReset(username, phone, gmail) {
    const cleanUser = normalizeUsername(username);
    const cleanPhone = normalizePhone(phone);
    const cleanGmail = normalizeGmail(gmail);
    if (!cleanUser || cleanUser.length < 3) {
      throw new Error('ERR_USERNAME_SHORT');
    }
    if (!cleanPhone) {
      throw new Error('ERR_PHONE_INVALID');
    }
    if (!cleanGmail) {
      throw new Error('ERR_GMAIL_INVALID');
    }
    const remote = await apiRequest('./api/auth/auto-reset-password', 'POST', {
      username: cleanUser,
      phone: cleanPhone,
      gmail: cleanGmail
    });
    if (!remote.reached) {
      throw new Error('ERR_SERVER_UNAVAILABLE');
    }
    if (!remote.ok) {
      throw new Error(remote.data.error || 'ERR_ACCOUNT_CONTACT_MISMATCH');
    }
    return remote.data;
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
    normalizePhone,
    normalizeGmail,
    sha256HexPureJs,
    hashPassword,
    hasAnyAccount,
    registerAccount,
    loginAccount,
    restoreSession,
    logoutSession,
    loadUserState,
    saveUserState,
    changePassword,
    fetchServerStatus,
    pushStateRemote,
    pushAvatarRemote,
    syncLocalAccountToServer,
    registerWithSync,
    loginWithSync,
    changePasswordWithSync,
    requestAutoPasswordReset
  };

  globalScope.WalletAuth = WalletAuth;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WalletAuth;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
