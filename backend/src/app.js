// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const fs = require('fs');
const express = require('express');
const config = require('./config');
const security = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const routes = require('./routes');

const app = express();
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1); // behind one reverse proxy (Vercel, nginx, Render, Railway, Cloudflare…)
app.use(security);
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  const host = (req.headers.host || '').split(':')[0].toLowerCase();
  if (host === 'www.blushnbento.com' && (req.method === 'GET' || req.method === 'HEAD')) {
    return res.redirect(308, `https://blushnbento.com${req.originalUrl || '/'}`);
  }
  next();
});

// Defence in depth: even if PUBLIC_DIR is misconfigured to the repository root,
// never serve secrets, source, data, VCS metadata or source maps. Match these
// segments anywhere in the path, not only at the root (e.g. /backend/.env).
const SENSITIVE_SEGMENTS = /(^|\/)(?:\.git|\.env(?:\.[^/]*)?|data|src|supabase|scripts|tests|node_modules)(?:\/|$)/i;
const SENSITIVE_FILES = /(^|\/)(?:package(?:-lock)?\.json|server\.js|dockerfile|docker-compose\.ya?ml)$/i;
app.use((req, res, next) => {
  let p = req.path || '/';
  try { p = decodeURIComponent(p); } catch { /* malformed escape: treat as literal */ }
  p = p.toLowerCase();
  if (SENSITIVE_SEGMENTS.test(p) || SENSITIVE_FILES.test(p) || p.endsWith('.map')) {
    return res.status(404).send('Not found');
  }
  next();
});

app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, routes);
if (fs.existsSync(config.publicDir)) {
  app.use(express.static(config.publicDir, {
    dotfiles: 'ignore', extensions: ['html'],
    setHeaders: (res, p) => {
      if (/[/\\](?:admin|account|feedback)\.html$/i.test(p)) res.set('X-Robots-Tag', 'noindex, nofollow');
      if (p.endsWith('admin.html')) res.set('Cache-Control', 'no-store');
      else if (/\.(png|jpe?g|webp|svg|ico|mp4|woff2?)$/i.test(p)) res.set('Cache-Control', 'public, max-age=604800');
      else if (/\.(css|js)$/i.test(p)) res.set('Cache-Control', 'public, max-age=3600');
      else res.set('Cache-Control', 'no-cache');
    },
  }));
} else {
  app.get('/', (req, res) => res.json({ ok: true, service: 'blush-bento-api', db: config.supabase.enabled ? 'supabase' : 'file' }));
}
app.use(notFound);
app.use(errorHandler);
module.exports = app;
