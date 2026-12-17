// Run: npm test  (temp data dir; never touches your real data)
const os = require('os'), fs = require('fs'), path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-'));
process.env.DATA_DRIVER = 'file';
process.env.COOKIE_SECURE = '0'; process.env.TRUST_PROXY = '0'; process.env.PUBLIC_SITE_URL = '';
process.env.FEEDBACK_SECRET = 'test-feedback-secret';
process.env.ADMIN_PASSWORD = 'test-pass-123'; process.env.ADMIN_USER = 'admin';
process.env.CORS_ORIGIN = 'https://blushbento.test';
// Tests must NEVER send real email/SMS or hit external Supabase, even if a real .env exists: empty values stop the .env loader from filling them in.
for (const k of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'OWNER_EMAIL', 'TWILIO_SID', 'TWILIO_TOKEN', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'CRON_SECRET']) process.env[k] = '';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');
let srv, B, cookie = '', staff = '';
const call = (m, p, body, c = cookie) => fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', Origin: B, ...(c ? { Cookie: c } : {}) }, body: body ? JSON.stringify(body) : undefined });
const J = async r => r.json();
const log = () => { try { return fs.readFileSync(path.join(process.env.DATA_DIR, 'outbox.log'), 'utf8'); } catch { return ''; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const future = n => require('../src/utils/time').addDays(n);
before(() => new Promise(r => { srv = app.listen(0, () => { B = 'http://localhost:' + srv.address().port; r(); }); }));
after(() => srv.close());

test('public data + anonymous admin blocked', async () => {
  assert.ok((await J(await call('GET', '/api/menu'))).length > 0);
  assert.equal((await call('GET', '/api/admin/bookings')).status, 401);
});
test('login (username) works, wrong password rejected', async () => {
  assert.equal((await call('POST', '/api/login', { user: 'admin', pass: 'nope' })).status, 401);
  const r = await call('POST', '/api/login', { user: 'admin', pass: 'test-pass-123' });
  assert.equal(r.status, 200); cookie = r.headers.get('set-cookie').split(';')[0];
});
test('salon booking + café reservation saved with area, customers emailed', async () => {
  assert.equal((await call('POST', '/api/bookings', { area: 'salon', name: 'A' })).status, 400);
  assert.equal((await call('POST', '/api/bookings', { area: 'salon', name: 'Riya', phone: '9999999999', email: 'riya@example.com', service: 'Hair', date: future(3), time: '11:00' })).status, 200);
  assert.equal((await call('POST', '/api/public', { name: 'Amit', phone: '8888888888', email: 'amit@example.com', service: 'Café Reservation', guests: 4, date: future(4), time: '19:00' })).status, 200);
  await wait(300);
  const all = await J(await call('GET', '/api/admin/bookings'));
  assert.equal(all.filter(b => b.area === 'salon').length, 1); assert.equal(all.filter(b => b.area === 'cafe').length, 1);
  assert.equal((await J(await call('GET', '/api/admin/bookings?area=cafe'))).length, 1);
  assert.match(log(), /riya@example.com/); assert.match(log(), /amit@example.com/);
});
test('past dates rejected; blackout blocks booking; waitlist works', async () => {
  assert.equal((await call('POST', '/api/bookings', { area: 'cafe', name: 'X', phone: '9000000001', date: '2020-01-01' })).status, 400);
  const d = future(10);
  assert.equal((await call('POST', '/api/admin/blackouts', { area: 'cafe', date: d, reason: 'Diwali' })).status, 200);
  const r = await call('POST', '/api/bookings', { area: 'cafe', name: 'X', phone: '9000000001', date: d, time: '19:00' });
  assert.equal(r.status, 409); assert.equal((await J(r)).blackout, true);
  assert.equal((await call('POST', '/api/bookings', { area: 'salon', name: 'X', phone: '9000000001', date: d })).status, 200); // café-only blackout
  assert.equal((await call('POST', '/api/waitlist', { area: 'cafe', name: 'Neha', phone: '9000000005', email: 'neha@example.com', date: d, time: '19:00', guests: 2 })).status, 200);
  const w = (await J(await call('GET', '/api/admin/waitlist?area=cafe')))[0];
  assert.equal((await call('POST', `/api/admin/waitlist/${w.id}/notify`, {})).status, 200);
  assert.equal((await J(await call('GET', '/api/admin/waitlist')))[0].status, 'notified');
});
test('status change emails customer; manual email actions; track lookup', async () => {
  const b = (await J(await call('GET', '/api/admin/bookings?area=salon'))).find(x => x.name === 'Riya');
  await call('PATCH', '/api/admin/bookings/' + b.id, { status: 'confirmed' }); await wait(300);
  assert.match(log(), /confirmed/);
  assert.equal((await call('POST', `/api/admin/bookings/${b.id}/email`, { type: 'feedback-request' })).status, 200);
  assert.equal((await call('POST', `/api/admin/bookings/${b.id}/email`, { type: 'bogus' })).status, 400);
  const t = await J(await call('GET', `/api/bookings/lookup?bookingId=${b.id}&email=riya@example.com`, null, ''));
  assert.equal(t.count, 1); assert.equal(t.bookings[0].status, 'confirmed'); assert.equal(t.bookings[0].email, undefined);
  assert.equal((await call('GET', '/api/bookings/lookup', null, '')).status, 400, 'booking id is required');
  assert.equal((await call('GET', `/api/bookings/lookup?bookingId=${b.id}&email=wrong@example.com`, null, '')).status, 404, 'wrong contact must not reveal the booking');
});
test('contact message + reply, feedback + featured, stats, summary', async () => {
  assert.equal((await call('POST', '/api/contact', { area: 'cafe', name: 'Sam', email: 'sam@example.com', subject: 'Hi', message: 'Do you do catering?' }, '')).status, 200);
  const m = (await J(await call('GET', '/api/admin/messages?area=cafe')))[0];
  assert.equal((await call('POST', `/api/admin/messages/${m.id}/reply`, { reply: 'Yes we do!' })).status, 200);
  assert.equal((await J(await call('GET', '/api/admin/messages')))[0].status, 'replied');
  assert.equal((await call('POST', '/api/feedback', { area: 'salon', name: 'Riya', email: 'riya@example.com', rating: 5, comment: 'Great' }, '')).status, 200);
  assert.equal((await call('POST', '/api/feedback', { name: 'Riya', email: 'r@x.com', rating: 9 }, '')).status, 400);
  const f = (await J(await call('GET', '/api/admin/feedback?area=salon')))[0];
  assert.equal((await J(await call('PATCH', '/api/admin/feedback/' + f.id, { isFeatured: true }))).isFeatured, true);
  const s = await J(await call('GET', `/api/admin/stats?area=cafe&range=month&anchor=${future(4)}`));
  assert.equal(s.area, 'cafe'); assert.ok(s.total >= 1); assert.equal((await J(await call('GET', '/api/admin/summary?area=salon'))).newMessages, 0);
});
test('staff role: can manage, cannot delete or manage users', async () => {
  assert.equal((await call('POST', '/api/admin/users', { name: 'Sita', username: 'sita', password: 'staffpass1', role: 'staff' })).status, 200);
  const r = await call('POST', '/api/login', { user: 'sita', pass: 'staffpass1' }, ''); staff = r.headers.get('set-cookie').split(';')[0];
  const b = (await J(await call('GET', '/api/admin/bookings', null, staff))).find(x => x.name === 'Riya');
  assert.equal((await call('PATCH', '/api/admin/bookings/' + b.id, { status: 'completed' }, staff)).status, 200);
  assert.equal((await call('DELETE', '/api/admin/bookings/' + b.id, null, staff)).status, 403);
  assert.equal((await call('GET', '/api/admin/users', null, staff)).status, 403);
  assert.equal((await call('DELETE', '/api/admin/bookings/' + b.id)).status, 200);
});
test('catalog CRUD + whitelist; last admin protected; private files hidden', async () => {
  const r = await J(await call('POST', '/api/admin/menu', { area: 'cafe', name: 'Latte', cat: 'Coffee', price: 210, evil: 1, id: 'x' }));
  assert.equal(r.evil, undefined); assert.notEqual(r.id, 'x');
  assert.equal((await call('PATCH', '/api/admin/menu/' + r.id, { price: 230 })).status, 200);
  assert.equal((await call('DELETE', '/api/admin/menu/' + r.id)).status, 200);
  const me = (await J(await call('GET', '/api/me'))).user;
  assert.equal((await call('DELETE', '/api/admin/users/' + me.id)).status, 400);
  assert.equal((await call('GET', '/data/db.json', null, '')).status, 404);
  assert.equal((await call('GET', '/src/app.js', null, '')).status, 404);
});
test('salon menu is wired: full item list, area-filtered, editable, published live', async () => {
  const cafeMenu = await J(await call('GET', '/api/menu'));
  const salonMenu = await J(await call('GET', '/api/menu?area=salon'));
  assert.ok(cafeMenu.length > 50, 'café menu should have many items');
  assert.ok(salonMenu.length > 50, 'salon menu should have many items');
  assert.ok(salonMenu.every(m => m.cat && ['hair','colour','makeup','bridal','grooming','skin'].includes(m.cat)));
  const adminSalon = await J(await call('GET', '/api/admin/menu?area=salon'));
  assert.ok(adminSalon.length >= salonMenu.length, 'admin list should include at least all public items');
  const item = adminSalon.find(m => m.cat === 'hair');
  await call('PATCH', '/api/admin/menu/' + item.id, { price: 999 });
  const after = await J(await call('GET', '/api/menu?area=salon'));
  assert.equal(after.find(x => x.id === item.id).price, 999);
  await call('PATCH', '/api/admin/menu/' + item.id, { on: false });
  const after2 = await J(await call('GET', '/api/menu?area=salon'));
  assert.equal(after2.some(x => x.id === item.id), false);
  const created = await J(await call('POST', '/api/admin/menu', { area: 'salon', cat: 'hair', sub: 'Test', name: 'Test Wash', price: 111 }));
  assert.equal(created.area, 'salon');
  assert.equal((await call('POST', '/api/admin/menu', { cat: 'hair', name: 'No area' })).status, 400);
});

test('logout kills the session', async () => { await call('POST', '/api/logout'); assert.equal((await call('GET', '/api/me')).status, 401); });

// ---- regression tests for the audit fixes ----
test('sign in again after the logout test', async () => {
  const r = await call('POST', '/api/login', { user: 'admin', pass: 'test-pass-123' });
  assert.equal(r.status, 200); cookie = r.headers.get('set-cookie').split(';')[0];
});
test('"Both" blackout shows in Salon AND Café lists, blocks both, and overlaps are refused', async () => {
  const d = future(40);
  assert.equal((await call('POST', '/api/admin/blackouts', { date: d, reason: 'Diwali', area: 'all' })).status, 200);
  for (const area of ['salon', 'cafe']) {
    const l = await J(await call('GET', '/api/admin/blackouts?area=' + area));
    assert.ok(l.some(b => b.date === d && b.area === 'all'), `${area} list should include the Both row`);
  }
  assert.equal((await call('POST', '/api/bookings', { area: 'cafe', name: 'X', phone: '9000000001', date: d })).status, 409);
  assert.equal((await call('POST', '/api/bookings', { area: 'salon', name: 'X', phone: '9000000001', date: d })).status, 409);
  assert.equal((await call('POST', '/api/admin/blackouts', { date: d, area: 'cafe' })).status, 409, 'Café-only on a Both date is a duplicate');
});
test('invalid phone numbers are rejected; lookup shows first name only', async () => {
  assert.equal((await call('POST', '/api/bookings', { area: 'salon', name: 'X', phone: 'abc', date: future(5) }, '')).status, 400);
  const sanaRes = await call('POST', '/api/bookings', { area: 'salon', name: 'Sana Khan', phone: '9111111111', email: 'sana@example.com', service: 'Hair', date: future(6) }, '');
  assert.equal(sanaRes.status, 200);
  const sanaBooking = await sanaRes.json();
  const t = await J(await call('GET', `/api/bookings/lookup?bookingId=${sanaBooking.id}&email=sana@example.com`, null, ''));
  assert.equal(t.bookings[0].name, 'Sana');
  assert.equal((await call('GET', '/api/bookings/lookup?phone=12', null, '')).status, 400);
});
test('security headers are set (CSP, nosniff, frame deny)', async () => {
  const r = await call('GET', '/api/health', null, '');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /script-src 'self' https:\/\/www\.googletagmanager\.com/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  assert.match(csp, /connect-src[^;]*https:\/\/www\.google-analytics\.com/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
});
test('feedback: signed link only, no email exposure, duplicate blocked, honeypot ignored', async () => {
  const { feedbackToken } = require('../src/utils/sign');
  const b = await J(await call('GET', '/api/admin/bookings?area=salon'));
  const sana = b.find(x => x.email === 'sana@example.com');
  const token = feedbackToken(sana.id);
  assert.equal((await call('GET', '/api/feedback/info?bookingId=' + sana.id, null, '')).status, 403, 'unsigned link rejected');
  assert.equal((await call('GET', '/api/feedback/info?bookingId=' + sana.id + '&token=wrong', null, '')).status, 403);
  const info = await J(await call('GET', `/api/feedback/info?bookingId=${sana.id}&token=${token}`, null, ''));
  assert.equal(info.email, undefined); assert.equal(info.name, 'Sana');
  assert.equal((await call('POST', '/api/feedback', { name: 'Sana', rating: 5, bookingId: sana.id }, '')).status, 403, 'submission also needs the signed token');
  assert.equal((await call('POST', '/api/feedback', { name: 'Sana', rating: 5, bookingId: sana.id, token }, '')).status, 200);
  assert.equal((await call('POST', '/api/feedback', { name: 'Sana', rating: 5, bookingId: sana.id, token }, '')).status, 409, 'one feedback per booking');
  assert.equal((await call('POST', '/api/feedback', { name: 'Bot', rating: 5, website: 'spam.example' }, '')).status, 200);
  const fb = await J(await call('GET', '/api/admin/feedback?area=salon'));
  assert.equal(fb.filter(f => f.name === 'Sana').length, 1); assert.equal(fb.filter(f => f.name === 'Bot').length, 0);
  assert.equal((await call('POST', '/api/feedback', { name: 'X', email: 'x@example.com', rating: 9 }, '')).status, 400);
});
test('changing password signs out other sessions', async () => {
  const other = (await call('POST', '/api/login', { user: 'admin', pass: 'test-pass-123' })).headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/api/me', null, other)).status, 200);
  const r = await call('POST', '/api/admin/password', { old: 'test-pass-123', new: 'test-pass-456' });
  assert.equal(r.status, 200); cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/api/me', null, other)).status, 401, 'old session must be revoked');
  assert.equal((await call('GET', '/api/me')).status, 200, 'current session stays signed in');
});
test('legal + feedback pages exist and footer carries the copyright notice', async () => {
  for (const p of ['/privacy.html', '/terms.html', '/feedback.html', '/index.html']) {
    const r = await call('GET', p, null, ''); assert.equal(r.status, 200, p);
    if (p !== '/feedback.html') { const h = await r.text(); assert.match(h, /All rights reserved/); assert.match(h, /href="feedback\.html"/); assert.match(h, /href="privacy\.html"/); assert.match(h, /href="terms\.html"/); }
  }
});

test('SEO: every public page has canonical + Open Graph tags, home page has valid LocalBusiness data, sitemap lists pages', async () => {
  const pages = ['index', 'salon', 'cafe', 'contact', 'services', 'service-hair', 'privacy'];
  for (const p of pages) {
    const h = await (await call('GET', `/${p}.html`, null, '')).text();
    assert.match(h, /<link rel="canonical" href="https:\/\/[^"]+"/, p); assert.match(h, /property="og:title"/, p); assert.match(h, /property="og:image"/, p);
  }
  const home = await (await call('GET', '/index.html', null, '')).text();
  const ld = JSON.parse(home.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.deepEqual(ld['@graph'].map(x => x['@type']), ['HairSalon', 'CafeOrCoffeeShop']);
  const sm = await (await call('GET', '/sitemap.xml', null, '')).text();
  assert.match(sm, /<loc>https:\/\/[^<]+\/<\/loc>/); assert.ok(!sm.includes('admin.html') && !sm.includes('feedback.html'));
  assert.match(await (await call('GET', '/robots.txt', null, '')).text(), /Sitemap:/);
});

test('sitemap.xml is well-formed XML (no "--" inside comments, every <loc> is an https URL, no duplicates)', async () => {
  const sm = await (await call('GET', '/sitemap.xml', null, '')).text();
  for (const c of sm.matchAll(/<!--([\s\S]*?)-->/g)) assert.ok(!c[1].includes('--'), 'double hyphen inside XML comment');
  assert.ok(sm.startsWith('<?xml') && sm.trim().endsWith('</urlset>'));
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(locs.length >= 10 && locs.every(u => /^https:\/\//.test(u)) && new Set(locs).size === locs.length);
});

test('CORS allows configured frontend origin and Bearer token works for /api/me', async () => {
  const pre = await fetch(B + '/api/bookings', { method: 'OPTIONS', headers: { Origin: 'https://blushbento.test' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://blushbento.test');
  const bad = await fetch(B + '/api/bookings', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(bad.status, 403);
  const loginRes = await call('POST', '/api/login', { user: 'admin', pass: 'test-pass-456' }, '');
  assert.equal(loginRes.status, 200);
  const { token } = await loginRes.json();
  assert.ok(token);
  const meRes = await fetch(B + '/api/me', { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(meRes.status, 200);
});

test('customer signup, login, booking tracking, payment invoice, and role isolation', async () => {
  assert.equal((await call('GET', '/account.html', null, '')).status, 200);
  const su = await call('POST', '/api/signup', { name: 'Neha Patel', email: 'neha@example.com', phone: '9876501234', password: 'customer-pass-1' }, '');
  assert.equal(su.status, 200);
  const suJson = await su.json();
  assert.equal(suJson.user.role, 'customer');
  assert.ok(suJson.token);
  assert.equal((await call('POST', '/api/signup', { name: 'Dup', email: 'neha@example.com', phone: '9876501234', password: 'customer-pass-1' }, '')).status, 409);

  // Customer cannot access admin APIs
  const admBlocked = await fetch(B + '/api/admin/bookings', { headers: { Authorization: 'Bearer ' + suJson.token } });
  assert.equal(admBlocked.status, 403);

  // Customer creates a salon booking using Bearer token
  const bkRes = await fetch(B + '/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + suJson.token },
    body: JSON.stringify({ area: 'salon', name: 'Neha Patel', phone: '9876501234', email: 'neha@example.com', service: 'Hair', date: future(5), time: '14:30' }),
  });
  assert.equal(bkRes.status, 200);
  const bkJson = await bkRes.json();
  assert.ok(bkJson.id && bkJson.invoiceNumber);

  // Customer tracks booking and sees auto-priced unpaid invoice
  const listRes = await fetch(B + '/api/customer/bookings', { headers: { Authorization: 'Bearer ' + suJson.token } });
  assert.equal(listRes.status, 200);
  const list = await listRes.json();
  assert.equal(list.length, 1);
  assert.equal(list[0].invoice.amount, 300);
  assert.equal(list[0].invoice.paymentStatus, 'unpaid');

  // Admin marks booking paid via UPI with updated amount
  const upd = await call('PATCH', `/api/admin/bookings/${bkJson.id}`, { status: 'confirmed', amount: 1250, paymentStatus: 'paid', paymentMethod: 'UPI' });
  assert.equal(upd.status, 200);

  // Customer views updated invoice
  const invRes = await fetch(B + `/api/customer/bookings/${bkJson.id}/invoice`, { headers: { Authorization: 'Bearer ' + suJson.token } });
  assert.equal(invRes.status, 200);
  const inv = await invRes.json();
  assert.equal(inv.amount, 1250);
  assert.equal(inv.paymentStatus, 'paid');
  assert.equal(inv.paymentMethod, 'UPI');
  assert.ok(inv.paidAt);

  // Another customer cannot view Neha's invoice
  const other = await (await call('POST', '/api/signup', { name: 'Other User', email: 'other@example.com', phone: '9111122222', password: 'customer-pass-2' }, '')).json();
  const stolen = await fetch(B + `/api/customer/bookings/${bkJson.id}/invoice`, { headers: { Authorization: 'Bearer ' + other.token } });
  assert.equal(stolen.status, 404);

  // Customer can cancel their own booking
  const cancelRes = await fetch(B + `/api/customer/bookings/${bkJson.id}/cancel`, { method: 'POST', headers: { Authorization: 'Bearer ' + suJson.token } });
  assert.equal(cancelRes.status, 200);
  assert.equal((await cancelRes.json()).status, 'cancelled');
});

test('guest bookings cannot be claimed by matching email or phone alone', async () => {
  const victimEmail = 'guest-victim@example.com', victimPhone = '9555555555';
  const made = await call('POST', '/api/bookings', {
    area: 'salon', name: 'Guest Victim', phone: victimPhone, email: victimEmail,
    service: 'Hair', date: future(8), time: '11:00',
  }, '');
  assert.equal(made.status, 200);
  const guest = await made.json();

  // Attacker signs up with the victim's unverified email AND phone.
  const su = await call('POST', '/api/signup', {
    name: 'Attacker', email: victimEmail, phone: victimPhone, password: 'attacker-pass-1',
  }, '');
  assert.equal(su.status, 200);
  const attacker = await su.json();
  const auth = { Authorization: 'Bearer ' + attacker.token };

  const list = await J(await fetch(B + '/api/customer/bookings', { headers: auth }));
  assert.equal(list.some(b => b.id === guest.id), false, 'guest booking must not attach to an unverified account');
  assert.equal((await fetch(B + `/api/customer/bookings/${guest.id}/invoice`, { headers: auth })).status, 404);
  assert.equal((await fetch(B + `/api/customer/bookings/${guest.id}/cancel`, { method: 'POST', headers: auth })).status, 404);
});

test('public booking ignores client-supplied amount and validates time', async () => {
  const r = await call('POST', '/api/bookings', {
    area: 'cafe', name: 'Amount Tamper', phone: '9333333333', email: 'tamper@example.com',
    date: future(7), time: '19:00', guests: 2, amount: 0,
  }, '');
  assert.equal(r.status, 200);
  const all = await J(await call('GET', '/api/admin/bookings?area=cafe'));
  const tampered = all.find(x => x.email === 'tamper@example.com');
  assert.ok(tampered, 'booking saved');
  assert.equal(tampered.amount, 1000, 'price comes from the server-side guest estimate, not the request');
  assert.equal((await call('POST', '/api/bookings', {
    area: 'cafe', name: 'Amount Tamper', phone: '9333333333', email: 'tamper@example.com',
    date: future(7), time: '19:00', guests: 2, amount: 0,
  }, '')).status, 409, 'double submission is refused');
  assert.equal((await call('POST', '/api/bookings', {
    area: 'cafe', name: 'Bad Time', phone: '9333333334', date: future(7), time: '99:99',
  }, '')).status, 400);
});

test('staff cannot change money fields or catalog prices', async () => {
  const all = await J(await call('GET', '/api/admin/bookings?area=salon'));
  const b = all.find(x => x.status === 'confirmed') || all[0];
  assert.equal((await call('PATCH', '/api/admin/bookings/' + b.id, { amount: 1 }, staff)).status, 403);
  assert.equal((await call('PATCH', '/api/admin/bookings/' + b.id, { paymentStatus: 'paid' }, staff)).status, 403);
  assert.equal((await call('PATCH', '/api/admin/bookings/' + b.id, { status: 'completed' }, staff)).status, 200);
  const menu = await J(await call('GET', '/api/admin/menu?area=cafe'));
  assert.equal((await call('PATCH', '/api/admin/menu/' + menu[0].id, { price: 1 }, staff)).status, 403);
});

test('login throttle is not reset by signup', async () => {
  const user = 'bruteforce-target';
  for (let i = 0; i < 9; i++) {
    assert.equal((await call('POST', '/api/login', { user, pass: 'wrong' }, '')).status, 401);
  }
  assert.equal((await call('POST', '/api/signup', {
    name: 'Reset Attempt', email: `reset-${Date.now()}@example.com`, phone: '9444444444', password: 'reset-pass-1',
  }, '')).status, 200);
  assert.equal((await call('POST', '/api/login', { user, pass: 'wrong' }, '')).status, 401);
  assert.equal((await call('POST', '/api/login', { user, pass: 'wrong' }, '')).status, 429);
});

test('dotfiles, source, data and package metadata are never served', async () => {
  for (const p of ['/.env', '/.git/config', '/package.json', '/package-lock.json', '/src/app.js', '/data/db.json', '/Dockerfile', '/server.js', '/backend/.env', '/backend/data/db.json', '/backend/src/app.js', '/node_modules/express/package.json']) {
    assert.equal((await call('GET', p, null, '')).status, 404, p);
  }
});

test('cookie-authenticated writes need a same-origin browser request (CSRF)', async () => {
  assert.ok(cookie, 'signed-in cookie from the earlier tests');
  // A cross-site form/script cannot omit Origin/Sec-Fetch-Site in a modern
  // browser; a bare cookie replay (e.g. from another origin) is refused.
  assert.equal((await fetch(B + '/api/logout', { method: 'POST', headers: { Cookie: cookie } })).status, 403);
  assert.equal((await fetch(B + '/api/logout', { method: 'POST', headers: { Cookie: cookie, Origin: B } })).status, 200);
});

test('GEO & SEO: llms.txt exists, static HTML menus are pre-rendered, service pages have favicons and JSON-LD', async () => {
  const llms = await call('GET', '/llms.txt', null, '');
  assert.equal(llms.status, 200);
  assert.match(await llms.text(), /# BLUSH Unisex Salon & Bento Brew Café/);
  assert.equal((await call('GET', '/llms-full.txt', null, '')).status, 200);

  const hair = await (await call('GET', '/service-hair.html', null, '')).text();
  assert.match(hair, /rel="icon"/);
  assert.match(hair, /Botox \(Starting Price\)/);
  assert.match(hair, /"@type":"Service"/);

  const cafe = await (await call('GET', '/cafe.html', null, '')).text();
  assert.match(cafe, /Espresso \(Hot\/Iced\)/);
  assert.match(cafe, /"@type":"Menu"/);

  const vcfg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../frontend/vercel.json'), 'utf8'));
  const bcfg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../vercel.json'), 'utf8'));
  for (const cfg of [vcfg, bcfg]) {
    assert.ok(cfg.redirects.some(r => r.permanent === true && r.destination === 'https://blushnbento.com/:path*' && r.has?.some(h => h.type === 'host' && h.value.includes('blushnbento'))));
  }

  for (const p of ['/account.html', '/admin.html', '/feedback.html']) {
    const r = await call('GET', p, null, '');
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow', p);
  }
  assert.equal((await call('GET', '/service-hair.html', null, '')).headers.get('x-robots-tag'), null);

  const wwwRedir = await new Promise((resolve, reject) => {
    const u = new URL(B);
    const req = require('http').request({
      hostname: u.hostname, port: u.port, path: '/service-hair.html?ref=test', method: 'GET',
      headers: { Host: 'www.blushnbento.com' },
    }, res => resolve({ status: res.statusCode, location: res.headers.location }));
    req.on('error', reject);
    req.end();
  });
  assert.equal(wwwRedir.status, 308);
  assert.equal(wwwRedir.location, 'https://blushnbento.com/service-hair.html?ref=test');

  const gaScript = await call('GET', '/js/analytics.js', null, '');
  assert.equal(gaScript.status, 200);
  assert.match(await gaScript.text(), /gtag\('js',\s*new Date\(\)\)/);
  for (const p of ['/index.html', '/service-hair.html', '/cafe.html']) {
    const html = await (await call('GET', p, null, '')).text();
    assert.match(html, /src="js\/analytics\.js"/, p);
    assert.match(html, /https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=GTM-PP384FF4/, p);
  }
  const admHtml = await (await call('GET', '/admin.html', null, '')).text();
  assert.doesNotMatch(admHtml, /GTM-PP384FF4/);
});
