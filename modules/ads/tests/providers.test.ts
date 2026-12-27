import { describe, expect, it } from "vitest";
import { createMemoryAdsRepository } from "@sd-supermodules/shared";
import {
  AD_MANAGER_SCRIPT_URL,
  adSenseScriptUrl,
  createAdManagerProvider,
  createAdSenseProvider,
  createFakeAdsProvider,
  createHouseAdsProvider,
  loadAdManagerScript,
  loadAdSenseScript,
  loadNetworkScript,
} from "../src/index.js";
import type { AdFillProviderPayload } from "../src/fill.js";
import {
  allowedConsent,
  basePayload,
  createAdsServerConfig,
  createBaseSlot,
  createFakeScriptFetch,
} from "./helpers.js";

function houseStorage() {
  return createMemoryAdsRepository();
}

describe("house ads provider", () => {
  it("reads active ads through storage and applies placement, schedule, priority, and targeting", async () => {
    const storage = houseStorage();
    await storage.saveAd({
      id: "ad-low",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-01-01T00:00:00.000Z",
      headline: "Low priority",
      targetUrl: "https://example.test/low",
      placements: ["feed_post"],
      priority: 1,
    });
    await storage.saveAd({
      id: "ad-high",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-01-01T00:00:00.000Z",
      creativeType: "image",
      creativeUrl: "https://cdn.example/creative.png",
      altText: "Creative alt text",
      headline: "High priority",
      body: "Body copy",
      targetUrl: "https://example.test/high",
      placements: ["feed_post"],
      priority: 10,
      targeting: { pages: ["/feed"], categories: ["news"], locales: ["en-NG"] },
    });
    await storage.saveAd({
      id: "ad-paused",
      slotId: "feed-top",
      provider: "house",
      status: "paused",
      startsAt: "2026-01-01T00:00:00.000Z",
      priority: 99,
    });
    await storage.saveAd({
      id: "ad-expired",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2026-02-01T00:00:00.000Z",
      priority: 98,
    });
    await storage.saveAd({
      id: "ad-wrong-placement",
      slotId: "*",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      placements: ["banner"],
      priority: 97,
    });
    const provider = createHouseAdsProvider({ storage });
    const matching = await provider.execute({ operation: "fill", payload: basePayload() });
    expect(matching.ok).toBe(true);
    const candidate = matching.result;
    expect(candidate?.id).toBe("ad-high");
    expect(candidate?.slotId).toBe("feed-top");
    expect(candidate?.placement).toBe("feed_post");
    expect(candidate?.label).toBe("Sponsored");
    expect(candidate?.sponsored).toBe(true);
    expect(candidate?.creative).toEqual({
      type: "image",
      url: "https://cdn.example/creative.png",
      headline: "High priority",
      body: "Body copy",
      altText: "Creative alt text",
    });
    expect(candidate?.targetUrl).toBe("https://example.test/high");

    const otherContext = await provider.execute({
      operation: "fill",
      payload: basePayload({
        context: { page: "/elsewhere", categories: ["sport"], locale: "fr-FR" },
      }),
    });
    expect(otherContext.result?.id).toBe("ad-low");

    const noPlacementMatch = await provider.execute({
      operation: "fill",
      payload: basePayload({
        slot: createBaseSlot("banner-1", "banner"),
        context: { page: "/other" },
      }),
    });
    expect(noPlacementMatch.result?.id).toBe("ad-wrong-placement");
  });

  it("returns no ad when nothing matches and supports a wildcard slot", async () => {
    const storage = houseStorage();
    const provider = createHouseAdsProvider({ storage });
    const empty = await provider.execute({ operation: "fill", payload: basePayload() });
    expect(empty.ok).toBe(true);
    expect(empty.result).toBeNull();

    await storage.saveAd({
      id: "ad-any",
      slotId: "*",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      headline: "Any slot",
    });
    const filled = await provider.execute({ operation: "fill", payload: basePayload() });
    expect(filled.result?.id).toBe("ad-any");
  });

  it("uses the scheduled time from payload.now", async () => {
    const storage = houseStorage();
    await storage.saveAd({
      id: "ad-future",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-12-28T00:00:00.000Z",
    });
    const provider = createHouseAdsProvider({ storage });
    const before = await provider.execute({ operation: "fill", payload: basePayload() });
    expect(before.result).toBeNull();
    const after = await provider.execute({
      operation: "fill",
      payload: basePayload({ now: "2026-12-29T00:00:00.000Z" }),
    });
    expect(after.result?.id).toBe("ad-future");
  });
});

