// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Publishing the new salon menu must replace ONLY the salon menu on an existing install.
const os = require('os'), fs = require('fs'), path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-mig-'));
process.env.DATA_DIR = dir; process.env.DATA_DRIVER = 'file'; process.env.ADMIN_PASSWORD = 'test-pass-123';
for (const k of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'OWNER_EMAIL', 'TWILIO_SID', 'TWILIO_TOKEN', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) process.env[k] = '';
const { test } = require('node:test'), assert = require('node:assert');
const { MENU_VERSION, SALON_MENU } = require('../src/db/menuData');
// An existing install: café menu already current (one café price edited in the admin panel), OLD salon menu, one salon item switched off.
const cafeItem = { id: 'c1', area: 'cafe', cat: 'coffee', sub: '', name: 'Admin-edited Latte', price: 9999, description: '', on: true };
const oldSalon = [
  { id: 's1', area: 'salon', cat: 'hair', sub: 'Chemical Process / Hair Makeover', name: 'Botox (Starting Price)', price: 6500, on: true },
  { id: 's2', area: 'salon', cat: 'hair', sub: 'Chemical Process / Hair Makeover', name: 'Balayage', price: 7000, on: true },
  { id: 's3', area: 'salon', cat: 'grooming', sub: 'Gents & Styling', name: 'Beard Trim', price: 200, on: false },
];
fs.writeFileSync(path.join(dir, 'db.json'), JSON.stringify({ meta: { menuVersion: MENU_VERSION }, menu: [cafeItem, ...oldSalon] }));
const db = require('../src/db');
test('new salon menu replaces the salon items only; café untouched; switched-off items stay off', async () => {
  const cafe = await db.list('menu', m => m.area === 'cafe'), salon = await db.list('menu', m => m.area === 'salon');
  assert.equal(cafe.length, 1); assert.equal(cafe[0].price, 9999);                                  // café exactly as stored
  assert.equal(salon.length, SALON_MENU.length);
  const get = (sub, name) => salon.find(m => m.sub === sub && m.name === name);
  assert.equal(get('Chemical Process / Hair Makeover', 'Botox (Starting Price)').price, 5000);
  assert.equal(get('Chemical Process / Hair Makeover', 'Balayage'), undefined);                     // now only under Hair Colour
  assert.equal(get('Hair Colour', 'Balayage').price, 7000);
  assert.equal(get('Hair Care', 'fHair Spa').price, 1500);
  assert.equal(get('Hair Care', 'fHair Express Hair Spa').price, 2500);
  assert.equal(get('Hair Care', 'fHair Smooth & Anti-Frizz Experience Hair Spa').price, 3500);
  assert.equal(get('Gents & Styling', 'Hair Cut').price, 300);
  // word-for-word with the printed PDF (spelling included)
  for (const n of ['Smoothning (Starting Price)', 'Tong / Ironing (According Length)', 'Add - On Scrub', 'Nano Plastia']) assert.ok(salon.some(m => m.name === n), n);
  assert.ok(salon.some(m => m.name === 'Root Touch up Amonia Free' && m.price === 2000));
  assert.ok(salon.some(m => m.name === 'Bride : 1 Function' && m.price === 20000));
  assert.ok(salon.some(m => m.name === 'Manicure + Pedicure • Facial • Nails • Body Shiner • Full Body Wax' && m.price === 18000));
  assert.equal(get('Gents & Styling', 'Beard Trim').on, false);                                     // admin's switch-off kept
});
