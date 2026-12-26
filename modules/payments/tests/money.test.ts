import { describe, expect, it } from "vitest";
import {
  assertMinorUnits,
  createMoney,
  CURRENCIES,
  DEFAULT_CURRENCY,
  fromMinorUnits,
  getCurrencyDefinition,
  isSupportedCurrency,
  koboToNaira,
  MoneyError,
  nairaToKobo,
  toMinorUnits,
} from "../src/index.js";

describe("money module", () => {
  it("uses NGN as the default currency", () => {
    expect(DEFAULT_CURRENCY).toBe("NGN");
    expect(getCurrencyDefinition().code).toBe("NGN");
    expect(getCurrencyDefinition().minorUnits).toBe(2);
    expect(toMinorUnits(100)).toBe(10000);
    expect(fromMinorUnits(10000)).toBe(100);
  });

  it("converts naira to kobo and back with integer minor units", () => {
    expect(nairaToKobo(65)).toBe(6500);
    expect(nairaToKobo(19.99)).toBe(1999);
    expect(koboToNaira(6500)).toBe(65);
    expect(koboToNaira(1234)).toBe(12.34);
    expect(nairaToKobo(0)).toBe(0);
    expect(koboToNaira(0)).toBe(0);
  });

  it("rounds major units to the nearest minor unit", () => {
    expect(toMinorUnits(12.344, "NGN")).toBe(1234);
    expect(toMinorUnits(12.345, "NGN")).toBe(1235);
    expect(toMinorUnits(1.005, "NGN")).toBe(101);
    expect(toMinorUnits(0.1 + 0.2, "NGN")).toBe(30);
    expect(nairaToKobo(10.555)).toBe(1056);
    expect(toMinorUnits(0.5, "JPY")).toBe(1);
    expect(toMinorUnits(1.2345, "KWD")).toBe(1235);
  });

  it("supports multiple currencies with their own minor unit scale", () => {
    expect(isSupportedCurrency("USD")).toBe(true);
    expect(isSupportedCurrency("XYZ")).toBe(false);
    expect(CURRENCIES.JPY.minorUnits).toBe(0);
    expect(CURRENCIES.KWD.minorUnits).toBe(3);
    expect(toMinorUnits(150, "USD")).toBe(15000);
    expect(fromMinorUnits(15000, "USD")).toBe(150);
    expect(toMinorUnits(150, "JPY")).toBe(150);
    expect(fromMinorUnits(150, "JPY")).toBe(150);
    expect(toMinorUnits(150.5, "XOF")).toBe(151);
    expect(fromMinorUnits(1500, "KWD")).toBe(1.5);
    expect(fromMinorUnits(1500, "BHD")).toBe(1.5);
  });

  it("rejects floats in minor units", () => {
    expect(() => assertMinorUnits(10.5)).toThrow(MoneyError);
    expect(() => fromMinorUnits(10.5, "NGN")).toThrow(/integer in minor units/);
    expect(() => koboToNaira(10.25)).toThrow(MoneyError);
    expect(() => createMoney(10.5, "NGN")).toThrow(MoneyError);
  });

  it("rejects negative amounts and non-finite input", () => {
    expect(() => toMinorUnits(-1)).toThrow(/must not be negative/);
    expect(() => nairaToKobo(-0.01)).toThrow(MoneyError);
    expect(() => fromMinorUnits(-100)).toThrow(/must not be negative/);
    expect(() => koboToNaira(-1)).toThrow(MoneyError);
    expect(() => createMoney(-1)).toThrow(MoneyError);
    expect(() => toMinorUnits(Number.NaN)).toThrow(MoneyError);
    expect(() => toMinorUnits(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
    expect(() => fromMinorUnits(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
  });

  it("rejects unknown and malformed currency codes", () => {
    expect(() => toMinorUnits(10, "XYZ")).toThrow(/Unknown currency/);
    expect(() => fromMinorUnits(100, "XYZ")).toThrow(MoneyError);
    expect(() => toMinorUnits(10, "ngn")).toThrow(MoneyError);
    expect(() => createMoney(100, "")).toThrow(MoneyError);
    expect(() => getCurrencyDefinition("US")).toThrow(MoneyError);
  });

  it("enforces safe integer bounds", () => {
    expect(toMinorUnits(90071992547409.9, "NGN")).toBe(9007199254740990);
    expect(() => toMinorUnits(90071992547410, "NGN")).toThrow(/safe integer range/);
    expect(() => toMinorUnits(Number.MAX_SAFE_INTEGER, "NGN")).toThrow(MoneyError);
    expect(fromMinorUnits(Number.MAX_SAFE_INTEGER, "NGN")).toBe(90071992547409.9);
    expect(() => fromMinorUnits(Number.MAX_SAFE_INTEGER + 1, "NGN")).toThrow(MoneyError);
  });

  it("creates frozen money records in minor units", () => {
    const money = createMoney(50000);
    expect(money).toEqual({ amount: 50000, currency: "NGN" });
    expect(Object.isFrozen(money)).toBe(true);

    const usd = createMoney(1250, "USD");
    expect(usd).toEqual({ amount: 1250, currency: "USD" });
    expect(createMoney(-0).amount).toBe(0);
  });
});
