import type { AdminIdentity } from '../shared/types';

export interface Env {
  DB: D1Database;
  MEDIA?: R2Bucket;
  ASSETS: Fetcher;
  SITE_URL?: string;
  ADMIN_SETUP_SECRET?: string;
  GOOGLE_PLACES_API_KEY?: string;
  GOOGLE_PLACES_PLACE_ID?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    admin: AdminIdentity;
    nonce: string;
  };
};
