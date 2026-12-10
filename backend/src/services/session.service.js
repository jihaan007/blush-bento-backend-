// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Server-side sessions (sid -> {uid, exp}) persisted to disk so admins stay logged in across restarts.
const fs = require('fs'), path = require('path');
const config = require('../config');
const { randomToken } = require('../utils/hash');
const FILE = path.join(config.dataDir, 'sessions.json');
const map = new Map((() => { try { return Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8'))).filter(([, v]) => v && v.exp > Date.now()); } catch { return []; } })());
const purge = () => { const now = Date.now(); for (const [k, v] of map) if (v.exp <= now) map.delete(k); };
const persist = () => { purge(); try { fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(map)), { mode: 0o600 }); } catch { /* ignore */ } };
module.exports = {
  create(uid) { const sid = randomToken(); map.set(sid, { uid, exp: Date.now() + config.session.ttlMs }); persist(); return sid; },
  userId(sid) { const s = map.get(sid); return s && s.exp > Date.now() ? s.uid : null; },
  destroy(sid) { map.delete(sid); persist(); },
  destroyUser(uid) { for (const [k, v] of map) if (v.uid === uid) map.delete(k); persist(); },
};
