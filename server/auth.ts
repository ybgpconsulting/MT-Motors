import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppEnv, Env } from './env';
import type { AdminIdentity } from '../shared/types';

export const SESSION_COOKIE = 'mt_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const PBKDF2_ITERATIONS = 600000;
/** Failures allowed per 15 minutes from one address, and in total for one account. */
const MAX_FAILURES_PER_ADDRESS = 8;
const MAX_FAILURES_PER_ACCOUNT = 40;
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
  c: Context<AppEnv>,
): Promise<{ token: string; expiresAt: string }> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
  await env.db.run('INSERT INTO sessions (id, admin_id, token_hash, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)', [crypto.randomUUID(),
      adminId,
      tokenHash,
      now.toISOString(),
      expires.toISOString(),
      clientIp(c),
      (c.req.header('User-Agent') ?? '').slice(0, 200)]);
  // Opportunistic cleanup of expired sessions.
  await env.db.run('DELETE FROM sessions WHERE expires_at < ?', [now.toISOString()]);
  return { token, expiresAt: expires.toISOString() };
}

/** True when the visitor's own connection is HTTPS, including behind Hostinger's proxy. */
function isSecure(c: Context<AppEnv>): boolean {
  return (c.req.header('X-Forwarded-Proto') ?? '').startsWith('https') || c.env.siteUrl.startsWith('https://');
}

export function applySessionCookie(c: Context<AppEnv>, token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecure(c),
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  deleteCookie(c, SESSION_COOKIE, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecure(c),
  });
}

export async function readSession(env: Env, token: string | undefined) {
  if (!token || token.length < 32) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.db.first<{
    session_id: string;
    expires_at: string;
    admin_id: string;
    email: string;
    must_change_password: number;
  }>(`SELECT s.id AS session_id, s.expires_at, a.id AS admin_id, a.email, a.must_change_password
       FROM sessions s JOIN admins a ON a.id = s.admin_id
      WHERE s.token_hash = ? LIMIT 1`, [tokenHash]);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.db.run('DELETE FROM sessions WHERE id = ?', [row.session_id]);
    return null;
  }
  return {
    sessionId: row.session_id,
    admin: {
      id: row.admin_id,
      email: row.email,
      mustChangePassword: row.must_change_password === 1,
    } satisfies AdminIdentity,
  };
}

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const session = await readSession(c.env, token);
  if (!session) {
    return c.json({ ok: false, error: 'Not authenticated' }, 401);
  }
  c.set('admin', session.admin);
  c.set('sessionId', session.sessionId);
  c.header('Cache-Control', 'no-store');
  await next();
};

/** The last X-Forwarded-For entry is added by the nearest proxy; earlier ones can be forged. */
export function clientIp(c: Context<AppEnv>): string {
  const forwarded = c.req.header('X-Forwarded-For')?.split(',').at(-1)?.trim();
  return forwarded || c.env.remoteAddress || 'unknown';
}

/**
 * Counts this attempt as a failure before the password is checked, so parallel
 * guesses cannot slip past the limit. Call `clearAttempts` once it succeeds.
 * Returns false when the limit has been reached.
 */
export function registerAttempt(env: Env, account: string, ip: string): boolean {
  const now = Date.now();
  const since = new Date(now - LOCKOUT_WINDOW_MINUTES * 60 * 1000).toISOString();
  const failures = (identifier: string) =>
    env.db.first<{ count: number }>(
      'SELECT COUNT(*) AS count FROM auth_attempts WHERE identifier = ? AND created_at > ? AND success = 0',
      [identifier, since],
    )?.count ?? 0;

  if (failures(`${account}|${ip}`) >= MAX_FAILURES_PER_ADDRESS || failures(account) >= MAX_FAILURES_PER_ACCOUNT) {
    return false;
  }
  const at = new Date(now).toISOString();
  env.db.batch([
    { sql: 'DELETE FROM auth_attempts WHERE created_at < ?', params: [new Date(now - 24 * 60 * 60 * 1000).toISOString()] },
    ...[account, `${account}|${ip}`].map((identifier) => ({
      sql: 'INSERT INTO auth_attempts (identifier, created_at, success) VALUES (?, ?, 0)',
      params: [identifier, at],
    })),
  ]);
  return true;
}

export function clearAttempts(env: Env, account: string, ip: string): void {
  env.db.run('DELETE FROM auth_attempts WHERE identifier IN (?, ?)', [account, `${account}|${ip}`]);
}

/** Rejects requests another website sends through a visitor's browser. */
export function isSameOrigin(c: Context<AppEnv>): boolean {
  const origin = c.req.header('Origin');
  if (!origin) return c.req.header('Sec-Fetch-Site') !== 'cross-site';
  if (c.env.siteUrl && origin === c.env.siteUrl) return true;
  try {
    return new URL(origin).host === c.req.header('Host');
  } catch {
    return false;
  }
}

export const requireSameOrigin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && !isSameOrigin(c)) {
    return c.json({ ok: false, error: 'Invalid origin' }, 403);
  }
  await next();
};
