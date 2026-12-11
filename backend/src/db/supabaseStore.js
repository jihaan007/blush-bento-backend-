// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Supabase PostgreSQL repository implementing the async datastore API.
const config = require('../config');
const { getAdminClient } = require('./supabaseClient');
const { uid, randomToken } = require('../utils/hash');
const { MENU_VERSION, SALON_MENU_VERSION, CAFE_MENU, SALON_MENU } = require('./menuData');

const COLLECTIONS = ['users', 'bookings', 'waitlist', 'blackouts', 'feedback', 'messages', 'services', 'menu', 'subs'];

const FIELD_TO_DB = {
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  reminderSent: 'reminder_sent',
  feedbackRequestSent: 'feedback_request_sent',
  bookingId: 'booking_id',
  isFeatured: 'is_featured',
  authEmail: 'auth_email',
  userId: 'user_id',
  invoiceNumber: 'invoice_number',
  paymentStatus: 'payment_status',
  paymentMethod: 'payment_method',
  paidAt: 'paid_at',
};
const DB_TO_FIELD = Object.fromEntries(Object.entries(FIELD_TO_DB).map(([k, v]) => [v, k]));

const toDbRow = (rec) => {
  const out = {};
  for (const [k, v] of Object.entries(rec || {})) {
    if (v === undefined) continue;
    out[FIELD_TO_DB[k] || k] = v;
  }
  return out;
};

const fromDbRow = (row) => {
  if (!row) return null;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[DB_TO_FIELD[k] || k] = v;
  }
  return out;
};

const check = (res, context) => {
  if (res.error) throw new Error(`Supabase ${context}: ${res.error.message}`);
  return res.data;
};

let initPromise = null;

async function ensureAdminUser(sb) {
  const existing = check(await sb.from('users').select('id').eq('role', 'admin').limit(1), 'users check');
  if (existing.length) return;

  const username = (config.admin.user || 'admin').toLowerCase();
  const realEmail = (config.admin.email || '').toLowerCase();
  const authEmail = realEmail || `${username}@blush.local`;
  const generated = !config.admin.password;
  const pw = config.admin.password || randomToken().slice(0, 16);

  let authUserId = null;
  const created = await sb.auth.admin.createUser({
    email: authEmail,
    password: pw,
    email_confirm: true,
    user_metadata: { name: config.admin.name, username, role: 'admin' },
  });
  if (created.error) {
    // If auth user already exists from an earlier attempt, look it up by email.
    const listed = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const match = (listed.data?.users || []).find(u => (u.email || '').toLowerCase() === authEmail);
    if (!match) throw new Error(`Supabase admin seed failed: ${created.error.message}`);
    authUserId = match.id;
  } else {
    authUserId = created.data.user.id;
  }

  check(
    await sb.from('users').insert({
      id: authUserId,
      name: config.admin.name,
      username,
      email: realEmail,
      auth_email: authEmail,
      role: 'admin',
      created_at: new Date().toISOString(),
    }),
    'insert initial admin'
  );

  if (generated) {
    console.log(`\n*** First start: Supabase admin account created. Username: ${username}  Password: ${pw}\n*** Save it now and change it under Password in the admin panel. It is not shown again.\n`);
  }
}

async function seedServices(sb) {
  const existing = check(await sb.from('services').select('id').limit(1), 'services check');
  if (existing.length) return;
  const now = new Date().toISOString();
  const rows = [['Hair', 300], ['Hair Colour', 1500], ['Makeup', 1500], ['Bridal', 6000], ['Grooming', 150], ['Skin & Beauty', 500]]
    .map(([name, price]) => ({ id: uid(), name, price, created_at: now }));
  check(await sb.from('services').insert(rows), 'seed services');
}

const menuKey = m => [m.area, m.cat, m.sub, m.name].join('|');

async function syncAreaMenu(sb, area, list, metaKey, targetVersion) {
  const metaRow = check(await sb.from('meta').select('value').eq('key', metaKey).maybeSingle(), `read meta ${metaKey}`);
  if (metaRow && metaRow.value === targetVersion) return;

  const existing = check(await sb.from('menu').select('*').eq('area', area), `read ${area} menu`);
  const off = new Set(existing.filter(m => m.on === false).map(menuKey));

  check(await sb.from('menu').delete().eq('area', area), `clear ${area} menu`);

  const now = new Date().toISOString();
  const rows = list.map(m => ({ id: uid(), ...m, on: !off.has(menuKey(m)), created_at: now }));
  for (let i = 0; i < rows.length; i += 200) {
    check(await sb.from('menu').insert(rows.slice(i, i + 200)), `insert ${area} menu`);
  }
  check(
    await sb.from('meta').upsert({ key: metaKey, value: targetVersion, updated_at: now }, { onConflict: 'key' }),
    `upsert meta ${metaKey}`
  );
}

async function runInit() {
  const sb = getAdminClient();
  await ensureAdminUser(sb);
  await seedServices(sb);
  await syncAreaMenu(sb, 'cafe', CAFE_MENU, 'menuVersion', MENU_VERSION);
  await syncAreaMenu(sb, 'salon', SALON_MENU, 'salonMenuVersion', SALON_MENU_VERSION);
}

async function init() {
  if (!initPromise) {
    initPromise = runInit().catch(err => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = {
  COLLECTIONS,
  init,
  async list(k, pred) {
    await init();
    const rows = check(await getAdminClient().from(k).select('*').range(0, 4999), `list ${k}`).map(fromDbRow);
    return pred ? rows.filter(pred) : rows;
  },
  async find(k, id) {
    await init();
    const row = check(await getAdminClient().from(k).select('*').eq('id', id).maybeSingle(), `find ${k}`);
    return fromDbRow(row);
  },
  async findBy(k, pred) {
    const rows = await this.list(k);
    return rows.find(pred) || null;
  },
  async create(k, rec) {
    await init();
    const payload = toDbRow({
      id: rec.id || uid(),
      ...rec,
      createdAt: rec.createdAt || new Date().toISOString(),
    });
    const data = check(await getAdminClient().from(k).insert(payload).select().single(), `create ${k}`);
    return fromDbRow(data);
  },
  async update(k, id, patch) {
    await init();
    const payload = toDbRow({ ...patch, updatedAt: new Date().toISOString() });
    const data = check(await getAdminClient().from(k).update(payload).eq('id', id).select().maybeSingle(), `update ${k}`);
    return fromDbRow(data);
  },
  async remove(k, id) {
    await init();
    const data = check(await getAdminClient().from(k).delete().eq('id', id).select('id'), `remove ${k}`);
    return data.length > 0;
  },
  async meta(key, val) {
    await init();
    const sb = getAdminClient();
    if (val === undefined) {
      const row = check(await sb.from('meta').select('value').eq('key', key).maybeSingle(), `meta get ${key}`);
      return row ? row.value : undefined;
    }
    check(await sb.from('meta').upsert({ key, value: String(val), updated_at: new Date().toISOString() }, { onConflict: 'key' }), `meta set ${key}`);
    return val;
  },
};
