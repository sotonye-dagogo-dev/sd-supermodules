import { describe, expect, it } from "vitest";
import {
  createPaymentSucceededEvent,
  CUSTODY_RULE,
  DEFAULT_CURRENCY,
  PAYMENTS_MODULE_VERSION,
} from "../src/index.js";

describe("payments module skeleton", () => {
  it("states the custody rule and default currency", () => {
    expect(PAYMENTS_MODULE_VERSION).toBe("0.1.0");
    expect(DEFAULT_CURRENCY).toBe("NGN");
    expect(CUSTODY_RULE).toContain("provider holds the money");
  });

  it("emits a versioned payment success event", () => {
    const event = createPaymentSucceededEvent(
      {
        paymentId: "pay-1",
        provider: "paystack",
        reference: "ref-1",
        amount: 50000,
        currency: "NGN",
      },
      "2026-12-23T10:00:00.000Z",
    );
    expect(event.name).toBe("payment.succeeded");
    expect(event.version).toBe(1);
    expect(event.payload.amount).toBe(50000);
  });
});
