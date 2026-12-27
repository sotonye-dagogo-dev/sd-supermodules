# Along Ads Pilot Guide

Along is the first ads pilot. This guide lists the steps to add the first feed slot and comment slot in Along. Do not change Along files from this repository. The host team applies these steps in the Along repo.

Along has no ad code at the inspected commit `e549406`. Its feed card is `app/components/features/posts/PostCard.tsx`, and its consent banner is `app/components/ui/CookieConsent.tsx`. The feed card has no ad slot input.

## Before start

- Run the ads module tests and static UI gate in this repo.
- Confirm the slot ids and placements with the Along team. Suggested ids: `along-feed-1` and `along-comment-1`.
- Decide the label text. Pass it from config so it can be translated. Default is `Sponsored`.
- Start house-only. Do not enable AdSense or Ad Manager until Along has category consent and the readiness checklist is confirmed.
- Keep `PostCard.tsx` free of ad imports.

## Server setup

1. Add `@sd-supermodules/ads` and `@sd-supermodules/shared` to the Along app.
2. Create an ads storage adapter for Along. The reference SQL and Prisma files are in `modules/ads/migrations/`. The host runs the migration in its own migration tool.
3. Build the fill engine with the house provider and the public ads config.

```ts
import { createFillEngine, createHouseAdsProvider } from "@sd-supermodules/ads";
import { loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({ ads: { sourceOrder: ["house"], label: "Sponsored" } });
const fillEngine = createFillEngine({
  providers: [createHouseAdsProvider({ storage: adsStorage.ads })],
  adsConfig: config.ads,
});
```

4. Mount the HTTP handlers in a Next.js route.

```ts
import { createNextAdsHandler } from "@sd-supermodules/ads";

export const GET = createNextAdsHandler({ storage: adsStorage });
export const POST = createNextAdsHandler({ storage: adsStorage, fillEngine });
```

`POST /api/ads/fill` fills a slot. `POST /api/ads/events` takes an event batch. `GET /api/ads/house-ads` lists house ads.

## Feed slot

1. In the feed screen, place `FeedPostAd` between feed cards, not inside `PostCard.tsx`. Render one slot after the second or third post.
2. Use the slot id `along-feed-1` and placement `feed_post`. Pass size hints that match the card width and a minimum height so the layout does not shift.
3. The component reads shared tokens. Set Along brand tokens through shared config or CSS variables. Do not change class names.
4. Show the label from config. Keep it visible and check contrast in light and dark mode.
5. Report viewability with the tracking helpers. Use 50 percent visible for 1 second from config and one impression per ad per page view.
6. Send batched events to `/api/ads/events`.

```tsx
import { FeedPostAd } from "@sd-supermodules/ads/ui";
import "@sd-supermodules/ads/styles/ads.css";

<FeedPostAd
  ad={filledAd}
  state={fillState}
  label={config.ads.label}
  sizeHints={{ minHeight: 180 }}
  onClick={(ad) => trackClick(ad)}
/>;
```

## Comment slot

1. In the comment list screen, place `CommentItemAd` between comment items. Do not add ad imports to the comment card.
2. Use the slot id `along-comment-1` and placement `comment_item`. Reserve a smaller minimum height than the feed slot.
3. Use the same fill endpoint, label, consent gate, and event batch. One impression per ad per page view still applies. The dedupe key includes the page view id and ad id.
4. Check mobile layout at narrow widths and confirm long words wrap.

## Consent

Along currently stores one `cookieConsent=true` cookie with no categories. For the house-only pilot, use `createAlongCookieConsentAdapter` with `cookieName: "cookieConsent"` if a gate is needed. Before enabling AdSense or Ad Manager, Along must add category consent. Use `createCategoryConsentAdapter` and `createConsentGate` so no third-party script loads before the advertising category is allowed.

## House ad content

1. Add house ads through the admin service or seed the storage directly.
2. Set creative, target link, placement, schedule, status, priority, and targeting.
3. Use `feed_post` for the feed slot and `comment_item` for the comment slot. Use `*` for the slot id if one ad applies to every slot.
4. Check the label, target URL, image alt text, and contrast.

## Pilot checks

- The slot label is visible and translated.
- Space is reserved before the ad fills and after it fails or is empty.
- The provider fallback moves to house ads when a source fails, times out, or ad blocking is detected.
- Viewability events fire once per ad per page view.
- Clicks create one click event with a dedupe key.
- Frequency caps stop extra impressions per viewer and session.
- No third-party script loads before consent.
- No Along file was changed by the module repository.

## Change log

| Date       | Change              | Reason                |
| ---------- | ------------------- | --------------------- |
| 2026-12-27 | Initial pilot guide | Directive B task B12. |
