import { Hono } from 'hono';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie } from 'hono/cookie';
import type { AppEnv, Env } from './env';
import {
  applySessionCookie,
  clearAttempts,
  clearSessionCookie,
  clientIp,
  constantTimeEqual,
  createSession,
  hashPassword,
  PBKDF2_ITERATIONS,
  randomHex,
  readSession,
  registerAttempt,
  requireAdmin,
  requireSameOrigin,
  SESSION_COOKIE,
  sha256Hex,
} from './auth';
import {
  adminCount,
  carsWithImages,
  getReviews,
  getServices,
  getSettings,
  mapCar,
  mapImage,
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
  internalPath,
  link,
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
  type AdminIdentity,
  type CarStatus,
  type Settings,
} from '../shared/types';
import { digitsOnly, normaliseState, slugify } from '../shared/site';
import { resolveSettings } from '../shared/defaults';

export const adminApi = new Hono<AppEnv>();

const tooLarge = (c: Context) => c.json({ ok: false, error: 'That upload is too large' }, 413);
const uploadLimit = bodyLimit({ maxSize: 100 * 1024 * 1024, onError: tooLarge });
const jsonLimit = bodyLimit({ maxSize: 1024 * 1024, onError: tooLarge });

adminApi.use('*', requireSameOrigin);
adminApi.use('*', (c, next) =>
  /\/(images|media)$/.test(c.req.path) && c.req.method === 'POST' ? uploadLimit(c, next) : jsonLimit(c, next),
);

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

interface CheckedImage {
  bytes: Uint8Array;
  ext: string;
}

async function checkImage(file: File): Promise<CheckedImage> {
  if (file.size === 0) throw new ValidationError({ file: 'No file received' });
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ValidationError({ file: 'Each image must be 8 MB or smaller' });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffImage(bytes);
  if (!sniffed) {
    throw new ValidationError({ file: 'Only JPEG, PNG, WebP or AVIF images are accepted' });
  }
  return { bytes, ext: sniffed.ext };
}

