// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Central configuration. Reads .env (if present) then process.env.
const fs = require('fs'), path = require('path'), os = require('os');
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
const production = E.COOKIE_SECURE === '1' || E.NODE_ENV === 'production';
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
const corsOrigins = (E.CORS_ORIGIN || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
module.exports = {
  root: ROOT,
  publicDir: E.PUBLIC_DIR ? path.resolve(E.PUBLIC_DIR) : path.join(ROOT, '..', 'frontend'),
  dataDir: E.DATA_DIR ? path.resolve(E.DATA_DIR) : (isServerless ? path.join(os.tmpdir(), 'blush-bento-data') : path.join(ROOT, 'data')),
  port: +E.PORT || 3000,
  production,
  isServerless,
  timezone: E.TZ_NAME || 'Asia/Kolkata',
  cookieSecure: E.COOKIE_SECURE === '1' || Boolean(E.VERCEL),
  trustProxy: E.TRUST_PROXY === '1' || Boolean(E.VERCEL),
  corsOrigins,
  cronSecret: E.CRON_SECRET || '',
  supabase: {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    serviceRoleKey: supabaseServiceRoleKey,
    enabled: Boolean(supabaseUrl && supabaseServiceRoleKey) && E.DATA_DRIVER !== 'file',
  },
  admin: { user: E.ADMIN_USER || 'admin', email: E.ADMIN_EMAIL || '', name: E.ADMIN_NAME || 'Admin', password: adminPassword },
  avgSpend: Number(E.AVG_SPEND_PER_GUEST) || 500,
  reminderHour: E.REMINDER_HOUR === undefined || E.REMINDER_HOUR === '' ? 9 : Number(E.REMINDER_HOUR),
  publicUrl: (E.PUBLIC_SITE_URL || '').replace(/\/+$/, ''),
  session: { ttlMs: 12 * 3600e3 },
  mail: {
    host: E.SMTP_HOST, port: +E.SMTP_PORT || 587, secure: E.SMTP_SECURE === '1',
    user: E.SMTP_USER, pass: E.SMTP_PASS, from: E.MAIL_FROM || E.SMTP_USER || 'no-reply@localhost',
    fromName: E.MAIL_FROM_NAME || 'BLUSH Salon & Bento Brew Café', owner: E.OWNER_EMAIL,
  },
  business: { phone: E.BUSINESS_PHONE || '90239 69074', address: E.BUSINESS_ADDRESS || 'Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony, Navsari, Gujarat 396445' },
  twilio: { sid: E.TWILIO_SID, token: E.TWILIO_TOKEN, smsFrom: E.TWILIO_SMS_FROM, waFrom: E.TWILIO_WHATSAPP_FROM },
};
