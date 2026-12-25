# MT Motors — website, used-car marketplace and PWA

Website and installable app for **MT Motors**, Meerut Road, Tatiri, Baghpat (Uttar Pradesh): used cars for sale, a
"sell your car" enquiry flow, the workshop's services, and an admin dashboard.

The database starts empty. Nothing is invented: no sample cars, prices or reviews.

## Stack

| Layer    | Choice                                                            |
| -------- | ----------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite                                        |
| Server   | Node.js 22.13 or newer (24 recommended) with Hono                 |
| Database | SQLite, through Node's built-in `node:sqlite`; one file            |
| Photos   | Ordinary files in the data folder, served at `/media/*`            |
| Hosting  | Hostinger Node.js web app                                         |

The server adds each page's title, description, structured data and readable text to the HTML, so search engines and
visitors without JavaScript see real content.

## Local development

```bash
npm install
cp .env.example .env      # then set ADMIN_SETUP_SECRET (at least 16 characters)
npm run build
npm start                 # http://127.0.0.1:3000
```

For live reload, run `npm run dev:server` and `npm run dev` in two terminals and open http://127.0.0.1:5173.

```bash
npm run typecheck
npm test                  # runs the built server, so build first
npm run check             # typecheck, build and test
npm run fonts             # download the Inter and Sora font files again
```

## Settings (environment variables)

| Name                      | Needed    | Purpose                                                              |
| ------------------------- | --------- | -------------------------------------------------------------------- |
| `SITE_URL`                | Live site | `https://mtmotorsbpt.in`. Turns on HTTPS and www redirects           |
| `ADMIN_SETUP_SECRET`      | Yes       | 16+ random characters. Creates the admin and resets its password     |
| `DATA_DIR`                | Advised   | Database and photos. Must be outside the app folder                  |
| `GOOGLE_PLACES_API_KEY`   | Optional  | Google reviews on the homepage                                       |
| `GOOGLE_PLACES_PLACE_ID`  | Optional  | Google reviews on the homepage                                       |
| `PORT`                    | No        | Set by Hostinger                                                     |

## Deploying to Hostinger

1. In hPanel choose **Websites → Add Website → Push your code, we host it**, then connect the Git repository or upload an
   archive of this folder without `node_modules`, `.git`, `dist`, `data` and `.env`.
2. Use these build settings:

   | Field            | Value                  |
   | ---------------- | ---------------------- |
   | Application type | Hono                   |
   | Node version     | 24                     |
   | Build script     | `build`                |
   | Entry file       | `dist/server/index.js` |

3. Set the environment variables above. **A deploy replaces the app folder**, so point `DATA_DIR` at a folder outside it,
   such as `/home/<username>/mt-motors-data`. That is also the default when it is not set.
4. Open `/admin` and create the administrator with the setup secret.
5. Add a test car with a photo, redeploy, and check both are still there before adding the real stock.
6. Point the domain at Hostinger, then submit `/sitemap.xml` in Google Search Console.

Database changes in `migrations/` are applied automatically when the server starts.

Keep copies of the data folder: it holds every listing, setting and photo. Stop the app first, or copy the
`.sqlite`, `.sqlite-wal` and `.sqlite-shm` files together.

## Security

- Passwords are hashed with PBKDF2-SHA256 (600,000 rounds). Sessions last 7 days, in an HttpOnly cookie, and signing out
  ends them on the server.
- Initial setup and setup-secret password resets require the administrator to choose a new password before using the dashboard.
- Sign-in allows 8 failures per 15 minutes from one address and 40 per account.
- Changes are accepted only from the site itself. Uploads are checked by content, not by file name.
- **Forgotten password:** `/admin` → *Forgot password?* → setup secret and a temporary password, then change it after signing in.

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
  upload, then checked again on the server (8 MB limit). If one file is not a valid image, none of that batch is saved. Set the primary photo, reorder
  with the arrows, or delete. The first photo is used on cards, social previews and the detail page.
- **Status**: `Available` (in inventory), `Reserved` (still listed, flagged), `Sold` (removed from inventory), or
  `Inactive` (hidden draft — the URL returns 404). Changing status is instant; no redeploy.
- **Featured**: puts the car in the homepage section. While nothing is featured, the newest cars are shown.
- **Search title and description**: optional, in the Description step. Left blank, they are written from the car details.
- **Duplicates**: adding a car that matches an existing listing asks for confirmation first.
- **Sold Cars gallery**: optionally display a sold car on `/sold` for credibility and SEO.
- **Delete**: confirmation modal; removes the listing and its photos.

**Services** — edit the four workshop services (title, summary, description, image, order, visibility), add new ones or
hide them. These drive the services page, homepage section and footer.

**Reviews** — the admin can view and remove legacy review copies but cannot add new ones. The homepage fetches live
Google reviews from Places API (New) on demand; review content is not persisted or cached. Set
`GOOGLE_PLACES_PLACE_ID` and `GOOGLE_PLACES_API_KEY` in the hosting environment. In Google Cloud, enable Places API (New)
and billing, restrict the key to that API, and set a quota, because calls can cost money. Without a key the homepage
links to the Google profile instead.

**Settings** — business name, phone, WhatsApp number, email, hours, address and map, Google/Justdial/social links,
homepage heading, announcement strip, default search title/description/share image, highlight colour, and the admin
password. Images must be uploaded; links to images on other websites are refused because the page blocks them.

### Enquiry tracking

Every WhatsApp and Call CTA records an anonymous click (`POST /api/public/events` — type and car only, no personal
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

- Per-page title, description, canonical address, share image and structured data, plus `/sitemap.xml`, `/robots.txt` and
  `/llms.txt`.
- Sold cars that are not in the Sold Cars gallery, and drafts, are kept out of search results.
- Sitemap `lastmod` values include the production build date and are refreshed on deploy.
- `/terms` provides the website's draft Terms of Use; review them with the business's legal adviser before relying on them.

## Agent integrations

- The homepage vehicle-search form advertises the `search_cars` WebMCP tool to supporting browsers.
- `/.well-known/mcp/server-card.json` provides a compatibility discovery card, and
  `/.well-known/ai-catalog.json` links to the current card at `/mcp/server-card`.
- The stateless Streamable HTTP endpoint at `/mcp` exposes read-only `search_cars` and `get_car_details` tools.
  Public listing data only; the endpoint does not expose admin functions or hidden listings.

## Offline app

`public/sw.js` keeps recently viewed pages and images (with limits) and shows `offline.html` otherwise. The API and the
dashboard are never stored. Raise `VERSION` in that file when changing how it caches.

## Images to replace

The service photos and share images in `public/img/` are general car pictures, not MT Motors stock. Replace the
service photos in **Admin → Services** and the share image in **Admin → Settings**.

## Project structure

```
migrations/     Database tables and the four default services
shared/         Types, business details, defaults and page metadata used by both sides
server/         index.ts (startup), app.ts (pages, redirects, headers), api.ts (public), admin.ts (dashboard),
                auth.ts, database.ts, db.ts (queries), storage.ts and media.ts (photos), static.ts, seo.ts
src/            React app: pages/, pages/admin/, components/, lib/, styles/
public/         Icons, fonts, images, manifest, service worker, offline page
tests/          End-to-end tests against the built server
```
