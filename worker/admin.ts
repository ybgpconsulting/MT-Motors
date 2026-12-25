import { Hono } from 'hono';
import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import type { AppEnv, Env } from './env';
import {
  applySessionCookie,
  clearSessionCookie,
  clientIp,
  constantTimeEqual,
  createSession,
  hashPassword,
  isRateLimited,
  isSameOrigin,
  PBKDF2_ITERATIONS,
  randomHex,
  readSession,
  recordAttempt,
  requireAdmin,
  SESSION_COOKIE,
} from './auth';
import {
  adminCount,
  carsWithImages,
  getReviews,
  getServices,
  getSettings,
  mapCar,
  mapService,
  mediaUrl,
  saveSettings,
} from './db';
import type { CarRow, ImageRow, ServiceRow } from './db';
import {
  boolFlag,
  isEmail,
  oneOf,
  optionalStr,
  safeUrl,
  splitFeatures,
  str,
  ValidationError,
  type FieldErrors,
} from './validate';
import {
  BODY_TYPES,
  CAR_STATUSES,
  CONDITIONS,
  FUEL_TYPES,
  OWNERSHIP_OPTIONS,
  TRANSMISSIONS,
  type CarStatus,
  type Settings,
} from '../shared/types';
import { slugify } from '../shared/site';
import { resolveSettings } from '../shared/defaults';

export const adminApi = new Hono<AppEnv>();

type Ctx = Context<AppEnv>;

async function readJson(c: Ctx): Promise<Record<string, unknown> | null> {
  try {
    const data = await c.req.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function fieldErrors(c: Ctx, error: ValidationError) {
  return c.json({ ok: false as const, error: 'Please check the highlighted fields', fields: error.fields }, 400);
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function sniffImage(bytes: Uint8Array): { ext: string; type: string } | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', type: 'image/jpeg' };
  }
  if (
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { ext: 'png', type: 'image/png' };
  }
  if (
    bytes.length > 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', type: 'image/webp' };
  }
  if (bytes.length > 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (brand === 'avif' || brand === 'avis') return { ext: 'avif', type: 'image/avif' };
  }
  return null;
}

async function storeImage(env: Env, file: File, prefix: string): Promise<{ key: string; type: string }> {
  const media = env.MEDIA;
  if (!media) throw new Error('Media storage is not enabled');
  if (!(file instanceof File) || file.size === 0) throw new ValidationError({ file: 'No file received' });
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ValidationError({ file: 'Each image must be 8 MB or smaller' });
  }
  const buffer = await file.arrayBuffer();
  const sniffed = sniffImage(new Uint8Array(buffer.slice(0, 16)));
  if (!sniffed) {
    throw new ValidationError({ file: 'Only JPEG, PNG, WebP or AVIF images are accepted' });
  }
  const key = `${prefix}/${crypto.randomUUID()}.${sniffed.ext}`;
  await media.put(key, buffer, {
    httpMetadata: { contentType: sniffed.type, cacheControl: 'public, max-age=31536000, immutable' },
  });
  return { key, type: sniffed.type };
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

adminApi.get('/status', async (c) => {
  const count = await adminCount(c.env);
  return c.json({ setupRequired: count === 0 });
});

/**
 * Public session probe used by the dashboard shell. Returns 200 either way so a
 * signed-out visitor does not produce a spurious 401 in the console.
 */
adminApi.get('/session', async (c) => {
  const [admin, count] = await Promise.all([
    readSession(c.env, getCookie(c, SESSION_COOKIE)),
    adminCount(c.env),
  ]);
  c.header('Cache-Control', 'no-store');
  return c.json({ authenticated: Boolean(admin), admin, setupRequired: count === 0 });
});

adminApi.post('/setup', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const count = await adminCount(c.env);
  if (count > 0) {
    return c.json({ ok: false, error: 'An administrator account already exists' }, 403);
  }
  const setupSecret = c.env.ADMIN_SETUP_SECRET;
  if (!setupSecret) {
    return c.json({ ok: false, error: 'Administrator setup is not configured' }, 503);
  }
  const identifier = `setup|${clientIp(c.req.raw)}`;
  if (await isRateLimited(c.env, identifier)) {
    return c.json({ ok: false, error: 'Too many setup attempts. Please wait 15 minutes and try again.' }, 429);
  }
  const validSecret = constantTimeEqual(c.req.header('X-Admin-Setup-Secret') ?? '', setupSecret);
  await recordAttempt(c.env, identifier, validSecret);
  if (!validSecret) {
    return c.json({ ok: false, error: 'Invalid administrator setup secret' }, 403);
  }

  const body = await readJson(c);
  const email = str(body?.email, 200).toLowerCase();
  const password = str(body?.password, 200);
  const confirm = str(body?.confirmPassword, 200);
  const fields: FieldErrors = {};
  if (!isEmail(email)) fields.email = 'Enter a valid email address';
  if (password.length < 10) fields.password = 'Use at least 10 characters';
  if (password !== confirm) fields.confirmPassword = 'Passwords do not match';
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  const salt = randomHex(16);
  const passwordHash = await hashPassword(password, salt, PBKDF2_ITERATIONS);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const result = await c.env.DB.prepare(
    `INSERT INTO admins (id, email, password_hash, salt, iterations, created_at)
     SELECT ?, ?, ?, ?, ?, ?
     WHERE NOT EXISTS (SELECT 1 FROM admins)`,
  )
    .bind(id, email, passwordHash, salt, PBKDF2_ITERATIONS, now)
    .run();
  if (!result.meta.changes) {
    return c.json({ ok: false, error: 'An administrator account already exists' }, 403);
  }

  const { token } = await createSession(c.env, id, c.req.raw);
  applySessionCookie(c, token, c.req.url);
  return c.json({ ok: true, admin: { id, email } });
});

