import { describe, expect, it } from "vitest";
import { runProviderContract } from "@sd-supermodules/shared/contracts";
import { createMemoryAdsRepository } from "@sd-supermodules/shared";
import {
  createAdManagerProvider,
  createAdSenseProvider,
  createFakeAdsProvider,
  createHouseAdsProvider,
} from "../src/index.js";
import { allowedConsent, basePayload, createAdsServerConfig, createBaseSlot } from "./helpers.js";

describe("ads provider contract tests", () => {
  it("passes the shared provider contract for the fake provider", async () => {
    const adapter = createFakeAdsProvider({ id: "fake" });
    await runProviderContract({
      adapter,
      supported: { operation: "fill", payload: basePayload() },
    });
    expect(adapter.id).toBe("fake");
    expect(adapter.kind).toBe("ad-network");
  });

  it("passes the shared provider contract for the house provider", async () => {
    const storage = createMemoryAdsRepository();
    await storage.saveAd({
      id: "house-contract-1",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-01-01T00:00:00.000Z",
      headline: "Contract house ad",
      targetUrl: "https://example.test/house",
    });
    const adapter = createHouseAdsProvider({ storage });
    await runProviderContract({
      adapter,
      supported: { operation: "fill", payload: basePayload() },
    });
    expect(adapter.id).toBe("house");
    expect(adapter.kind).toBe("ad-network");
  });

  it("passes the shared provider contract for the AdSense provider", async () => {
    const config = createAdsServerConfig(
      { adsense: { metadata: { clientId: "ca-pub-contract" } } },
      { "feed-top": "1234567890" },
    );
    const adapter = createAdSenseProvider({ config });
    await runProviderContract({
      adapter,
      supported: {
        operation: "fill",
        payload: basePayload({ consent: allowedConsent() }),
      },
    });
    expect(adapter.id).toBe("adsense");
    expect(adapter.kind).toBe("ad-network");
  });

  it("passes the shared provider contract for the Ad Manager provider", async () => {
    const config = createAdsServerConfig(
      { "ad-manager": { metadata: { networkCode: "12345" } } },
      { "feed-top": "/12345/along/feed" },
    );
    const adapter = createAdManagerProvider({ config });
    await runProviderContract({
      adapter,
      supported: {
        operation: "fill",
        payload: basePayload({ consent: allowedConsent() }),
      },
    });
    expect(adapter.id).toBe("ad-manager");
    expect(adapter.kind).toBe("ad-network");
  });

  it("rejects unsupported operations on every provider", async () => {
    const storage = createMemoryAdsRepository();
    const config = createAdsServerConfig(
      {
        adsense: { metadata: { clientId: "ca-pub-test" } },
        "ad-manager": { metadata: { networkCode: "123" } },
      },
      { "feed-top": "unit-1" },
    );
    const providers = [
      createHouseAdsProvider({ storage }),
      createAdSenseProvider({ config }),
      createAdManagerProvider({ config }),
      createFakeAdsProvider(),
    ];
    for (const provider of providers) {
      const response = await provider.execute({
        operation: "auction",
        payload: basePayload(),
      });
      expect(response.ok).toBe(false);
      expect(response.error?.code).toBe("unsupported_capability");
      expect(response.error?.retryable).toBe(false);
    }
    const slot = createBaseSlot();
    expect(slot.placement).toBe("feed_post");
  });
});
