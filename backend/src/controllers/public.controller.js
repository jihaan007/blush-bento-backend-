// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const db = require('../db');
const svc = require('../services/booking.service');
const { str, isEmail } = require('../utils/validate');
const { today } = require('../utils/time');

exports.menu = async (req, res) => { const area = req.query.area === 'salon' ? 'salon' : 'cafe'; res.json(await db.list('menu', m => m.area === area && m.on)); };
exports.services = async (req, res) => res.json(await db.list('services'));
exports.blackouts = async (req, res) => res.json((await db.list('blackouts', b => b.date >= today())).map(b => ({ date: b.date, area: b.area, reason: b.reason })));
exports.book = async (req, res) => { const b = req.body || {}; if (b.website) return res.json({ ok: true }); const rec = await svc.createPublic(b.area, b, req.user?.id); res.json({ ok: true, id: rec.id, invoiceNumber: rec.invoiceNumber, message: 'Request received. We will confirm shortly.' }); };
exports.lookup = async (req, res) => { const list = await svc.lookup(req.query.email, req.query.phone); res.json({ count: list.length, bookings: list }); };
exports.waitlist = async (req, res) => { await svc.joinWaitlist(req.body || {}); res.json({ ok: true, message: "You're on the waitlist — we'll email you if a spot opens up." }); };
exports.contact = async (req, res) => { const b = req.body || {}; if (b.website) return res.json({ ok: true }); await svc.createMessage(b, b.area); res.json({ ok: true }); };
exports.feedback = async (req, res) => { if ((req.body || {}).website) return res.json({ ok: true }); await svc.createFeedback(req.body || {}); res.json({ ok: true, message: 'Thank you for your feedback!' }); };
exports.feedbackInfo = async (req, res) => { const id = str(req.query.bookingId, 30); const b = id ? await db.find('bookings', id) : null; res.json(b ? { name: String(b.name || '').split(' ')[0], area: b.area } : {}); };
// Legacy single endpoint used by the site's existing forms (booking / contact / newsletter)
exports.submit = async (req, res) => {
  const b = req.body || {}; if (b.website) return res.json({ ok: true });
  if (b.kind === 'newsletter') { const e = str(b.email, 120).toLowerCase(); if (!isEmail(e)) return res.status(400).json({ error: 'Invalid email' }); await svc.subscribe(e); return res.json({ ok: true }); }
  if (b.kind === 'message') { await svc.createMessage(b, /caf/i.test(`${b.subject} ${b.service}`) ? 'cafe' : 'salon'); return res.json({ ok: true }); }
  await svc.createPublic(/caf/i.test(str(b.service)) ? 'cafe' : 'salon', b, req.user?.id); res.json({ ok: true });
};
