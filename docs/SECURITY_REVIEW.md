# BLUSH Bento backend — manual security review

- **Date:** 2026-12-11
- **Target:** `blush-bento-backend-updated` backend (v2.4.1), plus served frontend and Supabase schema
- **Method:** Manual code review + local proof-of-concept runs against the real code with a throwaway file store and dummy data. No production requests, no Supabase writes, no emails/SMS sent.
- **Cost:** $0. The earlier Strix automated scan stopped at OpenRouter's free daily request cap (50/day) with 0 findings; this review is independent of it.

## Result at a glance

| ID  | Severity   | Finding                                                                                                                     |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| H-1 | **High**   | Unverified signup lets anyone claim a customer's bookings by email **or phone** — full PII, invoices, and cancellation      |
| M-1 | Medium     | Login rate limit is reset by signup — enables unlimited password guessing                                                   |
| M-2 | Medium     | Customer controls the booking `amount` — invoice/underpayment tampering                                                     |
| M-3 | Medium     | Production `.env` has `COOKIE_SECURE=0` and `TRUST_PROXY=0` — insecure cookies / no HSTS / global rate limit behind a proxy |
| M-4 | Medium     | CORS accepts `*` with credentials; configured CORS domain must be verified (`blushnbento.com` vs `blushbentosalon.com`)     |
| M-5 | Medium     | Public booking lookup exposes booking history from an email or phone, with no proof of ownership                            |
| M-6 | Low/Medium | Public forms can send email/SMS to arbitrary addresses/numbers (spam, Twilio cost), and waitlist has no honeypot            |
| L-1 | Low        | In-memory rate limiting is per instance — weak on Vercel/serverless and multi-instance hosts                                |
| L-2 | Low        | Feedback link/info is not signed; feedback can be submitted for any guessed booking ID                                      |
| L-3 | Low        | Supabase migration script gives every migrated user the admin password or a hard-coded fallback                             |
| L-4 | Low        | Supabase auth resolution can fall back to matching a profile by email, inheriting its role                                  |
| L-5 | Low        | CSP allows `'unsafe-inline'` scripts (defense-in-depth only; no XSS was found)                                              |
| I-1 | Info       | Real `.env` and customer data are present on disk; secure/rotate backups                                                    |
| I-2 | Info       | No admin audit trail; staff can change amounts/payment status                                                               |

> **Update 2026-12-11:** every confirmed finding (H-1, M-1, M-2, M-5, M-6, L-2/L-3/L-4/L-5, I-2) has been fixed and regression-tested. M-3/M-4 need the deployment environment verified (secure-cookie/proxy flags and the real CORS domain). L-1 still needs a shared counter store for serverless. See **Post-fix verification** at the end.

## High

### H-1 — Anyone can claim and cancel a customer's bookings (email or phone)

**Where**

- `backend/src/controllers/auth.controller.js:13-52` — signup only checks format, never verifies ownership of the email or phone. In Supabase mode it creates the auth user with `email_confirm: true` (line 28), so no confirmation email is required.
- `backend/src/services/booking.service.js:72-76` — `ownsBooking()` treats a matching `userId`, email, **or normalized phone** as ownership.
- `backend/src/services/booking.service.js:224-244` — `customerBookings()` returns full name, email, phone, message, and invoice.
- `backend/src/services/booking.service.js:246-261` — `customerInvoice()` and `customerCancel()` use the same check.

**Why it matters**
A booking is a guest request; the email and phone on it are unverified. An attacker can:

1. Create an account with the victim's email (if the victim has no account) or the victim's phone (always — phone uniqueness/verification is not checked).
2. Read every booking matching that email/phone, including private notes and full contact details.
3. Download invoices and cancel pending/confirmed bookings.

This is a straightforward privacy breach and a business-disruption vector under India's DPDP Act.

**Proof (local, dummy data)**

