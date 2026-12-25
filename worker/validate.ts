/** Small, dependency-free validation helpers used by the admin API. */

export type FieldErrors = Record<string, string>;

export class ValidationError extends Error {
  fields: FieldErrors;
  constructor(fields: FieldErrors) {
    super('Validation failed');
    this.fields = fields;
  }
}

export function str(value: unknown, max = 200): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\u0000/g, '').trim().slice(0, max);
}

export function optionalStr(value: unknown, max = 200): string | null {
  const out = str(value, max);
  return out.length > 0 ? out : null;
}

export function intOrNull(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

export function boolFlag(value: unknown): number {
  return value === true || value === 'true' || value === 1 || value === '1' ? 1 : 0;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  const raw = str(value, 80);
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 200;
}

/** Accepts an absolute http(s) URL or a root-relative path. */
export function safeUrl(value: unknown, max = 500): string {
  const raw = str(value, max);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : '';
  } catch {
    return '';
  }
}

export function splitFeatures(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/\r?\n|,/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const feature = str(item, 80);
    if (!feature) continue;
    const key = feature.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(feature);
    if (out.length >= 40) break;
  }
  return out;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
