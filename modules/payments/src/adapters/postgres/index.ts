import pg from "pg";
import type { Pool as PgPool, PoolClient } from "pg";
import {
  getDatabaseConnectionString,
  type AdEventRecord,
  type AdRecord,
  type AdsRepository,
  type EventsRepository,
  type IdempotencyRecord,
  type IdempotencyRepository,
  type LedgerAccount,
  type LedgerEntry,
  type LedgerRepository,
  type LedgerTransaction,
  type ListOptions,
  type Page,
  type TransactionOptions,
  type WalletBalanceRecord,
  type WalletBalancesRepository,
} from "@sd-supermodules/shared";
import type {
  HoldRecord,
  PaymentRecord,
  PaymentsRepository,
  PaymentsStorageAdapter,
  ProcessedWebhookRecord,
  TransferProofRecord,
  WalletRecord,
  WithdrawalRequestRecord,
} from "../../repositories.js";

const { Pool } = pg;

type Db = PgPool | PoolClient;
type Row = Record<string, unknown>;

export interface PostgresPaymentsStorageOptions {
  readonly config: unknown;
  readonly pool?: PgPool;
  readonly max?: number;
}

function parsePaging(options: ListOptions = {}): {
  readonly limit: number;
  readonly offset: number;
} {
  const limit = options.limit ?? 25;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
    throw new Error("limit must be an integer from 1 to 200");
  }
  const offset = options.cursor ? Number.parseInt(options.cursor, 10) : 0;
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error("cursor must be a non-negative integer string");
  }
  return { limit, offset };
}

function pageOf<T>(items: readonly T[], limit: number, offset: number, hasMore: boolean): Page<T> {
  return {
    items: Object.freeze([...items]),
    nextCursor: hasMore ? String(offset + items.length) : null,
  };
}

function iso(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "string") {
    return new Date(value).toISOString();
  }
  throw new Error("Expected a timestamp value");
}

function optionalIso(value: unknown): string | undefined {
  return value === null || value === undefined ? undefined : iso(value);
}

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    return Number(value);
  }
  throw new Error("Expected a numeric value");
}

function asRow(value: unknown): Row | undefined {
  return typeof value === "object" && value !== null ? (value as Row) : undefined;
}

function jsonValue(value: unknown): unknown {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function jsonParam(value: unknown): string | null {
  return value === undefined ? null : JSON.stringify(value);
}

function inferLedgerAccount(accountId: string, currency: string): LedgerAccount {
  if (
    accountId.includes(":user_wallet:") ||
    accountId.includes(":merchant_wallet:") ||
    accountId.includes(":escrow_holding:")
  ) {
    return { id: accountId, name: accountId, type: "liability", currency };
  }
  if (accountId.includes(":platform_revenue:")) {
    return { id: accountId, name: accountId, type: "revenue", currency };
  }
  if (accountId.includes(":provider_clearing:")) {
    return { id: accountId, name: accountId, type: "asset", currency };
  }
  return { id: accountId, name: accountId, type: "asset", currency };
}

function mapLedgerEntry(row: Row): LedgerEntry {
  return {
    id: String(row.id),
    transactionId: String(row.transaction_id),
    accountId: String(row.account_id),
    direction: row.direction === "credit" ? "credit" : "debit",
    amount: toNumber(row.amount),
    currency: String(row.currency),
    postedAt: iso(row.posted_at),
    ...(row.memo === null || row.memo === undefined ? {} : { memo: String(row.memo) }),
  };
}

function mapTransaction(row: Row, entries: readonly LedgerEntry[]): LedgerTransaction {
  return {
    id: String(row.id),
    currency: String(row.currency),
    ...(row.memo === null || row.memo === undefined ? {} : { memo: String(row.memo) }),
    postedAt: iso(row.posted_at),
    entries,
  };
}

function mapIdempotency(row: Row): IdempotencyRecord {
  return {
    scope: String(row.scope),
    key: String(row.key),
    requestHash: String(row.request_hash),
    resultReference:
      row.result_reference === null || row.result_reference === undefined
        ? null
        : String(row.result_reference),
    status: row.status === "completed" || row.status === "failed" ? row.status : "pending",
    createdAt: iso(row.created_at),
  };
}

function mapBalance(row: Row): WalletBalanceRecord {
  return {
    accountId: String(row.account_id),
    currency: String(row.currency),
    balanceMinor: toNumber(row.balance_minor),
    updatedAt: iso(row.updated_at),
  };
}

function mapPayment(row: Row): PaymentRecord {
  const destination = jsonValue(row.destination) as PaymentRecord["destination"];
  const metadataValue =
    row.metadata === null || row.metadata === undefined ? undefined : jsonValue(row.metadata);
  const customerId = optionalString(row.customer_id);
  const authorizationUrl = optionalString(row.authorization_url);
  const ledgerTransactionId = optionalString(row.ledger_transaction_id);
  const failureReason = optionalString(row.failure_reason);
  const confirmedAt = optionalIso(row.confirmed_at);
  const accessCode =
    row.access_code === undefined
      ? undefined
      : row.access_code === null
        ? null
        : String(row.access_code);
  const providerReference =
    row.provider_reference === undefined
      ? undefined
      : row.provider_reference === null
        ? null
        : String(row.provider_reference);
  return {
    id: String(row.id),
    provider: row.provider === "monnify" ? "monnify" : "paystack",
    reference: String(row.reference),
    amountMinor: toNumber(row.amount_minor),
    currency: String(row.currency),
    email: String(row.email),
    status: String(row.status) as PaymentRecord["status"],
    method: row.method === "bank_transfer" ? "bank_transfer" : "provider",
    destination,
    ...(customerId === undefined ? {} : { customerId }),
    ...(authorizationUrl === undefined ? {} : { authorizationUrl }),
    ...(accessCode === undefined ? {} : { accessCode }),
    ...(providerReference === undefined ? {} : { providerReference }),
    ...(ledgerTransactionId === undefined ? {} : { ledgerTransactionId }),
    ...(failureReason === undefined ? {} : { failureReason }),
    ...(metadataValue === undefined ? {} : { metadata: metadataValue as Record<string, unknown> }),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    ...(confirmedAt === undefined ? {} : { confirmedAt }),
  };
}

function mapWallet(row: Row): WalletRecord {
  const ownerId = optionalString(row.owner_id);
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    kind: String(row.kind) as WalletRecord["kind"],
    currency: String(row.currency),
    ...(ownerId === undefined ? {} : { ownerId }),
    createdAt: iso(row.created_at),
  };
}

