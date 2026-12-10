// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const sessions = require('../services/session.service');
const db = require('../db');
const config = require('../config');
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => { const i = c.indexOf('='); return i < 0 ? [] : [c.slice(0, i).trim(), c.slice(i + 1).trim()]; }).filter(p => p[0]));
const secure = req => config.cookieSecure || req.secure;
const setCookie = (req, res, sid) => res.append('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${config.session.ttlMs / 1000}${secure(req) ? '; Secure' : ''}`);
const clearCookie = (res, req) => res.append('Set-Cookie', `sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${req && secure(req) ? '; Secure' : ''}`);
const requireAuth = (req, res, next) => {
  const uid = sessions.userId(cookies(req).sid), user = uid && db.find('users', uid);
  if (!user) return res.status(401).json({ error: 'auth' });
  req.user = user; next();
};
const requireRole = (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Only an admin can do this.' }));
const publicUser = u => ({ id: u.id, name: u.name, username: u.username, email: u.email, role: u.role });
module.exports = { requireAuth, requireRole, cookies, setCookie, clearCookie, publicUser };
