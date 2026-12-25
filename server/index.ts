import { serve } from '@hono/node-server';
import type { HttpBindings } from '@hono/node-server';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app } from './app';
import { Database } from './database';
import type { Env } from './env';
import { MediaStore } from './storage';

// The built server is dist/server/index.js, next to dist/client.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Built into the server file, so a deploy only needs the dist folder.
const migrations = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../migrations/*.sql', { eager: true, query: '?raw', import: 'default' })).map(
    ([file, sql]) => [path.posix.basename(file), sql],
  ),
);
const setting = (name: string) => process.env[name]?.trim() ?? '';

// Deploys replace the app folder, so the database and photos live outside it.
const dataDir = path.resolve(setting('DATA_DIR') || path.join(os.homedir(), 'mt-motors-data'));

const siteUrl = setting('SITE_URL').replace(/\/+$/, '');
if (siteUrl && !/^https?:\/\/[^/]+$/.test(siteUrl)) {
  throw new Error('SITE_URL must be an origin such as https://mtmotorsbpt.in');
}

const mediaDir = path.join(dataDir, 'uploads');
fs.mkdirSync(mediaDir, { recursive: true });

const db = new Database(path.join(dataDir, 'mt-motors.sqlite'));
const applied = db.migrate(migrations);
if (applied.length > 0) console.log(`Applied migrations: ${applied.join(', ')}`);

const env: Env = {
  db,
  media: new MediaStore(mediaDir),
  clientDir: path.join(dist, 'client'),
  siteUrl,
  adminSetupSecret: setting('ADMIN_SETUP_SECRET'),
  googlePlacesApiKey: setting('GOOGLE_PLACES_API_KEY'),
  googlePlacesPlaceId: setting('GOOGLE_PLACES_PLACE_ID'),
};

const server = serve(
  {
    fetch: (request, bindings) =>
      app.fetch(request, {
        ...env,
        remoteAddress: (bindings as HttpBindings).incoming?.socket?.remoteAddress,
      }),
    // Hostinger supplies PORT; it may also be a socket path.
    port: (setting('PORT') || 3000) as number,
  },
  () => console.log(`MT Motors is running. Data folder: ${dataDir}`),
);

const stop = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
