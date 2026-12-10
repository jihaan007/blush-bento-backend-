// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Input sanitising + per-collection field whitelists (prevents mass-assignment).
const str = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const isEmail = v => /^\S+@\S+\.\S+$/.test(v);
const isPhone = v => { const d = String(v).replace(/\D/g, ''); return /^[\d\s+()\-]+$/.test(String(v)) && d.length >= 7 && d.length <= 15; };
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const AREAS = ['salon', 'cafe'];
const STATUS = {
  bookings: ['pending', 'confirmed', 'cancelled', 'completed'],
  payment: ['unpaid', 'paid', 'refunded'],
  waitlist: ['waiting', 'notified', 'converted', 'expired'],
  messages: ['new', 'read', 'replied'],
};
const FIELDS = {
  bookings: ['area', 'name', 'email', 'phone', 'date', 'time', 'service', 'guests', 'occasion', 'message', 'status', 'amount', 'paymentStatus', 'paymentMethod'],
  waitlist: ['area', 'name', 'email', 'phone', 'date', 'time', 'guests', 'note', 'status'],
  blackouts: ['area', 'date', 'reason'],
  feedback: ['isFeatured'],
  messages: ['status'],
  services: ['name', 'price'],
  menu: ['area', 'name', 'cat', 'sub', 'price', 'on', 'description'],
};
const NUM = ['price', 'guests', 'amount'], BOOL = ['on', 'isFeatured'], LONG = ['message', 'note', 'description'];
function pick(collection, body = {}) {
  const out = {};
  for (const f of FIELDS[collection] || []) {
    if (!(f in body)) continue;
    const v = body[f];
    if (NUM.includes(f)) out[f] = Math.max(0, Number(v) || 0);
    else if (BOOL.includes(f)) out[f] = !!v;
    else if (f === 'email') out[f] = str(v, 120).toLowerCase();
    else if (f === 'area') { if (AREAS.includes(v) || (collection === 'blackouts' && v === 'all')) out[f] = v; }
    else if (f === 'status') { if ((STATUS[collection] || []).includes(String(v).toLowerCase())) out[f] = String(v).toLowerCase(); }
    else if (f === 'paymentStatus') { if (STATUS.payment.includes(String(v).toLowerCase())) out[f] = String(v).toLowerCase(); }
    else out[f] = str(v, LONG.includes(f) ? 800 : 200);
  }
  return out;
}
module.exports = { str, isEmail, isPhone, isDate, pick, AREAS, STATUS };
