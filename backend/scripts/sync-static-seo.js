// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Generates llms.txt / llms-full.txt, pre-renders static menu HTML into frontend pages,
// injects structured JSON-LD schemas, favicons, meta optimizations, hero LCP hints, and image dimensions.
const fs = require('fs');
const path = require('path');
const { CAFE_MENU, SALON_MENU } = require('../src/db/menuData');

const ROOT = path.join(__dirname, '..', '..');
const FE = path.join(ROOT, 'frontend');
const DOMAIN = (process.argv[2] || 'blushnbento.com').replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase();
const BASE_URL = `https://${DOMAIN}`;
const TODAY = new Date().toISOString().slice(0, 10);

const ADDRESS = 'Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony, Navsari, Gujarat 396445';
const PHONE_1 = '+91 90239 69074';
const PHONE_2 = '+91 89803 01999';
const MAPS_URL = 'https://www.google.com/maps/dir/?api=1&destination=Kshatriya+Punch+Vadi+opp+Kolaji+ice+cream+near+Step+Fun+Shoes+Junathana+Madhumati+Colony+Navsari+Gujarat+396445';

const SERVICE_FROM = {
  Hair: 300,
  'Hair Colour': 1500,
  Makeup: 1500,
  Bridal: 6000,
  Grooming: 150,
  'Skin & Beauty': 500,
};

const CAT_LABELS = {
  mocktails: 'Mocktails & Tea',
  coffee: 'Coffee & Shakes',
  food: 'Food',
  bowls: 'Pasta & Bowls',
  pizza: 'Pizza',
  hummus: 'Hummus',
};

