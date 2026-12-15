// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// ============================================================
// BLUSH — shared interactions
// ============================================================
const apiUrl = p => ((window.BLUSH_CONFIG && window.BLUSH_CONFIG.API_BASE) || '').replace(/\/+$/, '') + p;

// Site loader — quick logo reveal (keeps initial LCP responsive)
(function(){
  const loader = document.querySelector('.site-loader');
  if (!loader) return;
  const delay = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250;
  setTimeout(() => {
    loader.classList.add('loaded');
    setTimeout(() => loader.remove(), 120);
  }, delay);
})();

// Header scroll state
const header = document.querySelector('.site-header');
if (header) {
  const onScroll = () => {
    if (window.scrollY > 60) header.classList.add('solid');
    else header.classList.remove('solid');
  };
  window.addEventListener('scroll', onScroll);
  onScroll();
}

// Mobile nav
const burger = document.querySelector('.burger');
const mobileNav = document.querySelector('.mobile-nav');
if (burger && mobileNav) {
  const toggle = () => mobileNav.classList.toggle('open');
  burger.addEventListener('click', toggle);
  mobileNav.querySelectorAll('a, .close-x').forEach(el => el.addEventListener('click', toggle));
}

// Scroll reveal
const revealEls = document.querySelectorAll('[data-reveal], [data-reveal-img]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(el => io.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('in-view'));
}

// Floating contact button
const floatContact = document.querySelector('.float-contact');
const fcToggle = document.querySelector('.fc-toggle');
if (floatContact && fcToggle) {
  fcToggle.addEventListener('click', () => floatContact.classList.toggle('open'));
  document.addEventListener('click', (e) => {
    if (!floatContact.contains(e.target)) floatContact.classList.remove('open');
  });
}

// Booking modal
const bookTriggers = document.querySelectorAll('[data-open-book]');
const bookModal = document.querySelector('#bookModal');
if (bookModal) {
  bookTriggers.forEach(t => t.addEventListener('click', (e) => {
    e.preventDefault();
    bookModal.classList.add('open');
  }));
  bookModal.querySelectorAll('[data-close-modal]').forEach(el =>
    el.addEventListener('click', () => bookModal.classList.remove('open'))
  );
  bookModal.addEventListener('click', (e) => { if (e.target === bookModal) bookModal.classList.remove('open'); });
}

// Generic accordion
document.querySelectorAll('.accordion-item').forEach(item => {
  const head = item.querySelector('.accordion-head');
  const body = item.querySelector('.accordion-body');
  head.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');
    item.parentElement.querySelectorAll('.accordion-item.open').forEach(other => {
      if (other !== item) { other.classList.remove('open'); other.querySelector('.accordion-body').style.maxHeight = null; }
    });
    item.classList.toggle('open');
    body.style.maxHeight = isOpen ? null : body.scrollHeight + 'px';
  });
});

// Salon "From ₹..." prices on the Services page — loaded live so admin price edits show up here.
if (document.querySelector('[data-price]')) {
  fetch(apiUrl('/api/services')).then(r => r.json()).then(list => {
    const byName = Object.fromEntries(list.map(s => [s.name, s.price]));
    document.querySelectorAll('[data-price]').forEach(el => {
      const p = byName[el.dataset.price];
      el.textContent = p != null ? `From ₹${p.toLocaleString('en-IN')}` : el.textContent;
    });
  }).catch(() => {});
}

// Salon service detail pages (Hair, Hair Colour, Makeup, Bridal, Grooming, Skin & Beauty) — full itemised
// pricing loaded live from the admin panel, grouped under the same subheadings shown there.
const salonMenuEl = document.getElementById('salonMenu');
if (salonMenuEl) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cat = salonMenuEl.dataset.salonCat;
  fetch(apiUrl('/api/menu?area=salon')).then(r => r.json()).then(items => {
    if (!Array.isArray(items) || !items.length) return;
    const inCat = items.filter(m => m.cat === cat);
    if (!inCat.length) {
      if (!salonMenuEl.querySelector('.menu-item')) salonMenuEl.innerHTML = '<p class="empty" style="padding:30px 0;text-align:center;color:var(--soft, #9a9186)">Pricing coming soon — please call us for today\'s rates.</p>';
      return;
    }
    const subs = [...new Set(inCat.map(m => m.sub || ''))];
    salonMenuEl.innerHTML = subs.map(sub => `${sub ? `<div class="menu-subhead">${esc(sub)}</div>` : ''}<div class="menu-list">${inCat.filter(m => (m.sub || '') === sub).map(m => `<div class="menu-item"><div><h4>${esc(m.name)}</h4>${m.description ? `<p>${esc(m.description)}</p>` : ''}</div><div class="price">${m.price ? '₹' + m.price.toLocaleString('en-IN') : 'On consultation'}</div></div>`).join('')}</div>`).join('');
  }).catch(() => {
    if (!salonMenuEl.querySelector('.menu-item')) salonMenuEl.innerHTML = '<p class="empty" style="padding:30px 0;text-align:center;color:var(--soft, #9a9186)">Could not load pricing right now — please call us.</p>';
  });
}

