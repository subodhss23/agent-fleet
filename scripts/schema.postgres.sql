-- Agent Fleet — Postgres schema (target for the V2.1 store adapter).
-- Not used by the current build, which runs on node:sqlite via lib/db.js.
--
--   createdb agentfleet
--   psql "postgresql://user:pass@host:5432/agentfleet" -f scripts/schema.postgres.sql
--
-- Keep column names identical to SQLite; jsonb replaces JSON text and
-- timestamptz replaces ISO strings. The store adapter owns type conversion.

CREATE TABLE IF NOT EXISTS users (
  id          text PRIMARY KEY,
  email       text NOT NULL UNIQUE,
  name        text NOT NULL,
  avatar      text,
  plan        text NOT NULL DEFAULT 'free',
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agents (
  id           text PRIMARY KEY,
  name         text NOT NULL,
  slug         text NOT NULL,
  description  text NOT NULL DEFAULT '',
  model        text NOT NULL,
  core_prompt  text NOT NULL DEFAULT '',
  specialists  jsonb NOT NULL DEFAULT '[]'::jsonb,
  skills       jsonb NOT NULL DEFAULT '[]'::jsonb,
  tools        jsonb NOT NULL DEFAULT '[]'::jsonb,
  guardrails   jsonb NOT NULL DEFAULT '{}'::jsonb,
  project      text NOT NULL DEFAULT 'New Business',
  tags         jsonb NOT NULL DEFAULT '[]'::jsonb,
  color        text NOT NULL DEFAULT '#b8e986',
  status       text NOT NULL DEFAULT 'active',
  version      integer NOT NULL DEFAULT 1,
  created_by   text NOT NULL DEFAULT 'you',
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_versions (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  agent_id     text NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  version      integer NOT NULL,
  core_prompt  text NOT NULL,
  config       jsonb NOT NULL,
  note         text NOT NULL DEFAULT '',
  created_by   text NOT NULL DEFAULT 'you',
  created_at   timestamptz NOT NULL,
  UNIQUE (agent_id, version)
);

CREATE TABLE IF NOT EXISTS runs (
  id               text PRIMARY KEY,
  agent_id         text REFERENCES agents(id) ON DELETE SET NULL,
  agent_name       text NOT NULL,
  mode             text NOT NULL DEFAULT 'live',
  model            text NOT NULL,
  status           text NOT NULL,
  trigger          text NOT NULL DEFAULT 'manual',
  task             text NOT NULL DEFAULT '',
  prompt_snapshot  text NOT NULL DEFAULT '',
  started_at       timestamptz NOT NULL,
  ended_at         timestamptz,
  elapsed          double precision NOT NULL DEFAULT 0,
  est              double precision NOT NULL DEFAULT 300,
  tokens_in        bigint NOT NULL DEFAULT 0,
  tokens_out       bigint NOT NULL DEFAULT 0,
  cost             double precision NOT NULL DEFAULT 0,
  health           integer NOT NULL DEFAULT 97,
  tool_calls       integer NOT NULL DEFAULT 0,
  tool_errors      jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_error       text,
  project          text NOT NULL DEFAULT 'Unassigned',
  version          integer NOT NULL DEFAULT 1,
  result           text
);

CREATE TABLE IF NOT EXISTS run_events (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id       text NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  ts           timestamptz NOT NULL,
  type         text NOT NULL,
  label        text NOT NULL,
  detail       text NOT NULL DEFAULT '',
  duration_ms  integer,
  severity     text NOT NULL DEFAULT 'info'
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_slug  text NOT NULL,
  status       text NOT NULL DEFAULT 'started',
  score        integer NOT NULL DEFAULT 0,
  minutes      integer NOT NULL DEFAULT 0,
  updated_at   timestamptz NOT NULL,
  UNIQUE (user_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS audit (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ts         timestamptz NOT NULL,
  actor      text NOT NULL,
  action     text NOT NULL,
  target     text NOT NULL,
  meta       jsonb NOT NULL DEFAULT '{}'::jsonb,
  hash       text NOT NULL,
  prev_hash  text NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key    text PRIMARY KEY,
  value  jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS schedules (
  id           text PRIMARY KEY,
  name         text NOT NULL,
  agent_id     text REFERENCES agents(id) ON DELETE SET NULL,
  cadence      text NOT NULL,
  next_run     text,
  last_status  text NOT NULL DEFAULT 'success',
  paused       boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_runs_started ON runs (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_agent ON runs (agent_id);
CREATE INDEX IF NOT EXISTS idx_run_events_run ON run_events (run_id, id);
CREATE INDEX IF NOT EXISTS idx_versions_agent ON agent_versions (agent_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit (ts DESC);