const SERVICE_META = {
  'service-hair.html': {
    cat: 'hair',
    name: 'Hair Cutting, Styling & Treatments',
    url: `${BASE_URL}/service-hair.html`,
    overview: 'At BLUSH Unisex Salon in Navsari, our Hair menu covers precision ladies and gents haircuts, wash and blow-dry styling, keratin, nano plastia, hair botox, smoothing, and Korean scalp care treatments. Every appointment begins with a stylist consultation so pricing reflects your exact hair length, texture, and treatment requirements. Starting prices begin at ₹300 for haircuts and ₹1,500 for fHair Spa sessions, with full chemical makeover options available at the Junathana studio.',
    faqs: [
      ['How much does a haircut or hair spa cost at BLUSH Salon Navsari?', 'Gents haircuts start at ₹300, wash and styling sessions start around ₹400–₹800, and fHair Spa treatments start at ₹1,500 depending on hair length and texture.'],
      ['Do chemical treatments like Botox, Keratin, or Nano Plastia require consultation?', 'Yes. Listed starting prices begin at ₹5,000, and your stylist confirms the exact quote in-salon after assessing hair length, density, and prior chemical history.'],
    ],
  },
  'service-colour.html': {
    cat: 'colour',
    name: 'Hair Colour, Balayage & Highlights',
    url: `${BASE_URL}/service-colour.html`,
    overview: 'BLUSH Unisex Salon in Navsari offers ammonia-free root touch-ups, global hair colour, dimensional highlights, and custom balayage artistry. Starting prices begin at ₹1,500 for standard root touch-ups, ₹2,000 for ammonia-free root coverage, and ₹5,000+ for highlights and balayage transformations. Every colour service uses tailored developer formulations and ends with a protective finish at our Junathana, Madhumati Colony studio.',
    faqs: [
      ['What is the starting price for Hair Colour and Balayage at BLUSH Navsari?', 'Root touch-ups start at ₹1,500 (₹2,000 ammonia-free), global hair colour starts at ₹3,500, highlights start at ₹5,000, and custom balayage starts at ₹7,000.'],
      ['Can I pair my hair colour appointment with a visit to Bento Brew Café?', 'Yes. Bento Brew Café is located under the same roof at BLUSH in Junathana, Navsari, so guests frequently relax with coffee or meals during or after appointments.'],
    ],
  },
  'service-makeup.html': {
    cat: 'makeup',
    name: 'Party, Engagement & Occasion Makeup',
    url: `${BASE_URL}/service-makeup.html`,
    overview: 'BLUSH Makeup Studio in Navsari provides kids makeup, party makeup, engagement looks, reception glam, and multi-function bridal makeup across both Basic and Luxe product tiers. Starting prices begin at ₹1,500 for kids makeup and ₹4,000 for party looks, extending to ₹7,000+ Luxe editorial finishes and multi-function packages. Every look is customised for skin tone, lighting, and outfit coordination.',
    faqs: [
      ['What is the difference between Basic and Luxe makeup packages at BLUSH?', 'Basic tier uses curated studio drugstore/pro essentials (party looks from ₹4,000; single-function bridal ₹15,000), while Luxe tier uses high-end international luxury formulations (party looks from ₹7,000; single-function bridal ₹20,000).'],
      ['How far in advance should I book occasion makeup in Navsari?', 'Peak wedding and festive dates fill quickly. Request your preferred date and time online via Services or Contact, and our studio confirms availability by phone or WhatsApp.'],
    ],
  },
  'service-bridal.html': {
    cat: 'bridal',
    name: 'Bridal & Groom Packages',
    url: `${BASE_URL}/service-bridal.html`,
    overview: 'Our Bridal & Groom packages in Navsari bundle pre-wedding skin, nail, hair, and body-care rituals into calm, unhurried studio sessions. Groom packages start at ₹6,000 (including haircut, beard styling, luxe facial, and advance spa) and reach ₹14,000 with Korean scalp spa. Bridal self-care packages start at ₹12,000 (manicure, pedicure, luxe facial, and full-body wax) up to ₹25,000 multi-session bridal prep.',
    faqs: [
      ['What is included in BLUSH Bridal and Groom pre-wedding packages?', 'Bridal packages combine manicure, pedicure, luxury facials, nail artistry, body shiner, and full-body waxing (₹12,000–₹25,000). Groom packages pair haircut, beard styling, facial, and advance or Korean spa (₹6,000–₹14,000).'],
      ['Can bridal makeup functions be combined with pre-bridal packages?', 'Yes. Pair your pre-bridal skincare package with 1-function, 3-function, or 4-function bridal makeup from our Makeup menu when booking your consultation.'],
    ],
  },
  'service-grooming.html': {
    cat: 'grooming',
    name: 'Gents Grooming, Beard & Scalp Care',
    url: `${BASE_URL}/service-grooming.html`,
    overview: 'Designed specifically for men and gents grooming in Navsari, BLUSH offers hair washes from ₹150, beard trims and basic styling from ₹200, precision haircuts from ₹300, head massages from ₹800, hair spas from ₹1,500, dandruff treatments, and gents hair colour from ₹1,000. Our unisex Junathana studio combines relaxed lounge hospitality with crisp barbering and scalp care.',
    faqs: [
      ['How much is a gents haircut and beard trim at BLUSH Navsari?', 'A gents haircut is ₹300, beard trim is ₹200, hair wash is ₹150, and curl styling is ₹500 as listed on our current salon price menu.'],
      ['Do you offer gents dandruff or scalp treatments?', 'Yes. Head massages start at ₹800, Hair Spa at ₹1,500, targeted Dandruff Treatment at ₹2,000, and Advance Hair Spa at ₹3,000.'],
    ],
  },
  'service-skin.html': {
    cat: 'skin',
    name: 'Skin, Facials, Nails & Waxing',
    url: `${BASE_URL}/service-skin.html`,
    overview: 'BLUSH Unisex Salon’s Skin & Beauty studio in Navsari provides threading (from ₹50), lipo and Brazilian waxing, manicure and pedicure rituals (from ₹800), gel and acrylic nail extensions (from ₹200 nail paint), D-tan treatments, body polishing, and Korean skin treatments (₹5,000). All treatments use skin-tested products in a hygienic, quiet studio environment.',
    faqs: [
      ['What skin and facial treatments start at BLUSH Salon Navsari?', 'Normal clean-ups start at ₹1,000, Luxe clean-ups at ₹2,000, Glow Facial Treatment at ₹3,000, Luxury Facial and Body Polish at ₹4,000, and Korean Skin Treatment at ₹5,000.'],
      ['Are gel and acrylic nail extensions available at BLUSH?', 'Yes. Gel nail paint starts at ₹600, gel nail art at ₹1,000, gel extensions at ₹1,500, and acrylic extensions at ₹2,200.'],
    ],
  },
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function getImageSize(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  // PNG: signature 89 50 4E 47, IHDR width/height at offsets 16..24
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG: scan SOF markers
  if (buf.length >= 4 && buf[0] === 0xFF && buf[1] === 0xD8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xFF) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xD8 || marker === 0xD9) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      if ((marker >= 0xC0 && marker <= 0xC3) || (marker >= 0xC5 && marker <= 0xC7) || (marker >= 0xC9 && marker <= 0xCB) || (marker >= 0xCD && marker <= 0xCF)) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return null;
}

function renderSalonCategoryHtml(cat) {
  const inCat = SALON_MENU.filter(m => m.cat === cat && m.on !== false);
  const subs = [...new Set(inCat.map(m => m.sub || ''))];
  return subs.map(sub => {
    const itemsHtml = inCat
      .filter(m => (m.sub || '') === sub)
      .map(m => `<div class="menu-item"><div><h4>${esc(m.name)}</h4>${m.description ? `<p>${esc(m.description)}</p>` : ''}</div><div class="price">${m.price ? '₹' + m.price.toLocaleString('en-IN') : 'On consultation'}</div></div>`)
      .join('');
    return `${sub ? `<div class="menu-subhead">${esc(sub)}</div>` : ''}<div class="menu-list">${itemsHtml}</div>`;
  }).join('');
}

