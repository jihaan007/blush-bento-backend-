// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Business rules: bookings, blackout dates, waitlist, contact messages, feedback, lookup, reminders, stats.
const db = require('../db');
const mail = require('./mail.service');
const config = require('../config');
const { str, isEmail, isPhone, isDate, isTime, pick, AREAS } = require('../utils/validate');
const { uid } = require('../utils/hash');
const { feedbackToken, verifyFeedbackToken } = require('../utils/sign');
const { today, hourNow, addDays } = require('../utils/time');
const bg = p => Promise.resolve(p).catch(e => console.error('notify error:', e.message)); // never fail a request because of email
class HttpError extends Error { constructor(status, message, extra) { super(message); this.status = status; Object.assign(this, extra); } }

const blackoutFor = (area, date) => db.findBy('blackouts', b => b.date === date && (b.area === area || b.area === 'all'));
async function checkDate(area, date) {
  if (!date) return;
  if (!isDate(date)) throw new HttpError(400, 'Date must be a valid YYYY-MM-DD date.');
  if (date < today()) throw new HttpError(400, 'That date is in the past — please pick an upcoming date.');
  if (date > addDays(365)) throw new HttpError(400, 'Please pick a date within the next year.');
  const b = await blackoutFor(area, date);
  if (b) throw new HttpError(409, `We're closed on ${date}${b.reason ? ` (${b.reason})` : ''}. Please pick another date, or join our waitlist.`, { blackout: true });
}
function needContact(b) {
  if (!str(b.name) || !str(b.phone)) throw new HttpError(400, 'Name and phone are required.');
  if (!isPhone(str(b.phone, 30))) throw new HttpError(400, 'Please enter a valid phone number.');
  const e = str(b.email, 120); if (e && !isEmail(e)) throw new HttpError(400, 'Invalid email address.');
}

const makeInvoiceNumber = id => `INV-${today().slice(0, 4)}-${String(id).slice(0, 6).toUpperCase()}`;

// Keep one contact from flooding a form (and our email/SMS provider) even when
// the attacker rotates IPs. In-memory; also configure provider/WAF limits.
const recentByContact = new Map(), MAX_THROTTLE_KEYS = 20000;
function throttleContact(scope, contact, max = 3, windowMs = 3600e3) {
  const k = `${scope}:${String(contact || '').toLowerCase()}`;
  if (!contact) return;
  const now = Date.now(), list = (recentByContact.get(k) || []).filter(t => now - t < windowMs);
  if (list.length >= max) throw new HttpError(429, 'Too many requests for this contact. Please try again later.');
  if (!recentByContact.has(k) && recentByContact.size >= MAX_THROTTLE_KEYS) {
    recentByContact.delete(recentByContact.keys().next().value);
  }
  list.push(now); recentByContact.set(k, list);
}
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of recentByContact) {
    const fresh = list.filter(t => now - t < 3600e3);
    fresh.length ? recentByContact.set(k, fresh) : recentByContact.delete(k);
  }
}, 10 * 60e3).unref();

// Money is always a non-negative integer, capped so a bad input cannot create an absurd invoice.
const MAX_AMOUNT = 10_000_000;
const toAmount = v => { const n = Number(v); return Number.isFinite(n) ? Math.min(MAX_AMOUNT, Math.max(0, Math.floor(n))) : 0; };

/**
 * Price is calculated from the catalogue/guest count. `allowProvided` is for
 * staff-created bookings only; the public endpoint must never trust an amount
 * sent by the browser (otherwise anyone can create a ₹0 invoice).
 */
async function estimateAmount(area, b, allowProvided = false) {
  if (allowProvided && b.amount !== undefined && b.amount !== '') return toAmount(b.amount);
  if (area === 'cafe') return toAmount(Math.min(30, Math.max(1, Number(b.guests) || 2)) * config.avgSpend);
  const svcName = str(b.service).toLowerCase();
  if (!svcName) return 0;
  const svcs = await db.list('services');
  const svcMatch = svcs.find(s => s.name.toLowerCase() === svcName);
  if (svcMatch) return toAmount(svcMatch.price);
  const menu = await db.list('menu', m => m.area === 'salon');
  const menuMatch = menu.find(m => m.name.toLowerCase() === svcName);
  return menuMatch ? toAmount(menuMatch.price) : 0;
}

