// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const db = require('../db');
const config = require('../config');
const { getAdminClient, createAuthClient } = require('../db/supabaseClient');
const sessions = require('../services/session.service');
const { hash, verify } = require('../utils/hash');
const { str, isEmail, isPhone } = require('../utils/validate');
const { extractToken, setCookie, clearCookie, publicUser } = require('../middleware/auth');

const DUMMY = hash('not-a-real-password');
const resolveAuthEmail = u => (u.authEmail || u.email || `${u.username}@blush.local`).toLowerCase();

exports.signup = async (req, res) => {
  const { name, email, phone, password } = req.body || {};
  const nm = str(name), em = str(email, 120).toLowerCase(), ph = str(phone, 30), pw = String(password || '');
  if (!nm || !isEmail(em) || !isPhone(ph) || pw.length < 8) {
    return res.status(400).json({ error: 'Name, valid email, valid phone number and a password of 8+ characters are required.' });
  }
  if (await db.findBy('users', x => x.username.toLowerCase() === em || (x.email && x.email.toLowerCase() === em))) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  if (config.supabase.enabled) {
    const sb = getAdminClient();
    const created = await sb.auth.admin.createUser({
      email: em,
      password: pw,
      // The admin createUser API does not send a confirmation email, so
      // auto-confirm here to avoid creating users who can never sign in.
      // Email ownership is never used for authorization: bookings are owned
      // by Supabase user id only. Use Supabase signUp()/invite flow instead if
      // you want enforced email verification.
      email_confirm: true,
      user_metadata: { name: nm, username: em, phone: ph, role: 'customer' },
    });
    if (created.error) return res.status(400).json({ error: created.error.message });
    const profile = await db.create('users', {
      id: created.data.user.id,
      name: nm,
      username: em,
      email: em,
      authEmail: em,
      phone: ph,
      role: 'customer',
    });
    const signed = await createAuthClient().auth.signInWithPassword({ email: em, password: pw });
    const token = signed.data?.session?.access_token || '';
    if (!token) {
      return res.json({ ok: true, message: 'Account created. Please sign in.' });
    }
    setCookie(req, res, token);
    return res.json({ ok: true, user: publicUser(profile), token });
  }

  const profile = await db.create('users', { name: nm, username: em, email: em, phone: ph, role: 'customer', pass: hash(pw) });
  const sid = sessions.create(profile.id);
  setCookie(req, res, sid);
  return res.json({ ok: true, user: publicUser(profile), token: sid });
};

exports.login = (limiters = {}) => async (req, res) => {
  const id = str(req.body?.user).toLowerCase(), pass = String(req.body?.pass || '');
  const u = await db.findBy('users', x => x.username.toLowerCase() === id || (x.email && x.email.toLowerCase() === id));

  if (config.supabase.enabled) {
    if (!u) {
      verify(pass, DUMMY);
      return res.status(401).json({ error: 'Incorrect username/email or password.' });
    }
    const { data, error } = await createAuthClient().auth.signInWithPassword({ email: resolveAuthEmail(u), password: pass });
    if (error || !data?.session) return res.status(401).json({ error: 'Incorrect username/email or password.' });
    if (limiters.account) limiters.account.reset(req); // success clears this account's failures, not the network bucket
    setCookie(req, res, data.session.access_token);
    return res.json({ ok: true, user: publicUser(u), token: data.session.access_token });
  }

  if (!u) verify(pass, DUMMY); // same work for unknown users, so response time doesn't reveal valid usernames
  if (u && verify(pass, u.pass)) {
    if (limiters.account) limiters.account.reset(req);
    const sid = sessions.create(u.id);
    setCookie(req, res, sid);
    return res.json({ ok: true, user: publicUser(u), token: sid });
  }
  res.status(401).json({ error: 'Incorrect username/email or password.' });
};

exports.logout = async (req, res) => {
  const token = extractToken(req);
  if (config.supabase.enabled) {
    if (token) await getAdminClient().auth.admin.signOut(token, 'local').catch(() => {});
  } else if (token) {
    sessions.destroy(token);
  }
  clearCookie(res, req);
  res.json({ ok: true });
};

