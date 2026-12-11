# Backend architecture

**Type: a monolithic REST API (Node + Express) that also serves the static website — one process, one deploy.**
Layered so it can grow: routes → middleware → controllers → services → db (the only code touching storage).

    blush-bento/
    ├── server.js            entry point
    ├── public/               website + admin.html (rope-pull Salon⇄Café switch, show/hide password)
    ├── src/
    │   ├── config/           env settings
    │   ├── routes/           URL → controller map, rate limits, auth/role gates
    │   ├── controllers/      public / auth / admin request handlers
    │   ├── services/         booking rules, mail, sms, sessions
    │   ├── middleware/       security headers, auth, roles, rate limit, errors
    │   ├── db/                JSON-file repository (swap for SQLite/Postgres later)
    │   └── utils/             hashing, validation/whitelists
    ├── tests/api.test.js     `npm test` — 9 end-to-end tests
    ├── docs/                 this file + API.md
    └── data/                 db.json, sessions.json, outbox.log (git-ignored)

## What's new in this version (matched to the MAYBAC reference)
- **One system, two areas.** Every booking, message, waitlist entry and blackout date carries `area: "salon"|"cafe"`.
  The admin has one login and one set of tabs, filtered by area — not two separate systems.
- **Roles.** `admin` and `staff` accounts. Staff manage day-to-day records; only admins delete records or manage accounts.
- **Password visibility toggle** on login and on every password field in the admin (Change password, new staff).
- **Blackout dates** the public form and API refuse, with a waitlist to fall back to.
- **Waitlist** with a one-click "notify — spot open" email.
- **Contact messages** with in-admin reply (emailed to the customer).
- **Feedback** with star ratings and a "featured testimonial" flag.
- **Stats** per area, by day/week/month, with an estimated revenue figure (see `note` in the response for the formula).
- **Automatic next-day reminder emails** for confirmed bookings (checked every 10 minutes, sent once).
- **"Track my booking"** public lookup by booking ID plus the email or phone used to book.

## Key decisions
- JSON-file storage suits one shop; only `src/db/` touches the file, so swapping it later is a one-file change.
- Sessions are hashed, HttpOnly, SameSite=Strict, Secure over HTTPS, and persist to disk so a restart doesn't log you out.
- Field whitelists on every write (no mass-assignment); rate limits on login and public forms; a hidden honeypot field.
- Emails never block a request — sent in the background, and logged to `data/outbox.log` if SMTP isn't configured.
