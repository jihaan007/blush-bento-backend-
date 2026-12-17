# SEO & GEO Audit Report + Implementation Plan — `blushnbento.com`

- **Audit Date:** 2026-12-16
- **Live Target:** `https://blushnbento.com`
- **Business Type:** Local Service (Dual Entity: **BLUSH Unisex Salon & Makeup Studio** + **Bento Brew Café**, Navsari, Gujarat)
- **Frameworks Used:** `/seo` (`claude-seo`) & `/geo` (`geo-seo-claude`)
- **Scope:** Live crawl of all 20 URLs (`18` sitemap URLs + `account.html` + `feedback.html`), headers/DNS/redirect checks, JSON-LD & HTML analysis, asset payload audit, and live Google Search presence check.

---

## 1. Score Summary (Pre-Fix Baseline)

| Audit Framework | Score | Rating | Primary Bottlenecks |
|---|---|---|---|
| **Traditional SEO (`/seo`)** | **59 / 100** | Needs Work | Client-side-only menus (`115–190` word service/café pages), off-site address conflict, missing schema on 16/18 pages, hero `loading="lazy"` + 1.4s splash delay, `www` returning `200` without redirecting |
| **GEO / AI Search (`/geo`)** | **41 / 100** | Poor | Missing `/llms.txt` & `/llms-full.txt` (`404`), menus invisible to non-JS AI crawlers, `0` self-contained citability blocks (`100–180` words), conflicting address in external directories |

### Traditional SEO Category Scores
| Category | Weight | Score | Key Evidence |
|---|---|---|---|
| Technical SEO | 22% | 74 / 100 | HTTPS `308` redirect, HSTS/CSP/XFO headers, valid `robots.txt` & `sitemap.xml` (18/18 `200 OK`); **gaps:** `https://www.blushnbento.com/` returns `200 OK` without redirecting to apex; all 6 `service-*.html` missing favicons; live `/api/services` returns 12 duplicate rows |
| Content Quality (E-E-A-T) | 23% | 48 / 100 | Thin static HTML across all service/café/home pages because menus render client-side via `fetch('/api/menu')` or scanned JPEGs (`salon-page-01..16.jpg`) |
| On-Page SEO | 20% | 68 / 100 | Unique titles, descriptions, canonicals, OG/Twitter tags, single `<h1>`; **gaps:** `/` H1 is only `"BLUSH"`; 7 descriptions `<120` chars; 2 titles `>60` chars; inconsistent WhatsApp numbers across footers |
| Schema / Structured Data | 10% | 55 / 100 | Valid `HairSalon` + `CafeOrCoffeeShop` JSON-LD on `/` & `/contact.html`; **gaps:** `0` schema on 16 other indexable pages; missing `openingHoursSpecification`, `priceRange`, `areaServed`, `hasMap`, `BreadcrumbList`, `Service`, `Menu` |
| Performance (CWV) | 10% | 52 / 100 | `72/72` static assets `200 OK`; **gaps:** hero images have `loading="lazy"`, 1.4s artificial `.site-loader` delay in `main.js`, `0` `<img>` tags have `width`/`height`, unoptimized JPEGs (`~13 MB` total media) |
| AI Search Readiness | 10% | 42 / 100 | AI bots not blocked in `robots.txt`; **gaps:** `/llms.txt` & `/llms-full.txt` `404`, menus hidden behind JS/images |
| Images | 5% | 65 / 100 | Zero missing `alt` attributes (`missingAlt=0`); **gaps:** hero `loading="lazy"`, missing `width`/`height`, no WebP/AVIF, menu items as JPEGs |

