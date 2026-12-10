// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const db = require('../db');
const svc = require('../services/booking.service');
const { str, isEmail } = require('../utils/validate');
const { today } = require('../utils/time');

exports.menu = (req, res) => { const area = req.query.area === 'salon' ? 'salon' : 'cafe'; res.json(db.list('menu', m => m.area === area && m.on)); };
exports.services = (req, res) => res.json(db.list('services'));
exports.blackouts = (req, res) => res.json(db.list('blackouts', b => b.date >= today()).map(b => ({ date: b.date, area: b.area, reason: b.reason })));
exports.book = (req, res) => { const b = req.body || {}; if (b.website) return res.json({ ok: true }); svc.createPublic(b.area, b); res.json({ ok: true, message: 'Request received. We will confirm shortly.' }); };
exports.lookup = (req, res) => { const list = svc.lookup(req.query.email, req.query.phone); res.json({ count: list.length, bookings: list }); };
exports.waitlist = (req, res) => { svc.joinWaitlist(req.body || {}); res.json({ ok: true, message: "You're on the waitlist — we'll email you if a spot opens up." }); };
exports.contact = (req, res) => { const b = req.body || {}; if (b.website) return res.json({ ok: true }); svc.createMessage(b, b.area); res.json({ ok: true }); };
exports.feedback = (req, res) => { if ((req.body || {}).website) return res.json({ ok: true }); svc.createFeedback(req.body || {}); res.json({ ok: true, message: 'Thank you for your feedback!' }); };
exports.feedbackInfo = (req, res) => { const b = db.find('bookings', str(req.query.bookingId, 30)); res.json(b ? { name: String(b.name || '').split(' ')[0], area: b.area } : {}); };
// Legacy single endpoint used by the site's existing forms (booking / contact / newsletter)
exports.submit = (req, res) => {
  const b = req.body || {}; if (b.website) return res.json({ ok: true });
  if (b.kind === 'newsletter') { const e = str(b.email, 120).toLowerCase(); if (!isEmail(e)) return res.status(400).json({ error: 'Invalid email' }); svc.subscribe(e); return res.json({ ok: true }); }
  if (b.kind === 'message') { svc.createMessage(b, /caf/i.test(`${b.subject} ${b.service}`) ? 'cafe' : 'salon'); return res.json({ ok: true }); }
  svc.createPublic(/caf/i.test(str(b.service)) ? 'cafe' : 'salon', b); res.json({ ok: true });
};
