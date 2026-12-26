/**
 * Currency helpers for integer minor units.
 * Money is stored as a safe integer in the smallest currency unit.
 */

export const DEFAULT_CURRENCY = "NGN" as const;

export type CurrencyCode =
  | "NGN"
  | "USD"
  | "EUR"
  | "GBP"
  | "GHS"
  | "KES"
  | "ZAR"
  | "XOF"
  | "CAD"
  | "AUD"
  | "JPY"
  | "CNY"
  | "INR"
  | "KWD"
  | "BHD";

export interface CurrencyDefinition {
  readonly code: CurrencyCode;
  readonly minorUnits: number;
}

export const CURRENCIES: Readonly<Record<CurrencyCode, CurrencyDefinition>> = Object.freeze({
  NGN: { code: "NGN", minorUnits: 2 },
  USD: { code: "USD", minorUnits: 2 },
  EUR: { code: "EUR", minorUnits: 2 },
  GBP: { code: "GBP", minorUnits: 2 },
  GHS: { code: "GHS", minorUnits: 2 },
  KES: { code: "KES", minorUnits: 2 },
  ZAR: { code: "ZAR", minorUnits: 2 },
  XOF: { code: "XOF", minorUnits: 0 },
  CAD: { code: "CAD", minorUnits: 2 },
  AUD: { code: "AUD", minorUnits: 2 },
  JPY: { code: "JPY", minorUnits: 0 },
  CNY: { code: "CNY", minorUnits: 2 },
  INR: { code: "INR", minorUnits: 2 },
  KWD: { code: "KWD", minorUnits: 3 },
  BHD: { code: "BHD", minorUnits: 3 },
});

export interface Money {
  readonly amount: number;
  readonly currency: CurrencyCode;
}

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

export function isSupportedCurrency(currency: string): currency is CurrencyCode {
  return Object.prototype.hasOwnProperty.call(CURRENCIES, currency);
}

export function getCurrencyDefinition(currency: string = DEFAULT_CURRENCY): CurrencyDefinition {
  if (typeof currency !== "string" || !isSupportedCurrency(currency)) {
    throw new MoneyError(`Unknown currency: ${String(currency)}`);
  }
  return CURRENCIES[currency];
}

export function assertMinorUnits(amount: number, field = "amount"): number {
  if (typeof amount !== "number" || !Number.isSafeInteger(amount)) {
    throw new MoneyError(`${field} must be an integer in minor units`);
  }
  if (amount < 0) {
    throw new MoneyError(`${field} must not be negative`);
  }
  return amount === 0 ? 0 : amount;
}

function expandExponential(input: string): string {
  if (!/[eE]/.test(input)) {
    return input;
  }
  const [mantissa = "0", exponentText = "0"] = input.toLowerCase().split("e");
  const exponent = Number(exponentText);
  if (!Number.isInteger(exponent)) {
    throw new MoneyError("amount must be a finite number in major units");
  }
  const [integerPart = "0", fractionalPart = ""] = mantissa.split(".");
  const digits = `${integerPart}${fractionalPart}`;
  const pointIndex = integerPart.length + exponent;
  if (pointIndex <= 0) {
    return `0.${"0".repeat(-pointIndex)}${digits}`;
  }
  if (pointIndex >= digits.length) {
    return `${digits}${"0".repeat(pointIndex - digits.length)}`;
  }
  return `${digits.slice(0, pointIndex)}.${digits.slice(pointIndex)}`;
}

function toScaledInteger(amountMajor: number, minorUnits: number): bigint {
  const plain = expandExponential(String(amountMajor));
  const [integerPart = "0", fractionalPart = ""] = plain.split(".");
  if (fractionalPart.length <= minorUnits) {
    return BigInt(`${integerPart}${fractionalPart.padEnd(minorUnits, "0")}`);
  }
  const kept = fractionalPart.slice(0, minorUnits);
  const nextDigit = fractionalPart.charAt(minorUnits);
  let scaled = BigInt(`${integerPart}${kept}`);
  if (nextDigit >= "5") {
    scaled += 1n;
  }
  return scaled;
}

/**
 * Convert a major-unit amount to a safe integer in minor units.
 * Rounds half up to the nearest minor unit.
 */
export function toMinorUnits(amountMajor: number, currency: string = DEFAULT_CURRENCY): number {
  const definition = getCurrencyDefinition(currency);
  if (typeof amountMajor !== "number" || !Number.isFinite(amountMajor)) {
    throw new MoneyError("amount must be a finite number in major units");
  }
  if (amountMajor < 0) {
    throw new MoneyError("amount must not be negative");
  }
  const scaled = toScaledInteger(amountMajor, definition.minorUnits);
  if (scaled > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new MoneyError("converted amount exceeds the safe integer range");
  }
  return Number(scaled);
}

/**
 * Convert integer minor units to a major-unit number.
 * Rejects floats, negatives, and unsafe integers in minor units.
 */
export function fromMinorUnits(amountMinor: number, currency: string = DEFAULT_CURRENCY): number {
  const definition = getCurrencyDefinition(currency);
  const amount = assertMinorUnits(amountMinor, "amountMinor");
  return amount / 10 ** definition.minorUnits;
}

export function nairaToKobo(naira: number): number {
  return toMinorUnits(naira, "NGN");
}

export function koboToNaira(kobo: number): number {
  return fromMinorUnits(kobo, "NGN");
}

export function createMoney(amountMinor: number, currency: string = DEFAULT_CURRENCY): Money {
  const definition = getCurrencyDefinition(currency);
  return Object.freeze({
    amount: assertMinorUnits(amountMinor, "amountMinor"),
    currency: definition.code,
  });
}