```
1) public booking created: {"status":200,"json":{"ok":true,"id":"97f6c563fd6c",...}}
2) signup using victim email: 200
3) bookings visible to attacker: 200
   {"count":1,"id":"97f6c563fd6c","name":"Victim POC",
    "email":"victim.poc@example.com","phone":"9876543210",
    "message":"Private note: gate code 4321","amount":0}
5) attacker can cancel victim booking: 200 "cancelled"
```

Phone-only variant:

```
A) victim booking: 200 a030c97a1afa
B) attacker registered with VICTIM PHONE (unverified): 200
C) victim bookings exposed: 200
   [{"id":"a030c97a1afa","name":"Phone Victim","phone":"9988776655",
     "message":"Phone-only claim test"}]
```

**Fix (highest priority)**

- For the immediate hotfix, change ownership to the authenticated ID only:
  ```js
  const ownsBooking = (user, b) => Boolean(b.userId && b.userId === user.id);
  ```
  This stops historical guest bookings from being visible to new accounts. Bookings created while logged in already carry `userId` (`createPublic(..., userId)`).
- Add a proper claim flow for guest bookings: send a one-time code/link to the **email or phone on the booking**, verify it, then set `userId` on the booking.
- In Supabase mode, do not use `email_confirm: true` for customer signup. Let Supabase send the confirmation email (or send your own OTP) and only create the session after verification. Verify phone ownership with an OTP before using phone for authorization.
- Never use "email equal" or "phone equal" as an authorization decision. Uniqueness is not verification.

## Medium

### M-1 — Login rate limit reset via signup (unlimited brute force)

**Where**

- `backend/src/routes/index.js:14,47-48` — signup and login share `loginLimiter`.
- `backend/src/controllers/auth.controller.js:44,51,66,73` — each successful login/signup calls `limiter.reset(req)`.
- `backend/src/middleware/rateLimit.js:13` — `reset` deletes the whole IP bucket.

**Proof**

```
D) 9 failed logins: 401,401,401,401,401,401,401,401,401
E) signup after 9 failures (resets limiter): 200
F) further failed logins (would be 429 if limiter held): 401,401,401
```

An attacker can repeat 9 guesses + 1 signup forever. In file mode each signup also runs scrypt, so this is a CPU-abuse path; in Supabase mode it creates auth users.

**Fix**

- Use a separate `signupLimiter` (e.g. 5/hour/IP) and **do not reset** it.
- Remove `limiter.reset(req)` from signup entirely.
- Key login throttling by normalized username **and** IP; add exponential backoff/lockout per account.
- Put counters in Redis/Upstash (or Vercel KV) so they work across serverless instances.
- Add CAPTCHA/Turnstile after a few failures.

### M-2 — Client-controlled booking amount

**Where**

- `backend/src/services/booking.service.js:29-40` — `estimateAmount()` accepts `b.amount` from the request body (line 30).
- `backend/src/services/booking.service.js:79-87` — `createPublic()` passes the raw body through.

**Proof**

```
POST /api/bookings  { ..., "amount": 0 }
stored booking amount: 0
invoice amount: 0
```

The normal frontend does not send `amount`, but the API accepts it directly. A customer can create a ₹0 or arbitrary-amount invoice. Also, `Number('1e309')` becomes `Infinity`, which is not rejected.

**Fix**

- Public path must never read `amount` from the client. Compute it only from server-side catalog/guest data:
  ```js
  async function estimateAmount(area, b, allowProvided = false) {
    if (allowProvided && b.amount !== undefined) {
      /* admin only */
    }
    // cafe: guests * avgSpend
    // salon: catalog/menu price
  }
  ```
- Validate `Number.isFinite` and clamp to an integer range.
- If online payments are added later, create the payment intent server-side and verify the webhook; never trust the browser's amount.

### M-3 — Insecure production cookie/proxy settings

**Where**

- Real `backend/.env`: `COOKIE_SECURE=0`, `TRUST_PROXY=0`, while `PUBLIC_SITE_URL=https://blushbentosalon.com` and live Supabase/SMTP credentials are present.
- `backend/src/config/index.js:35-36`; `backend/src/middleware/auth.js:13-16`; `backend/src/middleware/security.js:44`; `backend/src/app.js:11`.