function buildInvoice(b) {
  const year = String(b.createdAt || '').slice(0, 4) || today().slice(0, 4);
  const invoiceNumber = b.invoiceNumber || `INV-${year}-${String(b.id).slice(0, 6).toUpperCase()}`;
  return {
    invoiceNumber,
    bookingId: b.id,
    issuedAt: b.createdAt || new Date().toISOString(),
    area: b.area,
    areaLabel: b.area === 'cafe' ? 'Bento Brew Café' : 'BLUSH Unisex Salon & Makeup Studio',
    customer: { name: b.name, email: b.email || '', phone: b.phone || '' },
    appointment: {
      service: b.area === 'cafe' ? `Table Reservation (${b.guests || 2} guests)` : (b.service || 'Salon Service'),
      date: b.date || '',
      time: b.time || '',
      status: b.status || 'pending',
    },
    amount: Number(b.amount) || 0,
    currency: 'INR',
    paymentStatus: b.paymentStatus || 'unpaid',
    paymentMethod: b.paymentMethod || '',
    paidAt: b.paidAt || null,
    business: {
      name: 'BLUSH Unisex Salon & Bento Brew Café',
      address: config.business.address,
      phone: config.business.phone,
    },
  };
}

const normPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : d; };
// Authorisation is by account id only. Email/phone on a guest booking are
// unverified contact details, never proof that the account owner made it.
const ownsBooking = (user, b) => Boolean(user && b.userId && String(b.userId) === String(user.id));

