import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv, Env } from './env';
import { randomHex } from './auth';
import { carsWithImages, getServices, getSettings } from './db';
import type { CarRow } from './db';
import { publicApi } from './api';
import { ValidationError } from './validate';
import { adminApi } from './admin';
import { mediaRoutes } from './media';
import { carMeta, pageMeta } from '../shared/meta';
import {
  aboutFallback,
  aboutPageSchema,
  breadcrumbSchema,
  carSchema,
  dealerSchema,
  homeFallback,
  homeMarkdown,
  llmsTxt,
  renderCarsFallback,
  renderCarFallback,
  renderContactFallback,
  renderHead,
  renderSellFallback,
  renderServicesFallback,
  renderSoldCarsFallback,
  robotsTxt,
  servicesSchema,
  sitemapXml,
  websiteSchema,
} from './seo';

const app = new Hono<AppEnv>();

const STATIC_PREFIXES = ['/assets/', '/icons/', '/fonts/', '/img/'];
const STATIC_FILES = new Set(['/manifest.webmanifest', '/sw.js', '/favicon.ico', '/offline.html']);

function isStaticAsset(pathname: string): boolean {
  if (STATIC_FILES.has(pathname)) return true;
  if (STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  return /\.[a-zA-Z0-9]{2,6}$/.test(pathname);
}

function staticAssetCacheControl(pathname: string): string {
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (pathname === '/sw.js') return 'no-cache';
  return 'public, max-age=86400, stale-while-revalidate=604800';
}

function siteOrigin(c: { env: Env; req: { url: string } }): string {
  const configured = c.env.SITE_URL?.trim();
  if (configured && /^https?:\/\//.test(configured)) return configured.replace(/\/+$/, '');
  return new URL(c.req.url).origin;
}

function latestLastmod(...values: (string | null | undefined)[]): string | undefined {
  let latest = 0;
  for (const value of values) {
    if (!value) continue;
    const timestamp = Date.parse(value);
    if (Number.isFinite(timestamp) && timestamp > latest) latest = timestamp;
  }
  return latest ? new Date(latest).toISOString().slice(0, 10) : undefined;
}

function csp(nonce: string): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "script-src 'self' 'nonce-" + nonce + "'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob: https:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "form-action 'self'",
    'frame-src https://www.google.com https://maps.google.com https://www.google.co.in',
  ].join('; ');
}

app.use('*', async (c, next) => {
  c.set('nonce', randomHex(16));
  await next();
  const response = c.res;
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if ((headers.get('Content-Type') ?? '').includes('text/html')) {
    headers.set('Content-Security-Policy', csp(c.get('nonce')));
    headers.append('Link', '</llms.txt>; rel="alternate"; type="text/markdown"');
    if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-cache');
  }
  c.res = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});

app.get('/api/health', (c) => c.json({ ok: true, service: 'mt-motors' }));
app.route('/api/public', publicApi);
app.route('/api/admin', adminApi);
app.route('/media', mediaRoutes);

/* ------------------------------------------------------------------ */
/* Dynamic SEO endpoints                                               */
/* ------------------------------------------------------------------ */

app.get('/robots.txt', (c) => {
  c.header('Content-Type', 'text/plain; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=3600');
  return c.body(robotsTxt(siteOrigin(c)));
});

app.get('/llms.txt', async (c) => {
  c.header('Content-Type', 'text/markdown; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=3600');
  return c.body(llmsTxt(await getSettings(c.env), siteOrigin(c)));
});

app.get('/sitemap.xml', async (c) => {
  const siteUrl = siteOrigin(c);
  const [cars, settings, services] = await Promise.all([
    c.env.DB.prepare(
      "SELECT slug, updated_at, status, show_in_sold_gallery FROM cars WHERE status IN ('available', 'reserved') OR (status = 'sold' AND show_in_sold_gallery = 1)",
    ).all<Pick<CarRow, 'slug' | 'updated_at' | 'status' | 'show_in_sold_gallery'>>(),
    c.env.DB.prepare("SELECT updated_at FROM settings WHERE key = 'site' LIMIT 1").first<{
      updated_at: string;
    }>(),
    c.env.DB.prepare('SELECT MAX(updated_at) AS updated_at FROM services WHERE visible = 1').first<{
      updated_at: string | null;
    }>(),
  ]);
  const rows = cars.results ?? [];
  const settingsLastmod = latestLastmod(settings?.updated_at);
  const inventoryLastmod = latestLastmod(
    ...rows
      .filter((row) => row.status === 'available' || row.status === 'reserved')
      .map((row) => row.updated_at),
  );
  const soldLastmod = latestLastmod(
    ...rows.filter((row) => row.status === 'sold').map((row) => row.updated_at),
  );
  const entries = [
    { path: '/', lastmod: latestLastmod(settings?.updated_at, inventoryLastmod) },
    { path: '/about', lastmod: settingsLastmod },
    { path: '/cars', lastmod: inventoryLastmod },
    { path: '/sell', lastmod: settingsLastmod },
    { path: '/services', lastmod: latestLastmod(settings?.updated_at, services?.updated_at) },
    { path: '/contact', lastmod: settingsLastmod },
    { path: '/sold', lastmod: soldLastmod },
    ...rows.map((row) => ({
      path: `/cars/${row.slug}`,
      lastmod: latestLastmod(row.updated_at),
    })),
  ];

  c.header('Content-Type', 'application/xml; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=1800, stale-while-revalidate=3600');
  return c.body(sitemapXml(entries, siteUrl));
});