**Impact (if this `.env` is used with `npm start` / a VPS behind nginx/Cloudflare)**

- Session cookies are issued without `Secure`; no HSTS header (`security.js:44` only sets it when `cookieSecure || req.secure`).
- `TRUST_PROXY=0` means Express sees the proxy's IP and `req.secure=false`; every client shares one rate-limit bucket (global 10 logins/15 min, 20 forms/hour), which is a trivial denial-of-service and hides real client IPs.
- If the app is served directly over HTTP, session IDs can be intercepted.

The Dockerfile (`COOKIE_SECURE=1 TRUST_PROXY=1`) and Vercel auto-detection override these, so the risk is deployment-specific. Fix the `.env` anyway.

**Fix**

- Set `COOKIE_SECURE=1` and `TRUST_PROXY=1` in production (the exact value depends on one trusted proxy hop).
- Add a startup guard: if `PUBLIC_SITE_URL` starts with `https://` and `!config.cookieSecure`, log a fatal warning or refuse to start.
- Confirm `req.ip` is the client IP in logs. Prefer HTTPS-only at the edge and HSTS.

### M-4 — CORS wildcard support and domain mismatch

**Where**

- `backend/src/middleware/security.js:10-20` — `if (config.corsOrigins.includes('*')) return true;`
- `backend/src/middleware/security.js:46-60` — reflects any allowed `Origin` and sets `Access-Control-Allow-Credentials: true`.
- `backend/src/middleware/auth.js:14` — sets `SameSite=None` when `cookieSecure && corsOrigins.length`.
- Real `.env`: `CORS_ORIGIN=https://blushnbento.com` but `PUBLIC_SITE_URL=https://blushbentosalon.com`. `scripts/set-domain.js` uses `blushbento.in`.

**Impact**

- If anyone ever sets `CORS_ORIGIN=*`, any website can make credentialed cross-origin requests and read authenticated API responses (including admin data) when a logged-in user visits it. This is a full CORS bypass.
- The configured `blushnbento.com` domain must be verified. If it is a typo or a domain the business does not own, it is a trusted origin that can read API responses from logged-in users. If it is not allowed, the real frontend's cross-origin requests may fail.

**Fix**

- Reject `*` when credentials are enabled; require an explicit allowlist.
- Do not reflect arbitrary origins with `Access-Control-Allow-Credentials: true`.
- Set `CORS_ORIGIN` to the exact production origins (e.g. `https://blushbentosalon.com,https://www.blushbentosalon.com`) after confirming ownership. Test the browser preflight.
- Add a CSRF token/double-submit check for cookie-authenticated mutations as defense-in-depth.

### M-5 — Public lookup leaks booking history

**Where**

- `backend/src/controllers/public.controller.js:11`
- `backend/src/services/booking.service.js:120-128`

**Impact**
`GET /api/bookings/lookup?email=...` or `?phone=...` returns the first name, service/guests, date, time, and status for up to 20 bookings. No proof of ownership is required. Combined with H-1, this is worse, but it is independently a privacy/enumeration issue: anyone can check whether an email/phone has bookings and infer visit dates. The 30/15-min limiter is per-IP and in-memory.

**Fix**

- Require a booking ID + matching email/phone, or send an OTP to the contact before showing details.
- Return masked data (first name only, no exact dates) and generic errors.
- Rate-limit by contact as well as IP.

### M-6 — Public form email/SMS abuse

**Where**

- `backend/src/services/booking.service.js:84-87` — every public booking sends a "received" email to the supplied address and calls `sms(r.phone)`.
- `backend/src/services/mail.service.js:44` — `sms()` is called for received/confirmed/cancelled/reminder.
- `backend/src/controllers/public.controller.js:12` — waitlist has no `website` honeypot, unlike book/contact/feedback.

**Impact**

