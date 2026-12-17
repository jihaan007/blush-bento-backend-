// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Security headers + CORS + same-origin/allowed-origin check for state-changing requests.
const config = require('../config');

const allowedOrigins = new Set([
  ...config.corsOrigins,
  ...(config.publicUrl ? [config.publicUrl] : []),
]);

function isAllowedOrigin(origin, host) {
  if (!origin) return true;
  if (config.corsOrigins.includes('*')) return true;
  const clean = origin.replace(/\/+$/, '');
  if (allowedOrigins.has(clean)) return true;
  try {
    const u = new URL(origin);
    // Same host is same-origin. Once the site is HTTPS, an http:// origin on
    // that host is not: it would be a downgrade/mixed-content request.
    return u.host === host && (!config.cookieSecure || u.protocol === 'https:');
  } catch {
    return false;
  }
}

const connectSources = [
  "'self'",
  ...(config.supabase.url ? [config.supabase.url] : []),
  'https://www.google-analytics.com',
  'https://*.google-analytics.com',
  'https://analytics.google.com',
  'https://*.analytics.google.com',
  'https://www.googletagmanager.com',
  'https://*.googletagmanager.com',
].join(' ');
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const hasSessionCookie = req => /(?:^|;\s*)(?:__Host-sid|sid)=/.test(req.headers.cookie || '');
const hasBearer = req => /^Bearer\s+/i.test(req.headers.authorization || '');

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.googletagmanager.com",       // all site scripts are external files (no inline JS)
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://images.unsplash.com https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com",
  "media-src 'self'",
  `connect-src ${connectSources}`,
  "frame-src https://www.google.com https://www.googletagmanager.com", // contact-page map + GTM tag helpers
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

module.exports = (req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': CSP,
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  });
  if (config.cookieSecure || req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  const origin = req.headers.origin;
  const allowed = isAllowedOrigin(origin, req.headers.host);
  if (origin && allowed) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Vary': 'Origin',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
  }
  if (req.method === 'OPTIONS') return allowed ? res.status(204).end() : res.status(403).json({ error: 'Bad origin' });
  if (UNSAFE.has(req.method) && origin && !allowed) {
    return res.status(403).json({ error: 'Bad origin' });
  }
  // CSRF defence in depth for cookie sessions (SameSite is None when the site
  // and API are on different origins). Bearer-token callers are not ambiently
  // authenticated, so they are exempt. Browsers always send Origin or
  // Sec-Fetch-Site on these requests; a forged cross-site form cannot remove it.
  if (UNSAFE.has(req.method) && hasSessionCookie(req) && !hasBearer(req)) {
    const site = req.headers['sec-fetch-site'];
    let refererAllowed = false;
    try {
      if (req.headers.referer) refererAllowed = isAllowedOrigin(new URL(req.headers.referer).origin, req.headers.host);
    } catch { /* malformed Referer */ }
    if (!origin && site !== 'same-origin' && site !== 'none' && !refererAllowed) {
      return res.status(403).json({ error: 'Cross-site request blocked' });
    }
  }
  next();
};
