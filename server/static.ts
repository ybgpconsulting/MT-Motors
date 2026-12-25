import fs from 'node:fs/promises';
import path from 'node:path';

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function cacheControl(pathname: string): string {
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (pathname === '/sw.js') return 'no-cache';
  return 'public, max-age=86400, stale-while-revalidate=604800';
}

/** Returns a built frontend file, or null when the path is not one. */
export async function serveStatic(clientDir: string, pathname: string, request: Request): Promise<Response | null> {
  const type = TYPES[path.posix.extname(pathname).toLowerCase()];
  if (!type || pathname.includes('\\') || pathname.includes('\0')) return null;

  const root = path.resolve(clientDir);
  const file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(root + path.sep)) return null;

  try {
    const info = await fs.stat(file);
    if (!info.isFile()) return null;
    const etag = `W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
    const headers = { 'Content-Type': type, 'Cache-Control': cacheControl(pathname), ETag: etag };
    if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(await fs.readFile(file)), { headers });
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) return null;
    throw error;
  }
}
