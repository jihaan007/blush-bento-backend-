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
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, routes);
if (fs.existsSync(config.publicDir)) {
  app.use(express.static(config.publicDir, {
    dotfiles: 'ignore', extensions: ['html'],
    setHeaders: (res, p) => {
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