- An attacker can make the business send email (from its verified domain) to arbitrary addresses, or SMS/WhatsApp to arbitrary numbers if Twilio is configured. This enables spam/phishing from the business identity, owner-inbox flooding, and Twilio toll costs.
- Limits are 20/hour/IP and in-memory; distributed or serverless traffic can bypass them.

**Fix**

- Add CAPTCHA/Turnstile to public forms, including waitlist.
- Do not send SMS until a booking is confirmed by staff; throttle per recipient/domain.
- Verify email/phone before sending, or send only owner notifications first.
- Monitor Twilio spend and use a suppression list.

## Low

### L-1 — In-memory rate limiting on serverless/multi-instance

`backend/src/middleware/rateLimit.js:6-13` uses a per-process `Map`. On Vercel each function instance has its own counters, so limits are effectively per-instance. Combined with M-1, brute force is easier. Use Redis/Upstash/Vercel KV or edge/WAF rate limiting.

### L-2 — Feedback link is not signed

`backend/src/controllers/public.controller.js:15` returns the first name + area for any `bookingId`; `backend/src/services/booking.service.js:150-156` accepts feedback for any booking ID. IDs are 48-bit random (hard to guess), but feedback links can leak via logs/referrers and there is no duplicate check.

**Fix:** sign the feedback link (HMAC of booking ID + expiry), verify before showing info/accepting, allow one feedback per booking, and moderate before featuring. Rate-limit by booking/contact.

### L-3 — Migration script reuses the admin password

`backend/scripts/migrate-to-supabase.js:38`:

```js
const tempPass = config.admin.password || "ChangeMe123!";
```

Every migrated staff user gets the same password (the admin password if set, otherwise a known default). If this script was ever run, force a password reset for all migrated users and rotate the admin password.

**Fix:** generate a unique random temporary password per user, or use Supabase `generateLink` invite links; force reset on first login. Remove the hard-coded fallback.

### L-4 — Supabase role resolution by email fallback

`backend/src/middleware/auth.js:20-28` looks up a local profile by `data.user.id`; if missing, it falls back to matching `authEmail`/`email` and returns that profile (with its role). If a Supabase auth user can be created with an email matching a staff/admin profile but a different UID (e.g. public Supabase signups enabled with email confirmation off, or data drift), that user can inherit the role.

**Fix:** resolve only by `id`; store/verify the role in `app_metadata`; disable public Supabase signups; clean orphan auth users. Keep the email fallback only as a one-time migration flag.

### L-5 — CSP allows inline scripts

`backend/src/middleware/security.js:25` uses `script-src 'self' 'unsafe-inline'`. No stored/reflected XSS was found in the frontend (all rendering paths escape data; malformed waitlist times render as "Invalid Date", not raw HTML), but any future HTML injection would execute.

**Fix:** move inline scripts to `.js` files and use a nonce or hash; then remove `'unsafe-inline'`.

## Informational

### I-1 — Real secrets and customer data on disk

- `backend/.env` contains live Supabase service-role key, SMTP app password, admin password, and a 48-char cron secret. `.gitignore`/`.dockerignore` correctly exclude it, and no hard-coded secrets were found in source.
- `backend/data/db.json` (~56 KB) and `backend/data/sessions.json` exist. These can contain customer PII/password hashes and live session IDs. They are excluded from git/Docker, but they are still on disk and would be included if the folder is zipped/shared.
- If this folder or `.env` was ever shared, rotate the Supabase service-role key, SMTP password, admin password, and cron secret immediately. Delete stale `sessions.json`; migrate/remove local `db.json` if Supabase is now authoritative; encrypt backups.

### I-2 — No admin audit trail

Staff can change `amount`, `paymentStatus`, and `paymentMethod` (`backend/src/controllers/admin.controller.js:20`, `backend/src/services/booking.service.js:101-108`). That may be intended for the front desk, but there is no audit log and no admin-only restriction on payment edits. Add an append-only audit table (who/what/before/after) and require a reason for amount/refund changes; consider restricting payment edits to admins.

## What is already solid

