import { Hono } from 'hono';
import type { AppEnv } from './env';
import { carsWithImages, getServices, getSettings } from './db';
import type { CarRow } from './db';
import { carMeta } from '../shared/meta';
import type { Car, CarFacets, CarStatus, GoogleReview, GoogleReviewsResponse } from '../shared/types';

export const publicApi = new Hono<AppEnv>();

const PUBLIC_CACHE = 'public, max-age=30, stale-while-revalidate=300';

const SORTS: Record<string, string> = {
  newest: 'created_at DESC',
  'price-asc': 'price IS NULL, price ASC',
  'price-desc': 'price IS NULL, price DESC',
  'year-desc': 'COALESCE(registration_year, manufacturing_year) IS NULL, COALESCE(registration_year, manufacturing_year) DESC',
  'km-asc': 'kilometers IS NULL, kilometers ASC',
};

function boundedInteger(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(Math.trunc(parsed), max));
}

function scopeFor(status: string): { statuses: CarStatus[]; soldOnlyInGallery: boolean } {
  if (status === 'sold') return { statuses: ['sold'], soldOnlyInGallery: true };
  if (status === 'available') return { statuses: ['available'], soldOnlyInGallery: false };
  if (status === 'reserved') return { statuses: ['reserved'], soldOnlyInGallery: false };
  return { statuses: ['available', 'reserved'], soldOnlyInGallery: false };
}

