/**
 * Config-driven fee and commission rules in integer minor units or basis points.
 */

import type { PaymentFeeRuleConfig, SharedConfig } from "@sd-supermodules/shared";
import { assertMinorUnits } from "./money.js";

export class FeeRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeeRuleError";
  }
}

export interface CalculatedFee {
  readonly name: string;
  readonly amountMinor: number;
}

export interface FeeCalculation {
  readonly baseMinor: number;
  readonly fees: readonly CalculatedFee[];
  readonly feeTotalMinor: number;
  readonly commissionMinor: number;
  readonly totalMinor: number;
  readonly netMinor: number;
}

function applyBasisPoints(amountMinor: number, bps: number): number {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new FeeRuleError("amountMinor must be a non-negative integer in minor units");
  }
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10_000) {
    throw new FeeRuleError("basis points must be an integer from 0 to 10000");
  }
  return Number((BigInt(amountMinor) * BigInt(bps)) / 10_000n);
}

export function calculateRuleFee(amountMinor: number, rule: PaymentFeeRuleConfig): number {
  const amount = assertMinorUnits(amountMinor, "amountMinor");
  if (rule.kind === "fixed") {
    return assertMinorUnits(rule.fixedMinor ?? 0, "fixedMinor");
  }
  if (rule.kind === "percentage") {
    return applyBasisPoints(amount, rule.bps ?? 0);
  }
  throw new FeeRuleError(`Unsupported fee rule kind: ${String(rule.kind)}`);
}

export function calculateFees(
  amountMinor: number,
  rules: readonly PaymentFeeRuleConfig[],
  options: { readonly commissionBps?: number; readonly netFloorMinor?: number } = {},
): FeeCalculation {
  const base = assertMinorUnits(amountMinor, "amountMinor");
  const fees = rules.map((rule, index) => ({
    name: rule.name ?? `fee-${index + 1}`,
    amountMinor: calculateRuleFee(base, rule),
  }));
  const feeTotal = fees.reduce((total, fee) => total + fee.amountMinor, 0);
  const commission = applyBasisPoints(base, options.commissionBps ?? 0);
  const total = feeTotal + commission;
  const netFloor = options.netFloorMinor ?? 0;
  if (base - total < netFloor) {
    throw new FeeRuleError("fee and commission total exceeds the allowed amount");
  }
  return {
    baseMinor: base,
    fees,
    feeTotalMinor: feeTotal,
    commissionMinor: commission,
    totalMinor: total,
    netMinor: base - total,
  };
}

export function calculateConfiguredFees(amountMinor: number, config: SharedConfig): FeeCalculation {
  return calculateFees(amountMinor, config.payments.feeRules, {
    commissionBps: config.payments.commissionBps,
  });
}

export { applyBasisPoints };
