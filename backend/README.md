# BLUSH Unisex Salon + Bento Brew Café — Website & Backend

Backend type: **monolithic REST API (Node.js + Express) serving the static site** — full write-up in `docs/ARCHITECTURE.md`,
endpoint list in `docs/API.md`.

## Start (3 commands)
    npm install
    cp .env.example .env     # set ADMIN_PASSWORD, SMTP_* for email, OWNER_EMAIL
    npm start                # site: http://localhost:3000   admin: /admin.html

First login: `admin` / your `ADMIN_PASSWORD`. If it is empty, a random password is generated on first start and printed once in the console. Change it any time from Admin → Password.
Run tests: `npm test` (28 checks, uses a temp database — never touches your real data).

## One admin, two areas
Log in once. Use the **SALON / CAFÉ** tabs — or pull the rope — to switch. Everything (bookings, messages, waitlist,
blackout dates, feedback, stats, catalog) is filtered to whichever area you're on.

## What you get
- **Bookings** with area, status, filters by status/date, and Today/Print buttons.
- **Blackout dates** — refused on the public form (with a waitlist offer) and enforced by the API too.
- **Waitlist**, with one-click "notify — spot open" emails.
- **Messages** from the Contact form, with an in-admin reply box that emails the customer.
- **Feedback** with star ratings and a "featured" flag for testimonials.
- **Stats** by day/week/month per area, with an estimated revenue figure.
- **Automatic reminder emails** the day before a confirmed booking.
- **Staff accounts & roles** — admins can add staff; staff can't delete records or manage accounts.
- **Password visibility toggle** everywhere a password is typed.
- **"Track my booking"** — public lookup by booking ID **plus** the email or phone used to book, so one contact cannot list someone else's visit history.
- Favicons; the "Hair" card opens its Menu & Pricing page (not a lightbox).

## Deploy
Set env vars from `.env.example`. `COOKIE_SECURE=1` and `TRUST_PROXY=1` behind HTTPS/a proxy. Set
`FEEDBACK_SECRET` (or keep `CRON_SECRET`) so signed feedback links survive restarts and multiple instances.
Put `DATA_DIR` on a persistent disk. Docker:
`docker build -t blush . && docker run -p 3000:3000 -v blushdata:/data --env-file .env blush`.

Before going live, confirm `CORS_ORIGIN` is exactly the domain you own (the startup log warns if it does not
match `PUBLIC_SITE_URL`). Do not set `CORS_ORIGIN=*`: the server refuses to start with a wildcard because
credentials are enabled.


## v2.5.0 — security hardening
- Guest bookings are owned by account **id only**. Signing up with a customer's email or phone no longer exposes
  their bookings, invoices or cancellation rights; unverified contact details are never used as authorisation.
- Public bookings can no longer set `amount`; the server prices them from the catalogue/guest count.
- Separate signup and login throttles, a per-account login lockout, and no limiter reset on signup.
- Lookup requires booking ID + contact; feedback links are HMAC-signed and limited to one response per booking.
- Email header/recipient sanitisation, per-recipient email throttling, per-number SMS caps, and no SMS on the
  initial public request.
- CORS wildcard is rejected at startup; Secure cookies/`__Host-` prefix on HTTPS; sensitive paths (`.env`, `.git`,
  source, data, maps) are never served.
- Admin/staff money and price edits are admin-only; the admin panel now writes an audit log to `data/audit.log`.
- Migrated Supabase users receive an invite/unique reset path instead of a shared temporary password.
- CSP no longer allows inline scripts (admin JS moved to `frontend/js/admin.js`).
- Customer signup auto-confirms the Supabase account because the admin `createUser` API does not send a
  confirmation email. Authorization never relies on email ownership. If you need verified emails, switch signup
  to Supabase `signUp()`/invite with **Confirm email** plus SMTP. Remaining operational work: add
  CAPTCHA/Turnstile or WAF rules on public forms, use Redis/Upstash counters on serverless, and configure
  SPF/DKIM/DMARC for the domain.

## What changed in v2.1.0
- **Fixed:** admin "Applies to: Both" blackout dates were saved but hidden in the lists (now shown in Salon and Café); overlapping blocks are refused.
- **Fixed:** the emailed feedback link pointed to a page that did not exist. `feedback.html` now exists and works.
- **Fixed:** dates, reminders and "today" used UTC; they now follow `TZ_NAME` (default Asia/Kolkata).
- **Security:** removed the built-in default admin password; CSP/HSTS/Permissions-Policy headers; safe client-IP handling in rate limiter;
  password change signs out other devices; expired sessions are purged; phone numbers validated; feedback/lookup no longer leak emails or full names;
  vulnerable dependencies upgraded (`npm audit`: 0); Docker image runs as non-root with a health check; `.dockerignore` keeps `.env` and `data/` out of images.
- **Copyright/legal:** footer notice, source headers, `LICENSE`, `privacy.html`, `terms.html`, `robots.txt`, `sitemap.xml`. See `docs/COPYRIGHT.md`, `docs/SECURITY.md`.

### v2.1.1
- Footer now shows clearly visible Feedback, Privacy Policy and Terms & Conditions links on every page.

## v2.2.0 — SEO
- Every page: canonical link, Open Graph + Twitter share tags, better meta descriptions; images below the fold lazy-load.
- Home + Contact pages: LocalBusiness structured data (HairSalon + CafeOrCoffeeShop) so Google can show address/phone.
- **After you buy the domain run once:** `npm run set-domain -- yourdomain.in` — it replaces `YOUR-DOMAIN.com` in all pages, sitemap and robots.txt. Then redeploy.

## v2.3.0 — mobile & tablet
- Tested every page at 360, 390, 768 and 1366 px wide: no sideways scrolling anywhere.
- Fixed: header logo and menu button touched the screen edges; menu button was too small to tap (now 44x44); tiny 9–10px text enlarged on phones; small links padded for easier tapping.

### v2.3.1
- Fixed: sitemap.xml was invalid XML (a comment contained `--`), so browsers and Google rejected it. Added a test so it cannot happen again.

## v2.4.0 — new salon menu
- Salon menu updated from `Blush_Salon_Menu-New2.pdf` (Botox 5,000; fHair Spa added at 1,500; fHair Express 2,500; fHair Smooth & Anti-Frizz 3,500; Gents Hair Cut 300; Balayage now only under Hair Colour).
- Café and salon menus are now versioned separately (`MENU_VERSION` / `SALON_MENU_VERSION` in `src/db/menuData.js`): publishing a new salon menu never touches café items or café edits made in the admin panel.
- To publish a future menu change: edit `src/db/menuData.js`, change the matching version string, restart.

### v2.4.1 — salon menu now identical to the printed PDF
- Salon menu list re-transcribed word-for-word (names, spelling, order) from `Blush_Salon_Menu-New2.pdf`.
- The 16 menu page photos (`public/images/menu-pages/salon-page-01..16.jpg`) shown on Salon and Service pages replaced with the new PDF pages.
- Fixed: on the salon service pages the item names in the price list were the same colour as the background, so only prices were visible.
- To publish a future menu: replace the 16 page images, update the list in `src/db/menuData.js` and change `SALON_MENU_VERSION`.