// Café menu — loaded live from the admin panel's data, so edits there show up here.
// Styled after the printed BENTO BREW menu: serif section titles, bold caps item names, dotted-free hairlines, "230/-" prices.
const menuTabsEl = document.getElementById('menuTabs'), menuPanelsEl = document.getElementById('menuPanels');
if (menuTabsEl && menuPanelsEl) {
  const CAT_LABEL = { mocktails: 'Mocktails & Tea', coffee: 'Coffee & Shakes', food: 'Food', bowls: 'Pasta & Bowls', pizza: 'Pizza', hummus: 'Hummus' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DECO = '<div class="bb-deco" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div>';
  const wireMenuTabs = () => {
    const tabs = menuTabsEl.querySelectorAll('button');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active')); tab.classList.add('active');
      menuPanelsEl.querySelectorAll('.menu-panel').forEach(p => p.classList.remove('active'));
      const target = document.getElementById('panel-' + tab.dataset.tab);
      if (target) target.classList.add('active');
    }));
  };
  wireMenuTabs();
  fetch(apiUrl('/api/menu')).then(r => r.json()).then(items => {
    if (!Array.isArray(items) || !items.length) {
      if (!menuPanelsEl.querySelector('.menu-panel')) menuPanelsEl.innerHTML = '<p class="empty" style="padding:40px 0;text-align:center;color:var(--soft)">Menu coming soon — please call us for today\'s offerings.</p>';
      return;
    }
    const cats = [...new Set(items.map(i => i.cat))];
    menuTabsEl.innerHTML = cats.map((c, i) => `<button class="${i === 0 ? 'active' : ''}" data-tab="${esc(c)}">${esc(CAT_LABEL[c] || c)}</button>`).join('');
    menuPanelsEl.innerHTML = cats.map((c, i) => {
      const inCat = items.filter(m => m.cat === c);
      const subs = [...new Set(inCat.map(m => m.sub || ''))];
      const body = subs.map(sub => `<section class="bb-sec">${sub ? `<h3 class="bb-title">${esc(sub)}.</h3>` : ''}<ul class="bb-list">${inCat.filter(m => (m.sub || '') === sub).map(m => `<li class="bb-item${m.description ? ' has-desc' : ''}"><div class="bb-row"><span class="bb-name">${esc(m.name)}</span><span class="bb-price">${m.price ? esc(m.price) + '/-' : ''}</span></div>${m.description ? `<p class="bb-desc">${esc(m.description)}</p>` : ''}</li>`).join('')}</ul></section>`).join('');
      return `<div class="menu-panel bb-paper${i % 2 ? ' flip' : ''}${i === 0 ? ' active' : ''}" id="panel-${esc(c)}">${DECO}<div class="bb-body">${body}</div></div>`;
    }).join('');
    wireMenuTabs();
  }).catch(() => {
    if (!menuPanelsEl.querySelector('.menu-panel')) menuPanelsEl.innerHTML = '<p class="empty" style="padding:40px 0;text-align:center;color:var(--soft)">Could not load the menu right now — please call us.</p>';
  });
}

// Gallery filter
const filterBtns = document.querySelectorAll('.gallery-filter button');
if (filterBtns.length) {
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.filter;
      document.querySelectorAll('.masonry figure').forEach(fig => {
        fig.style.display = (cat === 'all' || fig.dataset.cat === cat) ? '' : 'none';
      });
    });
  });
}

// Lightbox
const lightbox = document.querySelector('.lightbox');
if (lightbox) {
  const lbImg = lightbox.querySelector('img');
  let imgs = [];
  let idx = 0;
  const openLB = (src, list) => {
    imgs = list;
    idx = imgs.indexOf(src);
    lbImg.src = src;
    lightbox.classList.add('open');
  };
  document.querySelectorAll('.masonry img, .gallery-tile img').forEach(img => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', () => {
      const group = img.closest('.masonry') || document;
      const list = Array.from(group.querySelectorAll('img')).map(i => i.src);
      openLB(img.src, list.length ? list : [img.src]);
    });
  });
  lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.classList.remove('open'));
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });
  lightbox.querySelector('.lightbox-next').addEventListener('click', () => {
    idx = (idx + 1) % imgs.length; lbImg.src = imgs[idx];
  });
  lightbox.querySelector('.lightbox-prev').addEventListener('click', () => {
    idx = (idx - 1 + imgs.length) % imgs.length; lbImg.src = imgs[idx];
  });
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') lightbox.classList.remove('open');
    if (e.key === 'ArrowRight') lightbox.querySelector('.lightbox-next').click();
    if (e.key === 'ArrowLeft') lightbox.querySelector('.lightbox-prev').click();
  });
}