adminApi.post('/login', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const body = await readJson(c);
  const email = str(body?.email, 200).toLowerCase();
  const password = String(body?.password ?? '').slice(0, 200);
  if (!isEmail(email) || password.length === 0) {
    return c.json({ ok: false, error: 'Enter your email and password' }, 400);
  }

  const identifier = `${email}|${clientIp(c.req.raw)}`;
  if (await isRateLimited(c.env, identifier)) {
    return c.json(
      { ok: false, error: 'Too many attempts. Please wait 15 minutes and try again.' },
      429,
    );
  }

  const admin = await c.env.DB.prepare(
    'SELECT id, email, password_hash, salt, iterations FROM admins WHERE email = ? LIMIT 1',
  )
    .bind(email)
    .first<{ id: string; email: string; password_hash: string; salt: string; iterations: number }>();

  const computed = admin
    ? await hashPassword(password, admin.salt, admin.iterations)
    : await hashPassword(password, 'deadbeef', PBKDF2_ITERATIONS);
  const valid = Boolean(admin && constantTimeEqual(computed, admin.password_hash));
  await recordAttempt(c.env, identifier, valid);

  if (!admin || !valid) {
    return c.json({ ok: false, error: 'Incorrect email or password' }, 401);
  }

  await c.env.DB.prepare('UPDATE admins SET last_login_at = ? WHERE id = ?')
    .bind(new Date().toISOString(), admin.id)
    .run();
  const { token } = await createSession(c.env, admin.id, c.req.raw);
  applySessionCookie(c, token, c.req.url);
  return c.json({ ok: true, admin: { id: admin.id, email: admin.email } });
});

adminApi.post('/logout', async (c) => {
  clearSessionCookie(c, c.req.url);
  return c.json({ ok: true });
});

/* Everything below requires a valid session. */
adminApi.use('*', requireAdmin);

adminApi.get('/me', (c) => c.json({ ok: true, admin: c.get('admin') }));

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