describe("fake ads provider", () => {
  it("is deterministic and never calls the network", async () => {
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error("network must not run");
    }) as typeof fetch;
    try {
      const provider = createFakeAdsProvider({ id: "fake" });
      const first = await provider.execute({ operation: "fill", payload: basePayload() });
      const second = await provider.execute({ operation: "fill", payload: basePayload() });
      expect(first.ok).toBe(true);
      expect(first.result).toEqual(second.result);
      expect(first.result?.id).toBe("fake-fake-feed-top");
      expect(first.result?.provider).toBe("fake");
      expect(fetchCalls).toBe(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("supports null results, failure, availability, and call hooks", async () => {
    const payloads: AdFillProviderPayload[] = [];
    const nullProvider = createFakeAdsProvider({
      result: null,
      onExecute: (payload) => payloads.push(payload),
    });
    const response = await nullProvider.execute({ operation: "fill", payload: basePayload() });
    expect(response.ok).toBe(true);
    expect(response.result).toBeNull();
    expect(payloads).toHaveLength(1);

    const failing = createFakeAdsProvider({
      failWith: { code: "rate_limited", message: "Slow down", retryable: true },
    });
    const failure = await failing.execute({ operation: "fill", payload: basePayload() });
    expect(failure.ok).toBe(false);
    expect(failure.error).toEqual({
      code: "rate_limited",
      message: "Slow down",
      retryable: true,
    });

    const unavailable = createFakeAdsProvider({ available: false });
    expect(await unavailable.isAvailable()).toBe(false);
  });
});

const fakeFetch = async () => new Promise<never>(() => undefined);

describe("AdSense provider", () => {
  const config = () =>
    createAdsServerConfig(
      { adsense: { metadata: { clientId: "ca-pub-test-1" } } },
      { "feed-top": "1234567890" },
    );

  it("returns a reserved network candidate after consent with config mapping", async () => {
    const provider = createAdSenseProvider({ config: config() });
    const response = await provider.execute({
      operation: "fill",
      payload: basePayload({ consent: allowedConsent() }),
    });
    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({
      id: "adsense-feed-top-1234567890",
      provider: "adsense",
      reservedSize: { width: 300, height: 250 },
      script: {
        src: adSenseScriptUrl("ca-pub-test-1"),
        async: true,
        crossOrigin: "anonymous",
      },
      network: {
        kind: "adsense",
        clientId: "ca-pub-test-1",
        adUnit: "1234567890",
        responsive: true,
      },
    });
  });

  it("blocks without consent and reports missing config or slot mapping", async () => {
    const provider = createAdSenseProvider({ config: config() });
    const noConsent = await provider.execute({ operation: "fill", payload: basePayload() });
    expect(noConsent.ok).toBe(false);
    expect(noConsent.error?.code).toBe("consent_required");

    const noClient = createAdSenseProvider({
      config: createAdsServerConfig({}, { "feed-top": "123" }),
    });
    const missingClient = await noClient.execute({
      operation: "fill",
      payload: basePayload({ consent: allowedConsent() }),
    });
    expect(missingClient.error?.code).toBe("provider_not_configured");

    const unmapped = createAdSenseProvider({
      config: createAdsServerConfig({ adsense: { metadata: { clientId: "ca-pub-test-1" } } }),
    });
    const missingMap = await unmapped.execute({
      operation: "fill",
      payload: basePayload({ consent: allowedConsent() }),
    });
    expect(missingMap.error?.code).toBe("slot_not_mapped");
  });

  it("loads the AdSense script only after consent with fake HTTP", async () => {
    const fake = createFakeScriptFetch(() => ({ body: "/* adsbygoogle loader */" }));
    const blocked = await loadAdSenseScript({
      config: config(),
      consent: { categories: { advertising: false } },
      fetch: fake.fetch,
    });
    expect(blocked).toEqual({
      loaded: false,
      code: "consent_required",
      message: "Consent for advertising is required before loading a network script.",
    });
    expect(fake.calls).toHaveLength(0);

    const loaded = await loadAdSenseScript({
      config: config(),
      consent: allowedConsent(),
      fetch: fake.fetch,
    });
    expect(loaded).toEqual({
      loaded: true,
      script: "/* adsbygoogle loader */",
      url: adSenseScriptUrl("ca-pub-test-1"),
    });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.url).toContain("client=ca-pub-test-1");

    const noClient = await loadAdSenseScript({
      config: createAdsServerConfig({}),
      consent: allowedConsent(),
      fetch: fake.fetch,
    });
    expect(noClient.loaded).toBe(false);
    if (!noClient.loaded) {
      expect(noClient.code).toBe("network_error");
    }
  });

  it("maps script fetch failures and timeouts", async () => {
    const badStatus = createFakeScriptFetch(() => ({ status: 503, body: "down" }));
    const failed = await loadAdSenseScript({
      config: config(),
      consent: allowedConsent(),
      fetch: badStatus.fetch,
    });
    expect(failed.loaded).toBe(false);
    if (!failed.loaded) expect(failed.code).toBe("network_error");

    const throwing = createFakeScriptFetch(() => {
      throw new Error("connection reset");
    });
    const thrown = await loadAdSenseScript({
      config: config(),
      consent: allowedConsent(),
      fetch: throwing.fetch,
    });
    expect(thrown.loaded).toBe(false);
    if (!thrown.loaded) expect(thrown.message).toContain("connection reset");

    const timedOut = await loadAdSenseScript({
      config: config(),
      consent: allowedConsent(),
      fetch: fakeFetch,
      timeoutMs: 5,
    });
    expect(timedOut.loaded).toBe(false);
    if (!timedOut.loaded) expect(timedOut.code).toBe("timeout");

    const missingFetch = await loadNetworkScript({
      url: "https://example.test/script.js",
      consent: allowedConsent(),
      category: "advertising",
      fetch: createFakeScriptFetch(() => ({ status: 200, body: "ok" })).fetch,
    });
    expect(missingFetch.loaded).toBe(true);
  });
});

describe("Ad Manager provider", () => {
  const config = () =>
    createAdsServerConfig(
      { "ad-manager": { metadata: { networkCode: "12345" } } },
      { "feed-top": "along/feed-top" },
    );

  it("builds a Google Publisher Tag candidate from slot mapping after consent", async () => {
    const provider = createAdManagerProvider({ config: config() });
    const response = await provider.execute({
      operation: "fill",
      payload: basePayload({ consent: allowedConsent() }),
    });
    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({
      id: "ad-manager-feed-top-/12345/along/feed-top",
      provider: "ad-manager",
      reservedSize: { width: 300, height: 250 },
      network: {
        kind: "ad-manager",
        networkCode: "12345",
        adUnit: "/12345/along/feed-top",
        format: "fixed",
        responsive: false,
      },
      script: {
        src: AD_MANAGER_SCRIPT_URL,
        async: true,
      },
    });
    expect(response.result?.script?.inline).toContain("googletag.defineSlot");
    expect(response.result?.script?.inline).toContain("/12345/along/feed-top");
    expect(response.result?.script?.inline).toContain("[300,250]");
  });

  it("accepts an absolute ad unit path and default sizes", async () => {
    const provider = createAdManagerProvider({
      config: createAdsServerConfig(
        { adManager: { metadata: { networkCode: "999" } } },
        { "feed-top": "/network/absolute" },
      ),
    });
    const response = await provider.execute({
      operation: "fill",
      payload: basePayload({
        consent: allowedConsent(),
        slot: createBaseSlot("feed-top", "feed_post", {}),
      }),
    });
    expect(response.ok).toBe(true);
    expect(response.result?.network?.adUnit).toBe("/network/absolute");
    expect(response.result?.script?.inline).toContain("[300,250]");
  });

  it("blocks without consent and reports missing network or mapping", async () => {
    const provider = createAdManagerProvider({ config: config() });
    const noConsent = await provider.execute({ operation: "fill", payload: basePayload() });
    expect(noConsent.error?.code).toBe("consent_required");

    const noNetwork = createAdManagerProvider({
      config: createAdsServerConfig({}, { "feed-top": "along/feed-top" }),
    });
    const missingNetwork = await noNetwork.execute({
      operation: "fill",
      payload: basePayload({ consent: allowedConsent() }),
    });
    expect(missingNetwork.error?.code).toBe("provider_not_configured");

    const unmapped = createAdManagerProvider({
      config: createAdsServerConfig({ "ad-manager": { metadata: { networkCode: "12345" } } }),
    });
    const missingMap = await unmapped.execute({
      operation: "fill",
      payload: basePayload({ consent: allowedConsent() }),
    });
    expect(missingMap.error?.code).toBe("slot_not_mapped");
  });

  it("loads the Google Publisher Tag script only after consent with fake HTTP", async () => {
    const fake = createFakeScriptFetch(() => ({ body: "/* gpt loader */" }));
    const blocked = await loadAdManagerScript({
      config: config(),
      consent: { categories: { advertising: false } },
      fetch: fake.fetch,
    });
    expect(blocked.loaded).toBe(false);
    if (!blocked.loaded) expect(blocked.code).toBe("consent_required");
    expect(fake.calls).toHaveLength(0);

    const loaded = await loadAdManagerScript({
      config: config(),
      consent: allowedConsent(),
      fetch: fake.fetch,
    });
    expect(loaded.loaded).toBe(true);
    if (loaded.loaded) {
      expect(loaded.url).toBe(AD_MANAGER_SCRIPT_URL);
      expect(loaded.script).toBe("/* gpt loader */");
    }
    expect(fake.calls).toHaveLength(1);
  });
});
