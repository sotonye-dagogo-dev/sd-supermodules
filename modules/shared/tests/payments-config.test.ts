import { describe, expect, it } from "vitest";
import {
  ConfigValidationError,
  loadConfig,
  loadServerConfig,
  toPublicConfig,
} from "../src/index.js";

describe("payments config section", () => {
  it("applies safe payment defaults", () => {
    const config = loadConfig();
    expect(config.payments.defaultProvider).toBe("paystack");
    expect(config.payments.providerModes).toEqual({
      paystack: { testMode: true },
      monnify: { testMode: true },
    });
    expect(config.payments.currencies).toEqual(["NGN"]);
    expect(config.payments.bankTransferFallbackEnabled).toBe(true);
    expect(config.payments.feeRules).toEqual([]);
    expect(config.payments.commissionBps).toBe(0);
    expect(config.payments.wallet).toEqual({ allowOverdraft: false, maxOverdraftMinor: 0 });
  });

  it("loads provider choice, modes, fee rules, fallback, currencies, and wallet rules", () => {
    const config = loadConfig({
      payments: {
        defaultProvider: "monnify",
        providerModes: {
          paystack: { testMode: false },
          monnify: { testMode: true },
        },
        currencies: ["NGN", "USD"],
        bankTransferFallbackEnabled: false,
        feeRules: [
          { name: "processing", kind: "percentage", bps: 150 },
          { name: "fixed", kind: "fixed", fixedMinor: 100 },
        ],
        commissionBps: 250,
        wallet: { allowOverdraft: true, maxOverdraftMinor: 5000 },
      },
    });
    expect(config.payments).toEqual({
      defaultProvider: "monnify",
      providerModes: {
        paystack: { testMode: false },
        monnify: { testMode: true },
      },
      currencies: ["NGN", "USD"],
      bankTransferFallbackEnabled: false,
      feeRules: [
        { name: "processing", kind: "percentage", bps: 150 },
        { name: "fixed", kind: "fixed", fixedMinor: 100 },
      ],
      commissionBps: 250,
      wallet: { allowOverdraft: true, maxOverdraftMinor: 5000 },
    });
  });

  it("rejects bad payments config values with full paths", () => {
    try {
      loadConfig({
        payments: {
          defaultProvider: "flutterwave",
          currencies: ["naira"],
          commissionBps: 20000,
          wallet: { maxOverdraftMinor: -1 },
        },
      });
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigValidationError);
      const configError = error as ConfigValidationError;
      expect(configError.issues.map((issue) => issue.path)).toEqual(
        expect.arrayContaining([
          "payments.defaultProvider",
          "payments.currencies[0]",
          "payments.commissionBps",
          "payments.wallet.maxOverdraftMinor",
        ]),
      );
    }
  });

  it("keeps provider secrets out of public config while exposing payments settings", () => {
    const server = loadServerConfig({
      providers: {
        paystack: { apiKey: "example-value", webhookSecret: "example-hook", testMode: true },
      },
      payments: {
        defaultProvider: "paystack",
        bankTransferFallbackEnabled: true,
      },
    });
    const publicConfig = toPublicConfig(server);
    expect(publicConfig.payments.defaultProvider).toBe("paystack");
    expect(publicConfig.payments.bankTransferFallbackEnabled).toBe(true);
    expect(JSON.stringify(publicConfig)).not.toContain("example-value");
    expect(JSON.stringify(publicConfig)).not.toContain("example-hook");
    expect("providers" in publicConfig).toBe(false);
  });
});