/** Sliding-window throttle for public endpoints (per isolate). */
const eventHits = new Map<string, number[]>();
function allowEvent(key: string, limit = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const hits = (eventHits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(now);
  eventHits.set(key, hits);
  if (eventHits.size > 5000) eventHits.clear();
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function safeHttpsUrl(value: unknown): string | null {
  const candidate = stringValue(value);
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function mapGoogleReview(value: unknown, index: number): GoogleReview | null {
  if (!isRecord(value)) return null;
  const authorAttribution = isRecord(value.authorAttribution) ? value.authorAttribution : null;
  const author = stringValue(authorAttribution?.displayName);
  const rating =
    typeof value.rating === 'number' && Number.isFinite(value.rating) && value.rating >= 1 && value.rating <= 5
      ? value.rating
      : null;
  if (!author || rating === null) return null;

  const localizedText = isRecord(value.text) ? value.text : null;
  const publishedAt = stringValue(value.publishTime);
  return {
    id: stringValue(value.name) ?? `${author}-${publishedAt ?? index}`,
    author,
    authorUrl: safeHttpsUrl(authorAttribution?.uri),
    rating,
    text: stringValue(localizedText?.text),
    relativeTime: stringValue(value.relativePublishTimeDescription),
    publishedAt,
  };
}

publicApi.get('/bootstrap', async (c) => {
  const env = c.env;
  const [settings, services, featuredRows, counts] = await Promise.all([
    getSettings(env),
    getServices(env, true),
    env.DB.prepare(
      "SELECT * FROM cars WHERE featured = 1 AND status IN ('available','reserved') ORDER BY created_at DESC LIMIT 6",
    ).all<CarRow>(),
    env.DB.prepare('SELECT status, COUNT(*) AS count FROM cars GROUP BY status').all<{
      status: CarStatus;
      count: number;
    }>(),
  ]);

  const featured = await carsWithImages(env, featuredRows.results ?? []);
  const byStatus = new Map((counts.results ?? []).map((r) => [r.status, r.count]));
  const available = byStatus.get('available') ?? 0;
  const reserved = byStatus.get('reserved') ?? 0;
  const sold = byStatus.get('sold') ?? 0;

  // Settings, hero and featured cars must reflect an admin save immediately,
  // so the bootstrap payload is never served from a stale cache.
  c.header('Cache-Control', 'no-store');
  return c.json({
    settings,
    featured,
    services,
    inventory: { available, reserved, sold, total: available + reserved + sold },
  });
});

publicApi.get('/cars', async (c) => {
  const env = c.env;
  const q = c.req.query();
  const { statuses, soldOnlyInGallery } = scopeFor(q.status ?? '');
  const where: string[] = [`status IN (${statuses.map(() => '?').join(',')})`];
  const params: unknown[] = [...statuses];

  if (soldOnlyInGallery) where.push('show_in_sold_gallery = 1');

  const search = (q.q ?? '').trim();
  if (search) {
    const like = `%${search.replace(/[%_]/g, '')}%`;
    where.push('(make LIKE ? OR model LIKE ? OR variant LIKE ? OR description LIKE ?)');
    params.push(like, like, like, like);
  }
  if (q.make) {
    where.push('make = ?');
    params.push(q.make);
  }
  if (q.model) {
    where.push('model = ?');
    params.push(q.model);
  }
  if (q.fuelType) {
    where.push('fuel_type = ?');
    params.push(q.fuelType);
  }
  if (q.transmission) {
    where.push('transmission = ?');
    params.push(q.transmission);
  }
  if (q.bodyType) {
    where.push('body_type = ?');
    params.push(q.bodyType);
  }
  const minPrice = Number(q.minPrice);
  if (Number.isFinite(minPrice) && minPrice > 0) {
    where.push('price >= ?');
    params.push(minPrice);
  }
  const maxPrice = Number(q.maxPrice);
  if (Number.isFinite(maxPrice) && maxPrice > 0) {
    where.push('price <= ?');
    params.push(maxPrice);
  }
  const minYear = Number(q.minYear);
  if (Number.isFinite(minYear) && minYear > 1900) {
    where.push('COALESCE(registration_year, manufacturing_year) >= ?');
    params.push(minYear);
  }
  const maxYear = Number(q.maxYear);
  if (Number.isFinite(maxYear) && maxYear > 1900) {
    where.push('COALESCE(registration_year, manufacturing_year) <= ?');
    params.push(maxYear);
  }
  const maxKm = Number(q.maxKm);
  if (Number.isFinite(maxKm) && maxKm > 0) {
    where.push('kilometers <= ?');
    params.push(maxKm);
  }
  if (q.featured === 'true') where.push('featured = 1');

  const order = SORTS[q.sort ?? 'newest'] ?? SORTS.newest;
  const page = boundedInteger(q.page, 1, 1, 200);
  const perPage = boundedInteger(q.perPage, 24, 1, 200);

  const whereSql = where.join(' AND ');
  const [rows, total, facetRows] = await Promise.all([
    env.DB.prepare(`SELECT * FROM cars WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .bind(...params, perPage, (page - 1) * perPage)
      .all<CarRow>(),
    env.DB.prepare(`SELECT COUNT(*) AS count FROM cars WHERE ${whereSql}`)
      .bind(...params)
      .first<{ count: number }>(),
    env.DB.prepare(
      'SELECT make, model, body_type, fuel_type, transmission, price, registration_year, manufacturing_year, kilometers FROM cars WHERE status IN (?, ?)',
    )
      .bind('available', 'reserved')
      .all<{
        make: string;
        model: string;
        body_type: string | null;
        fuel_type: string | null;
        transmission: string | null;
        price: number | null;
        registration_year: number | null;
        manufacturing_year: number | null;
        kilometers: number | null;
      }>(),
  ]);

  const cars = await carsWithImages(env, rows.results ?? []);

  const makes = new Set<string>();
  const models = new Set<string>();
  const bodyTypes = new Set<string>();
  const fuelTypes = new Set<string>();
  const transmissions = new Set<string>();
  let facetMinPrice: number | null = null;
  let facetMaxPrice: number | null = null;
  let facetMinYear: number | null = null;
  let facetMaxYear: number | null = null;
  let facetMaxKm: number | null = null;

  for (const row of facetRows.results ?? []) {
    if (row.make) makes.add(row.make);
    if (row.model) models.add(row.model);
    if (row.body_type) bodyTypes.add(row.body_type);
    if (row.fuel_type) fuelTypes.add(row.fuel_type);
    if (row.transmission) transmissions.add(row.transmission);
    if (row.price !== null) {
      facetMinPrice = facetMinPrice === null ? row.price : Math.min(facetMinPrice, row.price);
      facetMaxPrice = facetMaxPrice === null ? row.price : Math.max(facetMaxPrice, row.price);
    }
    const year = row.registration_year ?? row.manufacturing_year;
    if (year) {
      facetMinYear = facetMinYear === null ? year : Math.min(facetMinYear, year);
      facetMaxYear = facetMaxYear === null ? year : Math.max(facetMaxYear, year);
    }
    if (row.kilometers !== null) {
      facetMaxKm = facetMaxKm === null ? row.kilometers : Math.max(facetMaxKm, row.kilometers);
    }
  }

  const serialisable: CarFacets = {
    makes: [...makes].sort(),
    models: [...models].sort(),
    bodyTypes: [...bodyTypes].sort(),
    fuelTypes: [...fuelTypes].sort(),
    transmissions: [...transmissions].sort(),
    minPrice: facetMinPrice,
    maxPrice: facetMaxPrice,
    minYear: facetMinYear,
    maxYear: facetMaxYear,
    maxKm: facetMaxKm,
  };

  c.header('Cache-Control', PUBLIC_CACHE);
  return c.json({
    cars,
    total: total?.count ?? 0,
    page,
    perPage,
    facets: serialisable,
  });
});

publicApi.get('/sold', async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT * FROM cars WHERE status = 'sold' AND show_in_sold_gallery = 1 ORDER BY updated_at DESC LIMIT 60",
  ).all<CarRow>();
  const cars: Car[] = await carsWithImages(c.env, rows.results ?? []);
  c.header('Cache-Control', PUBLIC_CACHE);
  return c.json({ cars });
});

publicApi.get('/cars/:slug', async (c) => {
  const slug = c.req.param('slug');
  const row = await c.env.DB.prepare('SELECT * FROM cars WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first<CarRow>();
  if (!row || row.status === 'inactive') {
    return c.json({ ok: false, error: 'Car not found' }, 404);
  }
  const [car] = await carsWithImages(c.env, [row]);
  const settings = await getSettings(c.env);
  const siteUrl = new URL(c.req.url).origin;
  c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
  return c.json({ car, meta: carMeta(car, settings, siteUrl) });
});

publicApi.get('/reviews', async (c) => {
  c.header('Cache-Control', 'no-store');
  const apiKey = c.env.GOOGLE_PLACES_API_KEY?.trim();
  const placeId = c.env.GOOGLE_PLACES_PLACE_ID?.trim();
  if (!apiKey || !placeId) {
    return c.json({ ok: false, error: 'Google reviews are not configured.' }, 503);
  }

  const ip = c.req.header('CF-Connecting-IP') ?? 'anon';
  if (!allowEvent(`reviews:${ip}`, 10)) {
    c.header('Retry-After', '60');
    return c.json({ ok: false, error: 'Too many requests' }, 429);
  }

  const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  url.searchParams.set('languageCode', 'en');

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': [
          'rating',
          'userRatingCount',
          'googleMapsUri',
          'reviews.name',
          'reviews.rating',
          'reviews.text',
          'reviews.publishTime',
          'reviews.relativePublishTimeDescription',
          'reviews.authorAttribution.displayName',
          'reviews.authorAttribution.uri',
        ].join(','),
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'google_places_reviews_fetch_failed',
        error: error instanceof Error ? error.name : 'unknown',
      }),
    );
    return c.json({ ok: false, error: 'Google reviews are temporarily unavailable.' }, 502);
  }

  if (!response.ok) {
    let detail: string | null = null;
    try {
      const errorPayload: unknown = await response.clone().json();
      if (isRecord(errorPayload) && isRecord(errorPayload.error)) {
        detail =
          stringValue(errorPayload.error.message)
            ?.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]')
            .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]')
            .slice(0, 240) ?? null;
      }
    } catch {
      console.error(JSON.stringify({ event: 'google_places_reviews_error_body_unparseable', status: response.status }));
    }
    console.error(
      JSON.stringify({
        event: 'google_places_reviews_upstream_error',
        status: response.status,
        detail,
      }),
    );
    return c.json({ ok: false, error: 'Google reviews are temporarily unavailable.' }, 502);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    console.error(JSON.stringify({ event: 'google_places_reviews_invalid_response' }));
    return c.json({ ok: false, error: 'Google reviews are temporarily unavailable.' }, 502);
  }
  if (!isRecord(payload)) {
    console.error(JSON.stringify({ event: 'google_places_reviews_invalid_response' }));
    return c.json({ ok: false, error: 'Google reviews are temporarily unavailable.' }, 502);
  }

  const rawReviews = Array.isArray(payload.reviews) ? payload.reviews : [];
  const reviews = rawReviews
    .map((review, index) => mapGoogleReview(review, index))
    .filter((review): review is GoogleReview => review !== null);
  const rating =
    typeof payload.rating === 'number' && Number.isFinite(payload.rating) && payload.rating >= 0
      ? payload.rating
      : null;
  const totalReviews =
    typeof payload.userRatingCount === 'number' && Number.isFinite(payload.userRatingCount)
      ? Math.max(0, Math.trunc(payload.userRatingCount))
      : 0;
  const result: GoogleReviewsResponse = {
    rating,
    totalReviews,
    googleMapsUri: safeHttpsUrl(payload.googleMapsUri),
    reviews,
  };

  return c.json(result);
});

/** Records a WhatsApp/Call CTA click. Stores no personal data. */
publicApi.post('/events', async (c) => {
  if (!allowEvent(c.req.header('CF-Connecting-IP') ?? 'anon')) {
    return c.json({ ok: false, error: 'Too many requests' }, 429);
  }
  let body: { type?: string; car?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: 'Invalid body' }, 400);
  }
  const type = body.type === 'call' ? 'call' : body.type === 'whatsapp' ? 'whatsapp' : null;
  if (!type) return c.json({ ok: false, error: 'Invalid type' }, 400);
  const car = typeof body.car === 'string' ? body.car.slice(0, 120) : null;
  await c.env.DB.prepare('INSERT INTO events (type, car_id, created_at) VALUES (?, ?, ?)')
    .bind(type, car, new Date().toISOString())
    .run();
  return c.json({ ok: true });
});
