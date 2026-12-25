# MT Motors — website, used-car marketplace and PWA

Production-ready website and installable mobile app for **MT Motors**, Meerut Road, Tatiri, Baghpat (Uttar Pradesh).

It combines a used-car marketplace, a "sell your car" enquiry flow and a car service/repair centre, with a secure
admin dashboard for managing inventory, services, reviews, SEO and business settings.

Everything the site shows about the business comes from the verified Google Business Profile details in
`shared/site.ts` / `shared/defaults.ts`, or from content entered in the admin dashboard. There is **no seeded
inventory, no invented prices and no fabricated reviews** — the database starts empty and the site shows an honest
empty state until real cars are added.

---

## Stack

| Layer      | Choice                                                       |
| ---------- | ------------------------------------------------------------ |
| Frontend   | React 19 + TypeScript + Vite (client-side routing, code split) |
| Backend    | Cloudflare Worker + Hono                                     |
| Database   | Cloudflare D1 (SQLite)                                       |
| Images     | Cloudflare R2 (streamed through `/media/*`)                  |
| Hosting    | Cloudflare Workers (static assets + Worker in one deployment) |
| PWA        | Web App Manifest + custom service worker + offline screen    |

Why a Worker in front of the SPA: every page is server-rendered with its own `<title>`, meta description,
canonical, Open Graph tags, JSON-LD (AutoDealer/AutoRepair, Product/Car, BreadcrumbList) and a crawlable
`<noscript>` summary for car detail pages. React then hydrates the same shell for the app-like experience.

---

## Local development

Requirements: Node 20+ and npm.

```bash
npm install

# 1. create the local D1 schema + service content (once)
npm run db:migrate

# 2. build the frontend and run the Worker (API + assets + SEO shell)
npm run build
npm run preview        # http://127.0.0.1:8787
```

For UI work with hot reload, run two terminals:

```bash
npx wrangler dev --port 8787        # API, media and SEO shell
npm run dev                         # Vite on http://127.0.0.1:5173 (proxies /api and /media)
```

Other scripts:

```bash
npm run typecheck      # app + worker TypeScript
npm run build          # typecheck + production build into dist/
npm run icons          # regenerate PWA icons (pure Node, no image deps)
npm run fonts          # re-download the self-hosted Inter/Sora woff2 files
npm run deploy         # build + wrangler deploy
```

### Production D1

The `DB` binding points to the remote `mt-motors-db` database in the Asia-Pacific region. Its initial schema and
service seed migrations have been applied. Apply future production migrations with `npm run db:migrate:remote`;
`npm run db:migrate` only updates the local development database.

### First run: create the administrator

Before first-run setup, set a unique, high-entropy `ADMIN_SETUP_SECRET` Worker secret with
`npx wrangler secret put ADMIN_SETUP_SECRET`. Do not commit the value or share it with visitors. Open `/admin` and
provide this secret in the one-time **Create the administrator account** form. The setup endpoint rejects requests
without the configured secret, rate limits invalid attempts, and creates at most one administrator even if setup
requests race. The password is hashed with PBKDF2-SHA256 (100,000 iterations, per-account salt) and the session is
stored in an HttpOnly cookie. There are no default credentials.

For local development, put `ADMIN_SETUP_SECRET=<your-local-secret>` in the ignored `.dev.vars` file before starting
Wrangler. Never use a production setup secret in local development.

After that, `/admin` is a normal sign-in screen. Attempts are rate limited (8 failures per email+IP in 15 minutes).

---

## Admin guide

`/admin` → sign in. The dashboard is a separate layout from the customer site and is `noindex`.

**Overview** — totals (available, reserved, sold, inactive, featured, photos) plus WhatsApp/call CTA clicks when
tracking data exists.

**Cars** — the full inventory.