function renderCafeMenuHtml() {
  const cats = [...new Set(CAFE_MENU.filter(m => m.on !== false).map(m => m.cat))];
  const tabsHtml = cats.map((c, i) => `<button class="${i === 0 ? 'active' : ''}" data-tab="${esc(c)}">${esc(CAT_LABELS[c] || c)}</button>`).join('');
  const deco = '<div class="bb-deco" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div>';
  const panelsHtml = cats.map((c, i) => {
    const inCat = CAFE_MENU.filter(m => m.cat === c && m.on !== false);
    const subs = [...new Set(inCat.map(m => m.sub || ''))];
    const body = subs.map(sub => {
      const list = inCat.filter(m => (m.sub || '') === sub).map(m => `<li class="bb-item${m.description ? ' has-desc' : ''}"><div class="bb-row"><span class="bb-name">${esc(m.name)}</span><span class="bb-price">${m.price ? esc(m.price) + '/-' : ''}</span></div>${m.description ? `<p class="bb-desc">${esc(m.description)}</p>` : ''}</li>`).join('');
      return `<section class="bb-sec">${sub ? `<h3 class="bb-title">${esc(sub)}.</h3>` : ''}<ul class="bb-list">${list}</ul></section>`;
    }).join('');
    return `<div class="menu-panel bb-paper${i % 2 ? ' flip' : ''}${i === 0 ? ' active' : ''}" id="panel-${esc(c)}">${deco}<div class="bb-body">${body}</div></div>`;
  }).join('');
  return { tabsHtml, panelsHtml };
}

function generateLlmsFiles() {
  const llms = `# BLUSH Unisex Salon & Bento Brew Café

> BLUSH Unisex Salon & Makeup Studio and Bento Brew Café in Navsari, Gujarat — unisex hair, colour, bridal makeup, skin care, and specialty café dining under one roof.

## Key Facts
- **Official Name:** BLUSH Unisex Salon & Makeup Studio + Bento Brew Café
- **Address:** ${ADDRESS}
- **Phone:** ${PHONE_1}, ${PHONE_2}
- **Hours:** Open daily until approximately 9:00 PM IST
- **Instagram (Salon):** https://www.instagram.com/blush_unisex_salon_/?hl=en
- **Instagram (Café):** https://www.instagram.com/bento_brew86/?hl=en
- **Starting Salon Prices:** Hair from ₹300, Grooming from ₹150, Skin & Beauty from ₹500, Hair Colour from ₹1,500, Makeup from ₹1,500, Bridal & Groom Packages from ₹6,000.

## Salon Services
- [Salon Overview & Price Book](${BASE_URL}/salon.html): Full BLUSH unisex salon overview, bridal/groom highlight, and service directory.
- [Services & Appointment Booking](${BASE_URL}/services.html): Browse all 6 service categories with starting prices and request an appointment online.
- [Hair Menu & Pricing](${BASE_URL}/service-hair.html): Precision haircuts, styling, keratin, botox, smoothing, nano plastia, and Korean scalp care.
- [Hair Colour Menu & Pricing](${BASE_URL}/service-colour.html): Root touch-ups, ammonia-free colour, global colour, highlights, and balayage.
- [Makeup Studio Menu & Pricing](${BASE_URL}/service-makeup.html): Basic and Luxe party, engagement, reception, and multi-function bridal makeup.
- [Bridal & Groom Packages](${BASE_URL}/service-bridal.html): Pre-wedding bridal packages (₹12,000–₹25,000) and groom packages (₹6,000–₹14,000).
- [Grooming Menu & Pricing](${BASE_URL}/service-grooming.html): Gents haircuts, beard trims, head massage, dandruff treatment, and hair colour.
- [Skin & Beauty Menu & Pricing](${BASE_URL}/service-skin.html): Facials, clean-ups, Korean skin treatment, D-tan, waxing, threading, and nail extensions.

## Bento Brew Café
- [Bento Brew Café & Menu](${BASE_URL}/cafe.html): Specialty espresso, iced coffees, mocktails, teas, sandwiches, rice bowls, pasta, pizzas, and hummus platters.

## About & Booking
- [Home](${BASE_URL}/): Main introduction to BLUSH Unisex Salon & Bento Brew Café in Navsari.
- [About Us](${BASE_URL}/about.html): Philosophy behind combining a unisex salon, makeup studio, and café under one roof.
- [Our Story](${BASE_URL}/our-story.html): Timeline from the first salon chair to the integrated Navsari destination.
- [Contact & Waitlist](${BASE_URL}/contact.html): Navsari directions map, phone numbers, enquiry form, and waitlist registration.
- [Gallery](${BASE_URL}/gallery.html): Salon and café photography showcases.

## Optional
- [Privacy Policy](${BASE_URL}/privacy.html): Customer data and booking privacy policy.
- [Terms & Conditions](${BASE_URL}/terms.html): Booking, consultation, and website terms of use.
`;

  const formatMenuMd = (title, items, groupKey = 'sub') => {
    const groups = [...new Set(items.map(i => i[groupKey] || 'General'))];
    return `### ${title}\n` + groups.map(g => {
      const rows = items.filter(i => (i[groupKey] || 'General') === g)
        .map(i => `- **${i.name}**: ₹${Number(i.price).toLocaleString('en-IN')}${i.description ? ` — ${i.description}` : ''}`)
        .join('\n');
      return `#### ${g}\n${rows}`;
    }).join('\n\n');
  };

  const salonSections = Object.values(SERVICE_META).map(meta =>
    formatMenuMd(meta.name, SALON_MENU.filter(m => m.cat === meta.cat))
  ).join('\n\n');

  const cafeSections = Object.entries(CAT_LABELS).map(([cat, label]) =>
    formatMenuMd(label, CAFE_MENU.filter(m => m.cat === cat))
  ).join('\n\n');

  const full = `${llms}\n---\n\n## Complete Salon Menu & Pricing (INR)\n\n${salonSections}\n\n---\n\n## Complete Bento Brew Café Menu (INR)\n\n${cafeSections}\n`;

  fs.writeFileSync(path.join(FE, 'llms.txt'), llms, 'utf8');
  fs.writeFileSync(path.join(FE, 'llms-full.txt'), full, 'utf8');
  console.log('Generated llms.txt and llms-full.txt');
}

