-- Reference migration for ads tables.
-- The ads module owns no database. The host runs this migration.
-- Hosts that applied the shared 001_init.sql migration can apply this file after it.

CREATE TABLE IF NOT EXISTS ad_slots (
  id TEXT PRIMARY KEY,
  placement TEXT NOT NULL CHECK (placement IN ('feed_post', 'comment_item', 'gallery_card', 'banner', 'sidebar')),
  size_hints JSONB NOT NULL DEFAULT '{}'::jsonb,
  targeting_context JSONB NOT NULL DEFAULT '{}'::jsonb,
  state TEXT NOT NULL DEFAULT 'empty' CHECK (state IN ('empty', 'loading', 'filled', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS size_hints JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS targeting_context JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT 'empty';
ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS house_ads (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'house',
  status TEXT NOT NULL CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  creative_url TEXT,
  target_url TEXT,
  creative_type TEXT CHECK (creative_type IN ('image', 'text')),
  headline TEXT,
  body TEXT,
  alt_text TEXT,
  placements JSONB NOT NULL DEFAULT '[]'::jsonb,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  priority INTEGER NOT NULL DEFAULT 0,
  targeting JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS house_ads_active_idx
  ON house_ads (slot_id, status, starts_at, priority DESC);

CREATE TABLE IF NOT EXISTS ad_events (
  id TEXT PRIMARY KEY,
  ad_id TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('impression', 'click')),
  occurred_at TIMESTAMPTZ NOT NULL,
  dedupe_key TEXT UNIQUE,
  placement TEXT,
  provider TEXT,
  viewer_id TEXT,
  page_view_id TEXT
);

ALTER TABLE ad_events ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
ALTER TABLE ad_events ADD COLUMN IF NOT EXISTS placement TEXT;
ALTER TABLE ad_events ADD COLUMN IF NOT EXISTS provider TEXT;
ALTER TABLE ad_events ADD COLUMN IF NOT EXISTS viewer_id TEXT;
ALTER TABLE ad_events ADD COLUMN IF NOT EXISTS page_view_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS ad_events_dedupe_key_idx ON ad_events (dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS ad_events_slot_day_idx ON ad_events (slot_id, occurred_at);

CREATE TABLE IF NOT EXISTS ad_daily_reports (
  slot_id TEXT NOT NULL,
  day DATE NOT NULL,
  impressions BIGINT NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  clicks BIGINT NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  click_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (slot_id, day)
);

CREATE TABLE IF NOT EXISTS ad_admin_audit (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update')),
  ad_id TEXT NOT NULL,
  before JSONB,
  after JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS ad_admin_audit_ad_idx ON ad_admin_audit (ad_id, at);
