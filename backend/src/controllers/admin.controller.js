// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const db = require('../db');
const svc = require('../services/booking.service');
const { pick, str, isDate, AREAS } = require('../utils/validate');

const areaFilter = q => (AREAS.includes(q.area) ? x => x.area === q.area : () => true);
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

exports.summary = async (req, res) => res.json(await svc.summary(AREAS.includes(req.query.area) ? req.query.area : 'salon'));
exports.stats = async (req, res) => res.json(await svc.stats(AREAS.includes(req.query.area) ? req.query.area : 'salon', req.query.range, req.query.anchor));
exports.subscribers = async (req, res) => res.json(await db.list('subs'));

// bookings
exports.bookings = async (req, res) => {
  const f = areaFilter(req.query);
  const rows = await db.list('bookings', b => f(b) && (!req.query.status || b.status === req.query.status) && (!req.query.date || b.date === req.query.date));
  res.json(rows.slice().sort(newest));
};
const moneyFields = ['amount', 'paymentStatus', 'paymentMethod'];
exports.bookingCreate = async (req, res) => {
  if (req.user.role !== 'admin' && moneyFields.some(k => k in (req.body || {}))) {
    return res.status(403).json({ error: 'Only an admin can set an amount or payment status.' });
  }
  res.json(await svc.createAdmin(req.body));
};
exports.bookingUpdate = async (req, res) => {
  if (req.user.role !== 'admin' && moneyFields.some(k => k in (req.body || {}))) {
    return res.status(403).json({ error: 'Only an admin can change an amount or payment status.' });
  }
  const r = await svc.updateBooking(req.params.id, req.body); r ? res.json(r) : res.status(404).json({ error: 'Not found' });
};
exports.bookingEmail = async (req, res) => res.json(await svc.emailAction(req.params.id, req.body?.type, req));
// waitlist
exports.waitlist = async (req, res) => { const f = areaFilter(req.query); res.json((await db.list('waitlist', f)).slice().sort(newest)); };
exports.waitlistUpdate = async (req, res) => { const r = await db.update('waitlist', req.params.id, pick('waitlist', req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
exports.waitlistNotify = async (req, res) => res.json(await svc.notifyWaitlist(req.params.id));
// blackout dates
// "Both" (area === 'all') blackouts apply to every section, so they must show in the Salon and Café lists too.
const blackoutFilter = q => (AREAS.includes(q.area) ? x => x.area === q.area || x.area === 'all' : () => true);
exports.blackouts = async (req, res) => res.json((await db.list('blackouts', blackoutFilter(req.query))).slice().sort((a, b) => a.date.localeCompare(b.date)));
exports.blackoutCreate = async (req, res) => {
  const f = pick('blackouts', req.body);
  if (!isDate(f.date || '') || !(AREAS.includes(f.area) || f.area === 'all')) return res.status(400).json({ error: 'Pick a date and an area.' });
  if (await db.findBy('blackouts', b => b.date === f.date && (b.area === f.area || b.area === 'all' || f.area === 'all'))) return res.status(409).json({ error: 'That date is already blocked.' });
  res.json(await db.create('blackouts', f));
};
// messages
exports.messages = async (req, res) => { const f = areaFilter(req.query); res.json((await db.list('messages', m => f(m) && (!req.query.status || m.status === req.query.status))).slice().sort(newest)); };
exports.messageUpdate = async (req, res) => { const r = await db.update('messages', req.params.id, pick('messages', req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
exports.messageReply = async (req, res) => res.json(await svc.replyMessage(req.params.id, req.body?.reply));
// feedback
exports.feedback = async (req, res) => { const f = areaFilter(req.query); res.json((await db.list('feedback', f)).slice().sort(newest)); };
exports.feedbackUpdate = async (req, res) => { const r = await db.update('feedback', req.params.id, pick('feedback', req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
// services (salon "from" price cards) + menu (full café & salon item lists, split by area)
exports.catalog = k => ({
  list: async (req, res) => res.json(k === 'menu' ? await db.list(k, areaFilter(req.query)) : await db.list(k)),
  create: async (req, res) => {
    const f = pick(k, req.body);
    if (!str(f.name)) return res.status(400).json({ error: 'Name is required.' });
    if (k === 'menu' && !AREAS.includes(f.area)) return res.status(400).json({ error: 'Choose salon or café.' });
    if (req.user.role !== 'admin' && 'price' in (req.body || {})) return res.status(403).json({ error: 'Only an admin can set prices.' });
    res.json(await db.create(k, k === 'menu' ? { on: true, ...f } : f));
  },
  update: async (req, res) => {
    if (req.user.role !== 'admin' && 'price' in (req.body || {})) return res.status(403).json({ error: 'Only an admin can change prices.' });
    const r = await db.update(k, req.params.id, pick(k, req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' });
  },
});
// generic delete (role gate applied in routes)
exports.remove = k => async (req, res) => ((await db.remove(k, req.params.id)) ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' }));