function mapHold(row: Row): HoldRecord {
  const reference = optionalString(row.reference);
  const expiresAt = optionalIso(row.expires_at);
  return {
    id: String(row.id),
    userId: String(row.user_id),
    currency: String(row.currency),
    amountMinor: toNumber(row.amount_minor),
    capturedMinor: toNumber(row.captured_minor),
    releasedMinor: toNumber(row.released_minor),
    status: String(row.status) as HoldRecord["status"],
    ...(reference === undefined ? {} : { reference }),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    ...(expiresAt === undefined ? {} : { expiresAt }),
  };
}

function mapWebhookRecord(row: Row): ProcessedWebhookRecord {
  const resultValue =
    row.result === null || row.result === undefined ? undefined : jsonValue(row.result);
  const nextRetryAt = optionalIso(row.next_retry_at);
  const completedAt = optionalIso(row.completed_at);
  const lastErrorCode = optionalString(row.last_error_code);
  return {
    key: String(row.key),
    provider: row.provider === "monnify" ? "monnify" : "paystack",
    eventId: String(row.event_id),
    eventType: String(row.event_type),
    reference: String(row.reference),
    status: String(row.status) as ProcessedWebhookRecord["status"],
    attempts: toNumber(row.attempts),
    firstAttemptAt: iso(row.first_attempt_at),
    lastAttemptAt: iso(row.last_attempt_at),
    ...(nextRetryAt === undefined ? {} : { nextRetryAt }),
    ...(completedAt === undefined ? {} : { completedAt }),
    ...(lastErrorCode === undefined ? {} : { lastErrorCode }),
    ...(resultValue === undefined ? {} : { result: resultValue as Record<string, unknown> }),
  };
}

function mapProof(row: Row): TransferProofRecord {
  const historyValue = jsonValue(row.history);
  const history = Array.isArray(historyValue)
    ? (historyValue as TransferProofRecord["history"])
    : [];
  const acknowledgedAt = optionalIso(row.acknowledged_at);
  const verifiedAt = optionalIso(row.verified_at);
  const rejectedAt = optionalIso(row.rejected_at);
  const rejectionReason = optionalString(row.rejection_reason);
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    reference: String(row.reference),
    amountMinor: toNumber(row.amount_minor),
    currency: String(row.currency),
    proofReference: String(row.proof_reference),
    status: String(row.status) as TransferProofRecord["status"],
    uploadedBy: String(row.uploaded_by),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    ...(acknowledgedAt === undefined ? {} : { acknowledgedAt }),
    ...(verifiedAt === undefined ? {} : { verifiedAt }),
    ...(rejectedAt === undefined ? {} : { rejectedAt }),
    ...(rejectionReason === undefined ? {} : { rejectionReason }),
    history,
  };
}