function updateRobotsAndSitemap() {
  const robots = `User-agent: *
Allow: /
Disallow: /admin.html
Disallow: /account.html
Disallow: /feedback.html
Disallow: /api/

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml
`;
  fs.writeFileSync(path.join(FE, 'robots.txt'), robots, 'utf8');

  const pages = [
    '/', '/salon.html', '/cafe.html', '/services.html',
    '/service-hair.html', '/service-colour.html', '/service-makeup.html',
    '/service-bridal.html', '/service-grooming.html', '/service-skin.html',
    '/about.html', '/our-story.html', '/gallery.html',
    '/salon-gallery.html', '/cafe-gallery.html', '/contact.html',
    '/privacy.html', '/terms.html',
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${BASE_URL}${p}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(FE, 'sitemap.xml'), xml, 'utf8');
  console.log('Updated robots.txt and sitemap.xml');
}

function replaceBetween(html, markerName, newBlock) {
  const start = `<!-- ${markerName}-START -->`;
  const end = `<!-- ${markerName}-END -->`;
  const re = new RegExp(`${start}[\\s\\S]*?${end}`);
  if (re.test(html)) return html.replace(re, `${start}\n${newBlock}\n${end}`);
  return null;
}

function makeBreadcrumb(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, url], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: url,
    })),
  };
}

function buildOrgGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'HairSalon',
        '@id': `${BASE_URL}/#salon`,
        name: 'BLUSH Unisex Salon & Makeup Studio',
        url: `${BASE_URL}/salon.html`,
        image: `${BASE_URL}/images/salon-photos/salon-01.jpg`,
        telephone: PHONE_1,
        email: 'hello@blushsalon.in',
        priceRange: '₹150 - ₹45,000',
        areaServed: ['Navsari', 'Surat', 'Gujarat'],
        hasMap: MAPS_URL,
        description: 'Unisex salon and makeup studio in Navsari offering hair, colour, makeup, bridal, skin and grooming services.',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony',
          addressLocality: 'Navsari',
          addressRegion: 'Gujarat',
          postalCode: '396445',
          addressCountry: 'IN',
        },
        sameAs: ['https://www.instagram.com/blush_unisex_salon_/?hl=en'],
      },
      {
        '@type': 'CafeOrCoffeeShop',
        '@id': `${BASE_URL}/#cafe`,
        name: 'Bento Brew Café',
        url: `${BASE_URL}/cafe.html`,
        image: `${BASE_URL}/images/salon-photos/cafe-01-bento-brew.jpg`,
        telephone: PHONE_1,
        email: 'hello@blushsalon.in',
        priceRange: '₹50 - ₹450',
        servesCuisine: ['Coffee', 'Mocktails', 'Café', 'Pasta', 'Pizza', 'Bowls'],
        areaServed: ['Navsari', 'Gujarat'],
        hasMap: MAPS_URL,
        description: 'Café in Navsari serving specialty coffee, mocktails, pasta, bowls, pizza and hummus, together with BLUSH Unisex Salon.',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony',
          addressLocality: 'Navsari',
          addressRegion: 'Gujarat',
          postalCode: '396445',
          addressCountry: 'IN',
        },
        sameAs: ['https://www.instagram.com/bento_brew86/?hl=en'],
      },
    ],
  };
}

function buildFaqHtml(eyebrow, heading, overviewText, faqs, themeClass = '') {
  const faqHtml = faqs.map(([q, a]) => `<div class="accordion-item"><div class="accordion-head"><h3>${esc(q)}</h3><span class="plus">+</span></div><div class="accordion-body"><div class="accordion-body-in">${esc(a)}</div></div></div>`).join('\n');
  return `<section class="sect ${themeClass}" style="padding-top:40px;">
  <div class="container">
    <span class="eyebrow" data-reveal>${esc(eyebrow)}</span>
    <h2 data-reveal style="margin-top:16px;font-size:clamp(26px,3.8vw,38px);">${esc(heading)}</h2>
    <p class="geo-answer" data-reveal style="margin-top:18px;">${overviewText}</p>
    <div style="margin-top:28px;max-width:820px;">${faqHtml}</div>
  </div>
</section>`;
}

