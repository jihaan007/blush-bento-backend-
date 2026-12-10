// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Small in-memory rate limiter. rateLimit({ windowMs, max, message }) -> middleware
// Client IP comes from req.ip, which Express resolves safely when `trust proxy` is set (see app.js) —
// never read X-Forwarded-For by hand: its first entry is supplied by the client and can be forged.
function rateLimit({ windowMs, max, message = 'Too many requests. Please try again later.' }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [ip, ts] of hits) { const r = ts.filter(t => now - t < windowMs); r.length ? hits.set(ip, r) : hits.delete(ip); } }, Math.max(windowMs, 60e3)).unref();
  const limiter = (req, res, next) => {
    const now = Date.now(), recent = (hits.get(req.ip) || []).filter(t => now - t < windowMs);
    if (recent.length >= max) { res.set('Retry-After', String(Math.ceil(windowMs / 1000))); return res.status(429).json({ error: message }); }
    recent.push(now); hits.set(req.ip, recent); next();
  };
  limiter.reset = req => hits.delete(req.ip);
  return limiter;
}
module.exports = { rateLimit };
