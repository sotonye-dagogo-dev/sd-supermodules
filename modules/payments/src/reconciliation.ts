/**
 * Reconciliation between internal ledger payment records and provider records.
 * All amounts stay in integer minor units. A mismatch never edits the ledger.
 */

import { randomUUID } from "./browser-runtime.js";
import type { PaymentProviderId } from "./domain.js";
import { assertMinorUnits } from "./money.js";
import type { PaymentRecord, PaymentStatus, PaymentsStorageAdapter } from "./repositories.js";

export type ProviderRecordStatus = "success" | "pending" | "failed";

export interface ProviderRecordInput {
  readonly reference: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: ProviderRecordStatus;
}

export interface ReconciliationInput {
  readonly provider: PaymentProviderId;
  readonly ledgerRecords: readonly PaymentRecord[];
  readonly providerRecords: readonly ProviderRecordInput[];
  readonly reportId?: string;
  readonly now?: () => Date;
}

export interface StoredReconciliationInput {
  readonly provider: PaymentProviderId;
  readonly providerRecords: readonly ProviderRecordInput[];
  readonly reportId?: string;
  readonly now?: () => Date;
  readonly pageSize?: number;
}

export type ReconciliationMismatchType =
  | "missing_in_provider"
  | "missing_in_ledger"
  | "amount_mismatch"
  | "currency_mismatch"
  | "status_mismatch";

export interface ReconciliationMismatch {
  readonly type: ReconciliationMismatchType;
  readonly reference: string;
  readonly provider: PaymentProviderId;
  readonly ledgerAmountMinor?: number;
  readonly providerAmountMinor?: number;
  readonly ledgerCurrency?: string;
  readonly providerCurrency?: string;
  readonly ledgerStatus?: PaymentStatus;
  readonly providerStatus?: ProviderRecordStatus;
  readonly message: string;
}

export interface ReconciliationReport {
  readonly reportId: string;
  readonly provider: PaymentProviderId;
  readonly createdAt: string;
  readonly ledgerTotalMinor: number;
  readonly providerTotalMinor: number;
  readonly differenceMinor: number;
  readonly totalsByCurrency: Readonly<
    Record<string, { readonly ledgerMinor: number; readonly providerMinor: number }>
  >;
  readonly matchedCount: number;
  readonly mismatches: readonly ReconciliationMismatch[];
  readonly hasMismatch: boolean;
}

export interface ReconciliationMismatchEvent {
  readonly id: string;
  readonly name: "reconciliation.mismatch";
  readonly version: 1;
  readonly occurredAt: string;
  readonly source: "payments";
  readonly payload: {
    readonly reportId: string;
    readonly provider: PaymentProviderId;
    readonly mismatchCount: number;
    readonly ledgerTotalMinor: number;
    readonly providerTotalMinor: number;
    readonly differenceMinor: number;
    readonly references: readonly string[];
  };
}

export interface ReconciliationResult {
  readonly report: ReconciliationReport;
  readonly event: ReconciliationMismatchEvent | null;
}

function normalizeProviderStatus(status: ProviderRecordStatus): PaymentStatus {
  if (status === "success") return "succeeded";
  if (status === "failed") return "failed";
  return "pending";
}

function addTotal(
  totals: Record<string, { ledgerMinor: number; providerMinor: number }>,
  currency: string,
): { ledgerMinor: number; providerMinor: number } {
  const current = totals[currency];
  if (current) {
    return current;
  }
  const created = { ledgerMinor: 0, providerMinor: 0 };
  totals[currency] = created;
  return created;
}

