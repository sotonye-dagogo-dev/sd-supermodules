-- Raw SQL migration step for Prisma hosts.
-- Prisma cannot express triggers. Run this file after prisma migrate deploy.
-- The statements are safe to reapply.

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
