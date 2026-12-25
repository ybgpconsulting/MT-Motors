import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';

export const SECRET = 'test-setup-secret-0123456789';
export const PASSWORD = 'correct horse battery';
export const EMAIL = 'owner@example.test';

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

/** Runs the built server on a free port with its own empty data folder. */
export async function startServer(extraEnv = {}) {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'mt-motors-test-'));
  const port = await freePort();
  const launch = async () => {
    const child = spawn(process.execPath, ['dist/server/index.js'], {
      env: { ...process.env, SITE_URL: '', GOOGLE_PLACES_API_KEY: '', ADMIN_SETUP_SECRET: SECRET, ...extraEnv, DATA_DIR: dataDir, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    child.stdout.on('data', (chunk) => (log += chunk));
    child.stderr.on('data', (chunk) => (log += chunk));
    const url = `http://127.0.0.1:${port}`;
    for (let tries = 0; tries < 100; tries++) {
      if (child.exitCode !== null) break;
      try {
        await fetch(`${url}/api/health`, { redirect: 'manual' });
        return child;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    child.kill();
    throw new Error(`Server did not start:\n${log}`);
  };
  let child = await launch();
  const kill = () =>
    new Promise((resolve) => {
      child.once('exit', resolve);
      child.kill();
    });

  const url = `http://127.0.0.1:${port}`;
  return {
    url,
    dataDir,
    port,
    async restart() {
      await kill();
      child = await launch();
    },
    async stop() {
      await kill();
      await rm(dataDir, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** A small browser: keeps the session cookie and sends the site's own origin. */
export function client(url) {
  let cookie = '';
  const call = async (method, target, body, headers = {}) => {
    const isForm = body instanceof FormData;
    const response = await fetch(url + target, {
      method,
      redirect: 'manual',
      headers: {
        Origin: url,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const set = response.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0];
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: response.status, headers: response.headers, text, json };
  };
  return {
    get: (target, headers) => call('GET', target, undefined, headers),
    post: (target, body, headers) => call('POST', target, body ?? {}, headers),
    put: (target, body, headers) => call('PUT', target, body, headers),
    patch: (target, body, headers) => call('PATCH', target, body, headers),
    delete: (target, headers) => call('DELETE', target, undefined, headers),
    get cookie() {
      return cookie;
    },
    set cookie(value) {
      cookie = value;
    },
  };
}

export async function createAdmin(url) {
  const admin = client(url);
  const temporaryPassword = 'temporary initial password';
  const result = await admin.post(
    '/api/admin/setup',
    { email: EMAIL, password: temporaryPassword, confirmPassword: temporaryPassword },
    { 'X-Admin-Setup-Secret': SECRET },
  );
  if (result.status !== 200) throw new Error(`Setup failed: ${result.text}`);
  const change = await admin.post('/api/admin/password', {
    currentPassword: temporaryPassword,
    password: PASSWORD,
    confirmPassword: PASSWORD,
  });
  if (change.status !== 200) throw new Error(`Initial password change failed: ${change.text}`);
  return admin;
}

/** Smallest valid PNG: one pixel. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
