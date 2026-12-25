import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppEnv, Env } from './env';
import type { AdminIdentity } from '../shared/types';

export const SESSION_COOKIE = 'mt_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const PBKDF2_ITERATIONS = 100000;
const MAX_FAILED_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MINUTES = 15;

const encoder = new TextEncoder();

export function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function randomHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return toHex(digest);
}

/**
 * PBKDF2-SHA256 password hashing. Iteration count is stored per admin row so it
 * can be raised later without invalidating existing passwords.
 */
export async function hashPassword(
  password: string,
  saltHex: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromHex(saltHex), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return toHex(bits);
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSession(
  env: Env,
  adminId: string,
  request: Request,
): Promise<{ token: string; expiresAt: string }> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
  await env.DB.prepare(
    'INSERT INTO sessions (id, admin_id, token_hash, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(
      crypto.randomUUID(),
      adminId,
      tokenHash,
      now.toISOString(),
      expires.toISOString(),
      request.headers.get('CF-Connecting-IP') ?? '',
      (request.headers.get('User-Agent') ?? '').slice(0, 200),
    )
    .run();
  // Opportunistic cleanup of expired sessions.
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now.toISOString()).run();
  return { token, expiresAt: expires.toISOString() };
}

export function applySessionCookie(c: Context<AppEnv>, token: string, url: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: url.startsWith('https://'),
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(c: Context<AppEnv>, url: string): void {
  deleteCookie(c, SESSION_COOKIE, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: url.startsWith('https://'),
  });
}

export async function readSession(env: Env, token: string | undefined) {
  if (!token || token.length < 32) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.expires_at, a.id AS admin_id, a.email
       FROM sessions s JOIN admins a ON a.id = s.admin_id
      WHERE s.token_hash = ? LIMIT 1`,
  )
    .bind(tokenHash)
    .first<{ session_id: string; expires_at: string; admin_id: string; email: string }>();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(row.session_id).run();
    return null;
  }
  return { id: row.admin_id, email: row.email } satisfies AdminIdentity;
}

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const admin = await readSession(c.env, token);
  if (!admin) {
    return c.json({ ok: false, error: 'Not authenticated' }, 401);
  }
  c.set('admin', admin);
  await next();
};

export function clientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

export async function isRateLimited(env: Env, identifier: string): Promise<boolean> {
  const since = new Date(Date.now() - LOCKOUT_WINDOW_MINUTES * 60 * 1000).toISOString();
  const row = await env.DB.prepare(
    'SELECT COUNT(*) AS failures FROM auth_attempts WHERE identifier = ? AND created_at > ? AND success = 0',
  )
    .bind(identifier, since)
    .first<{ failures: number }>();
  return (row?.failures ?? 0) >= MAX_FAILED_ATTEMPTS;
}

export async function recordAttempt(env: Env, identifier: string, success: boolean): Promise<void> {
  const now = new Date();
  await env.DB.prepare(
    'INSERT INTO auth_attempts (identifier, created_at, success) VALUES (?, ?, ?)',
  )
    .bind(identifier, now.toISOString(), success ? 1 : 0)
    .run();
  if (success) {
    await env.DB.prepare('DELETE FROM auth_attempts WHERE identifier = ?').bind(identifier).run();
  }
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  await env.DB.prepare('DELETE FROM auth_attempts WHERE created_at < ?').bind(cutoff).run();
}

/** Same-origin check for state-changing requests (defence in depth with SameSite). */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
