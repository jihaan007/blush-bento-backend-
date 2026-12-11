# Deployment Guide — Supabase + Vercel + GoDaddy Domain

## Folder Layout
- `frontend/` — Static HTML/CSS/JS site + `admin.html` (deploy to Vercel + connect GoDaddy domain)
- `backend/` — Express API + Supabase Auth + Supabase PostgreSQL + Vercel serverless (`api/index.js`)

---

## 1. Supabase Setup (Database + Authentication)
1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the contents of `backend/supabase/schema.sql`, and click **Run**.
3. Copy your project keys from **Project Settings → API**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only — never expose in `frontend/`)
4. (Optional) If migrating existing local `backend/data/db.json` records, put those keys into `backend/.env` and run:
   ```bash
   cd backend
   npm run migrate-supabase
   ```

---

## 2. Backend Deployment (Vercel Serverless)
1. Import the **`backend/`** folder as a Vercel project (Root Directory: `backend`).
2. Add Environment Variables in Vercel Project Settings:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_USER` (e.g. `admin`)
   - `ADMIN_PASSWORD` (strong password, 10+ characters)
   - `ADMIN_EMAIL` (optional, used for login & admin profile)
   - `PUBLIC_SITE_URL` (your GoDaddy domain, e.g. `https://yourdomain.com` — no trailing slash)
   - `CORS_ORIGIN` (comma-separated allowed frontend origins, e.g. `https://yourdomain.com,https://www.yourdomain.com`) — never `*`
   - `CRON_SECRET` (random secret for Vercel Cron `/api/cron/reminders`)
   - `FEEDBACK_SECRET` (32+ random characters; signs emailed feedback links. Falls back to `CRON_SECRET` if empty)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `OWNER_EMAIL` (for confirmation/reminder emails)
   - `TZ_NAME=Asia/Kolkata`
   - `COOKIE_SECURE=1` and `TRUST_PROXY=1` when the API is behind Vercel/HTTPS (the Docker image already sets both)
   - `ALLOW_LEGACY_EMAIL_AUTH=0` (only set `1` for a one-time migration if old profiles have no Supabase id)
3. Deploy — `backend/vercel.json` routes all API traffic to `backend/api/index.js` and schedules daily booking reminders at `/api/cron/reminders`.
   Use Redis/Upstash/Vercel KV (or WAF) for rate limits if you expect abuse: the built-in counters are per instance.
   Customer signup auto-confirms the Supabase account because the admin `createUser` API does not send a
   confirmation email; bookings are authorized by user id, not by email. If you need verified emails, switch
   signup to Supabase `signUp()`/invite with **Confirm email** and SMTP configured.

---

## 3. Frontend Deployment (Vercel + GoDaddy Domain)
1. Open `frontend/js/config.js` and set `API_BASE` to your deployed backend URL (with no trailing slash), e.g.:
   ```js
   window.BLUSH_CONFIG = Object.assign({
     API_BASE: 'https://your-backend-project.vercel.app',
   }, window.BLUSH_CONFIG || {});
   ```
2. Once you are ready to apply your GoDaddy domain to SEO canonical tags, `sitemap.xml`, and `robots.txt`, run:
   ```bash
   cd backend
   npm run set-domain -- yourdomain.com
   ```
3. Import the **`frontend/`** folder as a separate Vercel project (Root Directory: `frontend`, Framework Preset: `Other`).
4. In Vercel **Project Settings → Domains**, add `yourdomain.com` and `www.yourdomain.com`.
5. In **GoDaddy DNS Management** for your domain, add the DNS records Vercel displays:
   - `A` record for `@` → `76.76.21.21`
   - `CNAME` record for `www` → `cname.vercel-dns.com`
6. Make sure `CORS_ORIGIN` and `PUBLIC_SITE_URL` in the backend Vercel project include `https://yourdomain.com,https://www.yourdomain.com`.
