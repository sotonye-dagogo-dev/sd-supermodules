-- Reference migration for sd-supermodules shared tables.
-- The module owns no database. The host runs this migration.
-- The file is safe to reapply on an existing host database.

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
  currency CHAR(3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_transactions (
  id TEXT PRIMARY KEY,
  currency CHAR(3) NOT NULL,
  memo TEXT,
  posted_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES ledger_transactions (id),
  account_id TEXT NOT NULL REFERENCES ledger_accounts (id),
  direction TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL,
  posted_at TIMESTAMPTZ NOT NULL,
  memo TEXT,
  UNIQUE (transaction_id, id)
);

CREATE INDEX IF NOT EXISTS ledger_entries_account_idx ON ledger_entries (account_id, posted_at);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  scope TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  result_reference TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scope, key)
);

CREATE TABLE IF NOT EXISTS wallet_balances (
  account_id TEXT PRIMARY KEY REFERENCES ledger_accounts (id),
  currency CHAR(3) NOT NULL,
  balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Hosts that enable configured overdraft must apply the documented overdraft
-- migration variant instead of the default nonnegative balance check.
CREATE OR REPLACE FUNCTION prevent_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ledger tables are append-only';
END;
$$;

DROP TRIGGER IF EXISTS ledger_transactions_append_only ON ledger_transactions;
CREATE TRIGGER ledger_transactions_append_only
  BEFORE UPDATE OR DELETE ON ledger_transactions
  FOR EACH ROW
  EXECUTE FUNCTION prevent_ledger_mutation();

DROP TRIGGER IF EXISTS ledger_entries_append_only ON ledger_entries;
CREATE TRIGGER ledger_entries_append_only
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW
  EXECUTE FUNCTION prevent_ledger_mutation();

CREATE OR REPLACE FUNCTION enforce_ledger_transaction_balanced()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_transaction_id TEXT;
  debit_total NUMERIC;
  credit_total NUMERIC;
BEGIN
  IF TG_TABLE_NAME = 'ledger_entries' THEN
    target_transaction_id := NEW.transaction_id;
  ELSE
    target_transaction_id := NEW.id;
  END IF;
  SELECT COALESCE(SUM(amount), 0)
    INTO debit_total
    FROM ledger_entries
    WHERE transaction_id = target_transaction_id AND direction = 'debit';
  SELECT COALESCE(SUM(amount), 0)
    INTO credit_total
    FROM ledger_entries
    WHERE transaction_id = target_transaction_id AND direction = 'credit';
  IF debit_total <> credit_total THEN
    RAISE EXCEPTION 'unbalanced ledger transaction %', target_transaction_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS ledger_transactions_balanced ON ledger_transactions;
CREATE CONSTRAINT TRIGGER ledger_transactions_balanced
  AFTER INSERT ON ledger_transactions
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION enforce_ledger_transaction_balanced();

DROP TRIGGER IF EXISTS ledger_entries_balanced ON ledger_entries;
CREATE CONSTRAINT TRIGGER ledger_entries_balanced
  AFTER INSERT ON ledger_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION enforce_ledger_transaction_balanced();

CREATE TABLE IF NOT EXISTS ad_slots (
  id TEXT PRIMARY KEY,
  placement TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ads (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL REFERENCES ad_slots (id),
  provider TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  creative_url TEXT,
  target_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ads_slot_status_idx ON ads (slot_id, status, starts_at);

CREATE TABLE IF NOT EXISTS ad_events (
  id TEXT PRIMARY KEY,
  ad_id TEXT NOT NULL REFERENCES ads (id),
  slot_id TEXT NOT NULL REFERENCES ad_slots (id),
  type TEXT NOT NULL CHECK (type IN ('impression', 'click')),
  occurred_at TIMESTAMPTZ NOT NULL,
  dedupe_key TEXT,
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

CREATE UNIQUE INDEX IF NOT EXISTS ad_events_dedupe_key_idx
  ON ad_events (dedupe_key)
  WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS ad_events_ad_idx ON ad_events (ad_id, occurred_at);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS events_name_time_idx ON events (name, occurred_at);
