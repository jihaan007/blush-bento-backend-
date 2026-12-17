# BLUSH Unisex Salon & Bento Brew Café

Full-stack website, booking/reservation API, customer portal with payment invoices, and dual-area admin dashboard for **BLUSH Unisex Salon & Makeup Studio** and **Bento Brew Café** (Navsari, Gujarat).

---

## Key Features

- **Public Website (`frontend/`)**:
  - Multi-page static site covering Salon services (`Hair`, `Hair Colour`, `Makeup`, `Bridal`, `Grooming`, `Skin & Beauty`), Café menu, galleries, contact enquiries, waitlist, newsletter, and customer feedback.
  - Live service prices and café/salon menus loaded from `/api/services` and `/api/menu`.
  - SEO metadata, Open Graph tags, LocalBusiness JSON-LD, `robots.txt`, and `sitemap.xml`.
- **Customer Portal (`frontend/account.html`)**:
  - Sign up and sign in (`POST /api/signup`, `POST /api/login`) backed by Supabase Auth (or local fallback).
  - Track salon appointments & café table reservations in real time (`Pending`, `Confirmed`, `Completed`, `Cancelled`).
  - View and print/save PDF **Payment Invoices** (`INV-...`) with amount, payment status (`Unpaid` / `Paid` / `Refunded`), and payment method (`Cash`, `UPI`, `Card`, `Online`).
  - Cancel upcoming `pending` or `confirmed` bookings.
- **Admin & Staff Panel (`frontend/admin.html`)**:
  - Unified **Salon ⇄ Café** rope-pull switcher filtering bookings, messages, waitlist, blackout dates, feedback, stats, and catalog items by area.
  - Booking status updates, invoice amount/payment updates, one-click confirmation/cancellation/reminder/feedback-request emails, blackout date blocking, waitlist notifications, and role-based access (`admin` vs `staff`).
- **Backend API (`backend/`)**:
  - Node.js + Express REST API deployable both as a standard Node server (`server.js`) and on **Vercel Serverless** (`api/index.js`).
  - **Supabase PostgreSQL + Supabase Auth** when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured, with an automatic local JSON file fallback (`data/db.json`) for offline local development and tests.
  - Automated email notifications via Nodemailer (logged to `data/outbox.log` if SMTP is not configured), next-day reminder scheduler / Vercel Cron endpoint (`/api/cron/reminders`), and optional Twilio SMS/WhatsApp.

---

## Project Structure

