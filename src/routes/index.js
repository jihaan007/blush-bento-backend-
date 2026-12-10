// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const express = require('express');
const { rateLimit } = require('../middleware/rateLimit');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ah } = require('../middleware/errorHandler');
const pub = require('../controllers/public.controller');
const auth = require('../controllers/auth.controller');
const a = require('../controllers/admin.controller');

const router = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60e3, max: 10, message: 'Too many attempts. Try again in 15 minutes.' });
const formLimiter = rateLimit({ windowMs: 3600e3, max: 20, message: 'Too many requests. Please call us.' });
const lookupLimiter = rateLimit({ windowMs: 15 * 60e3, max: 30 });
const adminOnly = requireRole('admin');

// ---------- Public ----------
router.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
router.get('/menu', pub.menu);
router.get('/services', pub.services);
router.get('/blackouts', pub.blackouts);
router.get('/bookings/lookup', lookupLimiter, ah(pub.lookup));
router.post('/bookings', formLimiter, ah(pub.book));
router.post('/waitlist', formLimiter, ah(pub.waitlist));
router.post('/contact', formLimiter, ah(pub.contact));
router.post('/feedback', formLimiter, ah(pub.feedback));
router.get('/feedback/info', lookupLimiter, pub.feedbackInfo);
router.post('/public', formLimiter, ah(pub.submit));

// ---------- Auth ----------
router.post('/login', loginLimiter, auth.login(loginLimiter));
router.post('/logout', auth.logout);

// ---------- Admin / staff (login required) ----------
router.use(requireAuth);
router.get('/me', auth.me);
router.post('/admin/password', auth.changePassword);
router.get('/admin/summary', a.summary);
router.get('/admin/stats', a.stats);
router.get('/admin/subscribers', a.subscribers);

router.get('/admin/bookings', a.bookings);
router.post('/admin/bookings', ah(a.bookingCreate));
router.patch('/admin/bookings/:id', a.bookingUpdate);
router.post('/admin/bookings/:id/email', ah(a.bookingEmail));
router.delete('/admin/bookings/:id', adminOnly, a.remove('bookings'));

router.get('/admin/waitlist', a.waitlist);
router.patch('/admin/waitlist/:id', a.waitlistUpdate);
router.post('/admin/waitlist/:id/notify', ah(a.waitlistNotify));
router.delete('/admin/waitlist/:id', adminOnly, a.remove('waitlist'));

router.get('/admin/blackouts', a.blackouts);
router.post('/admin/blackouts', a.blackoutCreate);
router.delete('/admin/blackouts/:id', a.remove('blackouts'));

router.get('/admin/messages', a.messages);
router.patch('/admin/messages/:id', a.messageUpdate);
router.post('/admin/messages/:id/reply', ah(a.messageReply));
router.delete('/admin/messages/:id', adminOnly, a.remove('messages'));

router.get('/admin/feedback', a.feedback);
router.patch('/admin/feedback/:id', a.feedbackUpdate);
router.delete('/admin/feedback/:id', adminOnly, a.remove('feedback'));

for (const [k, path] of [['services', 'services'], ['menu', 'menu']]) {
  const c = a.catalog(k);
  router.get(`/admin/${path}`, c.list); router.post(`/admin/${path}`, c.create); router.patch(`/admin/${path}/:id`, c.update);
  router.delete(`/admin/${path}/:id`, adminOnly, a.remove(k));
}

router.get('/admin/users', adminOnly, auth.listUsers);
router.post('/admin/users', adminOnly, auth.createUser);
router.delete('/admin/users/:id', adminOnly, auth.deleteUser);

module.exports = router;
