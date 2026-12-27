import { describe, expect, it } from "vitest";
import {
  createAlongCookieConsentAdapter,
  createCategoryConsentAdapter,
  createConsentGate,
  createStaticConsentAdapter,
  parseCookieHeader,
  readCookieValue,
} from "../src/index.js";

describe("consent gate", () => {
  it("reads category consent from a static snapshot or a function", () => {
    const staticAdapter = createStaticConsentAdapter({ advertising: true, analytics: false });
    expect(staticAdapter.hasConsent("advertising")).toBe(true);
    expect(staticAdapter.hasConsent("analytics")).toBe(false);
    expect(staticAdapter.hasConsent("unknown")).toBe(false);
    expect(staticAdapter.getSnapshot().categories).toEqual({
      advertising: true,
      analytics: false,
    });

    let allowed = false;
    const liveAdapter = createCategoryConsentAdapter(() => ({
      categories: { advertising: allowed },
    }));
    expect(liveAdapter.hasConsent("advertising")).toBe(false);
    allowed = true;
    expect(liveAdapter.hasConsent("advertising")).toBe(true);
  });

  it("blocks actions without consent and runs them after consent", async () => {
    let allowed = false;
    const adapter = createCategoryConsentAdapter(() => ({
      categories: { advertising: allowed },
    }));
    const gate = createConsentGate(adapter, "advertising");
    expect(gate.isAllowed()).toBe(false);
    expect(gate.canLoadNetworkScript()).toBe(false);
    expect(() => gate.assertAllowed("AdSense script")).toThrow(
      /Consent for advertising is required before AdSense script/,
    );
    await expect(gate.runIfConsented("AdSense script", () => "ran")).rejects.toThrow(
      /Consent for advertising is required/,
    );

    allowed = true;
    expect(gate.isAllowed()).toBe(true);
    expect(gate.canLoadNetworkScript()).toBe(true);
    expect(() => gate.assertAllowed("AdSense script")).not.toThrow();
    expect(await gate.runIfConsented("AdSense script", () => "ran")).toBe("ran");
  });

  it("maps the Along single-cookie banner pattern to one category", () => {
    let cookieHeader = "session=abc; cookieConsent=true";
    const adapter = createAlongCookieConsentAdapter({
      cookieName: "cookieConsent",
      category: "advertising",
      getCookieHeader: () => cookieHeader,
    });
    expect(adapter.hasConsent("advertising")).toBe(true);
    expect(adapter.hasConsent("analytics")).toBe(false);
    expect(adapter.getSnapshot().categories).toEqual({ advertising: true });

    cookieHeader = "cookieConsent=false";
    expect(adapter.hasConsent("advertising")).toBe(false);

    cookieHeader = "cookieConsent";
    expect(adapter.hasConsent("advertising")).toBe(false);

    const defaultAdapter = createAlongCookieConsentAdapter({
      getCookieHeader: () => "cookieConsent=true",
    });
    expect(defaultAdapter.hasConsent("advertising")).toBe(true);
    const emptyAdapter = createAlongCookieConsentAdapter({ getCookieHeader: () => undefined });
    expect(emptyAdapter.hasConsent("advertising")).toBe(false);
  });

  it("reads the document cookie when no header getter is given", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { cookie: "cookieConsent=true" },
    });
    try {
      const adapter = createAlongCookieConsentAdapter();
      expect(adapter.hasConsent("advertising")).toBe(true);
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, "document", descriptor);
      } else {
        Reflect.deleteProperty(globalThis, "document");
      }
    }
  });

  it("parses cookie headers safely", () => {
    expect(parseCookieHeader("a=1; b=two%20words; bad; =empty; empty=")).toEqual([
      { name: "a", value: "1" },
      { name: "b", value: "two words" },
      { name: "empty", value: "" },
    ]);
    expect(readCookieValue("a=1; b=2", "b")).toBe("2");
    expect(readCookieValue("a=1", "missing")).toBeUndefined();
    expect(parseCookieHeader("bad=%E0%A4%A")).toEqual([{ name: "bad", value: "%E0%A4%A" }]);
  });
});