```text
.
├── .gitignore                        # Ignores node_modules, .env, data/, logs, .vercel, local-poc
├── DEPLOYMENT.md                     # Supabase + Vercel + GoDaddy domain deploy guide
├── README.md                         # Project overview, structure, and local setup
│
├── docs/                             # Security & SEO/GEO audit reports
│   ├── SECURITY_REVIEW.md            # Manual security audit & post-fix verification
│   └── SEO-GEO-AUDIT-REPORT-2026-12-16.md # SEO & GEO audit report and verification
│
├── frontend/                         # Static website (Vercel + GoDaddy domain)
│   ├── vercel.json                   # Vercel static hosting & security/cache headers
│   ├── index.html                    # Home page
│   ├── salon.html                    # BLUSH Salon overview
│   ├── cafe.html                     # Bento Brew Café + live menu
│   ├── services.html                 # Salon service categories (live "From ₹" prices)
│   ├── service-*.html                # Itemised salon menus (hair, colour, makeup, bridal, grooming, skin)
│   ├── gallery.html                  # Main gallery
│   ├── salon-gallery.html            # Salon gallery
│   ├── cafe-gallery.html             # Café gallery
│   ├── about.html                    # About page
│   ├── our-story.html                # Brand story
│   ├── contact.html                  # Contact, booking & waitlist forms
│   ├── feedback.html                 # Customer feedback form (?bookingId=...&token=...)
│   ├── account.html                  # Customer Sign In / Sign Up, tracking & invoices
│   ├── admin.html                    # Staff & Admin dashboard (Salon ⇄ Café)
│   ├── privacy.html / terms.html     # Legal pages
│   ├── robots.txt / sitemap.xml      # Search engine files
│   ├── llms.txt / llms-full.txt      # AI crawler & LLM directory files
│   ├── css/
│   │   └── style.css                 # Shared site stylesheet
│   ├── js/
│   │   ├── analytics.js              # CSP-safe Google Tag (GTM / GA4) bootstrap
│   │   ├── config.js                 # Runtime API_BASE configuration
│   │   ├── main.js                   # Site interactions, menus, booking/waitlist forms
│   │   ├── account.js                # Customer portal auth, tracking & invoice modal
│   │   └── feedback.js               # Feedback submission handler
│   └── images/                       # Logos, favicons, gallery photos, menu pages & video
│
└── backend/                          # Node.js + Express API (Supabase + Vercel Serverless)
    ├── server.js                     # Local Node HTTP server entry point
    ├── package.json                  # Dependencies & npm scripts
    ├── vercel.json                   # Vercel serverless routing & daily reminder cron
    ├── Dockerfile                    # Container build config
    ├── .env.example                  # Environment variable template
    ├── api/
    │   └── index.js                  # Vercel serverless handler wrapping src/app.js
    ├── supabase/
    │   └── schema.sql                # PostgreSQL tables, indexes & RLS policies
    ├── scripts/
    │   ├── set-domain.js             # Replaces YOUR-DOMAIN.com across frontend/
    │   ├── sync-static-seo.js        # Pre-renders menus, llms.txt, schema & favicons
    │   └── migrate-to-supabase.js    # Migrates local data/db.json into Supabase
    ├── docs/
    │   ├── API.md                    # Endpoint reference
    │   ├── ARCHITECTURE.md           # Layered architecture notes
    │   ├── SECURITY.md               # Security practices
    │   └── COPYRIGHT.md              # Copyright notice
    ├── tests/
    │   ├── api.test.js               # End-to-end API, auth, invoice & SEO tests
    │   └── menu-migration.test.js    # Versioned salon/café menu upgrade tests
    └── src/
        ├── app.js                    # Express app setup (API + static serving when frontend/ exists)
        ├── config/index.js           # Env loader & configuration
        ├── routes/index.js           # API route definitions, rate limits, auth/role gates
        ├── controllers/
        │   ├── public.controller.js  # Public menu, services, bookings, waitlist, contact, feedback
        │   ├── auth.controller.js    # Signup, login, logout, password change, staff CRUD
        │   ├── customer.controller.js# Customer bookings, invoice view, cancellation
        │   └── admin.controller.js   # Admin bookings, waitlist, blackouts, messages, catalog, stats
        ├── services/
        │   ├── booking.service.js    # Business logic, invoices, reminders & stats
        │   ├── mail.service.js       # Nodemailer SMTP emails + outbox.log fallback
        │   ├── sms.service.js        # Optional Twilio SMS / WhatsApp
        │   └── session.service.js    # Local session persistence (file mode)
        ├── middleware/
        │   ├── auth.js               # Bearer/cookie token verification (Supabase Auth or local)
        │   ├── security.js           # Security headers, CSP & CORS origin checks
        │   ├── rateLimit.js          # IP rate limiter
        │   └── errorHandler.js       # Async wrapper & JSON error handler
        ├── db/
        │   ├── index.js              # Async datastore facade (Supabase or local JSON)
        │   ├── supabaseClient.js     # @supabase/supabase-js client factory
        │   ├── supabaseStore.js      # PostgreSQL repository & seeding
        │   ├── fileStore.js          # Local JSON file repository (fallback/tests)
        │   └── menuData.js           # Versioned Café & Salon menus
        └── utils/
            ├── hash.js               # Scrypt password hashing & ID/token helpers
            ├── time.js               # Timezone-aware date/time helpers (Asia/Kolkata)
            └── validate.js           # Input validation & field whitelists
```

---

## How to Run Locally

### Prerequisites
- **Node.js `>= 18`** (includes `npm`)
- *(Optional)* A **Supabase** project if you want to run against Supabase locally instead of the built-in local JSON store.

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure environment variables
Copy `backend/.env.example` to `backend/.env` (if `backend/.env` does not already exist) and update values as needed:

```bash
cp .env.example .env
```

- **Local JSON mode (quickest start)**: Leave `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` blank in `backend/.env`. Data is stored locally in `backend/data/db.json`.
- **Supabase mode**:
  1. Run `backend/supabase/schema.sql` in your Supabase project's **SQL Editor**.
  2. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`.
  3. *(Optional)* Migrate existing local data with `npm run migrate-supabase`.

Make sure `frontend/js/config.js` has `API_BASE: ''` for local single-server development (default).

### 3. Start the server
```bash
cd backend
npm start
```
For auto-reload during development:
```bash
npm run dev
```

Once running (with `PORT=5001` in `backend/.env`, or `3000` by default):
- **Website**: http://localhost:5001
- **Customer Portal (Sign Up / Track / Invoices)**: http://localhost:5001/account.html
- **Admin & Staff Dashboard**: http://localhost:5001/admin.html
- **Health Check**: http://localhost:5001/api/health

### 4. Run the test suite
Tests run offline against an isolated temporary directory and never modify your real data or send real emails/SMS:
```bash
cd backend
npm test
```

---

## Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for step-by-step instructions to deploy the **Supabase** database/auth, **Vercel** backend & frontend, and **GoDaddy** custom domain DNS.
