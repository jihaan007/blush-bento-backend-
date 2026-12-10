// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const db = require('../db');
const svc = require('../services/booking.service');
const { pick, str, isDate, AREAS } = require('../utils/validate');
const { publicUser } = require('../middleware/auth');

const areaFilter = q => (AREAS.includes(q.area) ? x => x.area === q.area : () => true);
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

exports.summary = (req, res) => res.json(svc.summary(AREAS.includes(req.query.area) ? req.query.area : 'salon'));
exports.stats = (req, res) => res.json(svc.stats(AREAS.includes(req.query.area) ? req.query.area : 'salon', req.query.range, req.query.anchor));
exports.subscribers = (req, res) => res.json(db.list('subs'));

// bookings
exports.bookings = (req, res) => { const f = areaFilter(req.query); res.json(db.list('bookings', b => f(b) && (!req.query.status || b.status === req.query.status) && (!req.query.date || b.date === req.query.date)).slice().sort(newest)); };
exports.bookingCreate = (req, res) => res.json(svc.createAdmin(req.body));
exports.bookingUpdate = (req, res) => { const r = svc.updateBooking(req.params.id, req.body); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
exports.bookingEmail = async (req, res) => res.json(await svc.emailAction(req.params.id, req.body?.type, req));
// waitlist
exports.waitlist = (req, res) => { const f = areaFilter(req.query); res.json(db.list('waitlist', f).slice().sort(newest)); };
exports.waitlistUpdate = (req, res) => { const r = db.update('waitlist', req.params.id, pick('waitlist', req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
exports.waitlistNotify = async (req, res) => res.json(await svc.notifyWaitlist(req.params.id));
// blackout dates
// "Both" (area === 'all') blackouts apply to every section, so they must show in the Salon and Café lists too.
const blackoutFilter = q => (AREAS.includes(q.area) ? x => x.area === q.area || x.area === 'all' : () => true);
exports.blackouts = (req, res) => res.json(db.list('blackouts', blackoutFilter(req.query)).slice().sort((a, b) => a.date.localeCompare(b.date)));
exports.blackoutCreate = (req, res) => {
  const f = pick('blackouts', req.body);
  if (!isDate(f.date || '') || !(AREAS.includes(f.area) || f.area === 'all')) return res.status(400).json({ error: 'Pick a date and an area.' });
  if (db.findBy('blackouts', b => b.date === f.date && (b.area === f.area || b.area === 'all' || f.area === 'all'))) return res.status(409).json({ error: 'That date is already blocked.' });
  res.json(db.create('blackouts', f));
};
// messages
exports.messages = (req, res) => { const f = areaFilter(req.query); res.json(db.list('messages', m => f(m) && (!req.query.status || m.status === req.query.status)).slice().sort(newest)); };
exports.messageUpdate = (req, res) => { const r = db.update('messages', req.params.id, pick('messages', req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
exports.messageReply = async (req, res) => res.json(await svc.replyMessage(req.params.id, req.body?.reply));
// feedback
exports.feedback = (req, res) => res.json(db.list('feedback', areaFilter(req.query)).slice().sort(newest));
exports.feedbackUpdate = (req, res) => { const r = db.update('feedback', req.params.id, pick('feedback', req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); };
// services (salon "from" price cards) + menu (full café & salon item lists, split by area)
exports.catalog = k => ({
  list: (req, res) => res.json(k === 'menu' ? db.list(k, areaFilter(req.query)) : db.list(k)),
  create: (req, res) => {
    const f = pick(k, req.body);
    if (!str(f.name)) return res.status(400).json({ error: 'Name is required.' });
    if (k === 'menu' && !AREAS.includes(f.area)) return res.status(400).json({ error: 'Choose salon or café.' });
    res.json(db.create(k, k === 'menu' ? { on: true, ...f } : f));
  },
  update: (req, res) => { const r = db.update(k, req.params.id, pick(k, req.body)); r ? res.json(r) : res.status(404).json({ error: 'Not found' }); },
});
// generic delete (role gate applied in routes)
exports.remove = k => (req, res) => (db.remove(k, req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' }));
