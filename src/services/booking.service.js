// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Business rules: bookings, blackout dates, waitlist, contact messages, feedback, lookup, reminders, stats.
const db = require('../db');
const mail = require('./mail.service');
const config = require('../config');
const { str, isEmail, isPhone, isDate, pick, AREAS } = require('../utils/validate');
const { today, hourNow, addDays } = require('../utils/time');
const bg = p => Promise.resolve(p).catch(e => console.error('notify error:', e.message)); // never fail a request because of email
class HttpError extends Error { constructor(status, message, extra) { super(message); this.status = status; Object.assign(this, extra); } }

const blackoutFor = (area, date) => db.findBy('blackouts', b => b.date === date && (b.area === area || b.area === 'all'));
function checkDate(area, date) {
  if (!date) return;
  if (!isDate(date)) throw new HttpError(400, 'Date must be a valid YYYY-MM-DD date.');
  if (date < today()) throw new HttpError(400, 'That date is in the past — please pick an upcoming date.');
  if (date > addDays(365)) throw new HttpError(400, 'Please pick a date within the next year.');
  const b = blackoutFor(area, date);
  if (b) throw new HttpError(409, `We're closed on ${date}${b.reason ? ` (${b.reason})` : ''}. Please pick another date, or join our waitlist.`, { blackout: true });
}
function needContact(b) {
  if (!str(b.name) || !str(b.phone)) throw new HttpError(400, 'Name and phone are required.');
  if (!isPhone(str(b.phone, 30))) throw new HttpError(400, 'Please enter a valid phone number.');
  const e = str(b.email, 120); if (e && !isEmail(e)) throw new HttpError(400, 'Invalid email address.');
}

