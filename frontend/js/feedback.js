// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Feedback page: prefill from the signed emailed link (?bookingId=…&token=…) and post to /api/feedback.
(() => {
  const apiUrl = p => ((window.BLUSH_CONFIG && window.BLUSH_CONFIG.API_BASE) || '').replace(/\/+$/, '') + p;
  const form = document.getElementById('feedback-form'); if (!form) return;
  const params = new URLSearchParams(location.search);
  const bookingId = params.get('bookingId') || '', token = params.get('token') || '';
  const err = document.getElementById('fb-error');
  const label = a => (a === 'cafe' ? 'Bento Brew Café' : a === 'salon' ? 'BLUSH Unisex Salon' : 'BLUSH');
  let area = '';
  if (bookingId && !token) {
    err.textContent = 'This feedback link is invalid or incomplete. Please use the link from your email.';
    form.querySelector('button[type=submit]').disabled = true;
  }
  if (bookingId && token) {
    fetch(apiUrl('/api/feedback/info?bookingId=' + encodeURIComponent(bookingId) + '&token=' + encodeURIComponent(token)))
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Invalid feedback link.'); return j; })
      .then(i => {
        if (!i || !i.area) return;
        area = i.area; document.getElementById('fb-area').textContent = label(i.area);
        if (i.name) form.elements.name.value = i.name;
        const email = form.elements.email; email.required = false; document.getElementById('fb-email-row').style.display = 'none'; // the booking already has one
      }).catch(x => { err.textContent = x.message; form.querySelector('button[type=submit]').disabled = true; });
  }
  form.addEventListener('submit', async e => {
    e.preventDefault(); err.textContent = '';
    const f = form.elements, btn = form.querySelector('button[type=submit]');
    if (!f.name.value.trim() || !f.rating.value || (f.email.required && !/^\S+@\S+\.\S+$/.test(f.email.value.trim()))) { err.textContent = 'Please enter your name, a valid email and a rating.'; return; }
    btn.disabled = true;
    try {
      const r = await fetch(apiUrl('/api/feedback'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.name.value, email: f.email.value, rating: Number(f.rating.value), comment: f.comment.value, website: f.website.value, bookingId, token, area }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Something went wrong.');
      form.style.display = 'none'; document.getElementById('fb-success').classList.add('show');
    } catch (x) { btn.disabled = false; err.textContent = x.message === 'Failed to fetch' ? 'Could not send. Please check your connection and try again.' : x.message; }
  });
})();