export function reconcilePayments(input: ReconciliationInput): ReconciliationResult {
  const createdAt = (input.now ?? (() => new Date()))().toISOString();
  const reportId = input.reportId ?? `recon_${randomUUID()}`;
  const ledgerByReference = new Map<string, PaymentRecord>();
  for (const record of input.ledgerRecords) {
    const amount = assertMinorUnits(record.amountMinor, "ledgerRecord.amountMinor");
    if (amount !== record.amountMinor) {
      throw new Error("amount changed during validation");
    }
    ledgerByReference.set(record.reference, record);
  }
  const providerByReference = new Map<string, ProviderRecordInput>();
  for (const record of input.providerRecords) {
    assertMinorUnits(record.amountMinor, "providerRecord.amountMinor");
    providerByReference.set(record.reference, record);
  }

  const mismatches: ReconciliationMismatch[] = [];
  const totalsByCurrency: Record<string, { ledgerMinor: number; providerMinor: number }> = {};
  let matchedCount = 0;
  let ledgerTotalMinor = 0;
  let providerTotalMinor = 0;

  for (const record of ledgerByReference.values()) {
    ledgerTotalMinor += record.amountMinor;
    addTotal(totalsByCurrency, record.currency).ledgerMinor += record.amountMinor;
    const providerRecord = providerByReference.get(record.reference);
    if (!providerRecord) {
      mismatches.push({
        type: "missing_in_provider",
        reference: record.reference,
        provider: input.provider,
        ledgerAmountMinor: record.amountMinor,
        ledgerCurrency: record.currency,
        ledgerStatus: record.status,
        message: "Ledger record has no matching provider record",
      });
      continue;
    }
    let matched = true;
    if (record.amountMinor !== providerRecord.amountMinor) {
      matched = false;
      mismatches.push({
        type: "amount_mismatch",
        reference: record.reference,
        provider: input.provider,
        ledgerAmountMinor: record.amountMinor,
        providerAmountMinor: providerRecord.amountMinor,
        ledgerCurrency: record.currency,
        providerCurrency: providerRecord.currency,
        message: `Ledger amount ${record.amountMinor} differs from provider amount ${providerRecord.amountMinor}`,
      });
    }
    if (record.currency !== providerRecord.currency) {
      matched = false;
      mismatches.push({
        type: "currency_mismatch",
        reference: record.reference,
        provider: input.provider,
        ledgerCurrency: record.currency,
        providerCurrency: providerRecord.currency,
        message: `Ledger currency ${record.currency} differs from provider currency ${providerRecord.currency}`,
      });
    }
    const providerStatus = normalizeProviderStatus(providerRecord.status);
    if (record.status !== providerStatus) {
      matched = false;
      mismatches.push({
        type: "status_mismatch",
        reference: record.reference,
        provider: input.provider,
        ledgerStatus: record.status,
        providerStatus: providerRecord.status,
        message: `Ledger status ${record.status} differs from provider status ${providerStatus}`,
      });
    }
    if (matched) {
      matchedCount += 1;
    }
  }

  for (const providerRecord of providerByReference.values()) {
    providerTotalMinor += providerRecord.amountMinor;
    addTotal(totalsByCurrency, providerRecord.currency).providerMinor += providerRecord.amountMinor;
    if (!ledgerByReference.has(providerRecord.reference)) {
      mismatches.push({
        type: "missing_in_ledger",
        reference: providerRecord.reference,
        provider: input.provider,
        providerAmountMinor: providerRecord.amountMinor,
        providerCurrency: providerRecord.currency,
        providerStatus: providerRecord.status,
        message: "Provider record has no matching ledger record",
      });
    }
  }

  const report: ReconciliationReport = Object.freeze({
    reportId,
    provider: input.provider,
    createdAt,
    ledgerTotalMinor,
    providerTotalMinor,
    differenceMinor: providerTotalMinor - ledgerTotalMinor,
    totalsByCurrency: Object.freeze(
      Object.fromEntries(
        Object.entries(totalsByCurrency).map(([currency, total]) => [
          currency,
          Object.freeze({ ...total }),
        ]),
      ),
    ),
    matchedCount,
    mismatches: Object.freeze(mismatches.map((mismatch) => Object.freeze(mismatch))),
    hasMismatch: mismatches.length > 0,
  });

  const event: ReconciliationMismatchEvent | null = report.hasMismatch
    ? Object.freeze({
        id: `evt_${randomUUID()}`,
        name: "reconciliation.mismatch",
        version: 1,
        occurredAt: createdAt,
        source: "payments",
        payload: Object.freeze({
          reportId,
          provider: input.provider,
          mismatchCount: report.mismatches.length,
          ledgerTotalMinor,
          providerTotalMinor,
          differenceMinor: report.differenceMinor,
          references: Object.freeze([...new Set(report.mismatches.map((item) => item.reference))]),
        }),
      })
    : null;

  return { report, event };
}

/**
 * Read payment records in one repeatable-read transaction before comparison.
 * The provider records come from a provider export and are passed by the host.
 */
export async function reconcileStoredPayments(
  storage: PaymentsStorageAdapter,
  input: StoredReconciliationInput,
): Promise<ReconciliationResult> {
  const pageSize = input.pageSize ?? 100;
  const ledgerRecords: PaymentRecord[] = [];
  await storage.withTransaction(
    async (tx) => {
      let cursor: string | undefined;
      for (;;) {
        const page = await tx.payments.listPayments(
          cursor === undefined ? { limit: pageSize } : { limit: pageSize, cursor },
        );
        for (const payment of page.items) {
          if (payment.provider === input.provider) {
            ledgerRecords.push(payment);
          }
        }
        if (page.nextCursor === null) {
          return;
        }
        cursor = page.nextCursor;
      }
    },
    { isolation: "repeatable_read" },
  );
  return reconcilePayments({
    provider: input.provider,
    ledgerRecords,
    providerRecords: input.providerRecords,
    ...(input.reportId === undefined ? {} : { reportId: input.reportId }),
    ...(input.now === undefined ? {} : { now: input.now }),
  });
}