const FAVICONS_BLOCK = `<link rel="icon" type="image/x-icon" href="images/favicons/blush.ico"/>
<link rel="icon" type="image/png" sizes="32x32" href="images/favicons/blush-32.png"/>
<link rel="icon" type="image/png" sizes="16x16" href="images/favicons/blush-16.png"/>
<link rel="apple-touch-icon" href="images/favicons/blush-180.png"/>`;

const GOOGLE_TAG_BLOCK = `<script src="js/analytics.js"></script>
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-PP384FF4"></script>`;

const META_FIXES = {
  'index.html': {
    title: 'BLUSH Unisex Salon, Makeup Studio & Café | Navsari',
    desc: 'A premium unisex salon, makeup studio and Bento Brew Café in Navsari, Gujarat — hair, colour, bridal makeup, grooming and specialty dining.',
  },
  'about.html': {
    title: 'About Us | BLUSH Unisex Salon & Bento Café',
    desc: 'Learn about BLUSH Unisex Salon and Bento Brew Café in Navsari — our unisex beauty craft, bridal artistry, and café hospitality under one roof.',
  },
  'our-story.html': {
    title: 'Our Story | BLUSH Unisex Salon & Bento Café',
    desc: 'Discover how BLUSH in Navsari grew from a single chair into a unisex hair salon, bridal makeup studio, and Bento Brew Café destination.',
  },
  'services.html': {
    title: 'Services & Appointments | BLUSH Navsari',
    desc: 'Explore BLUSH Salon Navsari services — hair, colour, makeup, bridal, grooming and skin from ₹150 — and book your appointment online today.',
  },
  'gallery.html': {
    title: 'Gallery | BLUSH Unisex Salon & Bento Café',
    desc: 'Browse the BLUSH Salon and Bento Brew Café photo gallery in Navsari — haircuts, hair colour, bridal makeup artistry, coffee, and interiors.',
  },
  'contact.html': {
    title: 'Contact Us | BLUSH Unisex Salon & Café, Navsari',
    desc: 'Contact BLUSH Salon & Bento Brew Café in Junathana, Navsari — view directions map, call 90239 69074, send an enquiry, or join our waitlist.',
  },
  'privacy.html': {
    title: 'Privacy Policy | BLUSH Salon & Café, Navsari',
    desc: 'Read how BLUSH Unisex Salon and Bento Brew Café collects, uses, and protects your booking, contact, invoice, and feedback information.',
  },
  'terms.html': {
    title: 'Terms & Conditions | BLUSH Salon & Café, Navsari',
    desc: 'Review the terms and conditions for booking appointments, café table reservations, consultation pricing, and using the BLUSH website.',
  },
};

