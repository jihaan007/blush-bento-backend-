// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Append-only admin audit trail. Kept in DATA_DIR/audit.log (gitignored) so it
// works with both the file store and Supabase without another migration.
const fs = require('fs'), path = require('path');
const config = require('../config');

const SECRET_KEYS = new Set(['password', 'pass', 'old', 'new', 'token', 'authorization', 'cookie']);
const clean = body => {
  const out = {};
  for (const [k, v] of Object.entries(body || {})) {
    out[k] = SECRET_KEYS.has(String(k).toLowerCase()) ? '[redacted]' : v;
  }
  return out;
};

function write(entry) {
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    fs.appendFileSync(path.join(config.dataDir, 'audit.log'), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
  } catch { /* auditing must never break a request */ }
}

// Log every successful state-changing admin/staff request with the actor.
function middleware(req, res, next) {
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) return next();
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    write({
      actorId: req.user?.id,
      actor: req.user?.username,
      role: req.user?.role,
      method: req.method,
      path: req.originalUrl,
      ip: req.ip,
      body: clean(req.body),
    });
  });
  next();
}

module.exports = { write, middleware };
