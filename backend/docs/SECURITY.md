# Security notes (v2.5.0)

## Before you go live (checklist)
1. **Never share or commit `.env`.** If a `.env` was ever zipped, emailed or uploaded, change every password in it
   (SMTP app password, admin password, Supabase keys) and revoke the old ones.
2. Set `COOKIE_SECURE=1` (site must be on HTTPS) and `TRUST_PROXY=1` if behind a proxy/host such as Render, Railway, nginx.
3. Set a strong `ADMIN_PASSWORD` (10+ chars) **or leave it empty** and use the random one printed on first start.
   With `COOKIE_SECURE=1` a weak password stops the server from starting.
4. Set `PUBLIC_SITE_URL=https://your-domain` so emailed links are correct. Set `CORS_ORIGIN` to the exact frontend
   origin(s) you own — never `*`. The server warns if it does not match `PUBLIC_SITE_URL`.
5. Set `FEEDBACK_SECRET` (32+ random characters) so signed feedback links stay valid across restarts/instances.
   If it is empty, `CRON_SECRET` is used.
6. Back up the `data/` folder (it holds bookings, customer details and password hashes). Keep it out of git/zips.
7. In Supabase, enable **RLS on every table** and confirm the service-role key exists only on the server.
8. Replace `YOUR-DOMAIN.com` in `public/sitemap.xml` and `public/robots.txt`.

## What the app does
- Passwords: scrypt + random salt. Sessions: random 192-bit ids, HttpOnly `__Host-` cookie on HTTPS, 12 h,
  `Secure`; `SameSite=Strict` for same-origin deployments and `None` only when cross-origin CORS is configured.
- Changing your password signs out every other device.
- CSRF: state-changing requests with a session cookie are refused unless they carry an allowed `Origin`
  (or `Sec-Fetch-Site: same-origin`), and cross-origin writes are checked against the CORS allowlist.
  Bearer-token API clients are exempt because they are not ambiently authenticated.
- Login, signup, lookups and every public form are rate limited per IP, plus a per-account login lockout;
  signup never resets the login limiter. Public forms also throttle per email/phone and have a honeypot.
- Booking ownership is by authenticated user **id only**. Signing up with a guest's email or phone does not
  expose their bookings, invoice or cancellation. Public lookup requires booking ID + email/phone.
- Public bookings cannot set the amount; it is calculated from the catalogue/guest count. Staff cannot change
  money fields or catalogue prices; only admins can.
- Feedback links are HMAC-signed and limited to one response per booking.
- Email recipients/headers are validated and sanitised; email/SMS sends are throttled per recipient/number.
- Headers: CSP with `script-src 'self'` (no inline JS), HSTS (HTTPS), X-Frame-Options DENY, nosniff,
  Referrer-Policy, Permissions-Policy. Admin/staff writes are appended to `data/audit.log`.
- Sensitive paths (`.env`, `.git`, `data/`, `src/`, maps, package files) are never served.
- Dependencies audited (`npm audit --omit=dev`: 0 vulnerabilities at release).

## Known limits / remaining operational work
- Data lives in a JSON file: fine for one small business on a single server, not for multiple servers.
  Supabase mode is provided; keep RLS enabled and migrated.
- Rate-limit counters are in-process. On Vercel/serverless or multiple instances, put the same limits in
  Redis/Upstash/Vercel KV or the platform WAF; otherwise each instance has its own budget.
- Supabase customer signup uses `email_confirm: true` because the admin `createUser` API does not send a
  confirmation email; every new account is therefore auto-confirmed. Email ownership is **not** used for
  authorization (bookings are owned by Supabase user id), so this does not expose another customer's data.
  If you need verified email addresses, switch signup to Supabase `signUp()`/invite with **Confirm email**
  enabled and a configured SMTP provider.
- Passwords use **scrypt with a random salt**, never MD5. Do not downgrade this even if an old tutorial says
  "MD5 + salt": MD5 is fast and broken for password storage.
- No CAPTCHA is built in. Add Cloudflare Turnstile/hCaptcha or WAF bot rules if public forms are spammed.
- CSP still allows inline **styles** (`style-src 'unsafe-inline'`) because pages use style attributes.
- Some photos load from images.unsplash.com and fonts from Google Fonts. Self-host them for maximum
  privacy/reliability.
- `data/outbox.log` stores copies of emails when SMTP is off; it contains customer details. Delete it periodically.
- No real payment gateway is integrated. Payment status is set manually by an admin; if you add Stripe/Razorpay,
  verify amounts and webhook signatures server-side and never trust a browser-sent price.