async function storeImage(env: Env, image: CheckedImage, prefix: string): Promise<string> {
  const key = `${prefix}/${crypto.randomUUID()}.${image.ext}`;
  await env.media.put(key, image.bytes);
  return key;
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

adminApi.get('/status', async (c) => {
  const count = await (await adminCount(c.env));
  return c.json({ setupRequired: count === 0 });
});

/**
 * Public session probe used by the dashboard shell. Returns 200 either way so a
 * signed-out visitor does not produce a spurious 401 in the console.
 */
adminApi.get('/session', async (c) => {
  const session = await readSession(c.env, getCookie(c, SESSION_COOKIE));
  c.header('Cache-Control', 'no-store');
  return c.json({
    authenticated: Boolean(session),
    admin: session?.admin ?? null,
    setupRequired: (await adminCount(c.env)) === 0,
  });
});

const MIN_SECRET_LENGTH = 16;
const TOO_MANY = 'Too many attempts. Please wait 15 minutes and try again.';

/** Shared gate for first-time setup and password reset. Returns an error response, or null when allowed. */
async function checkSetupSecret(c: Ctx) {
  const expected = c.env.adminSetupSecret;
  if (expected.length < MIN_SECRET_LENGTH) {
    return c.json({ ok: false, error: 'ADMIN_SETUP_SECRET is not configured on the server' }, 503);
  }
  const ip = clientIp(c);
  if (!registerAttempt(c.env, 'setup', ip)) return c.json({ ok: false, error: TOO_MANY }, 429);
  const supplied = c.req.header('X-Admin-Setup-Secret') ?? '';
  if (!constantTimeEqual(await sha256Hex(supplied), await sha256Hex(expected))) {
    return c.json({ ok: false, error: 'Invalid setup secret' }, 403);
  }
  clearAttempts(c.env, 'setup', ip);
  return null;
}

function newPasswordErrors(password: string, confirm: string): FieldErrors {
  const fields: FieldErrors = {};
  if (password.length < 10) fields.password = 'Use at least 10 characters';
  if (password !== confirm) fields.confirmPassword = 'Passwords do not match';
  return fields;
}

/** Passwords are never trimmed, so what the admin typed is exactly what is checked. */
const passwordOf = (value: unknown) => String(value ?? '').slice(0, 200);

async function setPassword(
  env: Env,
  adminId: string,
  password: string,
  mustChangePassword = false,
): Promise<void> {
  const salt = randomHex(16);
  const hash = await hashPassword(password, salt, PBKDF2_ITERATIONS);
  env.db.batch([
    {
      sql: 'UPDATE admins SET password_hash = ?, salt = ?, iterations = ?, must_change_password = ? WHERE id = ?',
      params: [hash, salt, PBKDF2_ITERATIONS, mustChangePassword ? 1 : 0, adminId],
    },
    { sql: 'DELETE FROM sessions WHERE admin_id = ?', params: [adminId] },
  ]);
}

async function signIn(c: Ctx, admin: AdminIdentity) {
  const { token } = await createSession(c.env, admin.id, c);
  applySessionCookie(c, token);
  return c.json({ ok: true, admin });
}

adminApi.post('/setup', async (c) => {
  if ((await adminCount(c.env)) > 0) {
    return c.json({ ok: false, error: 'An administrator account already exists' }, 403);
  }
  const refused = await checkSetupSecret(c);
  if (refused) return refused;

  const body = await readJson(c);
  const email = str(body?.email, 200).toLowerCase();
  const password = passwordOf(body?.password);
  const fields = newPasswordErrors(password, passwordOf(body?.confirmPassword));
  if (!isEmail(email)) fields.email = 'Enter a valid email address';
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  const salt = randomHex(16);
  const passwordHash = await hashPassword(password, salt, PBKDF2_ITERATIONS);
  const id = crypto.randomUUID();
  const result = c.env.db.run(
    `INSERT INTO admins (id, email, password_hash, salt, iterations, created_at, must_change_password)
     SELECT ?, ?, ?, ?, ?, ?, 1
     WHERE NOT EXISTS (SELECT 1 FROM admins)`,
    [id, email, passwordHash, salt, PBKDF2_ITERATIONS, new Date().toISOString()],
  );
  if (!result.changes) {
    return c.json({ ok: false, error: 'An administrator account already exists' }, 403);
  }
  return signIn(c, { id, email, mustChangePassword: true });
});

adminApi.post('/login', async (c) => {
  const body = await readJson(c);
  const email = str(body?.email, 200).toLowerCase();
  const password = passwordOf(body?.password);
  if (!isEmail(email) || password.length === 0) {
    return c.json({ ok: false, error: 'Enter your email and password' }, 400);
  }

  const ip = clientIp(c);
  const account = `login|${email}`;
  if (!registerAttempt(c.env, account, ip)) return c.json({ ok: false, error: TOO_MANY }, 429);

  const admin = c.env.db.first<{
    id: string;
    email: string;
    password_hash: string;
    salt: string;
    iterations: number;
    must_change_password: number;
  }>('SELECT id, email, password_hash, salt, iterations, must_change_password FROM admins WHERE email = ? LIMIT 1', [email]);

  // Unknown emails cost the same time as known ones.
  const computed = await hashPassword(password, admin?.salt ?? 'deadbeef', admin?.iterations ?? PBKDF2_ITERATIONS);
  if (!admin || !constantTimeEqual(computed, admin.password_hash)) {
    return c.json({ ok: false, error: 'Incorrect email or password' }, 401);
  }

  clearAttempts(c.env, account, ip);
  c.env.db.run('UPDATE admins SET last_login_at = ? WHERE id = ?', [new Date().toISOString(), admin.id]);
  return signIn(c, {
    id: admin.id,
    email: admin.email,
    mustChangePassword: admin.must_change_password === 1,
  });
});

/** Forgotten password: whoever controls the hosting account knows the setup secret. */
adminApi.post('/reset-password', async (c) => {
  const refused = await checkSetupSecret(c);
  if (refused) return refused;

  const body = await readJson(c);
  const email = str(body?.email, 200).toLowerCase();
  const password = passwordOf(body?.password);
  const fields = newPasswordErrors(password, passwordOf(body?.confirmPassword));
  const admin = c.env.db.first<{ id: string; email: string }>('SELECT id, email FROM admins WHERE email = ? LIMIT 1', [email]);
  if (!admin) fields.email = 'No administrator uses this email';
  if (!admin || Object.keys(fields).length > 0) throw new ValidationError(fields);

  await setPassword(c.env, admin.id, password, true);
  c.env.db.run('DELETE FROM auth_attempts');
  return signIn(c, { ...admin, mustChangePassword: true });
});

adminApi.post('/logout', async (c) => {
  const session = await readSession(c.env, getCookie(c, SESSION_COOKIE));
  if (session) c.env.db.run('DELETE FROM sessions WHERE id = ?', [session.sessionId]);
  clearSessionCookie(c);
  return c.json({ ok: true });
});

/* Everything below requires a valid session. */
adminApi.use('*', requireAdmin);
adminApi.use('*', async (c, next) => {
  const admin = c.get('admin');
  const path = new URL(c.req.url).pathname;
  if (
    admin.mustChangePassword &&
    !['/api/admin/me', '/api/admin/password', '/api/admin/logout'].includes(path)
  ) {
    return c.json(
      { ok: false, code: 'password_change_required', error: 'Change your temporary password to continue' },
      403,
    );
  }
  await next();
});

adminApi.get('/me', (c) => c.json({ ok: true, admin: c.get('admin') }));

/** Changes the password and signs out every other device. */
adminApi.post('/password', async (c) => {
  const body = await readJson(c);
  const admin = c.get('admin');
  const ip = clientIp(c);
  const account = `login|${admin.email}`;
  if (!registerAttempt(c.env, account, ip)) return c.json({ ok: false, error: TOO_MANY }, 429);

  const row = c.env.db.first<{ password_hash: string; salt: string; iterations: number }>(
    'SELECT password_hash, salt, iterations FROM admins WHERE id = ?',
    [admin.id],
  );
  const currentPassword = passwordOf(body?.currentPassword);
  const computed = await hashPassword(currentPassword, row!.salt, row!.iterations);
  if (!constantTimeEqual(computed, row!.password_hash)) {
    throw new ValidationError({ currentPassword: 'That is not the current password' });
  }
  clearAttempts(c.env, account, ip);

  const password = passwordOf(body?.password);
  const fields = newPasswordErrors(password, passwordOf(body?.confirmPassword));
  if (admin.mustChangePassword && password === currentPassword) {
    fields.password = 'Choose a different password from the temporary password';
  }
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);
  await setPassword(c.env, admin.id, password);
  return signIn(c, { ...admin, mustChangePassword: false });
});

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

