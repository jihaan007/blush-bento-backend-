// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Customer portal: Sign In, Sign Up, track booked appointments/reservations, and view/print payment invoices.
(() => {
  const TOKEN_KEY = 'bb_customer_token';
  const USER_KEY = 'bb_customer_user';
  const apiUrl = p => ((window.BLUSH_CONFIG && window.BLUSH_CONFIG.API_BASE) || '').replace(/\/+$/, '') + p;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
  const setSession = (token, user) => {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token); else sessionStorage.removeItem(TOKEN_KEY);
      if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user)); else sessionStorage.removeItem(USER_KEY);
    } catch { /* ignore */ }
  };

  async function api(method, path, body) {
    const tk = getToken();
    const res = await fetch(apiUrl(path), {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.endsWith('/login') && !path.endsWith('/signup') && !path.endsWith('/me')) {
      setSession('', null);
      renderLoggedOut('Session expired — please sign in again.');
      throw new Error('auth');
    }
    if (!res.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  }

  const authView = document.getElementById('auth-view');
  const dashView = document.getElementById('dash-view');
  const authErr = document.getElementById('auth-error');
  const listEl = document.getElementById('bookings-list');
  const invoiceModal = document.getElementById('invoiceModal');
  const invoiceBody = document.getElementById('invoiceBody');
  let bookingsCache = [];
  let areaFilter = 'all';

  const fmtDate = (d, t) => {
    if (!d) return 'Date to be confirmed';
    try {
      return new Date(d + 'T' + (t || '00:00')).toLocaleString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
        ...(t ? { hour: 'numeric', minute: '2-digit' } : {}),
      });
    } catch { return d + (t ? ' ' + t : ''); }
  };
  const fmtMoney = n => (Number(n) > 0 ? '₹' + Number(n).toLocaleString('en-IN') : 'On consultation');

  // Auth tab switching
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.authTab;
      document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('login-form').style.display = mode === 'login' ? '' : 'none';
      document.getElementById('signup-form').style.display = mode === 'signup' ? '' : 'none';
      authErr.textContent = '';
    });
  });

  // Password show/hide toggles
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pw-toggle]');
    if (!b) return;
    const inp = b.parentElement.querySelector('input');
    if (!inp) return;
    inp.type = inp.type === 'password' ? 'text' : 'password';
    b.textContent = inp.type === 'password' ? 'SHOW' : 'HIDE';
  });

  function renderLoggedOut(msg = '') {
    dashView.style.display = 'none';
    authView.style.display = '';
    authErr.textContent = msg;
  }

  async function renderLoggedIn(user) {
    setSession(getToken(), user);
    authView.style.display = 'none';
    dashView.style.display = '';
    document.getElementById('cust-name').textContent = user.name || 'Guest';
    document.getElementById('cust-meta').textContent = [user.email, user.phone].filter(Boolean).join(' · ');
    await loadBookings();
  }

  async function loadBookings() {
    listEl.innerHTML = '<p class="empty-msg">Loading your appointments…</p>';
    try {
      bookingsCache = await api('GET', '/api/customer/bookings');
      drawBookings();
    } catch (err) {
      if (err.message !== 'auth') listEl.innerHTML = `<p class="empty-msg">${esc(err.message)}</p>`;
    }
  }

  function drawBookings() {
    const items = areaFilter === 'all' ? bookingsCache : bookingsCache.filter(b => b.area === areaFilter);
    if (!items.length) {
      listEl.innerHTML = `<div class="empty-card">
        <h3>No ${areaFilter === 'all' ? '' : areaFilter + ' '}appointments yet</h3>
        <p>Book while signed in and it will appear here automatically. Guest bookings are not attached to an account — call us with your booking ID and we can help.</p>
        <a href="services.html#book" class="btn btn-dark" style="margin-top:16px;">Book Now</a>
      </div>`;
      return;
    }
    listEl.innerHTML = items.map(b => {
      const inv = b.invoice || {};
      const title = b.area === 'cafe' ? `Café Table (${b.guests || 2} guests)` : (b.service || 'Salon Appointment');
      const canCancel = b.status === 'pending' || b.status === 'confirmed';
      return `<article class="acct-booking-card">
        <div class="acct-booking-top">
          <div>
            <span class="acct-area ${esc(b.area)}">${b.area === 'cafe' ? 'Bento Brew Café' : 'BLUSH Salon'}</span>
            <h3>${esc(title)}</h3>
            <p class="acct-when">${esc(fmtDate(b.date, b.time))}</p>
          </div>
          <div class="acct-badges">
            <span class="status-pill st-${esc(b.status)}">${esc(b.status)}</span>
            <span class="pay-pill pay-${esc(inv.paymentStatus || 'unpaid')}">Payment: ${esc(inv.paymentStatus || 'unpaid')}</span>
          </div>
        </div>
        ${b.message ? `<p class="acct-note">Note: ${esc(b.message)}</p>` : ''}
        <div class="acct-booking-foot">
          <div class="acct-inv-meta">
            <span>Invoice <strong>${esc(inv.invoiceNumber || '')}</strong></span>
            <span>Amount <strong>${esc(fmtMoney(inv.amount))}</strong></span>
          </div>
          <div class="acct-actions">
            <button type="button" class="btn btn-dark acct-sm" data-view-inv="${esc(b.id)}">View Invoice</button>
            ${canCancel ? `<button type="button" class="acct-cancel" data-cancel-id="${esc(b.id)}">Cancel</button>` : ''}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function openInvoice(inv) {
    const paidLine = inv.paidAt ? `Paid on ${new Date(inv.paidAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}` : '';
    invoiceBody.innerHTML = `
      <div class="inv-sheet">
        <div class="inv-head">
          <div>
            <div class="inv-brand">BLUSH</div>
            <p class="inv-sub">${esc(inv.business?.name || 'BLUSH Unisex Salon & Bento Brew Café')}</p>
            <p class="inv-addr">${esc(inv.business?.address || '')}</p>
            <p class="inv-addr">Phone: ${esc(inv.business?.phone || '')}</p>
          </div>
          <div class="inv-meta-right">
            <h2>INVOICE</h2>
            <p><strong>${esc(inv.invoiceNumber)}</strong></p>
            <p>Issued: ${esc(new Date(inv.issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</p>
            <span class="pay-pill pay-${esc(inv.paymentStatus)}">${esc(String(inv.paymentStatus || 'unpaid').toUpperCase())}</span>
          </div>
        </div>
        <div class="inv-billto">
          <div>
            <span class="inv-lbl">Billed To</span>
            <p><strong>${esc(inv.customer?.name || '')}</strong></p>
            ${inv.customer?.email ? `<p>${esc(inv.customer.email)}</p>` : ''}
            ${inv.customer?.phone ? `<p>${esc(inv.customer.phone)}</p>` : ''}
          </div>
          <div>
            <span class="inv-lbl">Appointment Details</span>
            <p><strong>${esc(inv.areaLabel)}</strong></p>
            <p>${esc(fmtDate(inv.appointment?.date, inv.appointment?.time))}</p>
            <p>Status: ${esc(inv.appointment?.status || '')}</p>
          </div>
        </div>
        <table class="inv-table">
          <thead><tr><th>Description</th><th>Qty</th><th style="text-align:right">Amount</th></tr></thead>
          <tbody>
            <tr>
              <td>${esc(inv.appointment?.service || '')}</td>
              <td>1</td>
              <td style="text-align:right">${esc(fmtMoney(inv.amount))}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2"><strong>Total (${esc(inv.currency || 'INR')})</strong></td>
              <td style="text-align:right"><strong>${esc(fmtMoney(inv.amount))}</strong></td>
            </tr>
          </tfoot>
        </table>
        <div class="inv-foot">
          <p>${inv.paymentMethod ? `Payment method: <strong>${esc(inv.paymentMethod)}</strong>` : 'Pay at the studio desk via Cash, UPI, or Card.'}${paidLine ? ' · ' + esc(paidLine) : ''}</p>
          <p class="inv-thanks">Thank you for choosing BLUSH Unisex Salon &amp; Bento Brew Café.</p>
        </div>
      </div>`;
    invoiceModal.classList.add('open');
  }

  // Filter buttons
  document.querySelectorAll('[data-area-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      areaFilter = btn.dataset.areaFilter;
      document.querySelectorAll('[data-area-filter]').forEach(b => b.classList.toggle('active', b === btn));
      drawBookings();
    });
  });

  // Booking list actions
  listEl.addEventListener('click', async e => {
    const invBtn = e.target.closest('[data-view-inv]');
    if (invBtn) {
      const id = invBtn.dataset.viewInv;
      try {
        const inv = await api('GET', '/api/customer/bookings/' + encodeURIComponent(id) + '/invoice');
        openInvoice(inv);
      } catch (err) {
        if (err.message !== 'auth') alert(err.message);
      }
      return;
    }
    const cancelBtn = e.target.closest('[data-cancel-id]');
    if (cancelBtn) {
      if (!confirm('Cancel this appointment?')) return;
      cancelBtn.disabled = true;
      try {
        await api('POST', '/api/customer/bookings/' + encodeURIComponent(cancelBtn.dataset.cancelId) + '/cancel');
        await loadBookings();
      } catch (err) {
        cancelBtn.disabled = false;
        if (err.message !== 'auth') alert(err.message);
      }
    }
  });

  // Invoice modal close / print
  document.getElementById('closeInvoiceBtn').addEventListener('click', () => invoiceModal.classList.remove('open'));
  invoiceModal.addEventListener('click', e => { if (e.target === invoiceModal) invoiceModal.classList.remove('open'); });
  document.getElementById('printInvoiceBtn').addEventListener('click', () => window.print());

  // Refresh & logout
  document.getElementById('refreshBookingsBtn').addEventListener('click', loadBookings);
  document.getElementById('custLogoutBtn').addEventListener('click', async () => {
    try { await api('POST', '/api/logout'); } catch { /* ignore */ }
    setSession('', null);
    renderLoggedOut('');
  });

  // Login form submit
  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    authErr.textContent = '';
    const f = e.target, btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const j = await api('POST', '/api/login', { user: f.user.value.trim(), pass: f.pass.value });
      f.pass.value = '';
      if (j.token) setSession(j.token, j.user);
      await renderLoggedIn(j.user);
    } catch (err) {
      authErr.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  // Signup form submit
  document.getElementById('signup-form').addEventListener('submit', async e => {
    e.preventDefault();
    authErr.textContent = '';
    const f = e.target, btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const j = await api('POST', '/api/signup', {
        name: f.name.value.trim(),
        email: f.email.value.trim(),
        phone: f.phone.value.trim(),
        password: f.password.value,
      });
      f.password.value = '';
      if (j.needsVerification || !j.token || !j.user) {
        authErr.textContent = j.message || 'Check your email to confirm your account, then sign in.';
        return;
      }
      setSession(j.token, j.user);
      await renderLoggedIn(j.user);
    } catch (err) {
      authErr.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  // Check existing session on load
  api('GET', '/api/me').then(j => {
    if (j && j.user) renderLoggedIn(j.user);
    else renderLoggedOut();
  }).catch(() => renderLoggedOut());
})();