function updateHtmlFile(fileName) {
  const filePath = path.join(FE, fileName);
  let html = fs.readFileSync(filePath, 'utf8');

  // 0. Inject Google Tag (GTM-PP384FF4 / GA4 G-B5W6M9NZ6C) idempotently in top of <head>
  const replacedTag = replaceBetween(html, 'GOOGLE-TAG', GOOGLE_TAG_BLOCK);
  if (replacedTag) {
    html = replacedTag;
  } else if (/<meta[^>]+name="viewport"[^>]*>/i.test(html)) {
    html = html.replace(
      /(<meta[^>]+name="viewport"[^>]*>)/i,
      `$1\n<!-- GOOGLE-TAG-START -->\n${GOOGLE_TAG_BLOCK}\n<!-- GOOGLE-TAG-END -->`
    );
  } else {
    html = html.replace(
      /<head>/i,
      `<head>\n<!-- GOOGLE-TAG-START -->\n${GOOGLE_TAG_BLOCK}\n<!-- GOOGLE-TAG-END -->`
    );
  }

  // 1. Standardize meta title / description where needed
  if (META_FIXES[fileName]) {
    const { title, desc } = META_FIXES[fileName];
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`);
    html = html.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${esc(desc)}"/>`);
    html = html.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${esc(title)}"/>`);
    html = html.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${esc(desc)}"/>`);
  }

  // 2. Add favicons to service-*.html if missing
  if (fileName.startsWith('service-') && !/rel="icon"/i.test(html)) {
    html = html.replace('</head>', `${FAVICONS_BLOCK}\n</head>`);
  }

  // 3. Index.html H1 keyword context + upgraded LocalBusiness JSON-LD
  if (fileName === 'index.html') {
    html = html.replace(
      /<h1 class="hero-title">BLUSH<\/h1>/i,
      '<h1 class="hero-title">BLUSH <span class="sr-only">Unisex Salon, Makeup Studio &amp; Bento Brew Café in Navsari</span></h1>'
    );
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">${JSON.stringify(buildOrgGraph())}</script>`
    );
  }
  if (fileName === 'contact.html') {
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">${JSON.stringify(buildOrgGraph())}</script>`
    );
  }

  // 4. Pre-render starting prices in services.html
  if (fileName === 'services.html') {
    for (const [svcName, price] of Object.entries(SERVICE_FROM)) {
      const re = new RegExp(`(<span data-price="${svcName.replace('&', '&(?:amp;)?')}">)[^<]*(</span>)`, 'i');
      html = html.replace(re, `$1From ₹${price.toLocaleString('en-IN')}$2`);
    }
  }

  // 5. Pre-render itemised menu HTML in service-*.html
  if (SERVICE_META[fileName]) {
    const meta = SERVICE_META[fileName];
    const menuHtml = renderSalonCategoryHtml(meta.cat);
    html = html.replace(
      new RegExp(`<div id="salonMenu" data-salon-cat="${meta.cat}">[\\s\\S]*?</div>\\s*(?=\\r?\\n\\s*</div>\\s*\\r?\\n</section>)`),
      `<div id="salonMenu" data-salon-cat="${meta.cat}">${menuHtml}</div>`
    );
  }

  // 6. Pre-render café menu tabs & panels in cafe.html
  if (fileName === 'cafe.html') {
    const { tabsHtml, panelsHtml } = renderCafeMenuHtml();
    html = html.replace(/<div class="menu-tabs" id="menuTabs">[\s\S]*?<\/div>/, `<div class="menu-tabs" id="menuTabs">${tabsHtml}</div>`);
    html = html.replace(
      /<div id="menuPanels">[\s\S]*?<\/div>\s*(?=\r?\n\s*<div class="bb-note")/,
      `<div id="menuPanels">${panelsHtml}</div>\n    `
    );
  }

  // 7. Add/refresh GEO citability + FAQ blocks & secondary structured JSON-LD
  let extraContent = '';
  let extraSchemas = [];

  if (fileName === 'index.html') {
    extraContent = buildFaqHtml(
      'Visitor Guide & FAQ',
      'Everything About BLUSH & Bento Brew in Navsari',
      `<strong>BLUSH Unisex Salon &amp; Makeup Studio</strong> and <strong>Bento Brew Café</strong> share one destination at ${esc(ADDRESS)}. Whether you visit for a ₹300 gents haircut, ₹1,500 hair spa, custom ₹7,000+ balayage, bridal makeup packages from ₹12,000, or specialty espresso, mocktails, pasta, bowls, and wood-style pizzas starting at ₹50–₹299, our team welcomes guests daily until 9 PM. Customers can book online, track appointments, and view payment invoices anytime through the My Bookings portal.`,
      [
        ['Where is BLUSH Unisex Salon & Bento Brew Café located in Navsari?', `We are located at ${ADDRESS}. You can reach our reception desk at ${PHONE_1} or ${PHONE_2}.`],
        ['Can I book both a salon appointment and a café table online?', 'Yes. Use the Services or Contact page to request a salon appointment or Bento Brew Café table reservation, and track your status and payment invoice inside My Bookings.'],
        ['What are the starting prices for salon services and café items?', 'Salon grooming starts at ₹150, haircuts at ₹300, skin & beauty treatments at ₹500, hair colour and makeup at ₹1,500, and bridal or groom packages at ₹6,000. Café drinks start at ₹70 and food plates from ₹160.'],
      ]
    );
    extraSchemas = [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'BLUSH Unisex Salon & Bento Brew Café', url: `${BASE_URL}/` },
    ];
  } else if (fileName === 'salon.html') {
    const salonLinks = Object.entries(SERVICE_META).map(([f, m]) => `<a href="${f}" class="btn btn-ghost" style="border:1px solid var(--line);margin:6px 8px 0 0;"><span>${esc(m.name)}</span></a>`).join('');
    extraContent = `${buildFaqHtml(
      'Salon Overview & Price Guide',
      'Unisex Hair, Colour, Makeup, Bridal & Skin Care in Navsari',
      `<strong>BLUSH Unisex Salon</strong> in Junathana, Navsari brings together six dedicated service menus under one studio roof: Hair cutting &amp; chemical treatments (from ₹300), Hair Colour &amp; Balayage (from ₹1,500), Party &amp; Bridal Makeup (from ₹1,500), Bridal &amp; Groom pre-wedding packages (from ₹6,000), Gents Grooming (from ₹150), and Skin, Nails &amp; Waxing (from ₹500). Explore each text-indexed menu below or browse our 16 printed price book pages above.`,
      [
        ['Are prices the same for all hair lengths?', 'Listed prices show starting rates. Chemical treatments such as keratin, smoothing, nano plastia, hair botox, and global colour vary based on hair length and density, confirmed during your consultation.'],
        ['How do I browse individual service prices without zooming images?', 'Select any service menu directly using the buttons below to view the full itemised price list in searchable text.'],
      ],
      'salon-bg-band'
    )}
    <div class="container" style="padding-bottom:40px;">${salonLinks}</div>`;
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], ['Salon', `${BASE_URL}/salon.html`]]),
      {
        '@context': 'https://schema.org',
        '@type': 'OfferCatalog',
        name: 'BLUSH Unisex Salon Menu',
        url: `${BASE_URL}/salon.html`,
        itemListElement: Object.entries(SERVICE_META).map(([f, m]) => ({
          '@type': 'OfferCatalog',
          name: m.name,
          url: `${BASE_URL}/${f}`,
        })),
      },
    ];
  } else if (fileName === 'cafe.html') {
    extraContent = buildFaqHtml(
      'Café Guide & FAQ',
      'Coffee, Mocktails, Pasta, Bowls & Pizza in Navsari',
      `<strong>Bento Brew Café</strong> is the in-house specialty café inside BLUSH at ${esc(ADDRESS)}. Our menu spans espresso brewed coffees, iced Vietnamese coffee, tiramisu lattes, freak shakes, handcrafted mocktails, freshly baked pizzas, pasta bowls, rice bowls, hummus platters, sandwiches, and waffles — prepared fresh to order so salon guests and café visitors enjoy a calm dining experience until 9 PM daily.`,
      [
        ['Do I need a salon appointment to visit Bento Brew Café?', 'No. Bento Brew Café is open to walk-in guests and table reservations even if you are not booking a salon service.'],
        ['How long does food preparation take at Bento Brew Café?', 'Every dish is prepared fresh to order with a standard preparation time of at least 25 minutes. Please let our staff know about any food allergies when ordering.'],
      ],
      'cafe-theme'
    );
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], ['Café', `${BASE_URL}/cafe.html`]]),
      {
        '@context': 'https://schema.org',
        '@type': 'Menu',
        name: 'Bento Brew Café Menu',
        url: `${BASE_URL}/cafe.html#menu`,
        hasMenuSection: Object.entries(CAT_LABELS).map(([c, label]) => ({
          '@type': 'MenuSection',
          name: label,
          hasMenuItem: CAFE_MENU.filter(m => m.cat === c).slice(0, 10).map(m => ({
            '@type': 'MenuItem',
            name: m.name,
            description: m.description || undefined,
            offers: { '@type': 'Offer', price: String(m.price), priceCurrency: 'INR' },
          })),
        })),
      },
    ];
  } else if (fileName === 'services.html') {
    extraContent = buildFaqHtml(
      'Service Guide & FAQ',
      'Planning Your Salon Visit in Navsari',
      `Whether you need a quick ₹300 haircut, ₹1,500 ammonia-free colour refresh, Korean skin facial, or multi-function bridal makeup, <strong>BLUSH Unisex Salon</strong> lets you compare every category and request an appointment online in under a minute. Signed-in guests can track confirmation updates and view itemised payment invoices from My Bookings.`,
      [
        ['How does online appointment confirmation work?', 'Submit your preferred date, time, and service above. Our reception team reviews availability against studio schedules and sends an email confirmation once approved.'],
        ['Can I view my invoice or cancel a booking later?', 'Yes. Create an account or sign in on the My Bookings page using your email to track live status updates, view or print payment invoices, or cancel pending requests.'],
      ]
    );
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], ['Services', `${BASE_URL}/services.html`]]),
      {
        '@context': 'https://schema.org',
        '@type': 'OfferCatalog',
        name: 'BLUSH Unisex Salon Service Categories',
        itemListElement: Object.entries(SERVICE_FROM).map(([name, price]) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name, areaServed: 'Navsari' },
          price: String(price),
          priceCurrency: 'INR',
        })),
      },
    ];
  } else if (SERVICE_META[fileName]) {
    const meta = SERVICE_META[fileName];
    const items = SALON_MENU.filter(m => m.cat === meta.cat);
    extraContent = buildFaqHtml('Service Overview & FAQ', `About ${meta.name}`, meta.overview, meta.faqs);
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], ['Salon', `${BASE_URL}/salon.html`], [meta.name, meta.url]]),
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: meta.name,
        serviceType: meta.name,
        areaServed: { '@type': 'City', name: 'Navsari' },
        provider: { '@type': 'HairSalon', name: 'BLUSH Unisex Salon & Makeup Studio', url: `${BASE_URL}/salon.html` },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: meta.name,
          itemListElement: items.map(m => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: m.name, description: m.description || undefined },
            price: String(m.price),
            priceCurrency: 'INR',
          })),
        },
      },
    ];
  } else if (fileName === 'about.html' || fileName === 'our-story.html') {
    const label = fileName === 'about.html' ? 'About Us' : 'Our Story';
    extraContent = buildFaqHtml(
      'Studio Details & FAQ',
      'Why Guests Visit BLUSH & Bento Brew Together',
      `Located in Junathana, Navsari (${esc(ADDRESS)}), <strong>BLUSH Unisex Salon &amp; Bento Brew Café</strong> brings hair artistry, makeup, grooming, skin care, and freshly brewed café dining into one cohesive space. Guests receive transparent menu pricing, hygienic studio care, and comfortable lounge hospitality — open daily until 9 PM.`,
      [
        ['Where can I confirm BLUSH Salon’s official Navsari address?', `Our official address is ${ADDRESS}. Call ${PHONE_1} or ${PHONE_2} for landmarks or booking assistance.`],
        ['Are both men and women welcome at BLUSH?', 'Yes. BLUSH is a full unisex salon and makeup studio offering tailored haircuts, beard grooming, hair colour, bridal services, and skin care for all genders.'],
      ]
    );
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], [label, `${BASE_URL}/${fileName}`]]),
      { '@context': 'https://schema.org', '@type': 'AboutPage', name: label, url: `${BASE_URL}/${fileName}` },
    ];
  } else if (fileName === 'gallery.html' || fileName === 'salon-gallery.html' || fileName === 'cafe-gallery.html') {
    const label = fileName === 'salon-gallery.html' ? 'Salon Gallery' : fileName === 'cafe-gallery.html' ? 'Café Gallery' : 'Gallery';
    extraContent = buildFaqHtml(
      'Behind The Visuals',
      'Inside BLUSH Unisex Salon & Bento Brew Café',
      `Every photograph in our ${esc(label)} highlights real spaces, hair colour transformations, bridal &amp; editorial looks, specialty coffees, and bento café dishes served at BLUSH in Junathana, Navsari. Explore both our Salon and Café galleries or reserve your next visit online.`,
      [
        ['Can I book the bridal or hair colour look shown in the gallery?', 'Yes. Choose Makeup, Bridal, or Hair Colour when submitting an appointment request and mention your inspiration during consultation.'],
      ]
    );
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], [label, `${BASE_URL}/${fileName}`]]),
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: label, url: `${BASE_URL}/${fileName}` },
    ];
  } else if (fileName === 'contact.html') {
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], ['Contact', `${BASE_URL}/contact.html`]]),
      { '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contact BLUSH', url: `${BASE_URL}/contact.html` },
    ];
  } else if (fileName === 'privacy.html' || fileName === 'terms.html') {
    const label = fileName === 'privacy.html' ? 'Privacy Policy' : 'Terms & Conditions';
    extraSchemas = [
      makeBreadcrumb([['Home', `${BASE_URL}/`], [label, `${BASE_URL}/${fileName}`]]),
      { '@context': 'https://schema.org', '@type': 'WebPage', name: label, url: `${BASE_URL}/${fileName}` },
    ];
  }

  if (extraContent) {
    const replaced = replaceBetween(html, 'SEO-GEO-CONTENT', extraContent);
    if (replaced) html = replaced;
    else html = html.replace('<footer class="footer">', `<!-- SEO-GEO-CONTENT-START -->\n${extraContent}\n<!-- SEO-GEO-CONTENT-END -->\n\n<footer class="footer">`);
  }

  if (extraSchemas.length) {
    const schemaHtml = extraSchemas.map(s => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n');
    const replaced = replaceBetween(html, 'SEO-SCHEMA', schemaHtml);
    if (replaced) html = replaced;
    else html = html.replace('</head>', `<!-- SEO-SCHEMA-START -->\n${schemaHtml}\n<!-- SEO-SCHEMA-END -->\n</head>`);
  }

  // 8. Standardize footer primary WhatsApp & Call buttons (while keeping both numbers in Contact column)
  html = html.replace(/https:\/\/wa\.me\/918980301999/g, 'https://wa.me/919023969074');
  html = html.replace(/<a href="tel:\+918980301999" aria-label="Call">/g, '<a href="tel:+919023969074" aria-label="Call">');

  // 9. Hero LCP optimization: remove loading="lazy" on the hero image and add fetchpriority="high"
  html = html.replace(
    /(<(?:section|div) class="(?:hero-bg|page-hero)[^"]*"[^>]*>\s*<img\b[^>]*?)\s+loading="lazy"([^>]*?>)/i,
    '$1$2'
  );
  html = html.replace(
    /(<(?:section|div) class="(?:hero-bg|page-hero)[^"]*"[^>]*>\s*<img\b(?![^>]*fetchpriority)[^>]*?)(\/?>)/i,
    '$1 fetchpriority="high"$2'
  );

  // 10. Inject width & height attributes on local <img> tags for CLS prevention
  html = html.replace(/<img\b([^>]*?)src="([^"]+)"([^>]*?)>/gi, (full, pre, src, post) => {
    if (/^https?:\/\//i.test(src) || /\bwidth\s*=/i.test(full)) return full;
    const dims = getImageSize(path.join(FE, src));
    if (!dims) return full;
    const cleanPost = post.replace(/\s*\/$/, '');
    const selfClose = /\/>$/.test(full) ? '/>' : '>';
    return `<img${pre}src="${src}"${cleanPost} width="${dims.width}" height="${dims.height}"${selfClose}`;
  });

  fs.writeFileSync(filePath, html, 'utf8');
  console.log('Updated', fileName);
}

generateLlmsFiles();
updateRobotsAndSitemap();
const htmlFiles = fs.readdirSync(FE).filter(f => f.endsWith('.html') && f !== 'admin.html');
for (const f of htmlFiles) updateHtmlFile(f);
console.log(`Done syncing SEO & GEO updates across ${htmlFiles.length} HTML files.`);
