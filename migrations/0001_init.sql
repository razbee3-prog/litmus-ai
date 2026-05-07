-- Litmus AI initial schema
-- Apply with: psql "$DATABASE_URL" -f migrations/0001_init.sql

-- =============================================
-- NextAuth.js standard tables (required by @auth/pg-adapter)
-- =============================================

CREATE TABLE verification_token (
  identifier TEXT NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  token TEXT NOT NULL,
  PRIMARY KEY (identifier, token)
);

CREATE TABLE accounts (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL,
  type VARCHAR(255) NOT NULL,
  provider VARCHAR(255) NOT NULL,
  "providerAccountId" VARCHAR(255) NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at BIGINT,
  id_token TEXT,
  scope TEXT,
  session_state TEXT,
  token_type TEXT
);

CREATE TABLE sessions (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  "sessionToken" VARCHAR(255) NOT NULL UNIQUE
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  email VARCHAR(255) UNIQUE,
  "emailVerified" TIMESTAMPTZ,
  image TEXT
);

-- =============================================
-- Litmus tables
-- =============================================

CREATE TABLE runs (
  id              TEXT PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode            TEXT NOT NULL CHECK (mode IN ('concept', 'usability')),
  status          TEXT NOT NULL CHECK (status IN ('queued','parsing','grounding','generating','interviewing','synthesizing','done','error')),
  problem         TEXT NOT NULL,
  idea            TEXT,
  design_urls     TEXT[],
  design_context  TEXT,
  audience_raw    TEXT NOT NULL,
  audience_axes   JSONB,
  sample_size     INTEGER NOT NULL CHECK (sample_size IN (10, 30, 100)),
  personas        JSONB,
  transcripts     JSONB,
  report          JSONB,
  error           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ
);

CREATE INDEX idx_runs_user_id ON runs(user_id);
CREATE INDEX idx_runs_created_at ON runs(created_at DESC);

CREATE TABLE grounding_cache (
  id              TEXT PRIMARY KEY,
  problem_hash    TEXT NOT NULL,
  source          TEXT NOT NULL CHECK (source IN ('reddit', 'x')),
  query_key       TEXT NOT NULL,
  snippets        JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX idx_grounding_cache_lookup ON grounding_cache(problem_hash, source, query_key);

CREATE TABLE persona_chats (
  id              TEXT PRIMARY KEY,
  run_id          TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  persona_id      TEXT NOT NULL,
  messages        JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_persona_chats_run_id ON persona_chats(run_id);
