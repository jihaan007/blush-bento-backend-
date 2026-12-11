// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Migrates existing local data/db.json records into Supabase PostgreSQL + Auth.
// Usage: npm run migrate-supabase
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const config = require('../src/config');
const db = require('../src/db');
const { getAdminClient } = require('../src/db/supabaseClient');

(async () => {
  if (!config.supabase.enabled) {
    console.error('Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env first.');
    process.exit(1);
  }
  const file = path.join(config.root, 'data', 'db.json');
  if (!fs.existsSync(file)) {
    console.error('No local data/db.json found at', file);
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sb = getAdminClient();
  await db.init();

  const tables = ['bookings', 'waitlist', 'blackouts', 'messages', 'feedback', 'services', 'menu', 'subs'];
  for (const t of tables) {
    const rows = raw[t] || [];
    if (!rows.length) continue;
    for (const r of rows) {
      const existing = await db.find(t, r.id);
      if (!existing) await db.create(t, r);
    }
    console.log(`Synced ${rows.length} row(s) -> ${t}`);
  }

  for (const u of (raw.users || [])) {
    const existing = await db.findBy('users', x => x.username === u.username);
    if (existing) continue;
    const authEmail = (u.email || `${u.username}@blush.local`).toLowerCase();
    let res;
    if (u.email) {
      // Send a Supabase invite so each person chooses their own password. Never
      // give every migrated staff account the same temporary/admin password.
      res = await sb.auth.admin.inviteUserByEmail(authEmail, {
        data: { name: u.name, username: u.username, role: u.role },
        ...(config.publicUrl ? { redirectTo: `${config.publicUrl}/account.html` } : {}),
      });
    } else {
      const tempPass = crypto.randomBytes(24).toString('base64url');
      res = await sb.auth.admin.createUser({
        email: authEmail,
        password: tempPass,
        email_confirm: true,
        user_metadata: { name: u.name, username: u.username, role: u.role },
      });
      if (!res.error) console.warn(`Created ${u.username} without an email address. Generate a password reset in Supabase Auth before first use.`);
    }
    if (res.error) { console.warn(`Skipped user ${u.username}: ${res.error.message}`); continue; }
    await db.create('users', {
      id: res.data.user.id,
      name: u.name,
      username: u.username,
      email: (u.email || '').toLowerCase(),
      authEmail,
      role: u.role === 'admin' ? 'admin' : 'staff',
    });
    console.log(`Created Supabase Auth user ${u.username} (${authEmail}); invite/reset required for first login.`);
  }
  console.log('Migration complete.');
})().catch(e => { console.error(e); process.exit(1); });
