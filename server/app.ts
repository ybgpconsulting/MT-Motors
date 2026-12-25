import { Hono } from 'hono';
import type { Context } from 'hono';
import { compress } from 'hono/compress';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AppEnv, Env } from './env';
import { randomHex } from './auth';
import { carsWithImages, getSettings } from './db';
import type { CarRow } from './db';
import { loadBootstrap, publicApi } from './api';
import { ValidationError } from './validate';
import { adminApi } from './admin';
import { mediaRoutes } from './media';
import { mcpApi, legacyMcpServerCard } from './mcp';
import { serveStatic } from './static';
import type { Car, PublicBootstrap } from '../shared/types';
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
  termsFallback,
  websiteSchema,
} from './seo';

export const app = new Hono<AppEnv>();
declare const __BUILD_DATE__: string;

const STATIC_PREFIXES = ['/assets/', '/icons/', '/fonts/', '/img/'];
const STATIC_FILES = new Set(['/manifest.webmanifest', '/sw.js', '/favicon.ico', '/offline.html']);

function isStaticAsset(pathname: string): boolean {
  if (STATIC_FILES.has(pathname)) return true;
  if (STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  return /\.[a-zA-Z0-9]{2,6}$/.test(pathname);
}

function siteOrigin(c: { env: Env; req: { url: string } }): string {
  return c.env.siteUrl || new URL(c.req.url).origin;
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
    "media-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "form-action 'self'",
    'frame-src https://www.google.com https://maps.google.com https://www.google.co.in',
  ].join('; ');
}

app.use('*', compress());

/** One address per page: HTTPS, no www, no trailing slash. */
app.use('*', async (c, next) => {
  const { siteUrl } = c.env;
  const url = new URL(c.req.url);
  const host = c.req.header('Host') ?? url.host;
  const read = c.req.method === 'GET' || c.req.method === 'HEAD';

  let origin = '';
  if (siteUrl && host === `www.${new URL(siteUrl).host}`) origin = siteUrl;
  else if (siteUrl.startsWith('https://') && c.req.header('X-Forwarded-Proto') === 'http') origin = `https://${host}`;

  // Collapsing leading slashes keeps "//other-site" from becoming a redirect to it.
  const pathname = read ? `/${url.pathname.replace(/^\/+|\/+$/g, '')}` : url.pathname;
  if (origin || pathname !== url.pathname) {
    return c.redirect(`${origin}${pathname}${url.search}`, read ? 301 : 308);
  }
  await next();
});

app.use('*', async (c, next) => {
  c.set('nonce', randomHex(16));
  await next();
  const response = c.res;
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (c.env.siteUrl.startsWith('https://')) headers.set('Strict-Transport-Security', 'max-age=31536000');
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
app.route('/mcp', mcpApi);

app.get('/.well-known/mcp/server-card.json', (c) => {
  c.header('Cache-Control', 'public, max-age=3600');
  return c.json(legacyMcpServerCard(siteOrigin(c)));
});

app.get('/.well-known/ai-catalog.json', (c) => {
  const siteUrl = siteOrigin(c);
  c.header('Content-Type', 'application/ai-catalog+json; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=3600');
  return c.body(
    JSON.stringify({
      specVersion: '1.0',
      entries: [
        {
          identifier: 'urn:air:mtmotorsbpt.in:mcp:vehicle-inventory',
          type: 'application/mcp-server-card+json',
          url: `${siteUrl}/mcp/server-card`,
        },
      ],
    }),
  );
});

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
    c.env.db.all<Pick<CarRow, 'slug' | 'updated_at' | 'status' | 'show_in_sold_gallery'>>("SELECT slug, updated_at, status, show_in_sold_gallery FROM cars WHERE status IN ('available', 'reserved') OR (status = 'sold' AND show_in_sold_gallery = 1)"),
    c.env.db.first<{
      updated_at: string;
    }>("SELECT updated_at FROM settings WHERE key = 'site'"),
    c.env.db.first<{
      updated_at: string | null;
    }>('SELECT MAX(updated_at) AS updated_at FROM services WHERE visible = 1'),
  ]);
  const rows = cars;
  const settingsLastmod = latestLastmod(settings?.updated_at, __BUILD_DATE__);
  const inventoryLastmod = latestLastmod(
    __BUILD_DATE__,
    ...rows
      .filter((row) => row.status === 'available' || row.status === 'reserved')
      .map((row) => row.updated_at),
  );
  const soldLastmod = latestLastmod(
    __BUILD_DATE__,
    ...rows.filter((row) => row.status === 'sold').map((row) => row.updated_at),
  );
  const entries = [
    { path: '/', lastmod: latestLastmod(settings?.updated_at, inventoryLastmod) },
    { path: '/about', lastmod: settingsLastmod },
    { path: '/cars', lastmod: inventoryLastmod },
    { path: '/sell', lastmod: settingsLastmod },
    { path: '/services', lastmod: latestLastmod(__BUILD_DATE__, settings?.updated_at, services?.updated_at) },
    { path: '/contact', lastmod: settingsLastmod },
    { path: '/sold', lastmod: soldLastmod },
    { path: '/terms', lastmod: __BUILD_DATE__ },
    ...rows.map((row) => ({
      path: `/cars/${row.slug}`,
      lastmod: latestLastmod(row.updated_at, __BUILD_DATE__),
    })),
  ];

  c.header('Content-Type', 'application/xml; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=1800, stale-while-revalidate=3600');
  return c.body(sitemapXml(entries, siteUrl));
});

