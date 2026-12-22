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
