import { describe, expect, it } from "vitest";
import { createAdCdnScript } from "../src/index.js";

describe("ads CDN script", () => {
  it("builds a script that mounts slots from config with consent gating", () => {
    const script = createAdCdnScript({
      fillEndpoint: "https://cdn.example/api/ads/fill",
      eventsEndpoint: "https://cdn.example/api/ads/events",
      label: "Promoted",
      consentCookieName: "cookieConsent",
      consentCategory: "advertising",
      defaultMinHeight: "180px",
    });
    expect(script).toContain("https://cdn.example/api/ads/fill");
    expect(script).toContain("https://cdn.example/api/ads/events");
    expect(script).toContain("Promoted");
    expect(script).toContain("cookieConsent");
    expect(script).toContain('"SD_ADS_CONFIG"');
    expect(script).toContain("data-sd-ad-slot");
    expect(script).toContain("hasConsent");
    expect(script).toContain("mountNetwork");
    expect(script).toContain("IntersectionObserver");
    expect(script).toContain("rootMargin");
    expect(script).toContain("ad.script.inline");
    expect(script).toContain("about:blank");
    expect(script).toContain("sendBeacon");
    expect(script).toContain("data-sd-ad-state");
    expect(script).toContain("minHeight");
    expect(script).toContain("ad.impression");
    expect(script).not.toContain('ad.impression",\n              "source": "secret"');
    expect(script).toContain("DOMContentLoaded");
  });

  it("uses safe defaults and supports a custom config object name", () => {
    const script = createAdCdnScript({
      fillEndpoint: "/api/ads/fill",
      configObjectName: "MY_ADS",
    });
    expect(script).toContain('window["MY_ADS"]');
    expect(script).toContain('"label"');
    expect(script).toContain("Sponsored");
    expect(script).toContain("250px");
    expect(script).not.toContain('"eventsEndpoint":');
  });

  it("escapes inline JSON values that could close a script tag", () => {
    const script = createAdCdnScript({
      fillEndpoint: "/api/ads/fill?x=</script><script>alert(1)</script>",
      label: "</script>",
    });
    expect(script).not.toContain("</script>");
    expect(script).toContain("\\u003c/script\\u003e");
  });

  it("rejects a missing fill endpoint", () => {
    expect(() => createAdCdnScript({ fillEndpoint: "  " })).toThrow(/fillEndpoint is required/);
  });
});
