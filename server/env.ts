import type { AdminIdentity } from '../shared/types';
import type { Database } from './database';
import type { MediaStore } from './storage';

/** Everything a request handler needs. Built once at startup in `index.ts`. */
export interface Env {
  db: Database;
  media: MediaStore;
  /** Folder holding the built frontend (index.html, assets, images). */
  clientDir: string;
  /** Public origin, for example https://mtmotorsbpt.in. Empty = use the request's origin. */
  siteUrl: string;
  adminSetupSecret: string;
  googlePlacesApiKey: string;
  googlePlacesPlaceId: string;
  /** Address of the socket peer, set per request by the Node adapter. */
  remoteAddress?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    admin: AdminIdentity;
    sessionId: string;
    nonce: string;
    parsedBody: unknown;
  };
};
