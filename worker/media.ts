import { Hono } from 'hono';
import type { AppEnv } from './env';

export const mediaRoutes = new Hono<AppEnv>();

/** Streams vehicle photography out of R2 with immutable, long-lived caching. */
mediaRoutes.get('/:key{.+}', async (c) => {
  const key = decodeURIComponent(c.req.param('key'));
  if (!key || key.includes('..')) return c.text('Not found', 404);

  const media = c.env.MEDIA;
  if (!media) return c.text('Media storage is not enabled', 503);

  const object = await media.get(key);
  if (!object) return c.text('Not found', 404);

  const etag = object.httpEtag;
  if (c.req.header('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', etag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(object.body, { headers });
});
