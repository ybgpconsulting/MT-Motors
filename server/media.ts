import { Hono } from 'hono';
import type { AppEnv } from './env';

export const mediaRoutes = new Hono<AppEnv>();

/** Serves uploaded photos. File names are unique, so they can be cached forever. */
mediaRoutes.get('/:key{.+}', async (c) => {
  const key = c.req.param('key');
  const object = await c.env.media.get(key);
  if (!object) return c.text('Not found', 404);

  const etag = `"${key.slice(key.lastIndexOf('/') + 1)}"`;
  const headers = {
    ETag: etag,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Type': object.contentType,
  };
  if (c.req.header('If-None-Match') === etag) return c.body(null, 304, headers);
  return c.body(object.bytes, 200, headers);
});