/* ------------------------------------------------------------------ */
/* React shell with per-route metadata                                 */
/* ------------------------------------------------------------------ */

let templatePromise: Promise<string> | null = null;

async function getTemplate(env: Env, requestUrl: string): Promise<string> {
  if (!templatePromise) {
    templatePromise = (async () => {
      const target = new URL('/index.html', requestUrl).toString();
      const res = await env.ASSETS.fetch(new Request(target));
      if (!res.ok) {
        return '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><p>The site is being built. Please try again shortly.</p></body></html>';
      }
      return res.text();
    })();
  }
  return templatePromise;
}

function injectShell(template: string, head: string, fallback?: string): string {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/i, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/i, '');
  html = html.replace('</head>', `    ${head}\n  </head>`);
  if (fallback) {
    html = html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${fallback}</div>`);
  }
  return html;
}

app.on(['GET', 'HEAD'], '*', async (c) => {
  const url = new URL(c.req.url);
  const pathname = url.pathname !== '/' ? url.pathname.replace(/\/+$/, '') : '/';

  if (pathname.startsWith('/api/')) {
    return c.json({ ok: false, error: 'Not found' }, 404);
  }

  if (pathname === '/index.html') {
    return new Response(null, {
      status: 301,
      headers: { Location: `${siteOrigin(c)}/` },
    });
  }

  if (isStaticAsset(pathname)) {
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (asset.status !== 404) {
      const headers = new Headers(asset.headers);
      headers.set('Cache-Control', staticAssetCacheControl(pathname));
      return new Response(asset.body, {
        status: asset.status,
        statusText: asset.statusText,
        headers,
      });
    }
  }

  const env = c.env;
  const siteUrl = siteOrigin(c);
  const nonce = c.get('nonce');

  if (
    pathname === '/' &&
    (c.req.header('Accept') ?? '').toLowerCase().includes('text/markdown')
  ) {
    c.header('Content-Type', 'text/markdown; charset=utf-8');
    c.header('Cache-Control', 'public, max-age=300');
    return c.body(homeMarkdown(await getSettings(env), siteUrl));
  }

  // Admin dashboard shell — never indexed.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const template = await getTemplate(env, c.req.url);
    const head = renderHead({
      title: `Admin | ${'MT Motors'}`,
      description: 'MT Motors administration.',
      canonical: `${siteUrl}/admin`,
      ogImage: '/img/hero-poster.jpg',
      noindex: true,
      settings: await getSettings(env),
      siteUrl,
      nonce,
      jsonLd: [],
      path: pathname,
    });
    return c.html(injectShell(template, head), 200);
  }

  const settings = await getSettings(env);
  const jsonLd: Record<string, unknown>[] = [dealerSchema(settings, siteUrl), websiteSchema(settings, siteUrl)];

  if (pathname === '/about') {
    jsonLd.push(aboutPageSchema(settings, siteUrl));
  }

  // Vehicle detail page.
  const carMatch = /^\/cars\/([a-z0-9][a-z0-9-]{0,90})$/.exec(pathname);
  if (carMatch) {
    const row = await env.DB.prepare('SELECT * FROM cars WHERE slug = ? LIMIT 1')
      .bind(carMatch[1])
      .first<CarRow>();
    if (!row || row.status === 'inactive') {
      return notFound(c, settings, siteUrl, nonce, pathname);
    }
    const [car] = await carsWithImages(env, [row]);
    const meta = carMeta(car, settings, siteUrl);
    if (car.status === 'sold' && !car.showInSoldGallery) meta.noindex = true;
    jsonLd.push(carSchema(car, settings, siteUrl));
    jsonLd.push(
      breadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Cars', path: '/cars' },
          { name: car.make, path: `/cars?make=${encodeURIComponent(car.make)}` },
          { name: `${car.make} ${car.model}`, path: `/cars/${car.slug}` },
        ],
        siteUrl,
      ),
    );
    const head = renderHead({
      title: meta.title,
      description: meta.description,
      canonical: meta.canonical,
      ogImage: meta.ogImage,
      ogImageAlt: meta.ogImageAlt,
      noindex: meta.noindex,
      settings,
      siteUrl,
      nonce,
      jsonLd,
      path: pathname,
    });
    const template = await getTemplate(env, c.req.url);
    return c.html(injectShell(template, head, renderCarFallback(car, settings, siteUrl)), 200);
  }

  const knownPages = new Set(['/', '/about', '/cars', '/sell', '/services', '/contact', '/sold']);
  if (!knownPages.has(pathname)) {
    return notFound(c, settings, siteUrl, nonce, pathname);
  }

  if (pathname === '/services') {
    jsonLd.push(servicesSchema(await getServices(env, true), settings, siteUrl));
  }
  if (pathname !== '/') {
    const labels: Record<string, string> = {
      '/about': 'About',
      '/cars': 'Cars',
      '/sell': 'Sell Your Car',
      '/services': 'Services',
      '/contact': 'Contact',
      '/sold': 'Sold Cars',
    };
    jsonLd.push(
      breadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: labels[pathname] ?? pathname, path: pathname },
        ],
        siteUrl,
      ),
    );
  }

  const meta = pageMeta(pathname, settings, siteUrl);
  const head = renderHead({
    title: meta.title,
    description: meta.description,
    canonical: meta.canonical,
    ogImage: meta.ogImage,
    noindex: meta.noindex,
    settings,
    siteUrl,
    nonce,
    jsonLd,
    path: pathname,
  });
  const template = await getTemplate(env, c.req.url);
  let fallback: string | undefined;
  if (pathname === '/') {
    fallback = homeFallback(settings, siteUrl);
  } else if (pathname === '/about') {
    fallback = aboutFallback(settings, siteUrl);
  } else if (pathname === '/cars') {
    const rows = await env.DB.prepare(
      "SELECT * FROM cars WHERE status IN ('available', 'reserved') ORDER BY featured DESC, created_at DESC LIMIT 200",
    ).all<CarRow>();
    fallback = renderCarsFallback(await carsWithImages(env, rows.results ?? []), settings, siteUrl);
  } else if (pathname === '/sold') {
    const rows = await env.DB.prepare(
      "SELECT * FROM cars WHERE status = 'sold' AND show_in_sold_gallery = 1 ORDER BY updated_at DESC LIMIT 60",
    ).all<CarRow>();
    fallback = renderSoldCarsFallback(await carsWithImages(env, rows.results ?? []), settings, siteUrl);
  } else if (pathname === '/sell') {
    fallback = renderSellFallback(settings, siteUrl);
  } else if (pathname === '/services') {
    fallback = renderServicesFallback(await getServices(env, true), settings, siteUrl);
  } else if (pathname === '/contact') {
    fallback = renderContactFallback(settings, siteUrl);
  }
  return c.html(injectShell(template, head, fallback), 200);
});

async function notFound(
  c: Context<AppEnv>,
  settings: Awaited<ReturnType<typeof getSettings>>,
  siteUrl: string,
  nonce: string,
  pathname: string,
) {
  const head = renderHead({
    title: `Page not found | ${settings.businessName}`,
    description: `This page could not be found. Explore used cars at ${settings.businessName}, ${settings.address.city}.`,
    canonical: `${siteUrl}${pathname}`,
    ogImage: settings.seo.ogImage,
    noindex: true,
    settings,
    siteUrl,
    nonce,
    jsonLd: [],
    path: pathname,
  });
  const template = await getTemplate(c.env, c.req.url);
  return c.html(injectShell(template, head), 404);
}

app.notFound((c) => c.json({ ok: false, error: 'Not found' }, 404));

app.onError((error, c) => {
  // Validation failures raised anywhere in the API surface always come back as
  // a 400 with per-field messages rather than an opaque 500.
  if (error instanceof ValidationError) {
    return c.json(
      { ok: false, error: 'Please check the highlighted fields', fields: error.fields },
      400,
    );
  }
  console.error('Unhandled error', error);
  if (c.req.path.startsWith('/api/')) {
    return c.json({ ok: false, error: 'Something went wrong. Please try again.' }, 500);
  }
  return new Response(
    `<!doctype html><html><head><title>Error</title><meta name="robots" content="noindex"></head><body style="background:#0a0b0d;color:#f4f5f7;font-family:system-ui;padding:2rem"><h1>Something went wrong</h1><p>Please refresh the page or call <a style="color:#c8a46a" href="tel:+919045335732">+91 90453 35732</a>.</p></body></html>`,
    { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
});

export default app;