/** Public website booking. */
function createPublic(area, b) {
  if (!AREAS.includes(area)) throw new HttpError(400, 'Invalid area.');
  needContact(b); checkDate(area, str(b.date, 10));
  const base = { area, name: str(b.name), phone: str(b.phone, 30), email: str(b.email, 120).toLowerCase(), date: str(b.date, 10), time: str(b.time, 5), message: str(b.message, 800), status: 'pending', reminderSent: false, feedbackRequestSent: false, source: 'website' };
  const rec = db.create('bookings', area === 'cafe' ? { ...base, guests: Math.min(30, Math.max(1, Number(b.guests) || 2)), occasion: str(b.occasion) } : { ...base, service: str(b.service) || 'General Enquiry' });
  bg(mail.send('received', rec)); bg(mail.notifyOwner('New ' + (area === 'cafe' ? 'café reservation' : 'salon booking'), rec));
  return rec;
}
/** Admin adds a booking by hand (no date restrictions — staff may book same day). */
function createAdmin(body) {
  const f = pick('bookings', body); if (!AREAS.includes(f.area)) throw new HttpError(400, 'Choose salon or café.');
  needContact(f);
  const rec = db.create('bookings', { status: 'pending', reminderSent: false, feedbackRequestSent: false, source: 'admin', ...f });
  if (rec.email) bg(mail.send('received', rec));
  return rec;
}
/** Admin edit: emails the customer when status flips to confirmed/cancelled. */
function updateBooking(id, body) {
  const old = db.find('bookings', id); if (!old) return null;
  const before = old.status, rec = db.update('bookings', id, pick('bookings', body));
  if (rec.status !== before && ['confirmed', 'cancelled'].includes(rec.status)) bg(mail.send(rec.status, rec));
  return rec;
}
async function emailAction(id, type, req) {
  const r = db.find('bookings', id); if (!r) throw new HttpError(404, 'Not found');
  const map = { confirmed: 'confirmed', cancelled: 'cancelled', reminder: 'reminder', 'feedback-request': 'feedback-request' };
  if (!map[type]) throw new HttpError(400, 'Invalid email type.');
  if (!r.email) throw new HttpError(400, 'This customer left no email address.');
  const out = await mail.send(type, r, { url: `${mail.siteUrl(req)}/feedback.html?bookingId=${r.id}` });
  if (type === 'reminder') db.update('bookings', id, { reminderSent: true });
  if (type === 'feedback-request') db.update('bookings', id, { feedbackRequestSent: true });
  return out;
}
/** "Track my booking" — public lookup by email or phone. Returns only non-sensitive fields. */
function lookup(email, phone) {
  const e = str(email, 120).toLowerCase(), p = str(phone, 30);
  if (!e && !p) throw new HttpError(400, 'Enter your email or phone number.');
  if ((e && !isEmail(e)) || (!e && p.replace(/\D/g, '').length < 7)) throw new HttpError(400, 'Enter a valid email or phone number.');
  return db.list('bookings', b => (e && b.email === e) || (p && b.phone === p)).slice(-20).reverse()
    .map(b => ({ area: b.area, name: String(b.name || '').split(' ')[0], service: b.service, guests: b.guests, date: b.date, time: b.time, status: b.status }));
}
function joinWaitlist(b) {
  const area = b.area; if (!AREAS.includes(area)) throw new HttpError(400, 'Invalid area.');
  needContact(b); if (!isDate(str(b.date, 10))) throw new HttpError(400, 'Pick a date.');
  const rec = db.create('waitlist', { ...pick('waitlist', b), status: 'waiting' });
  bg(mail.notifyOwner('New waitlist entry', rec)); return rec;
}
async function notifyWaitlist(id) {
  const w = db.find('waitlist', id); if (!w) throw new HttpError(404, 'Not found');
  const out = await mail.send('waitlist-notified', w); db.update('waitlist', id, { status: 'notified' }); return out;
}
function createMessage(b, area) {
  if (!AREAS.includes(area)) area = 'salon';
  if (!str(b.name) || !isEmail(str(b.email, 120)) || !str(b.message)) throw new HttpError(400, 'Name, a valid email and a message are required.');
  const rec = db.create('messages', { area, name: str(b.name), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 30), subject: str(b.subject) || 'General Enquiry', message: str(b.message, 1500), status: 'new' });
  bg(mail.notifyOwner('New message', { ...rec, message: rec.message })); return rec;
}
async function replyMessage(id, reply) {
  const m = db.find('messages', id); if (!m) throw new HttpError(404, 'Not found');
  if (!str(reply, 3000)) throw new HttpError(400, 'Write a reply first.');
  const out = await mail.send('contact-replied', m, { reply: str(reply, 3000) }); db.update('messages', id, { status: 'replied', reply: str(reply, 3000) }); return out;
}
function createFeedback(b) {
  const rating = Number(b.rating), ref = b.bookingId && db.find('bookings', str(b.bookingId, 30));
  const email = str(b.email, 120).toLowerCase() || (ref && ref.email) || '';
  if (!str(b.name) || !isEmail(email) || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Name, valid email and a rating of 1–5 are required.');
  return db.create('feedback', { area: ref ? ref.area : (AREAS.includes(b.area) ? b.area : 'salon'), bookingId: ref ? ref.id : null, name: str(b.name), email, rating, comment: str(b.comment, 1000), isFeatured: false });
}
function subscribe(email) { if (!db.list('subs').some(s => s.email === email)) db.create('subs', { email }); }

// ---- reminders (confirmed bookings happening tomorrow) ----
async function sendTomorrowReminders() {
  const d = addDays(1);
  const due = db.list('bookings', b => b.date === d && b.status === 'confirmed' && !b.reminderSent && b.email);
  for (const b of due) { await mail.send('reminder', b); db.update('bookings', b.id, { reminderSent: true }); }
  if (due.length) console.log(`Sent ${due.length} reminder(s) for ${d}.`);
  return due.length;
}
function startReminderScheduler() {
  const tick = () => { const key = today(); if (hourNow() >= config.reminderHour && db.meta('lastReminder') !== key) { db.meta('lastReminder', key); sendTomorrowReminders().catch(e => console.error('Reminder job failed:', e.message)); } };
  setInterval(tick, 10 * 60e3).unref(); tick();
}

// ---- stats ----
function stats(area, range, anchor) {
  const base = new Date((anchor && isDate(anchor) ? anchor : today()) + 'T00:00:00');
  let s, e;
  if (range === 'day') { s = new Date(base); e = new Date(base); e.setDate(e.getDate() + 1); }
  else if (range === 'month') { s = new Date(base.getFullYear(), base.getMonth(), 1); e = new Date(base.getFullYear(), base.getMonth() + 1, 1); }
  else { range = 'week'; s = new Date(base); s.setDate(base.getDate() - base.getDay()); e = new Date(s); e.setDate(s.getDate() + 7); }
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [a, z] = [ymd(s), ymd(e)];
  const rows = db.list('bookings', b => b.area === area && b.date >= a && b.date < z);
  const byStatus = { pending: 0, confirmed: 0, cancelled: 0, completed: 0 }, byDate = {}, prices = Object.fromEntries(db.list('services').map(x => [x.name, x.price]));
  let people = 0, revenue = 0;
  for (const r of rows) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    const billable = r.status === 'confirmed' || r.status === 'completed', g = area === 'cafe' ? Number(r.guests) || 0 : 1;
    people += g; if (billable) revenue += area === 'cafe' ? g * config.avgSpend : (prices[r.service] || 0);
    (byDate[r.date] ||= { date: r.date, bookings: 0, people: 0 }); byDate[r.date].bookings++; byDate[r.date].people += g;
  }
  const fb = db.list('feedback', f => f.area === area), avg = fb.length ? +(fb.reduce((n, f) => n + f.rating, 0) / fb.length).toFixed(1) : null;
  return { area, range, start: a, end: z, total: rows.length, byStatus, people, estimatedRevenue: revenue, avgRating: avg, feedbackCount: fb.length, daily: Object.values(byDate).sort((x, y) => x.date.localeCompare(y.date)),
    note: area === 'cafe' ? `Estimate: guests of confirmed/completed bookings × ₹${config.avgSpend} (AVG_SPEND_PER_GUEST).` : 'Estimate: listed "from" price of the service for confirmed/completed bookings.' };
}
function summary(area) {
  return { pending: db.list('bookings', b => b.area === area && b.status === 'pending').length, today: db.list('bookings', b => b.area === area && b.date === today() && b.status !== 'cancelled').length,
    newMessages: db.list('messages', m => m.area === area && m.status === 'new').length, waiting: db.list('waitlist', w => w.area === area && w.status === 'waiting').length };
}
module.exports = { HttpError, createPublic, createAdmin, updateBooking, emailAction, lookup, joinWaitlist, notifyWaitlist, createMessage, replyMessage, createFeedback, subscribe, sendTomorrowReminders, startReminderScheduler, stats, summary, blackoutFor };