adminApi.get('/overview', async (c) => {
  const env = c.env;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [byStatus, featuredCount, imageCount, totals, recent7, recentRows] = await Promise.all([
    env.DB.prepare('SELECT status, COUNT(*) AS count FROM cars GROUP BY status').all<{
      status: CarStatus;
      count: number;
    }>(),
    env.DB.prepare('SELECT COUNT(*) AS count FROM cars WHERE featured = 1').first<{ count: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS count FROM car_images').first<{ count: number }>(),
    env.DB.prepare('SELECT type, COUNT(*) AS count FROM events GROUP BY type').all<{
      type: string;
      count: number;
    }>(),
    env.DB.prepare('SELECT type, COUNT(*) AS count FROM events WHERE created_at > ? GROUP BY type')
      .bind(sevenDaysAgo)
      .all<{ type: string; count: number }>(),
    env.DB.prepare('SELECT * FROM cars ORDER BY updated_at DESC LIMIT 5').all<CarRow>(),
  ]);

  const statusMap = new Map((byStatus.results ?? []).map((r) => [r.status, r.count]));
  const totalsMap = new Map((totals.results ?? []).map((r) => [r.type, r.count]));
  const recentMap = new Map((recent7.results ?? []).map((r) => [r.type, r.count]));
  const cars = await carsWithImages(env, recentRows.results ?? []);
  const totalCars = [...statusMap.values()].reduce((sum, n) => sum + n, 0);

  return c.json({
    totals: {
      cars: totalCars,
      available: statusMap.get('available') ?? 0,
      reserved: statusMap.get('reserved') ?? 0,
      sold: statusMap.get('sold') ?? 0,
      inactive: statusMap.get('inactive') ?? 0,
      featured: featuredCount?.count ?? 0,
      images: imageCount?.count ?? 0,
    },
    engagement: {
      whatsapp: totalsMap.get('whatsapp') ?? 0,
      calls: totalsMap.get('call') ?? 0,
      whatsapp7d: recentMap.get('whatsapp') ?? 0,
      calls7d: recentMap.get('call') ?? 0,
      tracked: (totalsMap.get('whatsapp') ?? 0) + (totalsMap.get('call') ?? 0) > 0,
    },
    recent: cars,
    setupRequired: false,
  });
});

/* ------------------------------------------------------------------ */
/* Car management                                                      */
/* ------------------------------------------------------------------ */

const STATUS_VALUES = CAR_STATUSES;

interface CarInput {
  slug: string;
  make: string;
  model: string;
  variant: string | null;
  manufacturing_year: number | null;
  registration_year: number | null;
  price: number | null;
  price_negotiable: number;
  fuel_type: string | null;
  transmission: string | null;
  kilometers: number | null;
  ownership: string | null;
  color: string | null;
  body_type: string | null;
  registration_state: string | null;
  engine_details: string | null;
  description: string | null;
  features: string;
  condition: string | null;
  location: string | null;
  status: CarStatus;
  featured: number;
  show_in_sold_gallery: number;
  seo_title: string | null;
  seo_description: string | null;
}

function parseIntField(
  value: unknown,
  min: number,
  max: number,
  label: string,
  fields: FieldErrors,
  key: string,
): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    fields[key] = `Enter a valid ${label}`;
    return null;
  }
  return parsed;
}

async function uniqueSlug(env: Env, base: string, existingId: string | null): Promise<string> {
  const root = base || `car-${Date.now().toString(36)}`;
  let candidate = root;
  for (let n = 1; n < 60; n++) {
    const row = await env.DB.prepare('SELECT id FROM cars WHERE slug = ? LIMIT 1')
      .bind(candidate)
      .first<{ id: string }>();
    if (!row || row.id === existingId) return candidate;
    candidate = `${root}-${n + 1}`;
  }
  return `${root}-${Date.now().toString(36)}`;
}