/* ------------------------------------------------------------------ */
/* React shell with per-route metadata                                 */
/* ------------------------------------------------------------------ */

/** Data the page needs first, embedded so React can draw it without a loading state. */
interface InitialData {
  bootstrap: PublicBootstrap;
  car?: Car;
  cars?: Car[];
  sold?: Car[];
}

let template: string | null = null;

async function getTemplate(env: Env): Promise<string> {
  // Only a successful read is remembered, so a failed one is retried.
  template ??= await fs.readFile(path.join(env.clientDir, 'index.html'), 'utf8');
  return template;
}

function injectShell(shell: string, head: string, fallback = '', initial?: InitialData): string {
  const data = initial
    ? `<script type="application/json" id="mt-data">${JSON.stringify(initial).replace(/</g, '\\u003c')}</script>`
    : '';
  // Replacement functions, not strings: "$&" in a description would otherwise be expanded.
  return shell
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/i, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/i, '')
    .replace('</head>', () => `    ${head}\n  </head>`)
    .replace(/<div id="root">\s*<\/div>/, () => `<div id="root">${fallback}</div>${data}`);
}

app.on(['GET', 'HEAD'], '*', async (c) => {
  const url = new URL(c.req.url);
  const { pathname } = url;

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
    const asset = await serveStatic(c.env.clientDir, pathname, c.req.raw);
    if (asset) return asset;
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
    const template = await getTemplate(env);
    const head = renderHead({
      title: 'Admin | MT Motors',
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

  const bootstrap = await loadBootstrap(env);
  const { settings } = bootstrap;
  const jsonLd: Record<string, unknown>[] = [dealerSchema(settings, siteUrl), websiteSchema(settings, siteUrl)];

  if (pathname === '/about') {
    jsonLd.push(aboutPageSchema(settings, siteUrl));
  }

  // Vehicle detail page.
  const carMatch = /^\/cars\/([a-z0-9][a-z0-9-]{0,90})$/.exec(pathname);
  if (carMatch) {
    const row = await env.db.first<CarRow>('SELECT * FROM cars WHERE slug = ? LIMIT 1', [carMatch[1]]);
    if (!row || row.status === 'inactive') {
      return notFound(c, settings, siteUrl, nonce, pathname);
    }
    const [car] = await carsWithImages(env, [row]);
    const meta = carMeta(car, settings, siteUrl);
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
    const template = await getTemplate(env);
    return c.html(injectShell(template, head, renderCarFallback(car, settings, siteUrl), { bootstrap, car }), 200);
  }

  const knownPages = new Set(['/', '/about', '/cars', '/sell', '/services', '/contact', '/sold', '/terms']);
  if (!knownPages.has(pathname)) {
    return notFound(c, settings, siteUrl, nonce, pathname);
  }

  if (pathname === '/services') {
    jsonLd.push(servicesSchema(bootstrap.services, settings, siteUrl));
  }
  if (pathname !== '/') {
    const labels: Record<string, string> = {
      '/about': 'About',
      '/cars': 'Cars',
      '/sell': 'Sell Your Car',
      '/services': 'Services',
      '/contact': 'Contact',
      '/sold': 'Sold Cars',
      '/terms': 'Terms of Use',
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
  const template = await getTemplate(env);
  let fallback: string | undefined;
  const initial: InitialData = { bootstrap };
  if (pathname === '/') {
    fallback = homeFallback(settings, siteUrl);
  } else if (pathname === '/about') {
    fallback = aboutFallback(settings, siteUrl);
  } else if (pathname === '/cars') {
    const rows = await env.db.all<CarRow>("SELECT * FROM cars WHERE status IN ('available', 'reserved') ORDER BY created_at DESC LIMIT 200");
    initial.cars = await carsWithImages(env, rows);
    fallback = renderCarsFallback(initial.cars, settings, siteUrl);
  } else if (pathname === '/sold') {
    const rows = await env.db.all<CarRow>("SELECT * FROM cars WHERE status = 'sold' AND show_in_sold_gallery = 1 ORDER BY updated_at DESC LIMIT 60");
    initial.sold = await carsWithImages(env, rows);
    fallback = renderSoldCarsFallback(initial.sold, settings, siteUrl);
  } else if (pathname === '/sell') {
    fallback = renderSellFallback(settings, siteUrl);
  } else if (pathname === '/services') {
    fallback = renderServicesFallback(bootstrap.services, settings, siteUrl);
  } else if (pathname === '/contact') {
    fallback = renderContactFallback(settings, siteUrl);
  } else if (pathname === '/terms') {
    fallback = termsFallback(settings, siteUrl);
  }
  return c.html(injectShell(template, head, fallback, initial), 200);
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
  const template = await getTemplate(c.env);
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