/** Public website booking. */
async function createPublic(area, b, userId = null) {
  if (!AREAS.includes(area)) throw new HttpError(400, 'Invalid area.');
  needContact(b); await checkDate(area, str(b.date, 10));
  const time = str(b.time, 5);
  if (time && !isTime(time)) throw new HttpError(400, 'Time must be a valid 24-hour time (HH:MM).');
  const date = str(b.date, 10), email = str(b.email, 120).toLowerCase(), phoneN = normPhone(b.phone);
  const guests = Math.min(30, Math.max(1, Number(b.guests) || 2)), service = str(b.service) || 'General Enquiry';
  throttleContact('booking', email || phoneN);
  // A double-click or repeated submission must not create two active requests
  // for the same contact, slot and service/party size.
  const duplicate = await db.findBy('bookings', x =>
    x.area === area && x.status !== 'cancelled' && x.date === date &&
    (time ? x.time === time : !x.time) &&
    ((email && String(x.email || '').toLowerCase() === email) || (phoneN && normPhone(x.phone) === phoneN)) &&
    (area === 'cafe' ? Number(x.guests) === guests : String(x.service || '').toLowerCase() === service.toLowerCase())
  );
  if (duplicate) throw new HttpError(409, 'You already have a request for this time. We will confirm it shortly — please call us if you need to change it.');
  const id = uid();
  const amount = await estimateAmount(area, b); // never reads b.amount on the public path
  const base = { id, userId: userId || null, area, name: str(b.name), phone: str(b.phone, 30), email, date, time, message: str(b.message, 800), status: 'pending', invoiceNumber: makeInvoiceNumber(id), amount, paymentStatus: 'unpaid', paymentMethod: '', paidAt: null, reminderSent: false, feedbackRequestSent: false, source: 'website' };
  const rec = await db.create('bookings', area === 'cafe' ? { ...base, guests, occasion: str(b.occasion) } : { ...base, service });
  bg(mail.send('received', rec)); bg(mail.notifyOwner('New ' + (area === 'cafe' ? 'café reservation' : 'salon booking'), rec));
  return rec;
}
/** Admin adds a booking by hand (no date restrictions — staff may book same day). */
async function createAdmin(body) {
  const f = pick('bookings', body); if (!AREAS.includes(f.area)) throw new HttpError(400, 'Choose salon or café.');
  needContact(f);
  if (f.time && !isTime(f.time)) throw new HttpError(400, 'Time must be a valid 24-hour time (HH:MM).');
  if (body.amount !== undefined && body.amount !== '' && !Number.isFinite(Number(body.amount))) throw new HttpError(400, 'Amount must be a number.');
  const id = uid();
  const amount = body.amount !== undefined && body.amount !== '' ? toAmount(body.amount) : await estimateAmount(f.area, f);
  const paymentStatus = f.paymentStatus || 'unpaid';
  const rec = await db.create('bookings', { id, status: 'pending', invoiceNumber: makeInvoiceNumber(id), amount, paymentStatus, paymentMethod: f.paymentMethod || '', paidAt: paymentStatus === 'paid' ? new Date().toISOString() : null, reminderSent: false, feedbackRequestSent: false, source: 'admin', ...f });
  if (rec.email) bg(mail.send('received', rec));
  return rec;
}
/** Admin edit: emails the customer when status flips to confirmed/cancelled. */
async function updateBooking(id, body) {
  const old = await db.find('bookings', id); if (!old) return null;
  const patch = pick('bookings', body);
  if (patch.time && !isTime(patch.time)) throw new HttpError(400, 'Time must be a valid 24-hour time (HH:MM).');
  if (body.amount !== undefined && body.amount !== '' && !Number.isFinite(Number(body.amount))) throw new HttpError(400, 'Amount must be a number.');
  if (patch.amount !== undefined) patch.amount = toAmount(body.amount);
  if (patch.paymentStatus === 'paid' && !old.paidAt) patch.paidAt = new Date().toISOString();
  if (patch.paymentStatus === 'unpaid') patch.paidAt = null;
  const before = old.status, rec = await db.update('bookings', id, patch);
  if (rec && rec.status !== before && ['confirmed', 'cancelled'].includes(rec.status)) bg(mail.send(rec.status, rec));
  return rec;
}
async function emailAction(id, type, req) {
  const r = await db.find('bookings', id); if (!r) throw new HttpError(404, 'Not found');
  const map = { confirmed: 'confirmed', cancelled: 'cancelled', reminder: 'reminder', 'feedback-request': 'feedback-request' };
  if (!map[type]) throw new HttpError(400, 'Invalid email type.');
  if (!r.email) throw new HttpError(400, 'This customer left no email address.');
  const out = await mail.send(type, r, { url: `${mail.siteUrl(req)}/feedback.html?bookingId=${encodeURIComponent(r.id)}&token=${feedbackToken(r.id)}` });
  if (type === 'reminder') await db.update('bookings', id, { reminderSent: true });
  if (type === 'feedback-request') await db.update('bookings', id, { feedbackRequestSent: true });
  return out;
}
/**
 * "Track my booking" — requires the booking id plus the email/phone used on it.
 * Looking up by email/phone alone would let anyone enumerate a customer's visit
 * history. The booking id is in the confirmation email, so this still works for
 * the legitimate customer without an account.
 */