async function parseCar(
  env: Env,
  body: Record<string, unknown>,
  existingId: string | null,
): Promise<CarInput> {
  const fields: FieldErrors = {};
  const make = str(body.make, 60);
  const model = str(body.model, 60);
  if (!make) fields.make = 'Make is required';
  if (!model) fields.model = 'Model is required';

  const thisYear = new Date().getFullYear();
  const manufacturingYear = parseIntField(body.manufacturingYear, 1900, thisYear + 1, 'year', fields, 'manufacturingYear');
  const registrationYear = parseIntField(body.registrationYear, 1900, thisYear + 1, 'year', fields, 'registrationYear');
  if (manufacturingYear && registrationYear && registrationYear < manufacturingYear) {
    fields.registrationYear = 'Registration year cannot precede the manufacturing year';
  }
  const price = parseIntField(body.price, 1, 500000000, 'price', fields, 'price');
  const kilometers = parseIntField(body.kilometers, 0, 2000000, 'reading', fields, 'kilometers');

  const parsedStatus = oneOf(body.status, STATUS_VALUES);
  if (body.status !== undefined && body.status !== null && body.status !== '' && !parsedStatus) {
    fields.status = 'Choose a listed status';
  }
  const status = parsedStatus ?? 'available';
  const fuelType = oneOf(body.fuelType, FUEL_TYPES);
  const transmission = oneOf(body.transmission, TRANSMISSIONS);
  const bodyType = oneOf(body.bodyType, BODY_TYPES);
  const condition = oneOf(body.condition, CONDITIONS);
  const ownership = oneOf(body.ownership, OWNERSHIP_OPTIONS);

  if (body.fuelType && !fuelType) fields.fuelType = 'Choose a listed fuel type';
  if (body.transmission && !transmission) fields.transmission = 'Choose a listed transmission';
  if (body.bodyType && !bodyType) fields.bodyType = 'Choose a listed body type';
  if (body.condition && !condition) fields.condition = 'Choose a listed condition';
  if (body.ownership && !ownership) fields.ownership = 'Choose a listed ownership';

  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  const rawSlug = str(body.slug, 90);
  const baseSlug = slugify(rawSlug || `${make}-${model} ${registrationYear ?? manufacturingYear ?? ''}`);
  const slug = await uniqueSlug(env, baseSlug, existingId);

  return {
    slug,
    make,
    model,
    variant: optionalStr(body.variant, 60),
    manufacturing_year: manufacturingYear,
    registration_year: registrationYear,
    price,
    price_negotiable: boolFlag(body.priceNegotiable),
    fuel_type: fuelType,
    transmission,
    kilometers,
    ownership,
    color: optionalStr(body.color, 40),
    body_type: bodyType,
    registration_state: optionalStr(body.registrationState, 40),
    engine_details: optionalStr(body.engineDetails, 120),
    description: optionalStr(body.description, 4000),
    features: JSON.stringify(splitFeatures(body.features)),
    condition,
    location: optionalStr(body.location, 120),
    status,
    featured: boolFlag(body.featured),
    show_in_sold_gallery: boolFlag(body.showInSoldGallery),
    seo_title: optionalStr(body.seoTitle, 90),
    seo_description: optionalStr(body.seoDescription, 200),
  };
}

adminApi.get('/cars', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM cars ORDER BY created_at DESC').all<CarRow>();
  const cars = await carsWithImages(c.env, rows.results ?? []);
  return c.json({ cars });
});

adminApi.get('/cars/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM cars WHERE id = ? LIMIT 1')
    .bind(c.req.param('id'))
    .first<CarRow>();
  if (!row) return c.json({ ok: false, error: 'Listing not found' }, 404);
  const images = await c.env.DB.prepare(
    'SELECT * FROM car_images WHERE car_id = ? ORDER BY sort_order ASC',
  )
    .bind(row.id)
    .all<ImageRow>();
  return c.json({ car: mapCar(row, images.results ?? []) });
});

adminApi.post('/cars', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  let input: CarInput;
  try {
    input = await parseCar(c.env, body, null);
  } catch (error) {
    if (error instanceof ValidationError) return fieldErrors(c, error);
    throw error;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO cars (id, slug, make, model, variant, manufacturing_year, registration_year, price,
      price_negotiable, fuel_type, transmission, kilometers, ownership, color, body_type,
      registration_state, engine_details, description, features, condition, location, status,
      featured, show_in_sold_gallery, seo_title, seo_description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      input.slug,
      input.make,
      input.model,
      input.variant,
      input.manufacturing_year,
      input.registration_year,
      input.price,
      input.price_negotiable,
      input.fuel_type,
      input.transmission,
      input.kilometers,
      input.ownership,
      input.color,
      input.body_type,
      input.registration_state,
      input.engine_details,
      input.description,
      input.features,
      input.condition,
      input.location,
      input.status,
      input.featured,
      input.show_in_sold_gallery,
      input.seo_title,
      input.seo_description,
      now,
      now,
    )
    .run();

  const row = await c.env.DB.prepare('SELECT * FROM cars WHERE id = ?').bind(id).first<CarRow>();
  return c.json({ ok: true, car: mapCar(row!, []) }, 201);
});