adminApi.get('/overview', async (c) => {
  const env = c.env;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [byStatus, featuredCount, imageCount, totals, recent7, recentRows] = await Promise.all([
    env.db.all<{
      status: CarStatus;
      count: number;
    }>('SELECT status, COUNT(*) AS count FROM cars GROUP BY status'),
    env.db.first<{ count: number }>('SELECT COUNT(*) AS count FROM cars WHERE featured = 1'),
    env.db.first<{ count: number }>('SELECT COUNT(*) AS count FROM car_images'),
    env.db.all<{
      type: string;
      count: number;
    }>('SELECT type, COUNT(*) AS count FROM events GROUP BY type'),
    env.db.all<{ type: string; count: number }>('SELECT type, COUNT(*) AS count FROM events WHERE created_at > ? GROUP BY type', [sevenDaysAgo]),
    env.db.all<CarRow>('SELECT * FROM cars ORDER BY updated_at DESC LIMIT 5'),
  ]);

  const statusMap = new Map(byStatus.map((r) => [r.status, r.count]));
  const totalsMap = new Map(totals.map((r) => [r.type, r.count]));
  const recentMap = new Map(recent7.map((r) => [r.type, r.count]));
  const cars = await carsWithImages(env, recentRows);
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
    const row = await env.db.first<{ id: string }>('SELECT id FROM cars WHERE slug = ? LIMIT 1', [candidate]);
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
    registration_state: normaliseState(str(body.registrationState, 40)) || null,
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
  const rows = await c.env.db.all<CarRow>('SELECT * FROM cars ORDER BY created_at DESC');
  const cars = await carsWithImages(c.env, rows);
  return c.json({ cars });
});

