# API reference (all JSON, base path `/api`)

## Public
| Method | Path | Body / Query | Notes |
|---|---|---|---|
| GET | /health | | liveness |
| GET | /menu?area=salon\|cafe | | available menu items for that area (default: cafe) |
| GET | /services | | salon services + prices |
| GET | /blackouts | | upcoming blocked dates |
| GET | /bookings/lookup | `?email=` or `?phone=` | "Track my booking" — no email/phone echoed back |
| POST | /bookings | `{area:"salon"|"cafe", name, phone, email?, service?, guests?, date, time?, message?}` | rejects past dates and blacked-out dates (409) |
| POST | /waitlist | `{area, name, phone, email?, date, time?, guests?, note?}` | |
| POST | /contact | `{area?, name, email, phone?, subject?, message}` | |
| POST | /feedback | `{area?, bookingId?, name, email, rating(1-5), comment?}` | |
| GET | /feedback/info | `?bookingId=` | prefill for the feedback page |
| POST | /public | legacy single endpoint used by the existing site forms (booking / newsletter) | |

## Auth
| POST | /login | `{user, pass}` (username or email) | sets `sid` cookie, 10 tries/15min/IP |
| POST | /logout | | |

## Admin/staff (cookie required, else 401). Most need `?area=salon|cafe`.
| GET | /me | | |
| POST | /admin/password | `{old, new}` | |
| GET | /admin/summary?area= | | counts for the badges |
| GET | /admin/stats?area=&range=day|week|month&anchor=YYYY-MM-DD | | revenue is an estimate, see `note` field |
| GET/POST | /admin/bookings | `?area=&status=&date=` | POST = staff creates a booking |
| PATCH /admin/bookings/:id | `{status,...}` | confirmed/cancelled emails the customer |
| POST /admin/bookings/:id/email | `{type: confirmed|cancelled|reminder|feedback-request}` | manual send |
| DELETE /admin/bookings/:id | | **admin only** |
| GET/PATCH/DELETE | /admin/waitlist(/:id) | | |
| POST /admin/waitlist/:id/notify | | emails "a spot opened up" |
| GET/POST/DELETE | /admin/blackouts(/:id) | `{date, reason?, area: salon|cafe|all}` | |
| GET/PATCH/DELETE | /admin/messages(/:id) | | |
| POST /admin/messages/:id/reply | `{reply}` | emails the customer |
| GET/PATCH/DELETE | /admin/feedback(/:id) | `{isFeatured}` | |
| GET/POST/PATCH/DELETE | /admin/services(/:id), /admin/menu(/:id) | | delete = **admin only** |
| GET/POST/DELETE | /admin/users(/:id) | **admin only**, creates staff/admin accounts |

Staff can do everything except delete records and manage accounts (admin-only, 403 otherwise).