adminApi.put('/cars/:id', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT id FROM cars WHERE id = ? LIMIT 1')
    .bind(id)
    .first<{ id: string }>();
  if (!existing) return c.json({ ok: false, error: 'Listing not found' }, 404);

  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  let input: CarInput;
  try {
    input = await parseCar(c.env, body, id);
  } catch (error) {
    if (error instanceof ValidationError) return fieldErrors(c, error);
    throw error;
  }

  await c.env.DB.prepare(
    `UPDATE cars SET slug = ?, make = ?, model = ?, variant = ?, manufacturing_year = ?,
      registration_year = ?, price = ?, price_negotiable = ?, fuel_type = ?, transmission = ?,
      kilometers = ?, ownership = ?, color = ?, body_type = ?, registration_state = ?,
      engine_details = ?, description = ?, features = ?, condition = ?, location = ?, status = ?,
      featured = ?, show_in_sold_gallery = ?, seo_title = ?, seo_description = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(
      input.slug,
      input.make,
      input.model,
      input.variant,
      input.manufacturing_year,
      input.registration_year,
      input.price,
      input.price_negotiable,
      input.fuel_type,
      input.transmission,
      input.kilometers,
      input.ownership,
      input.color,
      input.body_type,
      input.registration_state,
      input.engine_details,
      input.description,
      input.features,
      input.condition,
      input.location,
      input.status,
      input.featured,
      input.show_in_sold_gallery,
      input.seo_title,
      input.seo_description,
      new Date().toISOString(),
      id,
    )
    .run();

  const row = await c.env.DB.prepare('SELECT * FROM cars WHERE id = ?').bind(id).first<CarRow>();
  const images = await c.env.DB.prepare(
    'SELECT * FROM car_images WHERE car_id = ? ORDER BY sort_order ASC',
  )
    .bind(id)
    .all<ImageRow>();
  return c.json({ ok: true, car: mapCar(row!, images.results ?? []) });
});

adminApi.patch('/cars/:id/status', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const body = await readJson(c);
  const status = oneOf(body?.status, STATUS_VALUES);
  if (!status) return c.json({ ok: false, error: 'Unknown status' }, 400);
  const result = await c.env.DB.prepare(
    'UPDATE cars SET status = ?, updated_at = ? WHERE id = ?',
  )
    .bind(status, new Date().toISOString(), c.req.param('id'))
    .run();
  if (!result.meta.changes) return c.json({ ok: false, error: 'Listing not found' }, 404);
  return c.json({ ok: true, status });
});

adminApi.delete('/cars/:id', async (c) => {
  const id = c.req.param('id');
  const images = await c.env.DB.prepare('SELECT r2_key FROM car_images WHERE car_id = ?')
    .bind(id)
    .all<{ r2_key: string }>();
  const keys = (images.results ?? []).map((r) => r.r2_key);
  if (keys.length > 0) {
    const media = c.env.MEDIA;
    if (!media) return c.json({ ok: false, error: 'Media storage is not enabled' }, 503);
    await Promise.all(keys.map((key) => media.delete(key).catch(() => undefined)));
  }
  const result = await c.env.DB.prepare('DELETE FROM cars WHERE id = ?').bind(id).run();
  if (!result.meta.changes) return c.json({ ok: false, error: 'Listing not found' }, 404);
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Vehicle images                                                      */
/* ------------------------------------------------------------------ */

adminApi.post('/cars/:id/images', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  if (!c.env.MEDIA) return c.json({ ok: false, error: 'Media storage is not enabled' }, 503);
  const carId = c.req.param('id');
  const car = await c.env.DB.prepare('SELECT id, make, model FROM cars WHERE id = ? LIMIT 1')
    .bind(carId)
    .first<{ id: string; make: string; model: string }>();
  if (!car) return c.json({ ok: false, error: 'Listing not found' }, 404);

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ ok: false, error: 'Invalid upload' }, 400);
  }

  const uploads = [...form.getAll('files'), ...form.getAll('file')].filter(
    (entry): entry is File => entry instanceof File && entry.size > 0,
  );
  if (uploads.length === 0) return c.json({ ok: false, error: 'No images selected' }, 400);
  if (uploads.length > 12) return c.json({ ok: false, error: 'Upload up to 12 images at a time' }, 400);

  let meta: { width?: number; height?: number }[] = [];
  try {
    const raw = str(form.get('meta'), 4000);
    if (raw) meta = JSON.parse(raw);
  } catch {
    meta = [];
  }

  const maxRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sort_order), -1) AS max FROM car_images WHERE car_id = ?',
  )
    .bind(carId)
    .first<{ max: number }>();
  let order = (maxRow?.max ?? -1) + 1;

  const saved: ImageRow[] = [];
  const now = new Date().toISOString();
  for (const [index, file] of uploads.entries()) {
    let stored: { key: string; type: string };
    try {
      stored = await storeImage(c.env, file, `cars/${carId}`);
    } catch (error) {
      if (error instanceof ValidationError) {
        const fields: FieldErrors = {};
        for (const [k, v] of Object.entries(error.fields)) fields[`${k}_${index}`] = v;
        return c.json({ ok: false, error: 'Upload rejected', fields }, 400);
      }
      throw error;
    }
    const id = crypto.randomUUID();
    const width = Number(meta[index]?.width);
    const height = Number(meta[index]?.height);
    await c.env.DB.prepare(
      'INSERT INTO car_images (id, car_id, r2_key, alt, width, height, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        id,
        carId,
        stored.key,
        `${car.make} ${car.model}`.trim(),
        Number.isFinite(width) && width > 0 && width < 20000 ? Math.round(width) : null,
        Number.isFinite(height) && height > 0 && height < 20000 ? Math.round(height) : null,
        order,
        now,
      )
      .run();
    saved.push({
      id,
      car_id: carId,
      r2_key: stored.key,
      alt: `${car.make} ${car.model}`.trim(),
      width: null,
      height: null,
      sort_order: order,
    });
    order += 1;
  }

  await c.env.DB.prepare('UPDATE cars SET updated_at = ? WHERE id = ?').bind(now, carId).run();
  return c.json({
    ok: true,
    images: saved.map((row) => ({
      id: row.id,
      url: mediaUrl(row.r2_key),
      alt: row.alt,
      width: row.width,
      height: row.height,
    })),
  });
});

adminApi.put('/cars/:id/images/order', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const carId = c.req.param('id');
  const body = await readJson(c);
  const order = Array.isArray(body?.order) ? body.order.map((v) => str(v, 60)) : [];
  if (order.length === 0) return c.json({ ok: false, error: 'No order supplied' }, 400);

  const owned = await c.env.DB.prepare(
    'SELECT id, sort_order FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, created_at ASC',
  )
    .bind(carId)
    .all<{ id: string; sort_order: number }>();
  const ownedRows = owned.results ?? [];
  const ownedIds = new Set(ownedRows.map((r) => r.id));
  const clean = order.filter((id) => ownedIds.has(id));
  if (clean.length !== ownedIds.size || new Set(clean).size !== ownedIds.size) {
    return c.json({ ok: false, error: 'Image order does not match this listing' }, 400);
  }

  const changed = clean.some((id, index) => id !== ownedRows[index]?.id);
  const statements = clean.map((id, index) =>
    c.env.DB.prepare('UPDATE car_images SET sort_order = ? WHERE id = ? AND car_id = ?').bind(index, id, carId),
  );
  if (statements.length > 0) await c.env.DB.batch(statements);
  if (changed) {
    await c.env.DB.prepare('UPDATE cars SET updated_at = ? WHERE id = ?')
      .bind(new Date().toISOString(), carId)
      .run();
  }
  return c.json({ ok: true, order: clean });
});

adminApi.post('/cars/:id/images/:imageId/primary', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const carId = c.req.param('id');
  const imageId = c.req.param('imageId');
  const rows = await c.env.DB.prepare(
    'SELECT id FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, created_at ASC',
  )
    .bind(carId)
    .all<{ id: string }>();
  const ids = (rows.results ?? []).map((r) => r.id);
  if (!ids.includes(imageId)) return c.json({ ok: false, error: 'Image not found' }, 404);
  const reordered = [imageId, ...ids.filter((id) => id !== imageId)];
  const statements = reordered.map((id, index) =>
    c.env.DB.prepare('UPDATE car_images SET sort_order = ? WHERE id = ?').bind(index, id),
  );
  await c.env.DB.batch(statements);
  if (ids[0] !== imageId) {
    await c.env.DB.prepare('UPDATE cars SET updated_at = ? WHERE id = ?')
      .bind(new Date().toISOString(), carId)
      .run();
  }
  return c.json({ ok: true, order: reordered });
});

adminApi.delete('/images/:imageId', async (c) => {
  const media = c.env.MEDIA;
  if (!media) return c.json({ ok: false, error: 'Media storage is not enabled' }, 503);
  const imageId = c.req.param('imageId');
  const row = await c.env.DB.prepare('SELECT id, car_id, r2_key FROM car_images WHERE id = ? LIMIT 1')
    .bind(imageId)
    .first<{ id: string; car_id: string; r2_key: string }>();
  if (!row) return c.json({ ok: false, error: 'Image not found' }, 404);
  await media.delete(row.r2_key).catch(() => undefined);
  await c.env.DB.prepare('DELETE FROM car_images WHERE id = ?').bind(imageId).run();
  const now = new Date().toISOString();

  const remaining = await c.env.DB.prepare(
    'SELECT id FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, created_at ASC',
  )
    .bind(row.car_id)
    .all<{ id: string }>();
  const ids = (remaining.results ?? []).map((r) => r.id);
  if (ids.length > 0) {
    await c.env.DB.batch(
      ids.map((id, index) =>
        c.env.DB.prepare('UPDATE car_images SET sort_order = ? WHERE id = ?').bind(index, id),
      ),
    );
  }
  await c.env.DB.prepare('UPDATE cars SET updated_at = ? WHERE id = ?').bind(now, row.car_id).run();
  return c.json({ ok: true });
});

/** Generic upload used for service imagery, hero poster and OG image. */
adminApi.post('/media', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  if (!c.env.MEDIA) return c.json({ ok: false, error: 'Media storage is not enabled' }, 503);
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ ok: false, error: 'Invalid upload' }, 400);
  }
  const file = form.get('file');
  try {
    if (!(file instanceof File)) throw new ValidationError({ file: 'No file received' });
    const stored = await storeImage(c.env, file, 'uploads');
    return c.json({ ok: true, url: mediaUrl(stored.key) });
  } catch (error) {
    if (error instanceof ValidationError) return fieldErrors(c, error);
    throw error;
  }
});

/* ------------------------------------------------------------------ */
/* Services                                                            */
/* ------------------------------------------------------------------ */

interface ServiceInput {
  slug: string;
  title: string;
  summary: string;
  description: string;
  image_url: string | null;
  sort_order: number;
  visible: number;
}

async function parseService(env: Env, body: Record<string, unknown>, existingId: string | null): Promise<ServiceInput> {
  const title = str(body.title, 120);
  const fields: FieldErrors = {};
  if (!title) fields.title = 'Title is required';
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  const base = slugify(str(body.slug, 90) || title);
  let slug = base;
  for (let n = 1; n < 40; n++) {
    const row = await env.DB.prepare('SELECT id FROM services WHERE slug = ? LIMIT 1')
      .bind(slug)
      .first<{ id: string }>();
    if (!row || row.id === existingId) break;
    slug = `${base}-${n + 1}`;
  }

  return {
    slug,
    title,
    summary: str(body.summary, 300),
    description: str(body.description, 3000),
    image_url: safeUrl(body.imageUrl, 500) || null,
    sort_order: Math.round(Number(body.sortOrder)) || 0,
    visible: body.visible === false ? 0 : 1,
  };
}

adminApi.get('/services', async (c) => {
  const services = await getServices(c.env, false);
  return c.json({ services });
});

adminApi.post('/services', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  let input: ServiceInput;
  try {
    input = await parseService(c.env, body, null);
  } catch (error) {
    if (error instanceof ValidationError) return fieldErrors(c, error);
    throw error;
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'INSERT INTO services (id, slug, title, summary, description, image_url, sort_order, visible, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, input.slug, input.title, input.summary, input.description, input.image_url, input.sort_order, input.visible, now, now)
    .run();
  const row = await c.env.DB.prepare('SELECT * FROM services WHERE id = ?').bind(id).first<ServiceRow>();
  return c.json({ ok: true, service: mapService(row!) }, 201);
});

adminApi.put('/services/:id', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const id = c.req.param('id');
  const exists = await c.env.DB.prepare('SELECT id FROM services WHERE id = ?').bind(id).first<{ id: string }>();
  if (!exists) return c.json({ ok: false, error: 'Service not found' }, 404);
  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  let input: ServiceInput;
  try {
    input = await parseService(c.env, body, id);
  } catch (error) {
    if (error instanceof ValidationError) return fieldErrors(c, error);
    throw error;
  }
  await c.env.DB.prepare(
    'UPDATE services SET slug = ?, title = ?, summary = ?, description = ?, image_url = ?, sort_order = ?, visible = ?, updated_at = ? WHERE id = ?',
  )
    .bind(input.slug, input.title, input.summary, input.description, input.image_url, input.sort_order, input.visible, new Date().toISOString(), id)
    .run();
  const row = await c.env.DB.prepare('SELECT * FROM services WHERE id = ?').bind(id).first<ServiceRow>();
  return c.json({ ok: true, service: mapService(row!) });
});

adminApi.delete('/services/:id', async (c) => {
  const result = await c.env.DB.prepare('DELETE FROM services WHERE id = ?').bind(c.req.param('id')).run();
  if (!result.meta.changes) return c.json({ ok: false, error: 'Service not found' }, 404);
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Reviews (only ever entered from real Google reviews)                */
/* ------------------------------------------------------------------ */

adminApi.get('/reviews', async (c) => {
  const reviews = await getReviews(c.env, false);
  return c.json({ reviews });
});

adminApi.delete('/reviews/:id', async (c) => {
  const result = await c.env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(c.req.param('id')).run();
  if (!result.meta.changes) return c.json({ ok: false, error: 'Review not found' }, 404);
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

adminApi.get('/settings', async (c) => c.json({ settings: await getSettings(c.env) }));

adminApi.put('/settings', async (c) => {
  if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: 'Invalid origin' }, 403);
  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  const current = await getSettings(c.env);
  const base = resolveSettings({ ...current, ...body });

  const accent = str(base.branding.accent, 20);
  const next: Settings = {
    businessName: str(base.businessName, 80) || current.businessName,
    tagline: str(base.tagline, 160),
    phone: str(base.phone, 40) || current.phone,
    whatsapp: str(base.whatsapp, 40) || current.whatsapp,
    email: str(base.email, 120),
    hours: str(base.hours, 120),
    address: {
      plusCode: str(base.address.plusCode, 40),
      line1: str(base.address.line1, 160),
      area: str(base.address.area, 160),
      city: str(base.address.city, 80),
      state: str(base.address.state, 80),
      postalCode: str(base.address.postalCode, 20),
      country: str(base.address.country, 80),
    },
    mapsQuery: str(base.mapsQuery, 300),
    googleProfileUrl: safeUrl(base.googleProfileUrl, 500),
    justdialUrl: safeUrl(base.justdialUrl, 500),
    social: {
      instagram: safeUrl(base.social.instagram, 300),
      facebook: safeUrl(base.social.facebook, 300),
      youtube: safeUrl(base.social.youtube, 300),
    },
    hero: {
      enabled: base.hero.enabled !== false,
      headline: str(base.hero.headline, 120),
      highlight: str(base.hero.highlight, 120),
      subheadline: str(base.hero.subheadline, 300),
      videoUrl: safeUrl(base.hero.videoUrl, 500),
      videoUrlMobile: safeUrl(base.hero.videoUrlMobile, 500),
      posterUrl: safeUrl(base.hero.posterUrl, 500),
      posterMobileUrl: safeUrl(base.hero.posterMobileUrl, 500),
    },
    announcement: {
      enabled: base.announcement.enabled === true,
      text: str(base.announcement.text, 160),
      href: safeUrl(base.announcement.href, 400),
    },
    sellBanner: {
      heading: str(base.sellBanner.heading, 120),
      body: str(base.sellBanner.body, 300),
      imageUrl: safeUrl(base.sellBanner.imageUrl, 500),
    },
    serviceBanner: {
      heading: str(base.serviceBanner.heading, 120),
      body: str(base.serviceBanner.body, 300),
      imageUrl: safeUrl(base.serviceBanner.imageUrl, 500),
    },
    seo: {
      titleSuffix: str(base.seo.titleSuffix, 60),
      defaultTitle: str(base.seo.defaultTitle, 70),
      defaultDescription: str(base.seo.defaultDescription, 200),
      ogImage: safeUrl(base.seo.ogImage, 500),
    },
    reviews: {
      googleCount: Math.max(0, Math.min(100000, Math.round(Number(base.reviews.googleCount) || 0))),
      googleUrl: safeUrl(base.reviews.googleUrl, 500),
    },
    branding: {
      accent: /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : current.branding.accent,
    },
  };

  await saveSettings(c.env, next);
  return c.json({ ok: true, settings: next });
});