adminApi.get('/cars/:id', async (c) => {
  const row = await c.env.db.first<CarRow>('SELECT * FROM cars WHERE id = ? LIMIT 1', [c.req.param('id')]);
  if (!row) return c.json({ ok: false, error: 'Listing not found' }, 404);
  const images = await c.env.db.all<ImageRow>('SELECT * FROM car_images WHERE car_id = ? ORDER BY sort_order ASC', [row.id]);
  return c.json({ car: mapCar(row, images) });
});

adminApi.post('/cars', async (c) => {
  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  let input: CarInput;
  try {
    input = await parseCar(c.env, body, null);
  } catch (error) {
    if (error instanceof ValidationError) return fieldErrors(c, error);
    throw error;
  }

  if (body.allowDuplicate !== true) {
    const twin = c.env.db.first<{ slug: string }>(
      `SELECT slug FROM cars WHERE make = ? AND model = ? AND variant IS ? AND price IS ? AND kilometers IS ?
         AND registration_year IS ? AND kilometers IS NOT NULL AND status <> 'sold' LIMIT 1`,
      [input.make, input.model, input.variant, input.price, input.kilometers, input.registration_year],
    );
    if (twin) {
      return c.json(
        { ok: false, code: 'duplicate', error: `This looks the same as an existing listing (/cars/${twin.slug}).` },
        409,
      );
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await c.env.db.run(`INSERT INTO cars (id, slug, make, model, variant, manufacturing_year, registration_year, price,
      price_negotiable, fuel_type, transmission, kilometers, ownership, color, body_type,
      registration_state, engine_details, description, features, condition, location, status,
      featured, show_in_sold_gallery, seo_title, seo_description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id,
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
      now]);

  const row = await c.env.db.first<CarRow>('SELECT * FROM cars WHERE id = ?', [id]);
  return c.json({ ok: true, car: mapCar(row!, []) }, 201);
});

adminApi.put('/cars/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.db.first<{ id: string }>('SELECT id FROM cars WHERE id = ? LIMIT 1', [id]);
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

  await c.env.db.run(`UPDATE cars SET slug = ?, make = ?, model = ?, variant = ?, manufacturing_year = ?,
      registration_year = ?, price = ?, price_negotiable = ?, fuel_type = ?, transmission = ?,
      kilometers = ?, ownership = ?, color = ?, body_type = ?, registration_state = ?,
      engine_details = ?, description = ?, features = ?, condition = ?, location = ?, status = ?,
      featured = ?, show_in_sold_gallery = ?, seo_title = ?, seo_description = ?, updated_at = ?
     WHERE id = ?`, [input.slug,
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
      id]);

  const row = await c.env.db.first<CarRow>('SELECT * FROM cars WHERE id = ?', [id]);
  const images = await c.env.db.all<ImageRow>('SELECT * FROM car_images WHERE car_id = ? ORDER BY sort_order ASC', [id]);
  return c.json({ ok: true, car: mapCar(row!, images) });
});

adminApi.patch('/cars/:id/status', async (c) => {
  const body = await readJson(c);
  const status = oneOf(body?.status, STATUS_VALUES);
  if (!status) return c.json({ ok: false, error: 'Unknown status' }, 400);
  const result = await c.env.db.run('UPDATE cars SET status = ?, updated_at = ? WHERE id = ?', [status, new Date().toISOString(), c.req.param('id')]);
  if (!result.changes) return c.json({ ok: false, error: 'Listing not found' }, 404);
  return c.json({ ok: true, status });
});

adminApi.delete('/cars/:id', async (c) => {
  const id = c.req.param('id');
  const images = await c.env.db.all<{ file_key: string }>('SELECT file_key FROM car_images WHERE car_id = ?', [id]);
  const keys = images.map((r) => r.file_key);
  const result = await c.env.db.run('DELETE FROM cars WHERE id = ?', [id]);
  if (!result.changes) return c.json({ ok: false, error: 'Listing not found' }, 404);
  // The listing is already gone; a file that will not delete must not report failure.
  await Promise.all(keys.map((key) => c.env.media.delete(key).catch((error) => console.error('Photo not deleted', key, error))));
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Vehicle images                                                      */
/* ------------------------------------------------------------------ */

adminApi.post('/cars/:id/images', async (c) => {
  const carId = c.req.param('id');
  const car = await c.env.db.first<{ id: string; make: string; model: string }>('SELECT id, make, model FROM cars WHERE id = ? LIMIT 1', [carId]);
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

  const maxRow = await c.env.db.first<{ max: number }>('SELECT COALESCE(MAX(sort_order), -1) AS max FROM car_images WHERE car_id = ?', [carId]);
  let order = (maxRow?.max ?? -1) + 1;

  // Check every photo before saving any, so a bad file never leaves a half-finished upload.
  const checked: CheckedImage[] = [];
  const rejected: FieldErrors = {};
  for (const [index, file] of uploads.entries()) {
    try {
      checked.push(await checkImage(file));
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      rejected[`file_${index}`] = `${file.name}: ${error.fields.file}`;
    }
  }
  if (Object.keys(rejected).length > 0) {
    return c.json(
      { ok: false, error: `No photos were uploaded. ${Object.values(rejected).join('. ')}`, fields: rejected },
      400,
    );
  }

  const dimension = (value: unknown) => {
    const size = Math.round(Number(value));
    return size > 0 && size < 20000 ? size : null;
  };
  const now = new Date().toISOString();
  const saved: ImageRow[] = [];
  try {
    for (const [index, image] of checked.entries()) {
      saved.push({
        id: crypto.randomUUID(),
        car_id: carId,
        file_key: await storeImage(c.env, image, `cars/${carId}`),
        alt: `${car.make} ${car.model}`.trim(),
        width: dimension(meta[index]?.width),
        height: dimension(meta[index]?.height),
        sort_order: order++,
      });
    }
    c.env.db.batch([
      ...saved.map((row) => ({
        sql: 'INSERT INTO car_images (id, car_id, file_key, alt, width, height, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        params: [row.id, row.car_id, row.file_key, row.alt, row.width, row.height, row.sort_order, now],
      })),
      { sql: 'UPDATE cars SET updated_at = ? WHERE id = ?', params: [now, carId] },
    ]);
  } catch (error) {
    await Promise.all(saved.map((row) => c.env.media.delete(row.file_key).catch(() => undefined)));
    throw error;
  }
  return c.json({ ok: true, images: saved.map(mapImage) });
});

adminApi.put('/cars/:id/images/order', async (c) => {
  const carId = c.req.param('id');
  const body = await readJson(c);
  const order = Array.isArray(body?.order) ? body.order.map((v) => str(v, 60)) : [];
  if (order.length === 0) return c.json({ ok: false, error: 'No order supplied' }, 400);

  const owned = await c.env.db.all<{ id: string; sort_order: number }>('SELECT id, sort_order FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, created_at ASC', [carId]);
  const ownedIds = new Set(owned.map((r) => r.id));
  const clean = order.filter((id) => ownedIds.has(id));
  if (clean.length !== ownedIds.size || new Set(clean).size !== ownedIds.size) {
    return c.json({ ok: false, error: 'Image order does not match this listing' }, 400);
  }

  const changed = clean.some((id, index) => id !== owned[index]?.id);
  const statements = clean.map((id, index) => ({ sql: 'UPDATE car_images SET sort_order = ? WHERE id = ? AND car_id = ?', params: [index, id, carId] }));
  if (statements.length > 0) await c.env.db.batch(statements);
  if (changed) {
    await c.env.db.run('UPDATE cars SET updated_at = ? WHERE id = ?', [new Date().toISOString(), carId]);
  }
  return c.json({ ok: true, order: clean });
});

adminApi.post('/cars/:id/images/:imageId/primary', async (c) => {
  const carId = c.req.param('id');
  const imageId = c.req.param('imageId');
  const rows = await c.env.db.all<{ id: string }>('SELECT id FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, created_at ASC', [carId]);
  const ids = rows.map((r) => r.id);
  if (!ids.includes(imageId)) return c.json({ ok: false, error: 'Image not found' }, 404);
  const reordered = [imageId, ...ids.filter((id) => id !== imageId)];
  const statements = reordered.map((id, index) => ({ sql: 'UPDATE car_images SET sort_order = ? WHERE id = ?', params: [index, id] }));
  await c.env.db.batch(statements);
  if (ids[0] !== imageId) {
    await c.env.db.run('UPDATE cars SET updated_at = ? WHERE id = ?', [new Date().toISOString(), carId]);
  }
  return c.json({ ok: true, order: reordered });
});

adminApi.delete('/images/:imageId', async (c) => {
  const imageId = c.req.param('imageId');
  const row = await c.env.db.first<{ id: string; car_id: string; file_key: string }>('SELECT id, car_id, file_key FROM car_images WHERE id = ? LIMIT 1', [imageId]);
  if (!row) return c.json({ ok: false, error: 'Image not found' }, 404);
  await c.env.db.run('DELETE FROM car_images WHERE id = ?', [imageId]);
  await c.env.media.delete(row.file_key).catch((error) => console.error('Photo not deleted', row.file_key, error));
  const now = new Date().toISOString();

  const remaining = await c.env.db.all<{ id: string }>('SELECT id FROM car_images WHERE car_id = ? ORDER BY sort_order ASC, created_at ASC', [row.car_id]);
  const ids = remaining.map((r) => r.id);
  if (ids.length > 0) {
    await c.env.db.batch(
      ids.map((id, index) => ({ sql: 'UPDATE car_images SET sort_order = ? WHERE id = ?', params: [index, id] }),
      ),
    );
  }
  await c.env.db.run('UPDATE cars SET updated_at = ? WHERE id = ?', [now, row.car_id]);
  return c.json({ ok: true });
});

/** Generic upload used for service imagery, hero poster and OG image. */
adminApi.post('/media', async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ ok: false, error: 'Invalid upload' }, 400);
  }
  const file = form.get('file');
  try {
    if (!(file instanceof File)) throw new ValidationError({ file: 'No file received' });
    const key = await storeImage(c.env, await checkImage(file), 'uploads');
    return c.json({ ok: true, url: mediaUrl(key) });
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
  const imageUrl = internalPath(body.imageUrl, 'Service image', fields, 'imageUrl');
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  const base = slugify(str(body.slug, 90) || title);
  let slug = base;
  for (let n = 1; n < 40; n++) {
    const row = await env.db.first<{ id: string }>('SELECT id FROM services WHERE slug = ? LIMIT 1', [slug]);
    if (!row || row.id === existingId) break;
    slug = `${base}-${n + 1}`;
  }

  return {
    slug,
    title,
    summary: str(body.summary, 300),
    description: str(body.description, 3000),
    image_url: imageUrl || null,
    sort_order: Math.round(Number(body.sortOrder)) || 0,
    visible: body.visible === false ? 0 : 1,
  };
}

adminApi.get('/services', async (c) => {
  const services = await getServices(c.env, false);
  return c.json({ services });
});

adminApi.post('/services', async (c) => {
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
  await c.env.db.run('INSERT INTO services (id, slug, title, summary, description, image_url, sort_order, visible, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [id, input.slug, input.title, input.summary, input.description, input.image_url, input.sort_order, input.visible, now, now]);
  const row = await c.env.db.first<ServiceRow>('SELECT * FROM services WHERE id = ?', [id]);
  return c.json({ ok: true, service: mapService(row!) }, 201);
});

adminApi.put('/services/:id', async (c) => {
  const id = c.req.param('id');
  const exists = await c.env.db.first<{ id: string }>('SELECT id FROM services WHERE id = ?', [id]);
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
  await c.env.db.run('UPDATE services SET slug = ?, title = ?, summary = ?, description = ?, image_url = ?, sort_order = ?, visible = ?, updated_at = ? WHERE id = ?', [input.slug, input.title, input.summary, input.description, input.image_url, input.sort_order, input.visible, new Date().toISOString(), id]);
  const row = await c.env.db.first<ServiceRow>('SELECT * FROM services WHERE id = ?', [id]);
  return c.json({ ok: true, service: mapService(row!) });
});

adminApi.delete('/services/:id', async (c) => {
  const result = await c.env.db.run('DELETE FROM services WHERE id = ?', [c.req.param('id')]);
  if (!result.changes) return c.json({ ok: false, error: 'Service not found' }, 404);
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
  const result = await c.env.db.run('DELETE FROM reviews WHERE id = ?', [c.req.param('id')]);
  if (!result.changes) return c.json({ ok: false, error: 'Review not found' }, 404);
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

adminApi.get('/settings', async (c) => c.json({ settings: await getSettings(c.env) }));

adminApi.put('/settings', async (c) => {
  const body = await readJson(c);
  if (!body) return c.json({ ok: false, error: 'Invalid request body' }, 400);
  const current = await getSettings(c.env);
  const base = resolveSettings({ ...current, ...body });

  const fields: FieldErrors = {};
  const accent = str(base.branding.accent, 20);
  const phone = str(base.phone, 40) || current.phone;
  const whatsapp = digitsOnly(str(base.whatsapp, 40)) || (str(base.whatsapp, 40) ? '' : current.whatsapp);
  const email = str(base.email, 120);
  if (!/^\+?[\d\s()-]+$/.test(phone) || !/^\d{8,15}$/.test(digitsOnly(phone))) {
    fields.phone = 'Phone: enter a valid number, such as +91 90453 35732';
  }
  if (!/^[1-9]\d{10,14}$/.test(whatsapp)) {
    fields.whatsapp = 'WhatsApp: enter digits with the country code, such as 919045335732';
  }
  if (email && !isEmail(email)) fields.email = 'Email: enter a valid address';
  const next: Settings = {
    businessName: str(base.businessName, 80) || current.businessName,
    tagline: str(base.tagline, 160),
    phone,
    whatsapp,
    email,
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
    googleProfileUrl: link(base.googleProfileUrl, 'Google Business Profile', fields, 'googleProfileUrl'),
    justdialUrl: link(base.justdialUrl, 'Justdial', fields, 'justdialUrl'),
    social: {
      instagram: link(base.social.instagram, 'Instagram', fields, 'instagram'),
      facebook: link(base.social.facebook, 'Facebook', fields, 'facebook'),
      youtube: link(base.social.youtube, 'YouTube', fields, 'youtube'),
    },
    hero: {
      headline: str(base.hero.headline, 120),
      highlight: str(base.hero.highlight, 120),
    },
    announcement: {
      enabled: base.announcement.enabled === true,
      text: str(base.announcement.text, 160),
      href: link(base.announcement.href, 'Announcement link', fields, 'announcementHref'),
    },
    seo: {
      titleSuffix: str(base.seo.titleSuffix, 60),
      defaultTitle: str(base.seo.defaultTitle, 70),
      defaultDescription: str(base.seo.defaultDescription, 200),
      ogImage: internalPath(base.seo.ogImage, 'Social share image', fields, 'ogImage'),
    },
    reviews: {
      googleUrl: link(base.reviews.googleUrl, 'Google reviews', fields, 'googleUrl'),
    },
    branding: {
      accent: /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : current.branding.accent,
    },
  };

  if (Object.keys(fields).length > 0) {
    return c.json({ ok: false, error: Object.values(fields).join('. '), fields }, 400);
  }
  await saveSettings(c.env, next);
  return c.json({ ok: true, settings: next });
});
