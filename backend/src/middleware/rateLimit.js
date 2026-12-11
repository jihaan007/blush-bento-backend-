// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Small in-memory rate limiter. rateLimit({ windowMs, max, message, key }) -> middleware
// Client IP comes from req.ip, which Express resolves safely when `trust proxy` is set (see app.js) —
// never read X-Forwarded-For by hand: its first entry is supplied by the client and can be forged.
//
// NOTE: counters live in this process. For Vercel/serverless or multiple instances, put
// the same limits in Redis/Upstash/Vercel KV (or the platform WAF) as well.
function rateLimit({ windowMs, max, message = 'Too many requests. Please try again later.', key = req => req.ip || req.socket?.remoteAddress || 'unknown' }) {
  const hits = new Map(), MAX_KEYS = 50000;
  const keyOf = req => String(key(req) || 'unknown');
  setInterval(() => {
    const now = Date.now();
    for (const [k, ts] of hits) {
      const r = ts.filter(t => now - t < windowMs);
      r.length ? hits.set(k, r) : hits.delete(k);
    }
  }, Math.max(windowMs, 60e3)).unref();
  const limiter = (req, res, next) => {
    const k = keyOf(req), now = Date.now(), recent = (hits.get(k) || []).filter(t => now - t < windowMs);
    if (recent.length >= max) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: message });
    }
    if (!hits.has(k) && hits.size >= MAX_KEYS) hits.delete(hits.keys().next().value);
    recent.push(now); hits.set(k, recent); next();
  };
  // Reset one key only. Never call this from signup: it would hand out a fresh
  // brute-force budget. It is used on a successful login for that account's key.
  limiter.reset = req => hits.delete(keyOf(req));
  limiter.resetKey = k => hits.delete(String(k));
  limiter.key = keyOf;
  return limiter;
}
module.exports = { rateLimit };