exports.me = (req, res) => res.json({ ok: true, user: publicUser(req.user) });

exports.changePassword = async (req, res) => {
  const { old, new: next } = req.body || {};
  if (String(next || '').length < 8) {
    return res.status(400).json({ error: 'Wrong current password, or new one is under 8 characters.' });
  }

  if (config.supabase.enabled) {
    const authEmail = resolveAuthEmail(req.user);
    const check = await createAuthClient().auth.signInWithPassword({ email: authEmail, password: String(old || '') });
    if (check.error || !check.data?.session) {
      return res.status(400).json({ error: 'Wrong current password, or new one is under 8 characters.' });
    }
    const sb = getAdminClient();
    const upd = await sb.auth.admin.updateUserById(req.user.id, { password: String(next) });
    if (upd.error) return res.status(400).json({ error: upd.error.message });
    if (req.authToken) await sb.auth.admin.signOut(req.authToken, 'others').catch(() => {});
    const fresh = await createAuthClient().auth.signInWithPassword({ email: authEmail, password: String(next) });
    const token = fresh.data?.session?.access_token || '';
    if (token) setCookie(req, res, token);
    return res.json({ ok: true, ...(token ? { token } : {}) });
  }

  if (!verify(old || '', req.user.pass)) {
    return res.status(400).json({ error: 'Wrong current password, or new one is under 8 characters.' });
  }
  await db.update('users', req.user.id, { pass: hash(String(next)) });
  sessions.destroyUser(req.user.id);
  const sid = sessions.create(req.user.id);
  setCookie(req, res, sid); // sign out every other device, keep this one
  res.json({ ok: true, token: sid });
};

// ---- staff accounts (admin only) ----
exports.listUsers = async (req, res) => res.json((await db.list('users', x => x.role !== 'customer')).map(publicUser));

exports.createUser = async (req, res) => {
  const { name, username, email, password, role } = req.body || {};
  const un = str(username).toLowerCase(), em = str(email, 120).toLowerCase();
  const finalRole = role === 'admin' ? 'admin' : 'staff';
  if (!str(name) || !un || String(password || '').length < 8) return res.status(400).json({ error: 'Name, username and a password of 8+ characters are required.' });
  if (em && !isEmail(em)) return res.status(400).json({ error: 'Invalid email.' });
  if (await db.findBy('users', x => x.username.toLowerCase() === un || (em && x.email && x.email.toLowerCase() === em))) {
    return res.status(409).json({ error: 'That username or email already exists.' });
  }

  if (config.supabase.enabled) {
    const authEmail = em || `${un}@blush.local`;
    const created = await getAdminClient().auth.admin.createUser({
      email: authEmail,
      password: String(password),
      email_confirm: true,
      user_metadata: { name: str(name), username: un, role: finalRole },
    });
    if (created.error) return res.status(400).json({ error: created.error.message });
    const profile = await db.create('users', {
      id: created.data.user.id,
      name: str(name),
      username: un,
      email: em,
      authEmail,
      role: finalRole,
    });
    return res.json(publicUser(profile));
  }

  res.json(publicUser(await db.create('users', { name: str(name), username: un, email: em, role: finalRole, pass: hash(String(password)) })));
};

exports.deleteUser = async (req, res) => {
  const t = await db.find('users', req.params.id); if (!t) return res.status(404).json({ error: 'Not found' });
  if (t.id === req.user.id) return res.status(400).json({ error: "You can't delete your own account." });
  const admins = await db.list('users', x => x.role === 'admin');
  if (t.role === 'admin' && admins.length <= 1) return res.status(400).json({ error: 'Cannot delete the last admin.' });

  await db.remove('users', t.id);
  if (config.supabase.enabled) {
    await getAdminClient().auth.admin.deleteUser(t.id).catch(() => {});
  } else {
    sessions.destroyUser(t.id);
  }
  res.json({ ok: true });
};
