CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  address       TEXT,
  city          TEXT,
  lat           DOUBLE PRECISION,
  lng           DOUBLE PRECISION,
  diet          TEXT NOT NULL DEFAULT 'nonveg'
                CHECK (diet IN ('veg', 'nonveg', 'jain', 'eggetarian')),
  allergens     TEXT[] NOT NULL DEFAULT '{}',
  budget        INTEGER NOT NULL DEFAULT 500 CHECK (budget > 0)
);

CREATE TABLE IF NOT EXISTS tokens (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS carts (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  items   JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  items      JSONB NOT NULL,
  total      INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS eta_minutes INTEGER NOT NULL DEFAULT 30;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

-- One row per preview. It is deleted when used, so it works only once.
CREATE TABLE IF NOT EXISTS confirmations (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  items      JSONB NOT NULL,
  total      INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