### GEO Category Scores
| Category | Weight | Score | Key Evidence |
|---|---|---|---|
| AI Citability | 25% | 30 / 100 | `0` self-contained 134–167 word passages (`citeSweetSpotP = 0`), no Q&A headings, prices hidden in JS/JPEGs |
| Brand Authority | 20% | 45 / 100 | Listed on Justdial/IDBF/TweakMyStyle/DreamWeddingHub, but **old address (`103 Shivay Complex`) conflicts with website (`Kshatriya Punch Vadi`)** |
| Content E-E-A-T | 20% | 48 / 100 | Authentic story & photos, but lacks explicit local authority details and live review verification link |
| Technical GEO | 15% | 45 / 100 | `robots.txt` allows AI bots, but `/llms.txt` (`404`), `/llms-full.txt` (`404`), and empty `#salonMenu` / `#menuPanels` without JS |
| Schema & Structured Data | 10% | 45 / 100 | Only homepage & contact have schema; missing `Service`, `Offer`, `Menu`, `openingHoursSpecification`, `areaServed` |
| Platform Optimization | 10% | 35 / 100 | Indexed for `site:blushnbento.com`, absent from non-branded Navsari discovery queries |

---

## 2. Live Google Search Check (2026-12-16)

- **`site:blushnbento.com`**: Indexed in Google Search with BLUSH Unisex Salon, hair/balayage/Korean scalp care, bridal packages, and Bento Café.
- **`best unisex salon in Navsari OR bridal makeup studio Navsari`**: `blushnbento.com` did **not** appear in top results (competitors *Neha's Beauty*, *Pooja's Salon*, *Pal's Bridal Studio*, *Kesha Makeover*, *Ewana Family Salon*, *Baneshwari Unisex Salon*, *Tanvi Mayat* dominate).
- **`"Bento Brew" Navsari` / `"BLUSH Unisex Salon" "Bento Brew" Navsari`**: Appeared alongside `idbf.in`, `justdial.com`, `tweakmystyle.com`, `dreamweddinghub.com` — **all showing the conflicting old address** (`103, Shivay Complex, Opposite District Judge Bungalow, Pinjara Street, Junathana, Navsari`).

---

## 3. Detailed Problems & Solutions

### P1 — Critical (GEO + SEO): Service & Café Menus Are Invisible Without JavaScript / OCR
- **Where:** `frontend/service-hair.html`, `service-colour.html`, `service-makeup.html`, `service-bridal.html`, `service-grooming.html`, `service-skin.html`, `salon.html`, `cafe.html`, `services.html`
- **Problem:** `#salonMenu`, `#menuPanels`, and `[data-price]` start empty (`Loading current pricing…` / `From ₹…`) and populate only after `main.js` fetches `/api/menu` and `/api/services`. Meanwhile `salon.html` uses 16 JPEG menu images (`salon-page-01..16.jpg`). Non-JS AI crawlers (`GPTBot`, `ClaudeBot`, `PerplexityBot`) see `115–190` thin words and zero prices.
- **Solution:** Create a generator script (`backend/scripts/sync-static-seo.js`) that reads `CAFÉ_MENU`, `SALON_MENU`, and overview services from `backend/src/db/menuData.js` and pre-renders semantic HTML menu sections directly inside `#salonMenu`, `#menuPanels`, and `[data-price]` defaults — while `main.js` continues to hydrate live admin updates on page load!

### P2 — Critical (GEO): Missing `/llms.txt` and `/llms-full.txt`
- **Where:** `frontend/llms.txt`, `frontend/llms-full.txt` (currently `404`)
- **Problem:** AI agents & LLMs have no canonical summary of BLUSH Unisex Salon & Bento Brew Café's exact address, phone, hours, services, prices, and booking URLs.
- **Solution:** Create spec-compliant `frontend/llms.txt` (concise directory + key facts) and `frontend/llms-full.txt` (complete service & café pricing reference generated from `menuData.js`) so AI models stop hallucinating old directory data.

### P3 — High (GEO + SEO): Zero Citability Answer Blocks & Thin Landing Pages
- **Where:** `index.html`, `about.html`, `salon.html`, `cafe.html`, `services.html`, `service-*.html`, `gallery.html`, `our-story.html`
- **Problem:** Every page currently has `0` self-contained 120–170 word answer blocks (`citeSweetSpotP = 0`), no question-based FAQ headings, and thin word counts below content quality gates (`index.html` 453 words, `service-*.html` 115–126 words, `gallery.html` 61 words).
- **Solution:** Add concise, factual, self-contained overview & Q&A sections (using existing site CSS `.accordion-item` / `.sect`) covering exact service scope, Navsari location context, starting prices, consultation/prep time, and salon+café dual-experience details — using only verified facts.

### P4 — High (Performance / CWV): Hero Images Marked `loading="lazy"` + 1.4s Loader Delay + Missing Image Dimensions
- **Where:** `frontend/*.html`, `frontend/js/main.js`
- **Problem:**
  1. Above-the-fold hero images (`salon-13-reception.jpg` on `index.html`, `cafe-hero-bar.jpg` on `cafe.html`, `salon-01.jpg` on `salon.html`, and heroes on `service-*.html`, `about.html`, `contact.html`, `gallery.html`, `our-story.html`) carry `loading="lazy"`, delaying LCP.
  2. `main.js` holds `.site-loader` visible for `1400ms` via `setTimeout`, hurting perceived speed.
  3. Zero `<img>` tags include `width` / `height` attributes, risking Cumulative Layout Shift (CLS).
- **Solution:**
  1. Remove `loading="lazy"` on first/hero `<img>` tags and add `fetchpriority="high"` + `decoding="sync"`.
  2. Reduce `.site-loader` reveal delay in `main.js` from `1400ms` to `250ms` (or `requestAnimationFrame` on `DOMContentLoaded`) and hide immediately if `prefers-reduced-motion`.
  3. Inspect actual pixel dimensions of every local image in `frontend/images/` and inject accurate `width="..." height="..."` attributes onto `<img>` tags across all HTML pages.

### P5 — High (Schema): Schema Missing on 16 of 18 Indexable Pages + Incomplete LocalBusiness Props
- **Where:** `index.html`, `contact.html`, `salon.html`, `cafe.html`, `services.html`, `service-*.html`, `about.html`, `our-story.html`, galleries
- **Problem:** Only `/` and `/contact.html` have JSON-LD. Missing `openingHoursSpecification`, `priceRange`, `areaServed`, `hasMap`, `BreadcrumbList`, `Service` / `OfferCatalog`, and `Menu`.
- **Solution:**
  - Enrich the `HairSalon` + `CafeOrCoffeeShop` `@graph` on `index.html` and `contact.html` with `openingHoursSpecification` (`Mo-Su 10:00-21:00`? Note: site says `"Open until 9 PM daily"` — only encode `closes: "21:00"` / verified facts without inventing opening hour if unconfirmed!), `priceRange`, `areaServed` (`Navsari`, `Gujarat`), `hasMap`, and full `sameAs` (`@blush_unisex_salon_` and `@bento_brew86`). *(Preserve `['HairSalon', 'CafeOrCoffeeShop']` in the first JSON-LD block on `index.html` to keep existing automated tests passing!)*
  - Add a second `<script type="application/ld+json">` with `BreadcrumbList` + page-specific `Service` / `OfferCatalog` / `Menu` / `AboutPage` / `CollectionPage` schema on `salon.html`, `cafe.html`, `services.html`, `service-*.html`, `about.html`, `our-story.html`, and gallery pages.

### P6 — Medium (On-Page & Technical Hygiene): Meta Lengths, H1, Favicons, Phone Consistency, `robots.txt` & `sitemap.xml`
- **Where:** `frontend/*.html`, `robots.txt`, `sitemap.xml`
- **Problems:**
  - All 6 `service-*.html` pages lack `<link rel="icon">` favicons.
  - `index.html` `<h1>` is only `"BLUSH"`.
  - 7 meta descriptions are `<120` chars (`privacy`, `terms`, `contact`, `about`, `services`, `gallery`, `our-story`).
  - 2 `<title>` tags exceed `60` chars (`privacy.html` 62, `terms.html` 66).
  - Footer WhatsApp links use `918980301999` on some pages and `919023969074` on others.
  - `robots.txt` lacks `/account.html` disallow and explicit AI crawler allow rules; still has `# Replace blushnbento.com...` comment; `sitemap.xml` lacks `<lastmod>`.
- **Solutions:**
  - Add BLUSH favicon links to all 6 `service-*.html` pages.
  - Update `index.html` hero `<h1>` / accessible text cleanly without breaking visual design (`<h1>BLUSH <span class="sr-only">Unisex Salon, Makeup Studio &amp; Bento Brew Café in Navsari</span></h1>` or crisp visible subtitle), expand short descriptions to `125–155` chars, trim `privacy.html` & `terms.html` titles under `60` chars, and standardize primary WhatsApp/phone links while listing both studio numbers in contact info.
  - Clean `robots.txt` (allow `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`; disallow `/admin.html`, `/account.html`, `/feedback.html`, `/api/`) and add `<lastmod>` to `sitemap.xml`.

### P7 — External / Ops Fixes (Cannot Be Changed in Code Alone)
1. **Fix Off-Site Address (NAP) Mismatch:** Update **Justdial**, **IDBF**, **TweakMyStyle**, **DreamWeddingHub**, and **Google Business Profile** from the old *103 Shivay Complex* address to *Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony, Navsari, Gujarat 396445*.
2. **Vercel `www` Redirect:** In **Vercel → Frontend Project → Settings → Domains**, set `www.blushnbento.com` to **Redirect (308) → `blushnbento.com`**.
3. **Deduplicate Live Supabase `services` Table:** Delete the 6 duplicate rows in Supabase `public.services` so `/api/services` returns 6 items instead of 12.
4. **Google Business Profile + Bing Places + Apple Business Connect:** Claim & verify all three with matching NAP + `https://blushnbento.com`.
5. **Convert Heavy JPEGs to WebP (Optional Future Media Pass):** Optimize `salon-02.jpg` (`464 KB`) and menu page JPEGs to WebP for even smaller payloads.

---

## 4. Implementation Plan (Order of Execution)

1. **Step 1 — Content/Data Sync Script (`backend/scripts/sync-static-seo.js`)**:
   - Reads `backend/src/db/menuData.js` and pre-renders static HTML menus inside `#salonMenu` (`service-*.html`), `#menuPanels` & `#menuTabs` (`cafe.html`), and starting `"From ₹..."` prices (`services.html`).
   - Generates `frontend/llms.txt` and `frontend/llms-full.txt`.
   - Injects accurate `width` and `height` attributes on local `<img>` tags by reading real image headers (JPEG/PNG).
2. **Step 2 — Page-Level SEO, Schema, Favicons & Citability Upgrades (`frontend/*.html`)**:
   - Fix hero `loading="lazy"` → `fetchpriority="high"` across all pages.
   - Add favicons to all 6 `service-*.html` pages.
   - Fix short meta descriptions (`125–155` chars), long titles (`<60` chars), homepage `<h1>` keyword context, and consistent WhatsApp/phone links.
   - Enrich `index.html` & `contact.html` LocalBusiness JSON-LD (keeping `['HairSalon', 'CafeOrCoffeeShop']` in the first `<script type="application/ld+json">` so existing test assertions pass), and add `BreadcrumbList` + `Service`/`Menu`/`AboutPage`/`CollectionPage` JSON-LD across all other indexable pages.
   - Add verified, self-contained Q&A / overview citability blocks (`120–160` words + `.accordion-item` Q&A) on `index.html`, `about.html`, `salon.html`, `cafe.html`, `services.html`, `service-*.html`, and `gallery.html`.
   - Clean `robots.txt` and update `sitemap.xml` with `<lastmod>`.
3. **Step 3 — Performance JS Update (`frontend/js/main.js` & `frontend/css/style.css`)**:
   - Reduce `.site-loader` blocking duration (`1400ms` → `250ms`) and skip animation if `prefers-reduced-motion`.
   - Add `.sr-only` utility CSS if needed.
4. **Step 4 — Verification**:
   - Run `npm test` in `backend/` (verify all 28+ tests pass).
   - Run local static audit check across all 20 HTML files + `llms.txt` + `sitemap.xml` + `robots.txt` to confirm zero missing favicons, zero lazy hero images, valid JSON-LD on all 18 indexable pages, `120–160` char descriptions, `<60` char titles, rich static word counts, and citability blocks.
   - Update this report with **Post-Fix Verification** results.


---

## 5. Post-Fix Verification (Pushed to GitHub & Verified Live on Vercel)

All P1–P6 codebase fixes plus Vercel routing updates (`www.blushnbento.com` `308` redirect + `X-Robots-Tag: noindex, nofollow` on `/admin.html`, `/account.html`, `/feedback.html`) were implemented across [backend/scripts/sync-static-seo.js](../backend/scripts/sync-static-seo.js), [backend/src/app.js](../backend/src/app.js), [backend/vercel.json](../backend/vercel.json), [frontend/vercel.json](../frontend/vercel.json), [frontend/js/main.js](../frontend/js/main.js), and [frontend/css/style.css](../frontend/css/style.css), synced across all 20 HTML files (`npm run sync-seo`), pushed to `origin/main` (commits `7661be1`, `1a3bc72`), and verified live on `https://blushnbento.com` and with `npm test` (`29/29` passed).

### Before vs. After Assessment (Deployed on `https://blushnbento.com`)

> [!NOTE]
> Live HTTPS verification after the Vercel domain update confirmed **`https://www.blushnbento.com/` now redirects `308` → `https://blushnbento.com/`**, **`http://blushnbento.com/` redirects `308` → `https://blushnbento.com/`**, and **`18/18` sitemap URLs return `200 OK`**, along with `/llms.txt`, `/llms-full.txt`, static menus, JSON-LD, favicons, and `X-Robots-Tag: noindex, nofollow`. Only **Supabase `services` row dedup (currently `12` rows = 6 duplicates)**, **off-site NAP cleanup**, and **Google/AI re-indexing** remain manual (`Brand Authority` stays `45/100` until directories are updated).

| Framework | Pre-Fix Live | Current Live (`blushnbento.com`) | Primary Drivers of Improvement |
|---|---|---|---|
| **Traditional SEO (`/seo`)** | **59 / 100** | **87 / 100** | `www → apex` `308` + `18/18` `200 OK`, static HTML menus (`312–1,454` words across public pages), `18/18` indexable pages with valid JSON-LD, hero `fetchpriority="high"` (`heroLazy:false`), `0` missing local `width`/`height` on indexable pages, `1.4s → 0.25s` loader splash, all 6 `service-*.html` favicons, normalized meta lengths |
| **GEO / AI Search (`/geo`)** | **41 / 100** | **73 / 100** *(capped by off-site NAP conflict)* | `llms.txt` (`3,175` chars) + `llms-full.txt` (`15,087` chars), clean Tier-1 AI `robots.txt`, `www` canonicalized `308`, full INR menus & Q&A passages readable without JS, enriched `HairSalon` + `CafeOrCoffeeShop` + `Service` + `Menu` JSON-LD *(updating external directories & GBP from `103 Shivay Complex` pushes GEO to `85+`)* |

### Verified Post-Fix Category Breakdown
| Framework & Category | Pre-Fix | Current Live | Verified Evidence |
|---|---|---|---|
| SEO: Technical SEO (22%) | 74 | 92 | `www → blushnbento.com` `308` & `HTTP → HTTPS` `308` live; `18/18` sitemap URLs `200 OK`; favicons on `20/20` HTML files; `robots.txt` (`362 B`), `sitemap.xml` (`1,763 B`), `X-Robots-Tag: noindex, nofollow`; **remaining:** deduplicate 6 extra rows in Supabase `public.services` |
| SEO: Content Quality / E-E-A-T (23%) | 48 | 78 | Full salon & café menus from `menuData.js` pre-rendered in `#salonMenu` & `#menuPanels`; added Q&A + overview blocks; no fabricated claims |
| SEO: On-Page SEO (20%) | 68 | 92 | All 18 indexable `<meta name="description">` in `124–143` chars; titles `43–58` rendered chars (`cafe.html` `61` raw chars including `&amp;`); enriched homepage `<h1>`; standardized `+91 90239 69074` footer CTA |
| SEO: Schema / Structured Data (10%) | 55 | 92 | `18/18` indexable pages pass `JSON.parse()` validation with `BreadcrumbList` + entity schemas (`HairSalon`, `CafeOrCoffeeShop`, `Service`, `Menu`, `OfferCatalog`, `AboutPage`, `CollectionPage`, `ContactPage`, `WebPage`) |
| SEO: Performance / CWV (10%) | 52 | 76 | `heroLazy:false` & `heroFetch:true` across all 19 hero pages; `noDim:0` across all 18 indexable pages; `.site-loader` cut from `1400ms` to `250ms` (`0ms` reduced motion); JPEGs still un-WebP'd |
| SEO: AI Search Readiness (10%) | 42 | 92 | `/llms.txt` + `/llms-full.txt` live (`200 OK`); explicit `Allow` for `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`; static content requires zero JS |
| SEO: Images (5%) | 65 | 80 | `noDim:0` on all 18 indexable pages; hero `fetchpriority="high"`; `height:auto` safety rule in `style.css` |
| GEO: AI Citability (25%) | 30 | 78 | Self-contained service/menu overviews & Q&A accordions in plain static HTML |
| GEO: Brand Authority (20%) | 45 | 45 | **External action needed:** Justdial, IDBF, TweakMyStyle, DreamWeddingHub, and GBP must replace `103 Shivay Complex` with `Kshatriya Punch Vadi` |
| GEO: Content E-E-A-T (20%) | 48 | 75 | Accurate local entity identity, hours, addresses, and transparent INR prices |
| GEO: Technical GEO (15%) | 45 | 95 | `llms.txt` + `llms-full.txt` + AI `robots.txt` + `www → apex` `308` redirect + SSR-like static menu HTML live |
| GEO: Schema & Structured Data (10%) | 45 | 92 | Full multi-entity JSON-LD coverage across all 18 indexable URLs |
| GEO: Platform Optimization (10%) | 35 | 58 | Live site canonicalized and ready for Google, Bing Copilot, ChatGPT Search, Perplexity; awaits Google re-crawl + external GBP/NAP alignment |

### Automated Checks Executed After Final Edit
1. **`npm run sync-seo`** (`backend/`): Regenerated `frontend/llms.txt`, `frontend/llms-full.txt`, `frontend/robots.txt`, `frontend/sitemap.xml`, and synced all **20 HTML files** cleanly (`exit code 0`).
2. **`npm test`** (`backend/`): **`29 passed, 0 failed`** (`2076.3353ms`), including the new regression test `GEO & SEO: llms.txt exists, static HTML menus are pre-rendered, service pages have favicons and JSON-LD` plus existing `HairSalon` + `CafeOrCoffeeShop` JSON-LD and `sitemap.xml` validation tests.
3. **Static HTML/Schema/Asset Verification Scan (`frontend/`):**
   - `about.html`: `noindex:false | title:46 | desc:142 | words:470 | ld:2(ok:true) [BreadcrumbList,AboutPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `cafe.html`: `noindex:false | title:61 (57 decoded) | desc:125 | words:1454 | ld:2(ok:true) [BreadcrumbList,Menu] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `cafe-gallery.html`: `noindex:false | title:46 | desc:127 | words:312 | ld:2(ok:true) [BreadcrumbList,CollectionPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `contact.html`: `noindex:false | title:51 | desc:143 | words:374 | ld:3(ok:true) [HairSalon,CafeOrCoffeeShop,BreadcrumbList,ContactPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `gallery.html`: `noindex:false | title:45 | desc:139 | words:263 | ld:2(ok:true) [BreadcrumbList,CollectionPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `index.html`: `noindex:false | title:54 | desc:139 | words:814 | ld:2(ok:true) [HairSalon,CafeOrCoffeeShop,WebSite] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `our-story.html`: `noindex:false | title:47 | desc:135 | words:477 | ld:2(ok:true) [BreadcrumbList,AboutPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `privacy.html`: `noindex:false | title:48 | desc:134 | words:561 | ld:2(ok:true) [BreadcrumbList,WebPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `salon.html`: `noindex:false | title:47 | desc:127 | words:455 | ld:2(ok:true) [BreadcrumbList,OfferCatalog] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `salon-gallery.html`: `noindex:false | title:47 | desc:125 | words:331 | ld:2(ok:true) [BreadcrumbList,CollectionPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `service-bridal.html`: `noindex:false | title:47 | desc:130 | words:449 | ld:2(ok:true) [BreadcrumbList,Service] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `service-colour.html`: `noindex:false | title:52 | desc:127 | words:417 | ld:2(ok:true) [BreadcrumbList,Service] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `service-grooming.html`: `noindex:false | title:49 | desc:124 | words:426 | ld:2(ok:true) [BreadcrumbList,Service] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `service-hair.html`: `noindex:false | title:45 | desc:126 | words:511 | ld:2(ok:true) [BreadcrumbList,Service] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `service-makeup.html`: `noindex:false | title:47 | desc:129 | words:444 | ld:2(ok:true) [BreadcrumbList,Service] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `service-skin.html`: `noindex:false | title:58 | desc:124 | words:555 | ld:2(ok:true) [BreadcrumbList,Service] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `services.html`: `noindex:false | title:43 | desc:138 | words:479 | ld:2(ok:true) [BreadcrumbList,OfferCatalog] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - `terms.html`: `noindex:false | title:56 | desc:133 | words:493 | ld:2(ok:true) [BreadcrumbList,WebPage] | fav:true | heroLazy:false | heroFetch:true | noDim:0`
   - Non-indexed utility pages verified: `account.html` (`noindex:true, fav:true, heroFetch:true`), `feedback.html` (`noindex:true, fav:true, heroFetch:true`), `admin.html` (`noindex:true, fav:true`).
   - Generated files verified: `robots.txt` (`362 bytes`), `sitemap.xml` (`1,763 bytes`), `llms.txt` (`3,211 bytes`), `llms-full.txt` (`15,737 bytes`).

### Live Production Checks (`https://blushnbento.com`, Commit `1a3bc72` + Vercel Domains Update)
- **`https://www.blushnbento.com/` & `https://www.blushnbento.com/service-hair.html`:** **`308 Permanent Redirect` → `https://blushnbento.com/...`** (fixed & live!)
- **`http://blushnbento.com/`:** **`308 Permanent Redirect` → `https://blushnbento.com/`**
- **`sitemap.xml` (`1,763` bytes):** **`18/18` URLs return `200 OK`** (`0` broken/redirected sitemap URLs)
- `https://blushnbento.com/` (`200 OK`): `ld=2`, `fav=True`, `heroFetch=True`
- `https://blushnbento.com/llms.txt` (`200 OK`, `3,175` chars) & `/llms-full.txt` (`200 OK`, `15,087` chars)
- `https://blushnbento.com/robots.txt` (`200 OK`, `362` bytes)
- `https://blushnbento.com/account.html`, `/admin.html`, `/feedback.html`: `200 OK` with `X-Robots-Tag: noindex, nofollow`
- `https://blushnbento.com/service-hair.html` (`200 OK`, `Botox (Starting Price)` present) & `/cafe.html` (`200 OK`, `Espresso (Hot/Iced)` present)
- **`https://blushnbento.com/api/services`:** `200 OK`, still returns **`12` rows** (6 service categories duplicated twice in Supabase `public.services`)

### Remaining Manual / Off-Site Actions (To Push SEO `90+` & GEO `85+`)
1. **Deduplicate Live Supabase `services` Table:** Delete the 6 duplicate rows in Supabase `public.services` so live `/api/services` returns 6 unique categories instead of 12.
2. **Update Off-Site NAP & Local Listings (Biggest Remaining GEO Bottleneck):** Change *103 Shivay Complex* to *Kshatriya Punch Vadi, opp. Kolaji ice cream, near Step Fun Shoes, Junathana, Madhumati Colony, Navsari, Gujarat 396445* on **Justdial**, **IDBF**, **TweakMyStyle**, **DreamWeddingHub**, **Google Business Profile**, **Bing Places**, and **Apple Business Connect**, then click **Request Indexing** on key URLs in **Google Search Console**. *(Note: run `npm run sync-seo` in `backend/` whenever `backend/src/db/menuData.js` is modified.)*

---
Built with Claude SEO — Open Source by [AgriciDaniel](https://github.com/AgriciDaniel/claude-seo). Subscribe for updates at [agricidaniel.com](https://agricidaniel.com)
