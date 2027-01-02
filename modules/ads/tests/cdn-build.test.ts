import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createAdCdnScript } from "../src/cdn.js";

describe("built ads CDN artifact", () => {
  it("contains the standalone script from createAdCdnScript with neutral endpoints", () => {
    const artifact = readFileSync(new URL("../dist/cdn/sd-ads-cdn.js", import.meta.url), "utf8");
    const expected = createAdCdnScript({
      fillEndpoint: "/api/ads/fill",
      eventsEndpoint: "/api/ads/events",
    });
    expect(artifact).toContain(expected);
    expect(artifact).toContain('"/api/ads/fill"');
    expect(artifact).toContain('"/api/ads/events"');
    expect(artifact).not.toContain("node:crypto");
    expect(artifact).not.toContain("googlesyndication");
    expect(artifact).not.toContain("googletagmanager");
    expect(artifact).not.toContain("paystack");
    expect(artifact).not.toContain("monnify");
  });
});