function mapWithdrawal(row: Row): WithdrawalRequestRecord {
  const destination = optionalString(row.destination);
  return {
    id: String(row.id),
    userId: String(row.user_id),
    amountMinor: toNumber(row.amount_minor),
    currency: String(row.currency),
    status: String(row.status) as WithdrawalRequestRecord["status"],
    transactionId: String(row.transaction_id),
    idempotencyKey: String(row.idempotency_key),
    ...(destination === undefined ? {} : { destination }),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapAd(row: Row): AdRecord {
  const endsAt = optionalIso(row.ends_at);
  const creativeUrl = optionalString(row.creative_url);
  const targetUrl = optionalString(row.target_url);
  return {
    id: String(row.id),
    slotId: String(row.slot_id),
    provider: String(row.provider),
    status: String(row.status) as AdRecord["status"],
    startsAt: iso(row.starts_at),
    ...(endsAt === undefined ? {} : { endsAt }),
    ...(creativeUrl === undefined ? {} : { creativeUrl }),
    ...(targetUrl === undefined ? {} : { targetUrl }),
    createdAt: iso(row.created_at),
  };
}

function mapAdEvent(row: Row): AdEventRecord {
  const dedupeKey = optionalString(row.dedupe_key);
  const placement = optionalString(row.placement);
  const provider = optionalString(row.provider);
  const viewerId = optionalString(row.viewer_id);
  const pageViewId = optionalString(row.page_view_id);
  return {
    id: String(row.id),
    adId: String(row.ad_id),
    slotId: String(row.slot_id),
    type: row.type === "click" ? "click" : "impression",
    occurredAt: iso(row.occurred_at),
    ...(dedupeKey === undefined ? {} : { dedupeKey }),
    ...(placement === undefined ? {} : { placement }),
    ...(provider === undefined ? {} : { provider }),
    ...(viewerId === undefined ? {} : { viewerId }),
    ...(pageViewId === undefined ? {} : { pageViewId }),
  };
}

function mapEvent(row: Row): Record<string, unknown> {
  return {
    id: String(row.id),
    name: String(row.name),
    version: toNumber(row.version),
    source: String(row.source),
    occurredAt: iso(row.occurred_at),
    payload: jsonValue(row.payload),
  };
}

export function createPostgresPaymentsStorage(
  options: PostgresPaymentsStorageOptions,
): PaymentsStorageAdapter {
  const connectionString = getDatabaseConnectionString(options.config);
  const ownsPool = options.pool === undefined;
  const pool = options.pool ?? new Pool({ connectionString, max: options.max ?? 10 });

  function createView(db: Db, transactional: boolean): PaymentsStorageAdapter {
    async function runAtomic<T>(work: (queryDb: Db) => Promise<T>): Promise<T> {
      if (transactional) {
        return work(db);
      }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await work(client);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    const ledger: LedgerRepository = {
      async ensureAccount(account) {
        await db.query(
          `INSERT INTO ledger_accounts (id, name, type, currency)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO NOTHING`,
          [account.id, account.name, account.type, account.currency],
        );
      },
      async appendTransaction(transaction) {
        await runAtomic(async (queryDb) => {
          try {
            await queryDb.query(
              `INSERT INTO ledger_transactions (id, currency, memo, posted_at)
               VALUES ($1, $2, $3, $4)`,
              [
                transaction.id,
                transaction.currency,
                transaction.memo ?? null,
                transaction.postedAt,
              ],
            );
          } catch (error) {
            if (
              typeof error === "object" &&
              error !== null &&
              "code" in error &&
              (error as { code?: string }).code === "23505"
            ) {
              throw new Error(`duplicate transaction id ${transaction.id}`);
            }
            throw error;
          }
          const seenAccounts = new Set<string>();
          for (const entry of transaction.entries) {
            if (seenAccounts.has(entry.accountId)) continue;
            seenAccounts.add(entry.accountId);
            const account = inferLedgerAccount(entry.accountId, transaction.currency);
            await queryDb.query(
              `INSERT INTO ledger_accounts (id, name, type, currency)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (id) DO NOTHING`,
              [account.id, account.name, account.type, account.currency],
            );
          }
          for (const entry of transaction.entries) {
            await queryDb.query(
              `INSERT INTO ledger_entries
                 (id, transaction_id, account_id, direction, amount, currency, posted_at, memo)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
                entry.id,
                transaction.id,
                entry.accountId,
                entry.direction,
                entry.amount,
                entry.currency,
                entry.postedAt,
                entry.memo ?? null,
              ],
            );
          }
        });
      },
      async getTransaction(id) {
        const transactionResult = await db.query(
          `SELECT id, currency, memo, posted_at
           FROM ledger_transactions
           WHERE id = $1`,
          [id],
        );
        const transactionRow = asRow(transactionResult.rows[0]);
        if (!transactionRow) return null;
        const entryResult = await db.query(
          `SELECT id, transaction_id, account_id, direction, amount, currency, posted_at, memo
           FROM ledger_entries
           WHERE transaction_id = $1
           ORDER BY posted_at ASC, id ASC`,
          [id],
        );
        const entries = entryResult.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined)
          .map(mapLedgerEntry);
        return mapTransaction(transactionRow, entries);
      },
      async listEntries(accountId, listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const params: unknown[] = [];
        let where = "";
        if (accountId !== undefined) {
          params.push(accountId);
          where = "WHERE account_id = $1";
        }
        params.push(limit + 1, offset);
        const result = await db.query(
          `SELECT id, transaction_id, account_id, direction, amount, currency, posted_at, memo
           FROM ledger_entries
           ${where}
           ORDER BY posted_at ASC, id ASC
           LIMIT $${params.length - 1} OFFSET $${params.length}`,
          params,
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        const hasMore = rows.length > limit;
        const items = rows.slice(0, limit).map(mapLedgerEntry);
        return pageOf(items, limit, offset, hasMore);
      },
      async getAccountBalance(accountId, normal = "debit") {
        const result = await db.query(
          `SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount ELSE -amount END), 0) AS net
           FROM ledger_entries
           WHERE account_id = $1`,
          [accountId],
        );
        const row = asRow(result.rows[0]);
        const net = row ? toNumber(row.net) : 0;
        if (net === 0) return 0;
        return normal === "debit" ? net : -net;
      },
    };

    const balances: WalletBalancesRepository = {
      async lock(accountId, currency, updatedAt) {
        await db.query(
          `INSERT INTO wallet_balances (account_id, currency, balance_minor, updated_at)
           VALUES ($1, $2, 0, $3)
           ON CONFLICT (account_id) DO NOTHING`,
          [accountId, currency, updatedAt],
        );
        const result = await db.query(
          `SELECT account_id, currency, balance_minor, updated_at
           FROM wallet_balances
           WHERE account_id = $1
           FOR UPDATE`,
          [accountId],
        );
        const row = asRow(result.rows[0]);
        if (!row) {
          throw new Error(`wallet balance row ${accountId} was not created`);
        }
        return mapBalance(row);
      },
      async get(accountId) {
        const result = await db.query(
          `SELECT account_id, currency, balance_minor, updated_at
           FROM wallet_balances
           WHERE account_id = $1`,
          [accountId],
        );
        const row = asRow(result.rows[0]);
        return row ? mapBalance(row) : null;
      },
      async save(balance) {
        const result = await db.query(
          `INSERT INTO wallet_balances (account_id, currency, balance_minor, updated_at)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (account_id) DO UPDATE SET
             currency = EXCLUDED.currency,
             balance_minor = EXCLUDED.balance_minor,
             updated_at = EXCLUDED.updated_at`,
          [balance.accountId, balance.currency, balance.balanceMinor, balance.updatedAt],
        );
        return result.rowCount === 1 ? balance : balance;
      },
      async list(listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT account_id, currency, balance_minor, updated_at
           FROM wallet_balances
           ORDER BY account_id ASC
           LIMIT $1 OFFSET $2`,
          [limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapBalance), limit, offset, rows.length > limit);
      },
    };

    const idempotency: IdempotencyRepository = {
      async get(scope, key) {
        const result = await db.query(
          `SELECT scope, key, request_hash, result_reference, status, created_at
           FROM idempotency_keys
           WHERE scope = $1 AND key = $2`,
          [scope, key],
        );
        const row = asRow(result.rows[0]);
        return row ? mapIdempotency(row) : null;
      },
      async insertIfAbsent(record) {
        const result = await db.query(
          `INSERT INTO idempotency_keys
             (scope, key, request_hash, result_reference, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (scope, key) DO NOTHING`,
          [
            record.scope,
            record.key,
            record.requestHash,
            record.resultReference,
            record.status,
            record.createdAt,
          ],
        );
        return (result.rowCount ?? 0) === 1;
      },
      async save(record) {
        const result = await db.query(
          `INSERT INTO idempotency_keys
             (scope, key, request_hash, result_reference, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (scope, key) DO UPDATE SET
             request_hash = EXCLUDED.request_hash,
             result_reference = EXCLUDED.result_reference,
             status = EXCLUDED.status,
             created_at = EXCLUDED.created_at
           RETURNING scope, key, request_hash, result_reference, status, created_at`,
          [
            record.scope,
            record.key,
            record.requestHash,
            record.resultReference,
            record.status,
            record.createdAt,
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapIdempotency(row) : record;
      },
    };

    const payments: PaymentsRepository = {
      async savePayment(payment) {
        const result = await db.query(
          `INSERT INTO payments
             (id, provider, reference, amount_minor, currency, email, status, method,
              destination, customer_id, authorization_url, access_code, provider_reference,
              ledger_transaction_id, failure_reason, metadata, created_at, updated_at, confirmed_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
           ON CONFLICT (id) DO UPDATE SET
             provider = EXCLUDED.provider,
             reference = EXCLUDED.reference,
             amount_minor = EXCLUDED.amount_minor,
             currency = EXCLUDED.currency,
             email = EXCLUDED.email,
             status = EXCLUDED.status,
             method = EXCLUDED.method,
             destination = EXCLUDED.destination,
             customer_id = EXCLUDED.customer_id,
             authorization_url = EXCLUDED.authorization_url,
             access_code = EXCLUDED.access_code,
             provider_reference = EXCLUDED.provider_reference,
             ledger_transaction_id = EXCLUDED.ledger_transaction_id,
             failure_reason = EXCLUDED.failure_reason,
             metadata = EXCLUDED.metadata,
             updated_at = EXCLUDED.updated_at,
             confirmed_at = EXCLUDED.confirmed_at
           RETURNING *`,
          [
            payment.id,
            payment.provider,
            payment.reference,
            payment.amountMinor,
            payment.currency,
            payment.email,
            payment.status,
            payment.method,
            jsonParam(payment.destination),
            payment.customerId ?? null,
            payment.authorizationUrl ?? null,
            payment.accessCode ?? null,
            payment.providerReference ?? null,
            payment.ledgerTransactionId ?? null,
            payment.failureReason ?? null,
            jsonParam(payment.metadata),
            payment.createdAt,
            payment.updatedAt,
            payment.confirmedAt ?? null,
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapPayment(row) : payment;
      },
      async getPayment(id) {
        const result = await db.query(`SELECT * FROM payments WHERE id = $1`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapPayment(row) : null;
      },
      async getPaymentByReference(provider, reference) {
        const result = await db.query(
          `SELECT * FROM payments WHERE provider = $1 AND reference = $2`,
          [provider, reference],
        );
        const row = asRow(result.rows[0]);
        return row ? mapPayment(row) : null;
      },
      async listPayments(listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT * FROM payments ORDER BY created_at ASC, id ASC LIMIT $1 OFFSET $2`,
          [limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapPayment), limit, offset, rows.length > limit);
      },
    };

    const wallets: PaymentsStorageAdapter["wallets"] = {
      async saveWallet(wallet) {
        const result = await db.query(
          `INSERT INTO wallets (id, account_id, kind, currency, owner_id, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET
             account_id = EXCLUDED.account_id,
             kind = EXCLUDED.kind,
             currency = EXCLUDED.currency,
             owner_id = EXCLUDED.owner_id
           RETURNING *`,
          [
            wallet.id,
            wallet.accountId,
            wallet.kind,
            wallet.currency,
            wallet.ownerId ?? null,
            wallet.createdAt,
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapWallet(row) : wallet;
      },
      async getWallet(id) {
        const result = await db.query(`SELECT * FROM wallets WHERE id = $1`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapWallet(row) : null;
      },
      async getWalletByAccount(accountId) {
        const result = await db.query(`SELECT * FROM wallets WHERE account_id = $1`, [accountId]);
        const row = asRow(result.rows[0]);
        return row ? mapWallet(row) : null;
      },
      async listWallets(listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT * FROM wallets ORDER BY created_at ASC, id ASC LIMIT $1 OFFSET $2`,
          [limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapWallet), limit, offset, rows.length > limit);
      },
    };

    const holds: PaymentsStorageAdapter["holds"] = {
      async saveHold(hold) {
        const result = await db.query(
          `INSERT INTO holds
             (id, user_id, currency, amount_minor, captured_minor, released_minor,
              status, reference, created_at, updated_at, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (id) DO UPDATE SET
             captured_minor = EXCLUDED.captured_minor,
             released_minor = EXCLUDED.released_minor,
             status = EXCLUDED.status,
             reference = EXCLUDED.reference,
             updated_at = EXCLUDED.updated_at,
             expires_at = EXCLUDED.expires_at
           RETURNING *`,
          [
            hold.id,
            hold.userId,
            hold.currency,
            hold.amountMinor,
            hold.capturedMinor,
            hold.releasedMinor,
            hold.status,
            hold.reference ?? null,
            hold.createdAt,
            hold.updatedAt,
            hold.expiresAt ?? null,
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapHold(row) : hold;
      },
      async getHold(id) {
        const result = await db.query(`SELECT * FROM holds WHERE id = $1`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapHold(row) : null;
      },
      async lockHold(id) {
        const result = await db.query(`SELECT * FROM holds WHERE id = $1 FOR UPDATE`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapHold(row) : null;
      },
      async listHolds(userId, listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result =
          userId === undefined
            ? await db.query(
                `SELECT * FROM holds ORDER BY created_at ASC, id ASC LIMIT $1 OFFSET $2`,
                [limit + 1, offset],
              )
            : await db.query(
                `SELECT * FROM holds WHERE user_id = $1
                 ORDER BY created_at ASC, id ASC LIMIT $2 OFFSET $3`,
                [userId, limit + 1, offset],
              );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapHold), limit, offset, rows.length > limit);
      },
    };

    const webhookLog: PaymentsStorageAdapter["webhookLog"] = {
      async insertIfAbsent(record) {
        const result = await db.query(
          `INSERT INTO processed_webhook_events
             (key, provider, event_id, event_type, reference, status, attempts,
              first_attempt_at, last_attempt_at, next_retry_at, completed_at,
              last_error_code, result)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           ON CONFLICT DO NOTHING`,
          [
            record.key,
            record.provider,
            record.eventId,
            record.eventType,
            record.reference,
            record.status,
            record.attempts,
            record.firstAttemptAt,
            record.lastAttemptAt,
            record.nextRetryAt ?? null,
            record.completedAt ?? null,
            record.lastErrorCode ?? null,
            jsonParam(record.result),
          ],
        );
        return (result.rowCount ?? 0) === 1;
      },
      async save(record) {
        const result = await db.query(
          `INSERT INTO processed_webhook_events
             (key, provider, event_id, event_type, reference, status, attempts,
              first_attempt_at, last_attempt_at, next_retry_at, completed_at,
              last_error_code, result)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           ON CONFLICT (key) DO UPDATE SET
             status = EXCLUDED.status,
             attempts = EXCLUDED.attempts,
             last_attempt_at = EXCLUDED.last_attempt_at,
             next_retry_at = EXCLUDED.next_retry_at,
             completed_at = EXCLUDED.completed_at,
             last_error_code = EXCLUDED.last_error_code,
             result = EXCLUDED.result
           RETURNING *`,
          [
            record.key,
            record.provider,
            record.eventId,
            record.eventType,
            record.reference,
            record.status,
            record.attempts,
            record.firstAttemptAt,
            record.lastAttemptAt,
            record.nextRetryAt ?? null,
            record.completedAt ?? null,
            record.lastErrorCode ?? null,
            jsonParam(record.result),
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapWebhookRecord(row) : record;
      },
      async get(key) {
        const result = await db.query(`SELECT * FROM processed_webhook_events WHERE key = $1`, [
          key,
        ]);
        const row = asRow(result.rows[0]);
        return row ? mapWebhookRecord(row) : null;
      },
      async list(listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT * FROM processed_webhook_events
           ORDER BY first_attempt_at ASC, key ASC LIMIT $1 OFFSET $2`,
          [limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(
          rows.slice(0, limit).map(mapWebhookRecord),
          limit,
          offset,
          rows.length > limit,
        );
      },
    };

    const proofs: PaymentsStorageAdapter["proofs"] = {
      async saveProof(proof) {
        const result = await db.query(
          `INSERT INTO transfer_proofs
             (id, order_id, reference, amount_minor, currency, proof_reference, status,
              uploaded_by, created_at, updated_at, acknowledged_at, verified_at,
              rejected_at, rejection_reason, history)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             updated_at = EXCLUDED.updated_at,
             acknowledged_at = EXCLUDED.acknowledged_at,
             verified_at = EXCLUDED.verified_at,
             rejected_at = EXCLUDED.rejected_at,
             rejection_reason = EXCLUDED.rejection_reason,
             history = EXCLUDED.history
           RETURNING *`,
          [
            proof.id,
            proof.orderId,
            proof.reference,
            proof.amountMinor,
            proof.currency,
            proof.proofReference,
            proof.status,
            proof.uploadedBy,
            proof.createdAt,
            proof.updatedAt,
            proof.acknowledgedAt ?? null,
            proof.verifiedAt ?? null,
            proof.rejectedAt ?? null,
            proof.rejectionReason ?? null,
            jsonParam(proof.history),
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapProof(row) : proof;
      },
      async getProof(id) {
        const result = await db.query(`SELECT * FROM transfer_proofs WHERE id = $1`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapProof(row) : null;
      },
      async listProofs(orderId, listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result =
          orderId === undefined
            ? await db.query(
                `SELECT * FROM transfer_proofs ORDER BY created_at ASC, id ASC LIMIT $1 OFFSET $2`,
                [limit + 1, offset],
              )
            : await db.query(
                `SELECT * FROM transfer_proofs WHERE order_id = $1
                 ORDER BY created_at ASC, id ASC LIMIT $2 OFFSET $3`,
                [orderId, limit + 1, offset],
              );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapProof), limit, offset, rows.length > limit);
      },
    };

    const withdrawals: PaymentsStorageAdapter["withdrawals"] = {
      async saveWithdrawal(request) {
        const result = await db.query(
          `INSERT INTO withdrawal_requests
             (id, user_id, amount_minor, currency, status, transaction_id,
              idempotency_key, destination, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             transaction_id = EXCLUDED.transaction_id,
             destination = EXCLUDED.destination,
             updated_at = EXCLUDED.updated_at
           RETURNING *`,
          [
            request.id,
            request.userId,
            request.amountMinor,
            request.currency,
            request.status,
            request.transactionId,
            request.idempotencyKey,
            request.destination ?? null,
            request.createdAt,
            request.updatedAt,
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapWithdrawal(row) : request;
      },
      async getWithdrawal(id) {
        const result = await db.query(`SELECT * FROM withdrawal_requests WHERE id = $1`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapWithdrawal(row) : null;
      },
      async getWithdrawalByIdempotencyKey(key) {
        const result = await db.query(
          `SELECT * FROM withdrawal_requests WHERE idempotency_key = $1`,
          [key],
        );
        const row = asRow(result.rows[0]);
        return row ? mapWithdrawal(row) : null;
      },
      async listWithdrawals(userId, listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result =
          userId === undefined
            ? await db.query(
                `SELECT * FROM withdrawal_requests
                 ORDER BY created_at ASC, id ASC LIMIT $1 OFFSET $2`,
                [limit + 1, offset],
              )
            : await db.query(
                `SELECT * FROM withdrawal_requests WHERE user_id = $1
                 ORDER BY created_at ASC, id ASC LIMIT $2 OFFSET $3`,
                [userId, limit + 1, offset],
              );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapWithdrawal), limit, offset, rows.length > limit);
      },
    };

    const ads: AdsRepository = {
      async saveAd(ad) {
        await db.query(
          `INSERT INTO ad_slots (id, placement)
           VALUES ($1, $2)
           ON CONFLICT (id) DO NOTHING`,
          [
            ad.slotId,
            ["feed_post", "comment_item", "gallery_card", "banner", "sidebar"].includes(ad.slotId)
              ? ad.slotId
              : "feed_post",
          ],
        );
        const result = await db.query(
          `INSERT INTO ads
             (id, slot_id, provider, status, starts_at, ends_at, creative_url, target_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO UPDATE SET
             slot_id = EXCLUDED.slot_id,
             provider = EXCLUDED.provider,
             status = EXCLUDED.status,
             starts_at = EXCLUDED.starts_at,
             ends_at = EXCLUDED.ends_at,
             creative_url = EXCLUDED.creative_url,
             target_url = EXCLUDED.target_url
           RETURNING *`,
          [
            ad.id,
            ad.slotId,
            ad.provider,
            ad.status,
            ad.startsAt,
            ad.endsAt ?? null,
            ad.creativeUrl ?? null,
            ad.targetUrl ?? null,
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? mapAd(row) : ad;
      },
      async getAd(id) {
        const result = await db.query(`SELECT * FROM ads WHERE id = $1`, [id]);
        const row = asRow(result.rows[0]);
        return row ? mapAd(row) : null;
      },
      async listAds(listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(`SELECT * FROM ads ORDER BY id ASC LIMIT $1 OFFSET $2`, [
          limit + 1,
          offset,
        ]);
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapAd), limit, offset, rows.length > limit);
      },
      async listActiveAds(slotId, at, listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT * FROM ads
           WHERE (slot_id = $1 OR slot_id = '*')
             AND status = 'active'
             AND starts_at <= $2
             AND (ends_at IS NULL OR ends_at > $2)
           ORDER BY id ASC LIMIT $3 OFFSET $4`,
          [slotId, at, limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapAd), limit, offset, rows.length > limit);
      },
      async appendEvent(event) {
        await db.query(
          `INSERT INTO ad_slots (id, placement)
           VALUES ($1, $2)
           ON CONFLICT (id) DO NOTHING`,
          [
            event.slotId,
            ["feed_post", "comment_item", "gallery_card", "banner", "sidebar"].includes(
              event.slotId,
            )
              ? event.slotId
              : "feed_post",
          ],
        );
        const insertResult =
          event.dedupeKey === undefined
            ? await db.query(
                `INSERT INTO ad_events
                   (id, ad_id, slot_id, type, occurred_at, dedupe_key, placement, provider, viewer_id, page_view_id)
                 VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9)
                 ON CONFLICT (id) DO NOTHING
                 RETURNING *`,
                [
                  event.id,
                  event.adId,
                  event.slotId,
                  event.type,
                  event.occurredAt,
                  event.placement ?? null,
                  event.provider ?? null,
                  event.viewerId ?? null,
                  event.pageViewId ?? null,
                ],
              )
            : await db.query(
                `INSERT INTO ad_events
                   (id, ad_id, slot_id, type, occurred_at, dedupe_key, placement, provider, viewer_id, page_view_id)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
                 RETURNING *`,
                [
                  event.id,
                  event.adId,
                  event.slotId,
                  event.type,
                  event.occurredAt,
                  event.dedupeKey,
                  event.placement ?? null,
                  event.provider ?? null,
                  event.viewerId ?? null,
                  event.pageViewId ?? null,
                ],
              );
        const insertedRow = asRow(insertResult.rows[0]);
        if (insertedRow) {
          return mapAdEvent(insertedRow);
        }
        const existingResult =
          event.dedupeKey === undefined
            ? await db.query(`SELECT * FROM ad_events WHERE id = $1`, [event.id])
            : await db.query(`SELECT * FROM ad_events WHERE dedupe_key = $1`, [event.dedupeKey]);
        const existingRow = asRow(existingResult.rows[0]);
        return existingRow ? mapAdEvent(existingRow) : event;
      },
      async listEvents(adId, listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT * FROM ad_events WHERE ad_id = $1
           ORDER BY occurred_at ASC, id ASC LIMIT $2 OFFSET $3`,
          [adId, limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(rows.slice(0, limit).map(mapAdEvent), limit, offset, rows.length > limit);
      },
    };

    const events: EventsRepository = {
      async append(event) {
        const result = await db.query(
          `INSERT INTO events (id, name, version, source, occurred_at, payload)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING *`,
          [
            event.id,
            event.name,
            event.version,
            event.source,
            event.occurredAt,
            JSON.stringify(event.payload),
          ],
        );
        const row = asRow(result.rows[0]);
        return row ? (mapEvent(row) as unknown as typeof event) : event;
      },
      async list(listOptions) {
        const { limit, offset } = parsePaging(listOptions);
        const result = await db.query(
          `SELECT * FROM events ORDER BY occurred_at ASC, id ASC LIMIT $1 OFFSET $2`,
          [limit + 1, offset],
        );
        const rows = result.rows
          .map((row) => asRow(row))
          .filter((row): row is Row => row !== undefined);
        return pageOf(
          rows.slice(0, limit).map((row) => mapEvent(row)) as unknown as Array<
            Parameters<EventsRepository["append"]>[0]
          >,
          limit,
          offset,
          rows.length > limit,
        ) as unknown as Page<Parameters<EventsRepository["append"]>[0]>;
      },
    };

    const view: PaymentsStorageAdapter = {
      ledger,
      balances,
      idempotency,
      ads,
      events,
      payments,
      wallets,
      holds,
      webhookLog,
      proofs,
      withdrawals,
      async withTransaction<T>(
        work: (storage: PaymentsStorageAdapter) => Promise<T>,
        options?: TransactionOptions,
      ): Promise<T> {
        if (transactional) {
          return work(view);
        }
        const client = await pool.connect();
        try {
          await client.query(
            options?.isolation === "repeatable_read"
              ? "BEGIN ISOLATION LEVEL REPEATABLE READ"
              : "BEGIN",
          );
          const txView = createView(client, true);
          const result = await work(txView);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw error;
        } finally {
          client.release();
        }
      },
      async close(): Promise<void> {
        if (ownsPool) {
          await pool.end();
        }
      },
    };
    return view;
  }

  return createView(pool, false);
}