- **Add car**: choose from common makes and models seen in Tier-2 markets, or select **Other** to enter an uncommon
  make/model manually. Suggested models include affordable new-car options and older used-car favourites; actual
  prices vary by year and variant. Popular models also provide variant, year, colour and engine suggestions; all
  suggestion fields remain editable and should be checked against the vehicle documents. A guided wizard separates
  vehicle details, specifications, pricing, description and photos. Make and model are required;
  body type is inferred for catalog models, while URL slugs and search metadata are generated automatically. Existing
  URLs are preserved when editing a listing. Other details are optional and only appear on the site when filled
  (variant, years, price, negotiable flag, fuel, transmission, kilometres, ownership, colour, registration state,
  engine, condition, location, description, features). After creating a car, choose to upload photos, add another car,
  preview the listing, or return to inventory. The live listing preview is hidden on mobile and tablet widths.
- **Photos**: upload up to 12 at a time. Images are resized (max 1600 px) and re-encoded to WebP in the browser before
  upload, then validated again server-side (type sniffing, 8 MB limit) and stored in R2. Set the primary photo, reorder
  with the arrows, or delete. The first photo is used on cards, social previews and the detail page.
- **Status**: `Available` (in inventory), `Reserved` (still listed, flagged), `Sold` (removed from inventory), or
  `Inactive` (hidden draft — the URL returns 404). Changing status is instant; no redeploy.
- **Featured**: toggles the homepage “Featured cars” section.
- **Sold Cars gallery**: optionally display a sold car on `/sold` for credibility and SEO.
- **Delete**: confirmation modal; removes the listing and its photos from R2.

**Services** — edit the four workshop services (title, summary, description, image, order, visibility), add new ones or
hide them. These drive the services page, homepage section and footer.

**Reviews** — the admin can view and remove legacy review copies but cannot add new ones. The homepage fetches live
Google reviews from Places API (New) on demand; review content is not persisted or cached. The Place ID is configured
as `GOOGLE_PLACES_PLACE_ID` in `wrangler.jsonc`. Enable Places API and billing in Google Cloud, restrict the server
key to Places API, then add it with `npx wrangler secret put GOOGLE_PLACES_API_KEY` (Wrangler deploys the secret
immediately). Never put the key in frontend code or commit it. The API returns Google's limited review set and may
incur usage charges; configure an appropriate Google Cloud quota.

**Settings** — business name, phone, WhatsApp number, email, hours, full address and map query, Google/Justdial/social
links, hero headline + supporting text + poster/video URLs, announcement strip, homepage banners, default SEO
title/description/OG image, and the highlight colour used across the design system.

### Enquiry tracking

Every WhatsApp and Call CTA records an anonymous click (`POST /api/public/events` — type + car slug only, no personal
data). Counts appear in the dashboard once clicks exist. This is the only analytics in the project.

---

## WhatsApp and phone behaviour

All links are generated from the admin settings, so changing the number updates the whole site.

| Where              | Prefilled message                                                                 |
| ------------------ | --------------------------------------------------------------------------------- |
| General enquiry    | Hinglish greeting, website-visit mention, and request for car/service information |
| Car listing        | Hinglish enquiry mentioning the website visit, car name, and listing URL           |
| Sell your car      | Hinglish sale enquiry mentioning the website visit; optional car details are included |
| Service enquiry    | Hinglish service/repair enquiry mentioning the website visit                        |
| Breakdown          | Hinglish breakdown message mentioning the website visit                             |

Every prefilled message uses Roman-script Hinglish and says the sender visited the website, regardless of the selected
site language. Messages are URL-encoded with `encodeURIComponent`. Phone CTAs use `tel:` links.

---

## SEO

- Unique title/description/canonical per route, injected server-side by the Worker.
- Open Graph + Twitter card metadata, per-car OG image (primary photo).
- JSON-LD: `AutoDealer` + `AutoRepair` + `LocalBusiness`, `WebSite` with SearchAction, `Product`/`Car` with `Offer`
  (only populated fields), `BreadcrumbList`, and a `Service` list on `/services`.
- `/sitemap.xml` (static pages + every non-inactive car, with `lastmod`) and `/robots.txt` (admin disallowed).
- `/llms.txt` summarizes the public pages and verified business details; the homepage also supports `Accept: text/markdown`
  and publishes an alternate-format `Link` header.