- **SQL injection:** none found. Supabase access uses parameterized `.eq`/`.insert`; the file store uses fixed paths.
- **Path traversal / static files:** no user-controlled file paths; `express.static` serves only the frontend with `dotfiles: 'ignore'`; `.env` and `data/` are not under the static root.
- **XSS:** output escaping in `admin.html`, `account.js`, `main.js`, and `feedback.js` is correct; no stored XSS found. (CSP is the remaining weakness.)
- **Passwords/sessions:** scrypt with random salt, timing-safe compare, 192-bit session IDs, HttpOnly cookies, SameSite, Secure on HTTPS; password change invalidates other sessions.
- **Mass assignment:** per-collection field whitelists (`utils/validate.js`) and status/area/payment enums; the `amount` bug is a separate logic issue.
- **Authorization:** `/api/admin/*` is behind auth + role checks; destructive/user-management routes are admin-only; staff can't create admins via the API.
- **Supabase RLS:** enabled on all tables; only `services`, available `menu`, and `blackouts` are publicly readable. The service-role key is used server-side only.
- **Headers/CORS:** CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, HSTS when secure; explicit origin allowlist + origin check for state-changing requests (with the M-4 caveat).
- **Cron:** `/api/cron/reminders` requires a 48-char Bearer secret or an admin session; Vercel cron is configured.
- **Deployment hygiene:** Docker runs as non-root, secure cookie/proxy defaults, `.env`/data excluded from the image; `.gitignore` covers `.env`, `data`, logs.
- **Dependencies:** `npm audit --omit=dev` reports **0 vulnerabilities** across 79 production dependencies.

## Prioritized fix plan

1. **Today — stop H-1:** change `ownsBooking` to `userId` only; disable automatic email/phone linking. If the customer portal must show historical guest bookings, add OTP verification before linking.
2. **Today — stop M-2:** ignore client `amount` on public bookings; validate `Number.isFinite` and integer range.
3. **This week — M-1:** separate signup/login limiters, remove signup reset, add per-account lockout + CAPTCHA, move counters to Redis/Upstash.
4. **This week — M-3/M-4:** set `COOKIE_SECURE=1` and `TRUST_PROXY=1`, verify `CORS_ORIGIN` ownership/typo, and reject `*` with credentials.
5. **Next — M-5/M-6/L-2:** OTP or booking-ID+contact for lookup, CAPTCHA on all public forms, signed feedback links, waitlist honeypot.
6. **Hardening — L-1 to L-5, I-1/I-2:** persistent rate limits, random migration passwords, ID-only role mapping, CSP nonces, secret/data cleanup, admin audit log.

## Appendix — local PoC details

- PoC scripts: `local-poc/poc.js` and `local-poc/poc2.js` *(kept locally outside version control)*
- Throwaway data: `%TEMP%\opencode\bb-audit-poc\data` (recreated by the scripts; never real customer data)
- The app was started from the real backend with `DATA_DRIVER=file`, empty Supabase/SMTP/Twilio env values, a temporary `DATA_DIR`, and `ADMIN_PASSWORD=LocalAudit-12345`. No production service was contacted, and the server was stopped after each run.

## Post-fix verification (2026-12-11)

All confirmed code findings were fixed in the working tree and covered by regression tests.
`npm test`: **28 passed, 0 failed** (temp file store, no Supabase/SMTP/Twilio).
`npm audit --omit=dev`: **0 vulnerabilities** across 79 production dependencies.

Re-ran the original local PoCs against the patched code:

```
1) public booking created: 200
2) signup using victim email: 200
3) bookings visible to attacker: 200 {"count":0}
4) stored booking amount (client sent 0): 300
```

```
A) victim booking: 200
B) attacker registered with VICTIM PHONE (unverified): 200
C) victim bookings exposed: 200 []
D) 9 failed logins: 401 x9
E) signup after 9 failures: 200
F) further failed logins: 401,429,429   <-- limiter held; signup no longer resets it
```

