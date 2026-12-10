// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// One-step domain switch for SEO tags, sitemap and robots.txt.
// Usage:  npm run set-domain -- blushbento.in      (or www.blushbento.in)
const fs = require('fs'), path = require('path');
const domain = (process.argv[2] || '').replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase();
if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(domain)) { console.error('Usage: npm run set-domain -- yourdomain.in'); process.exit(1); }
const dir = path.join(__dirname, '..', '..', 'frontend'); let files = 0, hits = 0;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(dir).filter(f => /\.(html|xml|txt)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8'), n = s.split('YOUR-DOMAIN.com').length - 1;
  if (n) { fs.writeFileSync(f, s.split('YOUR-DOMAIN.com').join(domain)); files++; hits += n; }
}
console.log(files ? `Done: ${hits} places in ${files} files now use https://${domain}` : 'Nothing to change (domain already set?). Placeholder YOUR-DOMAIN.com not found.');
