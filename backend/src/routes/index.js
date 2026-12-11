// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const express = require('express');
const config = require('../config');
const booking = require('../services/booking.service');
const audit = require('../services/audit.service');
const { rateLimit } = require('../middleware/rateLimit');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const { ah } = require('../middleware/errorHandler');
const { safeEqual } = require('../utils/sign');
const pub = require('../controllers/public.controller');
const auth = require('../controllers/auth.controller');
const cust = require('../controllers/customer.controller');
const a = require('../controllers/admin.controller');

const router = express.Router();
// Broad per-IP ceiling so scraping/DoS does not reach the database unstoppably.
// Endpoint-specific limits below are stricter; both are in-memory (see rateLimit.js).
router.use(rateLimit({ windowMs: 60e3, max: 600, message: 'Too many requests. Please slow down.' }));
const loginLimiter = rateLimit({ windowMs: 15 * 60e3, max: 50, message: 'Too many attempts from this network. Try again in 15 minutes.' });
const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60e3, max: 10,
  key: req => 'u:' + String(req.body?.user || '').trim().toLowerCase().slice(0, 120),
  message: 'Too many attempts for this account. Try again in 15 minutes.',
});
const signupLimiter = rateLimit({ windowMs: 3600e3, max: 10, message: 'Too many account signups from this network. Try again later.' });
const formLimiter = rateLimit({ windowMs: 3600e3, max: 30, message: 'Too many requests. Please call us.' });
const lookupLimiter = rateLimit({ windowMs: 15 * 60e3, max: 30 });
const adminOnly = requireRole('admin');
const staffOrAdmin = requireRole('admin', 'staff');

// ---------- Public ----------
router.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString(), db: config.supabase.enabled ? 'supabase' : 'file' }));
router.get('/menu', ah(pub.menu));
router.get('/services', ah(pub.services));
router.get('/blackouts', ah(pub.blackouts));
router.get('/bookings/lookup', lookupLimiter, ah(pub.lookup));
router.post('/bookings', formLimiter, optionalAuth, ah(pub.book));
router.post('/waitlist', formLimiter, ah(pub.waitlist));
router.post('/contact', formLimiter, ah(pub.contact));
router.post('/feedback', formLimiter, ah(pub.feedback));
router.get('/feedback/info', lookupLimiter, ah(pub.feedbackInfo));
router.post('/public', formLimiter, optionalAuth, ah(pub.submit));

// ---------- Cron (Vercel Cron / external scheduler for serverless reminder emails) ----------
const runReminders = async (req, res) => {
  if (config.cronSecret) {
    const hdr = req.headers.authorization || '';
    if (!safeEqual(hdr, `Bearer ${config.cronSecret}`)) return res.status(401).json({ error: 'Unauthorized' });
  } else {
    return requireAuth(req, res, () => adminOnly(req, res, async () => res.json({ ok: true, sent: await booking.sendTomorrowReminders() })));
  }
  res.json({ ok: true, sent: await booking.sendTomorrowReminders() });
};
router.get('/cron/reminders', ah(runReminders));
router.post('/cron/reminders', ah(runReminders));

// ---------- Auth ----------
router.post('/signup', signupLimiter, ah(auth.signup));
router.post('/login', loginLimiter, loginAccountLimiter, ah(auth.login({ account: loginAccountLimiter })));
router.post('/logout', ah(auth.logout));

// ---------- Authenticated user (customer / staff / admin) ----------
router.use(requireAuth);
router.get('/me', auth.me);
router.post('/account/password', ah(auth.changePassword));

// ---------- Customer portal ----------
router.get('/customer/bookings', ah(cust.bookings));
router.get('/customer/bookings/:id/invoice', ah(cust.invoice));
router.post('/customer/bookings/:id/cancel', ah(cust.cancel));

// ---------- Admin / staff (role-restricted) ----------
router.use('/admin', staffOrAdmin, audit.middleware);
router.post('/admin/password', ah(auth.changePassword));
router.get('/admin/summary', ah(a.summary));
router.get('/admin/stats', ah(a.stats));
router.get('/admin/subscribers', ah(a.subscribers));

router.get('/admin/bookings', ah(a.bookings));
router.post('/admin/bookings', ah(a.bookingCreate));
router.patch('/admin/bookings/:id', ah(a.bookingUpdate));
router.post('/admin/bookings/:id/email', ah(a.bookingEmail));
router.delete('/admin/bookings/:id', adminOnly, ah(a.remove('bookings')));

router.get('/admin/waitlist', ah(a.waitlist));
router.patch('/admin/waitlist/:id', ah(a.waitlistUpdate));
router.post('/admin/waitlist/:id/notify', ah(a.waitlistNotify));
router.delete('/admin/waitlist/:id', adminOnly, ah(a.remove('waitlist')));

router.get('/admin/blackouts', ah(a.blackouts));
router.post('/admin/blackouts', ah(a.blackoutCreate));
router.delete('/admin/blackouts/:id', ah(a.remove('blackouts')));

router.get('/admin/messages', ah(a.messages));
router.patch('/admin/messages/:id', ah(a.messageUpdate));
router.post('/admin/messages/:id/reply', ah(a.messageReply));
router.delete('/admin/messages/:id', adminOnly, ah(a.remove('messages')));

router.get('/admin/feedback', ah(a.feedback));
router.patch('/admin/feedback/:id', ah(a.feedbackUpdate));
router.delete('/admin/feedback/:id', adminOnly, ah(a.remove('feedback')));

for (const [k, path] of [['services', 'services'], ['menu', 'menu']]) {
  const c = a.catalog(k);
  router.get(`/admin/${path}`, ah(c.list));
  router.post(`/admin/${path}`, ah(c.create));
  router.patch(`/admin/${path}/:id`, ah(c.update));
  router.delete(`/admin/${path}/:id`, adminOnly, ah(a.remove(k)));
}

router.get('/admin/users', adminOnly, ah(auth.listUsers));
router.post('/admin/users', adminOnly, ah(auth.createUser));
router.delete('/admin/users/:id', adminOnly, ah(auth.deleteUser));

module.exports = router;