async function lookup(bookingId, email, phone) {
  const id = str(bookingId, 30), e = str(email, 120).toLowerCase(), p = str(phone, 30);
  if (!id) throw new HttpError(400, 'Enter the booking ID from your confirmation email, plus the email or phone used to book.');
  if (!e && !p) throw new HttpError(400, 'Enter the email or phone number used to book.');
  if ((e && !isEmail(e)) || (!e && p.replace(/\D/g, '').length < 7)) throw new HttpError(400, 'Enter a valid email or phone number.');
  const b = await db.find('bookings', id);
  const match = b && ((e && String(b.email || '').toLowerCase() === e) || (p && normPhone(b.phone) === normPhone(p)));
  if (!match) throw new HttpError(404, 'Booking not found. Check the ID and contact details, or call us.');
  return [{
    id: b.id,
    area: b.area,
    name: String(b.name || '').split(' ')[0],
    service: b.service,
    guests: b.guests,
    date: b.date,
    time: b.time,
    status: b.status,
  }];
}
async function joinWaitlist(b) {
  const area = b.area; if (!AREAS.includes(area)) throw new HttpError(400, 'Invalid area.');
  needContact(b); if (!isDate(str(b.date, 10))) throw new HttpError(400, 'Pick a date.');
  if (b.time && !isTime(str(b.time, 5))) throw new HttpError(400, 'Time must be a valid 24-hour time (HH:MM).');
  throttleContact('waitlist', str(b.email, 120).toLowerCase() || normPhone(b.phone));
  const rec = await db.create('waitlist', { ...pick('waitlist', b), status: 'waiting' });
  bg(mail.notifyOwner('New waitlist entry', rec)); return rec;
}
async function notifyWaitlist(id) {
  const w = await db.find('waitlist', id); if (!w) throw new HttpError(404, 'Not found');
  const out = await mail.send('waitlist-notified', w); await db.update('waitlist', id, { status: 'notified' }); return out;
}
async function createMessage(b, area) {
  if (!AREAS.includes(area)) area = 'salon';
  if (!str(b.name) || !isEmail(str(b.email, 120)) || !str(b.message)) throw new HttpError(400, 'Name, a valid email and a message are required.');
  throttleContact('message', str(b.email, 120).toLowerCase());
  const rec = await db.create('messages', { area, name: str(b.name), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 30), subject: str(b.subject) || 'General Enquiry', message: str(b.message, 1500), status: 'new' });
  bg(mail.notifyOwner('New message', { ...rec, message: rec.message })); return rec;
}
async function replyMessage(id, reply) {
  const m = await db.find('messages', id); if (!m) throw new HttpError(404, 'Not found');
  if (!str(reply, 3000)) throw new HttpError(400, 'Write a reply first.');
  const out = await mail.send('contact-replied', m, { reply: str(reply, 3000) }); await db.update('messages', id, { status: 'replied', reply: str(reply, 3000) }); return out;
}
async function createFeedback(b) {
  const rating = Number(b.rating), bid = str(b.bookingId, 30), token = str(b.token, 80);
  if (bid && !verifyFeedbackToken(bid, token)) throw new HttpError(403, 'This feedback link is invalid or has expired.');
  const ref = bid ? await db.find('bookings', bid) : null;
  if (bid && !ref) throw new HttpError(404, 'Booking not found.');
  if (ref) {
    const already = await db.findBy('feedback', f => f.bookingId === ref.id);
    if (already) throw new HttpError(409, 'Feedback has already been submitted for this booking.');
  }
  const email = str(b.email, 120).toLowerCase() || (ref && ref.email) || '';
  if (!str(b.name) || !isEmail(email) || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Name, valid email and a rating of 1–5 are required.');
  throttleContact('feedback', email);
  return db.create('feedback', { area: ref ? ref.area : (AREAS.includes(b.area) ? b.area : 'salon'), bookingId: ref ? ref.id : null, name: str(b.name), email, rating, comment: str(b.comment, 1000), isFeatured: false });
}
async function subscribe(email) {
  const existing = await db.findBy('subs', s => s.email === email);
  if (!existing) await db.create('subs', { email });
}

// ---- reminders (confirmed bookings happening tomorrow) ----
async function sendTomorrowReminders() {
  const d = addDays(1);
  const due = await db.list('bookings', b => b.date === d && b.status === 'confirmed' && !b.reminderSent && b.email);
  for (const b of due) { await mail.send('reminder', b); await db.update('bookings', b.id, { reminderSent: true }); }
  if (due.length) console.log(`Sent ${due.length} reminder(s) for ${d}.`);
  return due.length;
}
function startReminderScheduler() {
  if (config.isServerless) return;
  const tick = async () => {
    try {
      const key = today();
      if (hourNow() >= config.reminderHour && (await db.meta('lastReminder')) !== key) {
        await db.meta('lastReminder', key);
        await sendTomorrowReminders();
      }
    } catch (e) { console.error('Reminder job failed:', e.message); }
  };
  setInterval(tick, 10 * 60e3).unref(); tick();
}

// ---- stats ----
async function stats(area, range, anchor) {
  const base = new Date((anchor && isDate(anchor) ? anchor : today()) + 'T00:00:00');
  let s, e;
  if (range === 'day') { s = new Date(base); e = new Date(base); e.setDate(e.getDate() + 1); }
  else if (range === 'month') { s = new Date(base.getFullYear(), base.getMonth(), 1); e = new Date(base.getFullYear(), base.getMonth() + 1, 1); }
  else { range = 'week'; s = new Date(base); s.setDate(base.getDate() - base.getDay()); e = new Date(s); e.setDate(s.getDate() + 7); }
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [a, z] = [ymd(s), ymd(e)];
  const [rows, svcs, fb] = await Promise.all([
    db.list('bookings', b => b.area === area && b.date >= a && b.date < z),
    db.list('services'),
    db.list('feedback', f => f.area === area),
  ]);
  const byStatus = { pending: 0, confirmed: 0, cancelled: 0, completed: 0 }, byDate = {}, prices = Object.fromEntries(svcs.map(x => [x.name, x.price]));
  let people = 0, revenue = 0;
  for (const r of rows) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    const billable = r.status === 'confirmed' || r.status === 'completed', g = area === 'cafe' ? Number(r.guests) || 0 : 1;
    people += g; if (billable) revenue += area === 'cafe' ? g * config.avgSpend : (prices[r.service] || 0);
    (byDate[r.date] ||= { date: r.date, bookings: 0, people: 0 }); byDate[r.date].bookings++; byDate[r.date].people += g;
  }
  const avg = fb.length ? +(fb.reduce((n, f) => n + f.rating, 0) / fb.length).toFixed(1) : null;
  return { area, range, start: a, end: z, total: rows.length, byStatus, people, estimatedRevenue: revenue, avgRating: avg, feedbackCount: fb.length, daily: Object.values(byDate).sort((x, y) => x.date.localeCompare(y.date)),
    note: area === 'cafe' ? `Estimate: guests of confirmed/completed bookings × ₹${config.avgSpend} (AVG_SPEND_PER_GUEST).` : 'Estimate: listed "from" price of the service for confirmed/completed bookings.' };
}
async function summary(area) {
  const [bookings, messages, waitlist] = await Promise.all([
    db.list('bookings', b => b.area === area),
    db.list('messages', m => m.area === area && m.status === 'new'),
    db.list('waitlist', w => w.area === area && w.status === 'waiting'),
  ]);
  const t = today();
  return {
    pending: bookings.filter(b => b.status === 'pending').length,
    today: bookings.filter(b => b.date === t && b.status !== 'cancelled').length,
    newMessages: messages.length,
    waiting: waitlist.length,
  };
}
async function customerBookings(user) {
  const list = await db.list('bookings', b => ownsBooking(user, b));
  return list
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(b => ({
      id: b.id,
      area: b.area,
      name: b.name,
      email: b.email,
      phone: b.phone,
      service: b.service || '',
      guests: b.guests || null,
      date: b.date || '',
      time: b.time || '',
      message: b.message || '',
      status: b.status || 'pending',
      createdAt: b.createdAt,
      invoice: buildInvoice(b),
    }));
}

async function customerInvoice(user, id) {
  const b = await db.find('bookings', id);
  if (!b || !ownsBooking(user, b)) throw new HttpError(404, 'Invoice not found.');
  return buildInvoice(b);
}

async function customerCancel(user, id) {
  const b = await db.find('bookings', id);
  if (!b || !ownsBooking(user, b)) throw new HttpError(404, 'Booking not found.');
  if (!['pending', 'confirmed'].includes(b.status)) {
    throw new HttpError(400, `Cannot cancel a booking that is already ${b.status}.`);
  }
  const rec = await db.update('bookings', id, { status: 'cancelled' });
  if (rec && rec.email) bg(mail.send('cancelled', rec));
  return rec;
}

module.exports = { HttpError, createPublic, createAdmin, updateBooking, emailAction, lookup, joinWaitlist, notifyWaitlist, createMessage, replyMessage, createFeedback, subscribe, sendTomorrowReminders, startReminderScheduler, stats, summary, blackoutFor, buildInvoice, customerBookings, customerInvoice, customerCancel };