// Testimonial carousel
const testiTrack = document.querySelector('.testi-track');
if (testiTrack) {
  const slides = testiTrack.querySelectorAll('.testi-slide');
  const dots = document.querySelectorAll('.testi-dots span');
  let current = 0;
  const go = (i) => {
    current = (i + slides.length) % slides.length;
    testiTrack.style.transform = `translateX(-${current * 100}%)`;
    dots.forEach((d, di) => d.classList.toggle('active', di === current));
  };
  document.querySelectorAll('.testi-nav .next').forEach(b => b.addEventListener('click', () => go(current + 1)));
  document.querySelectorAll('.testi-nav .prev').forEach(b => b.addEventListener('click', () => go(current - 1)));
  dots.forEach((d, di) => d.addEventListener('click', () => go(di)));
  testiTrack.style.transition = 'transform .8s cubic-bezier(.22,.68,.06,1)';
  setInterval(() => go(current + 1), 6000);
}

// Form handling (frontend-only, mock)
document.querySelectorAll('form[data-mock-form]').forEach(form => {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = s => { const el = form.querySelector(s); return el ? el.value : ''; };
    const isNews = form.classList.contains('newsletter-row');
    const isWaitlist = form.dataset.mockForm === 'waitlist';
    let payload, endpoint;
    if (isNews) { payload = { kind: 'newsletter', email: q('input[type=email]') }; endpoint = '/api/public'; }
    else if (isWaitlist) {
      payload = { area: q('select'), name: q('input[type=text]'), phone: q('input[type=tel]'),
        email: q('input[type=email]'), date: q('input[type=date]'), time: q('input[type=time]'),
        guests: q('input[type=number]'), note: q('textarea') };
      endpoint = '/api/waitlist';
    }
    else {
      const service = q('select');
      const area = /caf/i.test(service) ? 'cafe' : 'salon';
      payload = { area, name: q('input[type=text]'), phone: q('input[type=tel]'), email: q('input[type=email]'),
        service, date: q('input[type=date]'), time: q('input[type=time]'), message: q('textarea') };
      endpoint = '/api/bookings';
    }
    const btn = form.querySelector('button[type=submit],button:not([type])'); if (btn) btn.disabled = true;
    try {
      let tk = '';
      try { tk = sessionStorage.getItem('bb_customer_token') || ''; } catch {}
      const r = await fetch(apiUrl(endpoint), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Something went wrong.');
      form.style.display = 'none';
      const success = form.parentElement.querySelector('.form-success');
      if (success) success.classList.add('show');
    } catch (err) {
      if (btn) btn.disabled = false;
      alert(err.message && err.message !== 'Failed to fetch' ? err.message : 'Sorry, we could not send this. Please call 90239 69074 or try again.');
    }
  });
});

// Floating label helper for inputs with placeholder=" "
document.querySelectorAll('.field input, .field textarea').forEach(el => {
  if (!el.placeholder) el.placeholder = ' ';
});

// Play/pause control for video sections
document.querySelectorAll('.video-play button').forEach(btn => {
  const wrap = btn.closest('.video-section');
  const video = wrap ? wrap.querySelector('video') : null;
  btn.addEventListener('click', () => {
    if (!video) return;
    if (video.paused) { video.play(); btn.dataset.state = 'playing'; }
    else { video.pause(); btn.dataset.state = 'paused'; }
    btn.innerHTML = video.paused ? iconPlay : iconPause;
  });
});
const iconPlay = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const iconPause = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
document.querySelectorAll('.video-play button').forEach(b => b.innerHTML = iconPlay);

// Back to top
document.querySelectorAll('.back-top').forEach(b => b.addEventListener('click', () => window.scrollTo({top:0,behavior:'smooth'})));

// Set current year
document.querySelectorAll('.cur-year').forEach(el => el.textContent = new Date().getFullYear());

// Pre-fill booking forms when customer is signed in
try {
  const cu = JSON.parse(sessionStorage.getItem('bb_customer_user') || 'null');
  if (cu) {
    document.querySelectorAll('form[data-mock-form]').forEach(f => {
      if (f.classList.contains('newsletter-row')) return;
      const n = f.querySelector('input[type=text]'), p = f.querySelector('input[type=tel]'), em = f.querySelector('input[type=email]');
      if (n && !n.value && cu.name) n.value = cu.name;
      if (p && !p.value && cu.phone) p.value = cu.phone;
      if (em && !em.value && cu.email) em.value = cu.email;
    });
  }
} catch {}

// Behind the Chair background video: play while visible, pause when off-screen
document.querySelectorAll('.chair-hero-video').forEach(v => {
  const play = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
  v.muted = true;
  play();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? play() : v.pause()), {threshold: 0}).observe(v);
  }
  document.addEventListener('touchstart', () => { if (v.paused) play(); }, {once: true, passive: true});
});
