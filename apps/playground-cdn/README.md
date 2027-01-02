# Playground CDN

Static HTML app that loads the built ads CDN script from `modules/ads` through the copied artifact `sd-ads-cdn.js`. It answers `/api/ads/fill` and `/api/ads/events` with a same-origin local fetch shim, fake providers, and an in-memory event log.

## Pages

- `blog.html` shows a banner slot and a sidebar slot.
- `feed.html` shows a feed post slot.
- `gallery.html` shows a gallery card slot.

## Run

```bash
npm run build --workspace @sd-supermodules/ads
npm run build --workspace @sd-supermodules/playground-cdn
npm run preview --workspace @sd-supermodules/playground-cdn
```

## Scope

Payments are out of scope for the CDN playground. Use `apps/playground-react` for payments checks.
