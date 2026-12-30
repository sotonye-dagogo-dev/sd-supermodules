-- Reference migration for payments tables.
-- The payments module owns no database. The host runs this migration.

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('paystack', 'monnify')),
  reference TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency CHAR(3) NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'requires_action', 'processing', 'succeeded', 'failed', 'cancelled')),
  method TEXT NOT NULL CHECK (method IN ('provider', 'bank_transfer')),
  destination JSONB NOT NULL,
  customer_id TEXT,
  authorization_url TEXT,
  access_code TEXT,
  provider_reference TEXT,
  ledger_transaction_id TEXT,
  failure_reason TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ,
  UNIQUE (provider, reference)
);

CREATE INDEX IF NOT EXISTS payments_reference_idx ON payments (provider, reference);

CREATE TABLE IF NOT EXISTS wallets (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('user_wallet', 'merchant_wallet', 'platform_revenue', 'provider_clearing', 'escrow_holding')),
  currency CHAR(3) NOT NULL,
  owner_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS holds (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  currency CHAR(3) NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  captured_minor BIGINT NOT NULL DEFAULT 0 CHECK (captured_minor >= 0),
  released_minor BIGINT NOT NULL DEFAULT 0 CHECK (released_minor >= 0),
  status TEXT NOT NULL CHECK (status IN ('active', 'partially_released', 'released', 'partially_captured', 'captured')),
  reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  CHECK (captured_minor + released_minor <= amount_minor)
);

CREATE TABLE IF NOT EXISTS processed_webhook_events (
  key TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('paystack', 'monnify')),
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('processing', 'processed', 'ignored', 'failed')),
  attempts INTEGER NOT NULL CHECK (attempts > 0),
  first_attempt_at TIMESTAMPTZ NOT NULL,
  last_attempt_at TIMESTAMPTZ NOT NULL,
  next_retry_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  last_error_code TEXT,
  result JSONB,
  UNIQUE (provider, event_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS processed_webhook_events_provider_event_idx
  ON processed_webhook_events (provider, event_id);

CREATE INDEX IF NOT EXISTS processed_webhook_events_retry_idx
  ON processed_webhook_events (status, next_retry_at);

CREATE TABLE IF NOT EXISTS transfer_proofs (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  reference TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL,
  proof_reference TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'ACKNOWLEDGED', 'VERIFIED', 'REJECTED')),
  uploaded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  rejection_reason TEXT,
  history JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS transfer_proofs_order_idx ON transfer_proofs (order_id);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'cancelled')),
  transaction_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  destination TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
