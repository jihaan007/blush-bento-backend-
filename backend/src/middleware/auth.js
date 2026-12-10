// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const sessions = require('../services/session.service');
const db = require('../db');
const config = require('../config');
const { getAdminClient } = require('../db/supabaseClient');

const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => { const i = c.indexOf('='); return i < 0 ? [] : [c.slice(0, i).trim(), c.slice(i + 1).trim()]; }).filter(p => p[0]));
const extractToken = req => {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return cookies(req).sid || '';
};
const secure = req => config.cookieSecure || req.secure;
const sameSite = req => (secure(req) && config.corsOrigins.length ? 'None' : 'Strict');
const setCookie = (req, res, sid) => res.append('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=${sameSite(req)}; Path=/; Max-Age=${config.session.ttlMs / 1000}${secure(req) ? '; Secure' : ''}`);
const clearCookie = (res, req) => res.append('Set-Cookie', `sid=; HttpOnly; SameSite=${req ? sameSite(req) : 'Strict'}; Path=/; Max-Age=0${req && secure(req) ? '; Secure' : ''}`);

async function resolveUser(token) {
  if (!token) return null;
  if (config.supabase.enabled) {
    const { data, error } = await getAdminClient().auth.getUser(token);
    if (error || !data?.user) return null;
    let user = await db.find('users', data.user.id);
    if (!user && data.user.email) {
      const em = data.user.email.toLowerCase();
      user = await db.findBy('users', u => (u.authEmail && u.authEmail.toLowerCase() === em) || (u.email && u.email.toLowerCase() === em));
    }
    return user;
  }
  const uid = sessions.userId(token);
  return uid ? await db.find('users', uid) : null;
}

const requireAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    const user = await resolveUser(token);
    if (!user) return res.status(401).json({ error: 'auth' });
    req.user = user;
    req.authToken = token;
    next();
  } catch (err) {
    next(err);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      const user = await resolveUser(token);
      if (user) { req.user = user; req.authToken = token; }
    }
  } catch { /* ignore invalid optional token */ }
  next();
};

const requireRole = (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Insufficient permissions.' }));
const publicUser = u => ({ id: u.id, name: u.name, username: u.username, email: u.email, phone: u.phone || '', role: u.role });
module.exports = { requireAuth, optionalAuth, requireRole, cookies, extractToken, setCookie, clearCookie, publicUser };
