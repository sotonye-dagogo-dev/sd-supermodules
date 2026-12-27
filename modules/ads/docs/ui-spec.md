# Ads UI Spec

The ads UI lives in `modules/ads/src/ui/` for native renderers and `modules/ads/src/admin/ui/` for basic admin pages. Styles live in `modules/ads/styles/ads.css`. Components use shared tokens only.

## Native renderers

Five components cover the placement types:

- `FeedPostAd` for `feed_post`
- `CommentItemAd` for `comment_item`
- `GalleryCardAd` for `gallery_card`
- `BannerAd` for `banner`
- `SidebarAd` for `sidebar`

Each wraps the shared `AdSlot` frame. Props are `ad`, `state`, `label`, `sizeHints`, `onClick`, and `className`.

States are `empty`, `loading`, `filled`, and `failed`. The slot reserves space from `sizeHints` in every state so the page does not shift. The Sponsored label text comes from `label` or the ad label and falls back to `Sponsored`, so hosts can translate it.

Network ads render a reserved placeholder with `data-ad-network="true"` and `data-provider`. The renderer never injects or edits network ad code. The host or CDN adapter mounts the supplied network code.

## Accessibility

- The label uses the primary fill and `--color-text-on-primary` text. Light contrast is 5.17 to 1 and dark contrast is 8.59 to 1.
- Images need alt text. The renderer uses the creative alt text, headline, body, or label fallback.
- Links use `rel="sponsored noopener noreferrer"` and have a `:focus-visible` ring.
- Placeholders use `role="status"` and `aria-live="polite"`.
- Long words wrap and grid children use `min-width: 0`.
- Motion has a `prefers-reduced-motion: reduce` fallback.

## Admin pages

- `HouseAdsListPage` lists house ads and links or buttons for edit.
- `HouseAdEditorPage` edits id, slot, status, creative type, headline, body, image URL, alt text, target URL, schedule, priority, placements, and targeting.
- `SlotsPage` lists slots.
- `ReportPage` shows impressions, clicks, and click rate by slot and day.

Each page takes `allowed` from the host guard. When `allowed` is false the page shows an access denied message. The admin service enforces the same guard through `AdAdminGuard`.

## Static UI quality gate

No browser is available in the cloud runner, so the gate runs in static mode. The checks cover token use, contrast math from the declared token values, focus-visible coverage, reduced motion, and responsive rules. A live browser pass remains open.