- Car detail pages are clean, stable URLs (`/cars/make-model-year`), with a crawlable `<noscript>` summary.
- The homepage includes a no-JavaScript content fallback, and its car search form exposes a declarative agent action.
- Local content is written naturally for Tatiri/Baghpat; no thin location pages.

Set `SITE_URL` in `wrangler.jsonc` to the production origin so canonicals and the sitemap always use the real domain
(left empty, it falls back to the request origin).

---

## PWA

- `public/manifest.webmanifest` with maskable icons, shortcuts and standalone display.
- `public/sw.js`: precaches the shell + offline screen, network-first for navigations, cache-first for hashed assets
  and `/media/*`. `/api/*` and `/admin/*` are never cached.
- `public/offline.html`: branded offline screen with call/WhatsApp actions.
- Install prompt works on Android/Chrome and iOS/Safari (“Add to Home Screen”); the app opens without browser chrome.

---

## Deployment (Cloudflare)

```bash
# 1. create the resources (once)
npx wrangler d1 create mt-motors-db
npx wrangler r2 bucket create mt-motors-media
```

Copy the printed `database_id` into `wrangler.jsonc` → `d1_databases[0].database_id`, and set `vars.SITE_URL` to the
production origin.

```bash
# 2. apply migrations to the remote database
npm run db:migrate:remote

# 3. build and deploy
npm run deploy
```

Add the custom domain in the Cloudflare dashboard (Workers → mt-motors → Settings → Domains & Routes). Then:

1. Open `https://<domain>/admin` and create the administrator account.
2. Add the first cars, photos and settings.
3. Submit `https://<domain>/sitemap.xml` in Google Search Console and confirm the Google Business Profile website link.

**Notes**

- No secrets are required. Admin credentials live only in D1 (hashed); there are no API keys in the frontend.
- `wrangler dev` runs against local D1/R2 state in `.wrangler/`, separate from production.
- Back up production data with `npx wrangler d1 export mt-motors-db --remote --output backup.sql`.
- R2 object keys are UUID-based and served immutable; deleting a listing removes its objects.

---

## Placeholder assets to replace

The cinematic hero, category cards and service photos in `public/img/` are generic automotive imagery used as art
direction — they are **not** MT Motors inventory. Replace them from the dashboard:

- **Hero video** (optional): Settings → Homepage hero → desktop/mobile MP4 URLs. Use a 6–12 s, muted, H.264 clip under
  ~4 MB. Until one is set, the poster image is shown with a slow cinematic pan; slow connections and
  `prefers-reduced-motion` always fall back to the poster.
- **Service photos**: Admin → Services → Service image (upload per service).
- **Homepage banners / social image**: Admin → Settings.

---

## Project structure

```
migrations/            D1 schema + default service content
shared/                Types, business constants, defaults, SEO metadata helpers
worker/
  index.ts             Routing, security headers/CSP, SEO shell injection, sitemap, robots
  api.ts               Public read APIs + enquiry click tracking
  admin.ts             Authenticated management (cars, images, services, review copies, settings)
  auth.ts              PBKDF2 hashing, sessions, rate limiting, same-origin checks
  db.ts                Row mapping and shared queries
  media.ts             R2 streaming
  seo.ts               JSON-LD, head tags, noscript fallback, sitemap
src/
  pages/               Home, Cars, CarDetail, SoldCars, SellCar, Services, Contact, 404
  pages/admin/         Dashboard: overview, cars, car form, services, reviews, settings
  components/          Header, bottom nav, car card, hero media, icons
  lib/                 API client, contact links, site context, image compression, meta hook
  styles/              Design system (base), site, admin
public/                Manifest, service worker, offline page, icons, fonts, imagery
```

---

## Accessibility & performance notes

- Semantic landmarks, skip link, visible focus rings, 44 px+ touch targets, labelled form fields and icon buttons.
- `prefers-reduced-motion` disables reveal animations, hero Ken Burns, tilt effects and the video background.
- Lazy-loaded below-the-fold images, eager/high-priority hero poster, WebP/AVIF support, immutable caching for media,
  hashed asset filenames, route-level code splitting (the whole admin dashboard is a separate chunk).
- Self-hosted fonts (no third-party requests) with `font-display: swap` and preloaded poster on the homepage.