| ID  | Status                             | What changed                                                                                                                                                                                                                           |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H-1 | **Fixed**                          | `ownsBooking()` uses `userId` only; signup email/phone are never authorization. Regression test creates a victim booking, signs up with the same email+phone, and confirms 0 bookings / 404 invoice / 404 cancel.                      |
| M-1 | **Fixed**                          | Separate signup, per-IP login and per-account login limiters; signup no longer resets any login bucket. Regression test confirmed the 11th attempt is 429 after a signup.                                                              |
| M-2 | **Fixed**                          | Public `amount` is ignored; server prices from `services`/`menu`/guest count, capped. Regression test posts `amount:0` and gets the ₹1000 estimate.                                                                                    |
| M-3 | **Code guard added; ops action**   | Startup warns on HTTPS-without-secure-cookie and proxy-without-`TRUST_PROXY`; Docker already sets both. Real `.env` was intentionally not modified: set `COOKIE_SECURE=1` and `TRUST_PROXY=1` for bare `npm start` behind HTTPS/proxy. |
| M-4 | **Code fixed; verify domain**      | Wildcard `CORS_ORIGIN=*` is fatal; `PUBLIC_SITE_URL`/CORS mismatch warns; same-host HTTP is rejected when secure. Still verify which of `blushnbento.com` / `blushbentosalon.com` you own and intend.                                  |
| M-5 | **Fixed**                          | Lookup now requires `bookingId` + matching email/phone, returns first name only, rate limited. Regression tests cover wrong contact (404) and missing ID (400).                                                                        |
| M-6 | **Mostly fixed; CAPTCHA optional** | Per-contact throttles on booking/waitlist/contact/feedback, per-recipient email and per-number SMS caps, no initial SMS, waitlist honeypot. Turnstile/WAF still recommended if spam continues.                                         |
| L-1 | **Partly fixed; ops**              | Limits are keyed and reset correctly; still in-process. Use Redis/Upstash/Vercel KV or WAF for serverless/multi-instance.                                                                                                              |
| L-2 | **Fixed**                          | HMAC-signed feedback links (`FEEDBACK_SECRET`/`CRON_SECRET`), token required for info and submit, one response per booking; frontend passes the token.                                                                                 |
| L-3 | **Fixed**                          | Migration uses Supabase invite links (or a unique random password per user); no shared `ChangeMe123!`.                                                                                                                                 |
| L-4 | **Fixed**                          | Role lookup is by Supabase user id; email fallback is opt-in via `ALLOW_LEGACY_EMAIL_AUTH=0`.                                                                                                                                          |
| L-5 | **Fixed**                          | Inline admin script extracted to `frontend/js/admin.js`; CSP is now `script-src 'self'`, no inline handlers.                                                                                                                           |
| I-1 | **No code change**                 | Real `.env`/`data/` metrics unchanged and never served; rotate/delete if ever shared. Docker/git excludes remain.                                                                                                                      |
| I-2 | **Fixed**                          | Staff cannot edit amount/payment fields or catalogue prices; admin/staff writes append to `data/audit.log` (secrets redacted).                                                                                                         |

Additional hardening added during the pass: CSRF guard for cookie-authenticated writes (Origin/Sec-Fetch-Site),
global per-IP API ceiling, duplicate-booking suppression, safer email header/recipient handling, stricter
email/date/time validation, sensitive-file denial, and an admin audit trail.

## Supplied vibe-coding attack list — 19-category coverage

