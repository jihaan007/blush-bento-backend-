// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Optional SMS / WhatsApp via Twilio REST (no SDK). Silent no-op when not configured.
const { twilio: T } = require('../config');
// Per-number hourly cap: limits SMS pumping / bombing and runaway Twilio bills.
const recent = new Map(), WINDOW = 3600e3, MAX_PER_NUMBER = 5, MAX_KEYS = 20000;
const allow = num => {
  const now = Date.now(), list = (recent.get(num) || []).filter(t => now - t < WINDOW);
  if (list.length >= MAX_PER_NUMBER) { recent.set(num, list); return false; }
  if (!recent.has(num) && recent.size >= MAX_KEYS) recent.delete(recent.keys().next().value);
  list.push(now); recent.set(num, list); return true;
};
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of recent) {
    const fresh = list.filter(t => now - t < WINDOW);
    fresh.length ? recent.set(k, fresh) : recent.delete(k);
  }
}, 10 * 60e3).unref();
async function send(from, to, body) {
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${T.sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${T.sid}:${T.token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ From: from, To: to, Body: body }),
  });
  if (!r.ok) console.error('Twilio error', r.status);
}
module.exports = async function sms(phone, text) {
  if (!T.sid || !T.token) return;
  const d = String(phone || '').replace(/\D/g, ''); if (d.length < 10) return;
  const num = '+' + (d.length === 10 ? '91' + d : d);
  if (!allow(num)) { console.warn('SMS throttled for ***' + num.slice(-4)); return; }
  const bodyText = String(text || '').slice(0, 1000);
  try {
    if (T.smsFrom) await send(T.smsFrom, num, bodyText);
    if (T.waFrom) await send('whatsapp:' + T.waFrom, 'whatsapp:' + num, bodyText);
  } catch (e) { console.error('Twilio failed', e.message); }
};
