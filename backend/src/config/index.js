// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Central configuration. Reads .env (if present) then process.env.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..', '..');
try {
  for (const l of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* no .env — fine */ }
const E = process.env;
const WEAK = ['blush@admin', 'change-this-strong-password', 'admin', 'password', 'admin123', '12345678'];
const isServerless = Boolean(E.VERCEL || E.AWS_LAMBDA_FUNCTION_NAME);
const cookieSecure = E.COOKIE_SECURE === '1' || Boolean(E.VERCEL);
const production = cookieSecure || E.NODE_ENV === 'production';
// No built-in default password: with none set, the first start generates a random one and prints it once.
const adminPassword = E.ADMIN_PASSWORD || '';
if (adminPassword && (adminPassword.length < 10 || WEAK.includes(adminPassword.toLowerCase()))) {
  const msg = 'ADMIN_PASSWORD is weak (use 10+ characters and avoid common passwords).';
  if (production) { console.error('FATAL: ' + msg); process.exit(1); }
  console.warn('WARNING: ' + msg);
}
const isPlaceholder = v => !v || /YOUR[-_]/i.test(v);
const supabaseUrl = isPlaceholder(E.SUPABASE_URL) ? '' : E.SUPABASE_URL.replace(/\/+$/, '');
const supabaseAnonKey = isPlaceholder(E.SUPABASE_ANON_KEY) ? '' : E.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = isPlaceholder(E.SUPABASE_SERVICE_ROLE_KEY) ? '' : E.SUPABASE_SERVICE_ROLE_KEY;
const publicUrl = (E.PUBLIC_SITE_URL || '').replace(/\/+$/, '');
const corsOrigins = (E.CORS_ORIGIN || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);

// Credentialed CORS must never use a wildcard: it would let any website read
// authenticated API responses with the visitor's cookies.
if (corsOrigins.includes('*')) {
  console.error('FATAL: CORS_ORIGIN=* is not allowed. Set the exact frontend origin(s), e.g. https://example.com');
  process.exit(1);
}
const hostOf = u => { try { return new URL(u).host; } catch { return ''; } };
if (corsOrigins.length && publicUrl && !corsOrigins.some(o => hostOf(o) === hostOf(publicUrl))) {
  console.warn('WARNING: CORS_ORIGIN does not include the PUBLIC_SITE_URL host. Check for a typo before going live.');
}
// A site served over HTTPS must mark cookies Secure. Docker and Vercel set this
// automatically; a bare `npm start` behind nginx must be configured explicitly.
const httpsSite = /^https:/i.test(publicUrl);
if (httpsSite && !cookieSecure && (E.NODE_ENV === 'production' || Boolean(E.VERCEL))) {
  console.error('FATAL: PUBLIC_SITE_URL is HTTPS but COOKIE_SECURE is not 1. Set COOKIE_SECURE=1 in production.');
  process.exit(1);
}
if (httpsSite && !cookieSecure) {
  console.warn('WARNING: PUBLIC_SITE_URL is HTTPS but COOKIE_SECURE=0. Session cookies will not be Secure. Set COOKIE_SECURE=1 for production.');
}
if (httpsSite && !E.VERCEL && E.TRUST_PROXY !== '1') {
  console.warn('WARNING: TRUST_PROXY is not 1. Behind a proxy this makes req.ip/req.secure wrong and puts every visitor in one rate-limit bucket; set TRUST_PROXY=1 if you run nginx/Render/Railway/a load balancer.');
}
// Feedback links are signed with this secret. Prefer a dedicated value; CRON_SECRET is a safe fallback.
const feedbackSecret = E.FEEDBACK_SECRET || E.CRON_SECRET || crypto.randomBytes(32).toString('hex');
if (production && !E.FEEDBACK_SECRET && !E.CRON_SECRET) {
  console.warn('WARNING: FEEDBACK_SECRET/CRON_SECRET is empty; feedback links will break on restart or across instances.');
}
module.exports = {
  root: ROOT,
  publicDir: E.PUBLIC_DIR ? path.resolve(E.PUBLIC_DIR) : path.join(ROOT, '..', 'frontend'),
  dataDir: E.DATA_DIR ? path.resolve(E.DATA_DIR) : (isServerless ? path.join(os.tmpdir(), 'blush-bento-data') : path.join(ROOT, 'data')),
  port: +E.PORT || 3000,
  production,
  isServerless,
  timezone: E.TZ_NAME || 'Asia/Kolkata',
  cookieSecure,
  trustProxy: E.TRUST_PROXY === '1' || Boolean(E.VERCEL),
  corsOrigins,
  cronSecret: E.CRON_SECRET || '',
  feedbackSecret,
  allowLegacyEmailAuth: E.ALLOW_LEGACY_EMAIL_AUTH === '1',
  supabase: {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    serviceRoleKey: supabaseServiceRoleKey,
    enabled: Boolean(supabaseUrl && supabaseServiceRoleKey) && E.DATA_DRIVER !== 'file',
  },
  admin: { user: E.ADMIN_USER || 'admin', email: E.ADMIN_EMAIL || '', name: E.ADMIN_NAME || 'Admin', password: adminPassword },
  avgSpend: Number(E.AVG_SPEND_PER_GUEST) || 500,
  reminderHour: E.REMINDER_HOUR === undefined || E.REMINDER_HOUR === '' ? 9 : Number(E.REMINDER_HOUR),
  publicUrl,
  session: { ttlMs: 12 * 3600e3 },
  mail: {
    host: E.SMTP_HOST, port: +E.SMTP_PORT || 587, secure: E.SMTP_SECURE === '1',
    user: E.SMTP_USER, pass: E.SMTP_PASS, from: E.MAIL_FROM || E.SMTP_USER || 'no-reply@localhost',
    fromName: E.MAIL_FROM_NAME || 'BLUSH Salon & Bento Brew Café', owner: E.OWNER_EMAIL,
  },
  business: { phone: E.BUSINESS_PHONE || '90239 69074', address: E.BUSINESS_ADDRESS || 'Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony, Navsari, Gujarat 396445' },
  twilio: { sid: E.TWILIO_SID, token: E.TWILIO_TOKEN, smsFrom: E.TWILIO_SMS_FROM, waFrom: E.TWILIO_WHATSAPP_FROM },
};
