-- MT Motors — initial schema
-- Applied with: npx wrangler d1 migrations apply mt-motors-db --local

CREATE TABLE IF NOT EXISTS admins (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  iterations    INTEGER NOT NULL DEFAULT 100000,
  created_at    TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  admin_id   TEXT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  ip         TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_admin ON sessions(admin_id);

CREATE TABLE IF NOT EXISTS auth_attempts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  identifier TEXT NOT NULL,
  created_at TEXT NOT NULL,
  success    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts ON auth_attempts(identifier, created_at);

CREATE TABLE IF NOT EXISTS cars (
  id                   TEXT PRIMARY KEY,
  slug                 TEXT NOT NULL UNIQUE,
  make                 TEXT NOT NULL,
  model                TEXT NOT NULL,
  variant              TEXT,
  manufacturing_year   INTEGER,
  registration_year    INTEGER,
  price                INTEGER,
  price_negotiable     INTEGER NOT NULL DEFAULT 0,
  fuel_type            TEXT,
  transmission         TEXT,
  kilometers           INTEGER,
  ownership            TEXT,
  color                TEXT,
  body_type            TEXT,
  registration_state   TEXT,
  engine_details       TEXT,
  description          TEXT,
  features             TEXT NOT NULL DEFAULT '[]',
  condition            TEXT,
  location             TEXT,
  status               TEXT NOT NULL DEFAULT 'available',
  featured             INTEGER NOT NULL DEFAULT 0,
  show_in_sold_gallery INTEGER NOT NULL DEFAULT 0,
  seo_title            TEXT,
  seo_description      TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cars_status ON cars(status);
CREATE INDEX IF NOT EXISTS idx_cars_featured ON cars(featured, status);
CREATE INDEX IF NOT EXISTS idx_cars_make ON cars(make);
CREATE INDEX IF NOT EXISTS idx_cars_created ON cars(created_at DESC);

CREATE TABLE IF NOT EXISTS car_images (
  id         TEXT PRIMARY KEY,
  car_id     TEXT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  r2_key     TEXT NOT NULL,
  alt        TEXT NOT NULL DEFAULT '',
  width      INTEGER,
  height     INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_car_images_car ON car_images(car_id, sort_order);

CREATE TABLE IF NOT EXISTS services (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  summary     TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url   TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  visible     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id          TEXT PRIMARY KEY,
  author      TEXT NOT NULL,
  rating      INTEGER NOT NULL,
  text        TEXT NOT NULL,
  reviewed_at TEXT,
  visible     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT NOT NULL,
  car_id     TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_type_created ON events(type, created_at);
