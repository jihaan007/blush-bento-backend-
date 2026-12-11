// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Input sanitising + per-collection field whitelists (prevents mass-assignment).
const str = (v, n = 200) => String(v ?? '').replace(/\0/g, '').trim().slice(0, n);
// Deliberately conservative: no commas/semicolons/angle brackets, so one form
// value cannot inject extra recipients or mail headers.
const isEmail = v => /^[^\s,;<>()"\\]+@[^\s,;<>()"\\]+\.[^\s,;<>()"\\]+$/.test(String(v)) && String(v).length <= 120;
const isPhone = v => { const d = String(v).replace(/\D/g, ''); return /^[\d\s+()\-]+$/.test(String(v)) && d.length >= 7 && d.length <= 15; };
const isDate = v => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const isTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v));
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
    if (NUM.includes(f)) { const n = Number(v); out[f] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; }
    else if (BOOL.includes(f)) out[f] = !!v;
    else if (f === 'email') out[f] = str(v, 120).toLowerCase();
    else if (f === 'area') { if (AREAS.includes(v) || (collection === 'blackouts' && v === 'all')) out[f] = v; }
    else if (f === 'status') { if ((STATUS[collection] || []).includes(String(v).toLowerCase())) out[f] = String(v).toLowerCase(); }
    else if (f === 'paymentStatus') { if (STATUS.payment.includes(String(v).toLowerCase())) out[f] = String(v).toLowerCase(); }
    else out[f] = str(v, LONG.includes(f) ? 800 : 200);
  }
  return out;
}
module.exports = { str, isEmail, isPhone, isDate, isTime, pick, AREAS, STATUS };
