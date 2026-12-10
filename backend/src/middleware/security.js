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
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const connectSources = ["'self'", ...(config.supabase.url ? [config.supabase.url] : [])].join(' ');
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",                       // pages use small inline scripts/handlers
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://images.unsplash.com",
  "media-src 'self'",
  `connect-src ${connectSources}`,
  "frame-src https://www.google.com",                         // contact-page map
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
  if (req.method !== 'GET' && req.method !== 'HEAD' && origin && !allowed) {
    return res.status(403).json({ error: 'Bad origin' });
  }
  next();
};