| #   | Attack                                                                   | Status in this app                                                                                                                                                              |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Secrets/API keys exposed in frontend, repo or bundle                     | **Pass** — no service-role/SMTP/admin secrets in frontend; `.env`/data/source blocked from static serving; real `.env` untouched.                                               |
| 2   | Open database / missing RLS                                              | **Pass in code, verify in dashboard** — Supabase schema enables RLS and server uses service-role only; dashboard state cannot be checked without account access.                |
| 3   | IDOR / BOLA (object-level auth)                                          | **Fixed** — customer bookings/invoice/cancel are `userId`-scoped; public lookup needs ID + contact.                                                                             |
| 4   | Missing function-level auth / hidden admin routes                        | **Pass** — `/api/admin/*` behind auth + staff/admin role; deletion and user management are admin-only.                                                                          |
| 5   | Role/privilege tampering                                                 | **Pass** — signup forces `customer`; per-collection whitelists; staff cannot create admins or promote themselves.                                                               |
| 6   | Price/amount tampering                                                   | **Fixed** — server-side pricing on public bookings; money fields admin-only on edit.                                                                                            |
| 7   | Payment status/webhook forgery                                           | **Pass for current design** — no gateway/webhook; payment status is manual admin-only. If Stripe/Razorpay is added, verify amount + webhook signature server-side.              |
| 8   | Brute force / weak rate limits                                           | **Fixed in code, Redis pending** — signup/login/form/lookup limits, per-account lockout, global API ceiling; in-memory only.                                                    |
| 9   | Session/token weaknesses (leak, fixation, logout)                        | **Pass** — 192-bit random sessions, HttpOnly `__Host-` cookie on HTTPS, rotation on password change, logout revokes server-side.                                                |
| 10  | CSRF                                                                     | **Fixed** — cookie-auth writes require allowed Origin or `Sec-Fetch-Site`; SameSite fallback; bearer clients exempt.                                                            |
| 11  | XSS (stored/reflected/DOM)                                               | **Fixed/pass** — all dynamic HTML escaped; stored waitlist `guests` sink fixed; CSP `script-src 'self'`; no inline handlers.                                                    |
| 12  | SQL/NoSQL/command injection                                              | **Pass** — parameterized Supabase queries, JSON store with fixed keys, no `exec`/`eval`/shell use.                                                                              |
| 13  | SSRF / unsafe outbound requests                                          | **Pass** — only fixed outbound host is Twilio; no user-controlled URLs or redirects.                                                                                            |
| 14  | Sensitive file exposure / path traversal                                 | **Pass** — static root is frontend only; `.env`, `.git`, `data/`, `src/`, maps, package files, Dockerfile denied.                                                               |
| 15  | File upload abuse                                                        | **N/A** — no upload endpoint.                                                                                                                                                   |
| 16  | CORS misconfiguration                                                    | **Fixed** — explicit allowlist, credentials only for allowed origins, wildcard fatal, same-host check. Verify owned domain.                                                     |
| 17  | Security headers / CSP / clickjacking                                    | **Pass** — CSP, HSTS when secure, frame deny, nosniff, referrer/permissions policies, COOP. Inline styles remain.                                                               |
| 18  | Business-logic abuse (booking spam, duplicates, cancellation, email/SMS) | **Mostly fixed** — per-contact throttles, duplicate suppression, honeypots, no initial SMS, cancellation limited to pending/confirmed and own bookings. No slot capacity model. |
| 19  | Supply chain / dependencies                                              | **Pass at audit time** — `npm audit --omit=dev` 0 vulnerabilities; re-run before each deploy and pin/upgrade.                                                                   |

Remaining free/operational work: enable Supabase email confirmation (account squatting is still possible even
though booking takeover is closed), move limits to Redis/Upstash or WAF, add Turnstile if forms are abused,
verify the real CORS domain and RLS dashboard settings, and change `COOKIE_SECURE=1`/`TRUST_PROXY=1` in the
real deployment environment.

## Limitations

- Manual review, not a full penetration test. No production/staging exploitation, no load testing, no mobile/native client review, no Supabase dashboard review (email-confirmation settings, actual RLS deployment, auth rate limits), and no supply-chain review beyond `npm audit`.
- The Supabase code path was reviewed statically; the PoCs ran against the file store. The authorization logic (`ownsBooking`) and the `email_confirm: true` signup behavior are shared, so H-1 applies to both.
- The earlier Strix scan was stopped by OpenRouter's free daily cap (50 requests) and produced 0 findings; it should not be treated as coverage. Free quota resets around 2026-12-12 05:30 IST if you want to resume it.
