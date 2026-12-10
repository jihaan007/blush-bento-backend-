// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const db = require('../db');
const sessions = require('../services/session.service');
const { hash, verify, uid } = require('../utils/hash');
const { str, isEmail } = require('../utils/validate');
const { cookies, setCookie, clearCookie, publicUser } = require('../middleware/auth');

const DUMMY = hash('not-a-real-password');
exports.login = limiter => (req, res) => {
  const id = str(req.body?.user).toLowerCase(), pass = String(req.body?.pass || '');
  const u = db.findBy('users', x => x.username.toLowerCase() === id || (x.email && x.email === id));
  if (!u) verify(pass, DUMMY); // same work for unknown users, so response time doesn't reveal valid usernames
  if (u && verify(pass, u.pass)) { limiter.reset(req); setCookie(req, res, sessions.create(u.id)); return res.json({ ok: true, user: publicUser(u) }); }
  res.status(401).json({ error: 'Incorrect username/email or password.' });
};
exports.logout = (req, res) => { sessions.destroy(cookies(req).sid); clearCookie(res, req); res.json({ ok: true }); };
exports.me = (req, res) => res.json({ ok: true, user: publicUser(req.user) });
exports.changePassword = (req, res) => {
  const { old, new: next } = req.body || {};
  if (!verify(old || '', req.user.pass) || String(next || '').length < 8) return res.status(400).json({ error: 'Wrong current password, or new one is under 8 characters.' });
  db.update('users', req.user.id, { pass: hash(String(next)) });
  sessions.destroyUser(req.user.id); setCookie(req, res, sessions.create(req.user.id)); // sign out every other device, keep this one
  res.json({ ok: true });
};
// ---- staff accounts (admin only) ----
exports.listUsers = (req, res) => res.json(db.list('users').map(publicUser));
exports.createUser = (req, res) => {
  const { name, username, email, password, role } = req.body || {};
  const un = str(username).toLowerCase(), em = str(email, 120).toLowerCase();
  if (!str(name) || !un || String(password || '').length < 8) return res.status(400).json({ error: 'Name, username and a password of 8+ characters are required.' });
  if (em && !isEmail(em)) return res.status(400).json({ error: 'Invalid email.' });
  if (db.findBy('users', x => x.username.toLowerCase() === un || (em && x.email === em))) return res.status(409).json({ error: 'That username or email already exists.' });
  res.json(publicUser(db.create('users', { name: str(name), username: un, email: em, role: role === 'admin' ? 'admin' : 'staff', pass: hash(String(password)) })));
};
exports.deleteUser = (req, res) => {
  const t = db.find('users', req.params.id); if (!t) return res.status(404).json({ error: 'Not found' });
  if (t.id === req.user.id) return res.status(400).json({ error: "You can't delete your own account." });
  if (t.role === 'admin' && db.list('users', x => x.role === 'admin').length <= 1) return res.status(400).json({ error: 'Cannot delete the last admin.' });
  db.remove('users', t.id); sessions.destroyUser(t.id); res.json({ ok: true });
};
