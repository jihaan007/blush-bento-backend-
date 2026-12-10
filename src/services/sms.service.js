// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Optional SMS / WhatsApp via Twilio REST (no SDK). Silent no-op when not configured.
const { twilio: T } = require('../config');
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
  try {
    if (T.smsFrom) await send(T.smsFrom, num, text);
    if (T.waFrom) await send('whatsapp:' + T.waFrom, 'whatsapp:' + num, text);
  } catch (e) { console.error('Twilio failed', e.message); }
};
