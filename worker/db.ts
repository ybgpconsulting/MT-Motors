import type { Env } from './env';
import { resolveSettings } from '../shared/defaults';
import type {
  Car,
  CarImage,
  CarStatus,
  Review,
  Service,
  Settings,
} from '../shared/types';

export interface CarRow {
  id: string;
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
  features: string | null;
  condition: string | null;
  location: string | null;
  status: CarStatus;
  featured: number;
  show_in_sold_gallery: number;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImageRow {
  id: string;
  car_id: string;
  r2_key: string;
  alt: string;
  width: number | null;
  height: number | null;
  sort_order: number;
}

export interface ServiceRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  image_url: string | null;
  sort_order: number;
  visible: number;
}

export interface ReviewRow {
  id: string;
  author: string;
  rating: number;
  text: string;
  reviewed_at: string | null;
  visible: number;
}

export function mediaUrl(key: string): string {
  return `/media/${key.split('/').map(encodeURIComponent).join('/')}`;
}

function parseFeatures(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((f): f is string => typeof f === 'string') : [];
  } catch {
    return [];
  }
}

export function mapImage(row: ImageRow): CarImage {
  return {
    id: row.id,
    url: mediaUrl(row.r2_key),
    alt: row.alt ?? '',
    width: row.width,
    height: row.height,
  };
}

export function mapCar(row: CarRow, images: ImageRow[] = []): Car {
  return {
    id: row.id,
    slug: row.slug,
    make: row.make,
    model: row.model,
    variant: row.variant,
    manufacturingYear: row.manufacturing_year,
    registrationYear: row.registration_year,
    price: row.price,
    priceNegotiable: row.price_negotiable === 1,
    fuelType: row.fuel_type,
    transmission: row.transmission,
    kilometers: row.kilometers,
    ownership: row.ownership,
    color: row.color,
    bodyType: row.body_type,
    registrationState: row.registration_state,
    engineDetails: row.engine_details,
    description: row.description,
    features: parseFeatures(row.features),
    condition: row.condition,
    location: row.location,
    status: row.status,
    featured: row.featured === 1,
    showInSoldGallery: row.show_in_sold_gallery === 1,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    images: images.map(mapImage),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Loads images for a set of cars in one query and returns them grouped. */
export async function loadImages(env: Env, carIds: string[]): Promise<Map<string, ImageRow[]>> {
  const grouped = new Map<string, ImageRow[]>();
  if (carIds.length === 0) return grouped;
  const unique = [...new Set(carIds)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 90) chunks.push(unique.slice(i, i + 90));
  for (const chunk of chunks) {
    const placeholders = chunk.map(() => '?').join(',');
    const result = await env.DB.prepare(
      `SELECT * FROM car_images WHERE car_id IN (${placeholders}) ORDER BY sort_order ASC, created_at ASC`,
    )
      .bind(...chunk)
      .all<ImageRow>();
    for (const row of result.results ?? []) {
      const list = grouped.get(row.car_id) ?? [];
      list.push(row);
      grouped.set(row.car_id, list);
    }
  }
  return grouped;
}

export async function carsWithImages(env: Env, rows: CarRow[]): Promise<Car[]> {
  const grouped = await loadImages(env, rows.map((r) => r.id));
  return rows.map((row) => mapCar(row, grouped.get(row.id) ?? []));
}

export async function getSettings(env: Env): Promise<Settings> {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'site'").first<{
    value: string;
  }>();
  if (!row) return resolveSettings({});
  try {
    return resolveSettings(JSON.parse(row.value));
  } catch {
    return resolveSettings({});
  }
}

export async function saveSettings(env: Env, settings: Settings): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  )
    .bind(JSON.stringify(settings), new Date().toISOString())
    .run();
}

export function mapService(row: ServiceRow): Service {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    description: row.description,
    imageUrl: row.image_url,
    sortOrder: row.sort_order,
    visible: row.visible === 1,
  };
}

export async function getServices(env: Env, onlyVisible = true): Promise<Service[]> {
  const sql = onlyVisible
    ? 'SELECT * FROM services WHERE visible = 1 ORDER BY sort_order ASC, title ASC'
    : 'SELECT * FROM services ORDER BY sort_order ASC, title ASC';
  const result = await env.DB.prepare(sql).all<ServiceRow>();
  return (result.results ?? []).map(mapService);
}

export async function getReviews(env: Env, onlyVisible = true): Promise<Review[]> {
  const sql = onlyVisible
    ? 'SELECT * FROM reviews WHERE visible = 1 ORDER BY created_at DESC'
    : 'SELECT * FROM reviews ORDER BY created_at DESC';
  const result = await env.DB.prepare(sql).all<ReviewRow>();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    author: row.author,
    rating: row.rating,
    text: row.text,
    reviewedAt: row.reviewed_at,
  }));
}

export async function adminCount(env: Env): Promise<number> {
  const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM admins').first<{ count: number }>();
  return row?.count ?? 0;
}
