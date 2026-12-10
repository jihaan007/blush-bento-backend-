// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// JSON-file datastore behind a small repository API. Only this file touches storage — swap it for SQLite/Mongo/Postgres later.
const fs = require('fs'), path = require('path');
const config = require('../config');
const { hash, uid, randomToken } = require('../utils/hash');
fs.mkdirSync(config.dataDir, { recursive: true });
const FILE = path.join(config.dataDir, 'db.json');
const COLLECTIONS = ['users', 'bookings', 'waitlist', 'blackouts', 'feedback', 'messages', 'services', 'menu', 'subs'];

const { MENU_VERSION, SALON_MENU_VERSION, CAFE_MENU, SALON_MENU } = require('./menuData');

const seed = () => ({
  services: [['Hair', 300], ['Hair Colour', 1500], ['Makeup', 1500], ['Bridal', 6000], ['Grooming', 150], ['Skin & Beauty', 500]].map(([name, price]) => ({ id: uid(), name, price })),
  menu: [...CAFE_MENU, ...SALON_MENU].map(m => ({ id: uid(), ...m })),
});
const data = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : seed();
for (const k of COLLECTIONS) data[k] ||= [];
data.meta ||= {};

// ---- migrate the earlier single-admin / appts+res layout ----
const st = s => { s = String(s || 'pending').toLowerCase(); return s === 'seated' ? 'completed' : s; };
if (data.admin) { data.users.push({ id: uid(), name: 'Admin', username: data.admin.user, email: '', role: 'admin', pass: data.admin.pass }); delete data.admin; }
if (data.appts) { data.bookings.push(...data.appts.map(a => ({ ...a, area: 'salon', status: st(a.status) }))); delete data.appts; }
if (data.res) { data.bookings.push(...data.res.map(a => ({ ...a, area: 'cafe', status: st(a.status) }))); delete data.res; }
if (!data.users.length) {
  const generated = !config.admin.password, pw = config.admin.password || randomToken().slice(0, 16);
  data.users.push({ id: uid(), name: config.admin.name, username: config.admin.user, email: config.admin.email.toLowerCase(), role: 'admin', pass: hash(pw) });
  if (generated) console.log(`\n*** First start: admin account created. Username: ${config.admin.user}  Password: ${pw}\n*** Save it now and change it under Password in the admin panel. It is not shown again.\n`);
}
// One-time upgrade: earlier installs seeded only 6 sample menu items with no `sub` field.
// Replace with the full published menu, carrying over any `on`/price edits already made by name.
if (data.menu.length && !data.menu.some(m => 'sub' in m)) {
  const prior = Object.fromEntries(data.menu.map(m => [m.name, m]));
  data.menu = seed().menu.map(m => (prior[m.name] ? { ...m, price: prior[m.name].price, on: prior[m.name].on } : m));
}
// Older items (from before the salon menu / area split) have no `area` — they were all café items.
data.menu.forEach(m => { if (!m.area) m.area = 'cafe'; });
// One-time upgrade: add the full salon service menu (Hair/Colour/Makeup/Bridal/Grooming/Skin & Beauty),
// carrying over price/on edits already made to a salon item of the same name.
if (!data.menu.some(m => m.area === 'salon')) {
  const prior = Object.fromEntries(data.menu.filter(m => m.area === 'salon').map(m => [m.name, m]));
  data.menu.push(...SALON_MENU.map(m => (prior[m.name] ? { id: uid(), ...m, price: prior[m.name].price, on: prior[m.name].on } : { id: uid(), ...m })));
}

// Versioned menu refresh. The café and salon menus are versioned separately, so publishing a new salon menu never
// overwrites café items (or café edits made in the admin panel), and vice-versa. Items an admin had switched off
// (matched by area + section + name) stay off.
const menuKey = m => [m.area, m.cat, m.sub, m.name].join('|');
const refreshMenu = (area, list) => {
  const off = new Set(data.menu.filter(m => m.area === area && m.on === false).map(menuKey));
  data.menu = [...data.menu.filter(m => m.area !== area), ...list.map(m => ({ id: uid(), ...m, on: !off.has(menuKey(m)) }))];
};
if (data.meta.menuVersion !== MENU_VERSION) { refreshMenu('cafe', CAFE_MENU); data.meta.menuVersion = MENU_VERSION; }
if (data.meta.salonMenuVersion !== SALON_MENU_VERSION) { refreshMenu('salon', SALON_MENU); data.meta.salonMenuVersion = SALON_MENU_VERSION; }

const save = () => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(data, null, 2)); fs.renameSync(FILE + '.tmp', FILE); };
save();

module.exports = {
  COLLECTIONS,
  list: (k, pred) => (pred ? data[k].filter(pred) : data[k]),
  find: (k, id) => data[k].find(x => x.id === id),
  findBy: (k, pred) => data[k].find(pred),
  create: (k, rec) => { const r = { id: uid(), ...rec, createdAt: new Date().toISOString() }; data[k].push(r); save(); return r; },
  update: (k, id, patch) => { const r = data[k].find(x => x.id === id); if (!r) return null; Object.assign(r, patch, { updatedAt: new Date().toISOString() }); save(); return r; },
  remove: (k, id) => { const i = data[k].findIndex(x => x.id === id); if (i < 0) return false; data[k].splice(i, 1); save(); return true; },
  meta: (key, val) => { if (val === undefined) return data.meta[key]; data.meta[key] = val; save(); },
};
