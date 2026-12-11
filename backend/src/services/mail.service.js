// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Emails (SMTP via nodemailer; falls back to data/outbox.log) + optional SMS/WhatsApp. Area-aware: salon vs café branding.
const fs = require('fs'), path = require('path');
const config = require('../config');
const sms = require('./sms.service');
const { mail: M, business: B } = config;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tx = null;
if (M.host) { try { tx = require('nodemailer').createTransport({ host: M.host, port: M.port, secure: M.secure || M.port === 465, auth: M.user ? { user: M.user, pass: M.pass } : undefined }); } catch (e) { console.error('nodemailer unavailable:', e.message); } }

const outbox = (kind, to, subject, text) => { try { fs.mkdirSync(config.dataDir, { recursive: true }); fs.appendFileSync(path.join(config.dataDir, 'outbox.log'), `\n[${new Date().toISOString()}] ${kind} -> ${to}\n${subject}\n${text}\n${'-'.repeat(50)}\n`); } catch { /* ignore */ } };
// Header values must never contain CR/LF: that is email header injection.
const cleanHeader = v => String(v ?? '').replace(/[\r\n]+/g, ' ').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 200);
// Per-recipient throttle. Public forms can otherwise be used to make the business
// send unlimited mail to one inbox. This is in-memory; add provider-side limits too.
const recentTo = new Map();
const THROTTLE_MS = 3600e3, RECIPIENT_MAX = 10, RECIPIENT_KEYS_MAX = 20000;
function allowRecipient(to) {
  const k = String(to || '').toLowerCase(), now = Date.now();
  const list = (recentTo.get(k) || []).filter(t => now - t < THROTTLE_MS);
  if (list.length >= RECIPIENT_MAX) { recentTo.set(k, list); return false; }
  if (!recentTo.has(k) && recentTo.size >= RECIPIENT_KEYS_MAX) recentTo.delete(recentTo.keys().next().value);
  list.push(now); recentTo.set(k, list); return true;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of recentTo) {
    const fresh = list.filter(t => now - t < THROTTLE_MS);
    fresh.length ? recentTo.set(k, fresh) : recentTo.delete(k);
  }
}, 10 * 60e3).unref();
const when = (d, t) => { if (!d) return 'a time our team will confirm'; try { return new Date(d + 'T' + (t || '00:00')).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', ...(t ? { hour: 'numeric', minute: '2-digit' } : {}) }); } catch { return `${d} ${t || ''}`; } };
const brand = area => (area === 'cafe' ? { name: 'Bento Brew Café', head: 'BENTO BREW CAFÉ', color: '#7A4A28' } : { name: 'BLUSH Unisex Salon', head: 'BLUSH UNISEX SALON', color: '#0D0D0D' });
// Prefer PUBLIC_SITE_URL: the Host header is client-controlled, so it is only a fallback and must look like a plain hostname.
const siteUrl = req => config.publicUrl || (req && /^[a-z0-9.-]+(:\d{1,5})?$/i.test(req.get('host') || '') ? `${req.protocol}://${req.get('host')}` : `http://localhost:${config.port}`);

async function email(to, subject, text, html) {
  const rcpt = cleanHeader(to), subj = cleanHeader(subject);
  if (!rcpt || !/^[^\s,;<>()"]+@[^\s,;<>()"]+\.[^\s,;<>()"]+$/.test(rcpt)) return { sent: false, reason: 'invalid recipient' };
  if (!allowRecipient(rcpt)) { outbox('EMAIL THROTTLED', rcpt, subj, 'Per-recipient hourly limit reached.'); return { sent: false, reason: 'throttled' }; }
  if (!tx) { outbox('EMAIL (SMTP not configured)', rcpt, subj, text); return { sent: false, logged: true }; }
  try { await tx.sendMail({ from: `"${cleanHeader(M.fromName)}" <${cleanHeader(M.from)}>`, to: rcpt, subject: subj, text, html }); return { sent: true }; }
  catch (e) { console.error('Email failed:', e.message); outbox('EMAIL FAILED', rcpt, subj, text); return { sent: false, error: e.message }; }
}
const wrap = (br, title, body) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e5ddd2;border-radius:12px;overflow:hidden"><div style="background:${br.color};color:#fff;padding:22px;text-align:center;font-size:20px;letter-spacing:2px">${br.head}</div><div style="padding:26px;color:#211C18;line-height:1.6"><h2 style="margin-top:0">${esc(title)}</h2>${body}<p style="color:#6b6259;font-size:13px;margin-top:26px">${esc(B.address)} · ${esc(B.phone)}</p></div></div>`;

/** Customer email for a booking/waitlist/message. type: received|confirmed|cancelled|reminder|feedback-request|waitlist-notified|contact-replied */
async function send(type, r, extra = {}) {
  const br = brand(r.area), cafe = r.area === 'cafe', w = when(r.date, r.time);
  const what = cafe ? `table for ${r.guests || 2}` : (r.service || 'appointment'), noun = cafe ? 'reservation' : 'appointment';
  let subject, line, button;
  switch (type) {
    case 'received': subject = `We received your ${cafe ? 'reservation' : 'booking'} request`; line = `thank you! We have received your request for a ${what} on ${w}. Our team will confirm shortly by phone or WhatsApp.`; break;
    case 'confirmed': subject = `Your ${noun} is confirmed ✔`; line = `good news — your ${what} on ${w} is confirmed. We look forward to seeing you!`; break;
    case 'cancelled': subject = `Your ${noun} was cancelled`; line = `your ${what} on ${w} has been cancelled. Call ${B.phone} to rebook.`; break;
    case 'reminder': subject = `Reminder: your ${noun} is tomorrow`; line = `a friendly reminder — your ${what} is tomorrow (${w}). See you soon!`; break;
    case 'feedback-request': subject = `How was your visit to ${br.name}?`; line = 'thank you for visiting us! We would love to hear how it went.'; button = ['Share feedback', extra.url]; break;
    case 'waitlist-notified': subject = 'A spot has opened up!'; line = `good news — a ${cafe ? 'table' : 'slot'} may be available for ${w}. Please call ${B.phone} soon to confirm it.`; break;
    case 'contact-replied': subject = `Re: ${r.subject || 'Your message'}`; line = `thanks for writing to ${br.name}.`; break;
    default: return { sent: false, reason: 'unknown type' };
  }
  const extraTxt = type === 'contact-replied' ? `\n\n${extra.reply}\n\n— Your original message:\n${r.message || ''}` : '';
  const text = `Hi ${r.name}, ${line}${extraTxt}${button ? `\n${button[1]}` : ''}\n\n${br.name}\n${B.address}\n${B.phone}`;
  const html = wrap(br, subject, `<p>Hi ${esc(r.name)}, ${esc(line)}</p>${type === 'contact-replied' ? `<p style="white-space:pre-wrap;background:#f7f2ea;padding:14px;border-radius:8px">${esc(extra.reply)}</p>` : ''}${button ? `<p><a href="${esc(button[1])}" style="background:${br.color};color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">${button[0]}</a></p>` : ''}`);
  const out = await email(r.email, subject, text, html);
  // Do not text on the initial public request: that turns the booking form into an
  // SMS/WhatsApp cannon. Only staff-confirmed lifecycle messages go out by SMS.
  if (['confirmed', 'cancelled', 'reminder'].includes(type)) sms(r.phone, `${br.name}: Hi ${r.name}, ${line}`);
  return out;
}
async function notifyOwner(kind, r) {
  if (!M.owner) return;
  const t = `${kind}\nArea: ${r.area === 'cafe' ? 'Café' : 'Salon'}\nName: ${r.name}\nPhone: ${r.phone || '-'}\nEmail: ${r.email || '-'}\n${r.service ? 'Service: ' + r.service + '\n' : ''}${r.guests ? 'Guests: ' + r.guests + '\n' : ''}${r.date ? 'When: ' + when(r.date, r.time) + '\n' : ''}${r.message || r.note ? 'Note: ' + (r.message || r.note) + '\n' : ''}\nManage it in the admin panel.`;
  await email(M.owner, `${kind}: ${r.name}`, t, `<pre style="font:14px Arial">${esc(t)}</pre>`);
}
module.exports = { send, notifyOwner, siteUrl, status: () => (tx ? 'Email: SMTP ON' : 'Email: SMTP not configured (messages go to data/outbox.log)') };
