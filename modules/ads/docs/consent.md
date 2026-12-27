# Ads Consent Gate

No third-party ad script may load before the configured consent category is allowed. The gate is in `modules/ads/src/consent.ts`. AdSense and Ad Manager providers check consent inside their fill path, and `loadNetworkScript` refuses the fetch when consent is missing.

## Adapters

### Category consent tool

`createCategoryConsentAdapter(source)` takes a snapshot object or a function that returns `{ categories: Record<string, boolean> }`. The configured category name defaults to `advertising` from `ads.consent.category`.

```ts
import { createCategoryConsentAdapter, createConsentGate } from "@sd-supermodules/ads";

const adapter = createCategoryConsentAdapter(() => ({
  categories: { necessary: true, advertising: readChoice() },
}));
const gate = createConsentGate(adapter, "advertising");
if (gate.isAllowed()) {
  await gate.runIfConsented("AdSense script", () =>
    loadAdSenseScript({ config, consent: adapter.getSnapshot() }),
  );
}
```

### Along single-cookie adapter

Along stores one cookie, `cookieConsent=true`, from `CookieConsent.tsx`. It has no category consent. `createAlongCookieConsentAdapter({ cookieName, category, getCookieHeader? })` maps that cookie to one category.

```ts
import { createAlongCookieConsentAdapter } from "@sd-supermodules/ads";

const adapter = createAlongCookieConsentAdapter({
  cookieName: "cookieConsent",
  category: "advertising",
  getCookieHeader: () => headers().get("cookie") ?? "",
});
```

The Along adapter is enough for a house-only pilot or a single consent gate. Before AdSense or Ad Manager loads, Along must add category consent so advertising is a separate choice. House ads can run without a network approval, but they do not replace a consent flow.

### Rule

- Missing consent returns the typed error `consent_required`.
- The network script fetch is not called when consent is missing.
- Consent withdrawal must stop future network script loads. Client code should re-check the gate before each fill or mount.
- The module never edits network ad code. It returns the script URL and text as supplied.

## GDPR notes

- Identify a lawful basis for ad processing. Consent is the usual basis for advertising cookies and device identifiers in the EU and UK.
- Ask before non-essential storage or access and offer a clear reject choice that is as easy as accept.
- Name each purpose and vendor where required. Record the consent text version, timestamp, categories, and host region.
- Honor withdrawal and erasure requests. Stop third-party script loads after withdrawal.
- Keep personal data out of ad event payloads. Event payloads carry ad id, slot id, placement, provider, and optional viewer id or page view id.
- Check children and sensitive content duties before enabling ads on those pages.
- Store consent records for the period required in each region and document retention.

## NDPR notes

- Nigeria's NDPR and the Nigeria Data Protection Act apply to hosts that process personal data of people in Nigeria. Check the duties with the owner for each host region.
- Obtain a lawful basis, give a clear privacy notice, and explain ad partners and cross-border transfers.
- Allow access, correction, and deletion requests through the host process.
- Limit collection to what the ad purpose needs. Do not send contact details, payment data, or free text in ad events.
- Set a retention period for consent records and ad events, and document who can access them.
- Record a data protection contact and report breaches through the host process.

These notes are a checklist, not legal advice. The owner must confirm duties for each host before paid networks are turned on.
