// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// JSON-file datastore (local dev / test fallback when Supabase is not configured).
const fs = require('fs'), path = require('path');
const config = require('../config');
const { hash, uid, randomToken } = require('../utils/hash');
const { MENU_VERSION, SALON_MENU_VERSION, CAFE_MENU, SALON_MENU } = require('./menuData');

const COLLECTIONS = ['users', 'bookings', 'waitlist', 'blackouts', 'feedback', 'messages', 'services', 'menu', 'subs'];

let data = null;
let FILE = null;

const seed = () => ({
  services: [['Hair', 300], ['Hair Colour', 1500], ['Makeup', 1500], ['Bridal', 6000], ['Grooming', 150], ['Skin & Beauty', 500]].map(([name, price]) => ({ id: uid(), name, price })),
  menu: [...CAFE_MENU, ...SALON_MENU].map(m => ({ id: uid(), ...m })),
});

const save = () => {
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(data, null, 2));
  fs.renameSync(FILE + '.tmp', FILE);
};

async function init() {
  if (data) return;
  fs.mkdirSync(config.dataDir, { recursive: true });
  FILE = path.join(config.dataDir, 'db.json');
  data = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : seed();
  for (const k of COLLECTIONS) data[k] ||= [];
  data.meta ||= {};

  const st = s => { s = String(s || 'pending').toLowerCase(); return s === 'seated' ? 'completed' : s; };
  if (data.admin) { data.users.push({ id: uid(), name: 'Admin', username: data.admin.user, email: '', role: 'admin', pass: data.admin.pass }); delete data.admin; }
  if (data.appts) { data.bookings.push(...data.appts.map(a => ({ ...a, area: 'salon', status: st(a.status) }))); delete data.appts; }
  if (data.res) { data.bookings.push(...data.res.map(a => ({ ...a, area: 'cafe', status: st(a.status) }))); delete data.res; }
  if (!data.users.some(u => u.role === 'admin')) {
    const generated = !config.admin.password, pw = config.admin.password || randomToken().slice(0, 16);
    data.users.push({ id: uid(), name: config.admin.name, username: config.admin.user, email: config.admin.email.toLowerCase(), role: 'admin', pass: hash(pw) });
    if (generated) console.log(`\n*** First start: admin account created. Username: ${config.admin.user}  Password: ${pw}\n*** Save it now and change it under Password in the admin panel. It is not shown again.\n`);
  }
  if (data.menu.length && !data.menu.some(m => 'sub' in m)) {
    const prior = Object.fromEntries(data.menu.map(m => [m.name, m]));
    data.menu = seed().menu.map(m => (prior[m.name] ? { ...m, price: prior[m.name].price, on: prior[m.name].on } : m));
  }
  data.menu.forEach(m => { if (!m.area) m.area = 'cafe'; });
  if (!data.menu.some(m => m.area === 'salon')) {
    const prior = Object.fromEntries(data.menu.filter(m => m.area === 'salon').map(m => [m.name, m]));
    data.menu.push(...SALON_MENU.map(m => (prior[m.name] ? { id: uid(), ...m, price: prior[m.name].price, on: prior[m.name].on } : { id: uid(), ...m })));
  }

  const menuKey = m => [m.area, m.cat, m.sub, m.name].join('|');
  const refreshMenu = (area, list) => {
    const off = new Set(data.menu.filter(m => m.area === area && m.on === false).map(menuKey));
    data.menu = [...data.menu.filter(m => m.area !== area), ...list.map(m => ({ id: uid(), ...m, on: !off.has(menuKey(m)) }))];
  };
  if (data.meta.menuVersion !== MENU_VERSION) { refreshMenu('cafe', CAFE_MENU); data.meta.menuVersion = MENU_VERSION; }
  if (data.meta.salonMenuVersion !== SALON_MENU_VERSION) { refreshMenu('salon', SALON_MENU); data.meta.salonMenuVersion = SALON_MENU_VERSION; }
  save();
}

module.exports = {
  COLLECTIONS,
  init,
  list: async (k, pred) => { await init(); return pred ? data[k].filter(pred) : [...data[k]]; },
  find: async (k, id) => { await init(); return data[k].find(x => x.id === id) || null; },
  findBy: async (k, pred) => { await init(); return data[k].find(pred) || null; },
  create: async (k, rec) => { await init(); const r = { id: uid(), ...rec, createdAt: new Date().toISOString() }; data[k].push(r); save(); return r; },
  update: async (k, id, patch) => { await init(); const r = data[k].find(x => x.id === id); if (!r) return null; Object.assign(r, patch, { updatedAt: new Date().toISOString() }); save(); return r; },
  remove: async (k, id) => { await init(); const i = data[k].findIndex(x => x.id === id); if (i < 0) return false; data[k].splice(i, 1); save(); return true; },
  meta: async (key, val) => { await init(); if (val === undefined) return data.meta[key]; data.meta[key] = val; save(); return val; },
};
