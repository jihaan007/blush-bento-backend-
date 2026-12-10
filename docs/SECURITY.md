# Security notes (v2.1.0)

## Before you go live (checklist)
1. **Never share or commit `.env`.** If a `.env` was ever zipped, emailed or uploaded, change every password in it
   (SMTP app password, admin password) and revoke the old ones.
2. Set `COOKIE_SECURE=1` (site must be on HTTPS) and `TRUST_PROXY=1` if behind a proxy/host such as Render, Railway, nginx.
3. Set a strong `ADMIN_PASSWORD` (10+ chars) **or leave it empty** and use the random one printed on first start.
   With `COOKIE_SECURE=1` a weak password stops the server from starting.
4. Set `PUBLIC_SITE_URL=https://your-domain` so emailed links are correct.
5. Back up the `data/` folder (it holds bookings, customer details and password hashes). Keep it out of git/zips.
6. Replace `YOUR-DOMAIN.com` in `public/sitemap.xml` and `public/robots.txt`.

## What the app does
- Passwords: scrypt + random salt. Sessions: random 192-bit ids, HttpOnly + SameSite=Strict cookie, 12 h, `Secure` on HTTPS.
- Changing your password signs out every other device.
- Login and form endpoints are rate limited per client IP; honeypot field on public forms.
- Same-origin check on all state-changing requests (CSRF), strict field whitelists (no mass-assignment).
- Headers: CSP, HSTS (HTTPS), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.
- Customer lookup shows first name only; the feedback link no longer exposes email addresses.
- Dependencies audited (`npm audit`: 0 vulnerabilities at release).

## Known limits (be aware)
- Data lives in a JSON file: fine for one small business on a single server, not for multiple servers.
  Move to SQLite/Postgres if traffic grows.
- CSP allows `'unsafe-inline'` scripts because the pages use small inline scripts. Moving them to files would allow a stricter policy.
- Some photos load from images.unsplash.com and fonts from Google Fonts. Self-host them for maximum privacy/reliability.
- `data/outbox.log` stores copies of emails when SMTP is off; it contains customer details. Delete it periodically.
