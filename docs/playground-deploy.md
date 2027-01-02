# Playground Deploy

The two playground apps deploy as static sites on Cloudflare Pages. The owner connects the Cloudflare projects. The repository has the build commands and headers ready.

## Cloudflare Pages projects

| Setting                     | React project                              | CDN project                              |
| --------------------------- | ------------------------------------------ | ---------------------------------------- |
| Project name                | `sd-playground-react`                      | `sd-playground-cdn`                      |
| Production branch           | `develop`                                  | `develop`                                |
| Root directory              | repo root                                  | repo root                                |
| Build command               | `npm ci && npm run build:playground-react` | `npm ci && npm run build:playground-cdn` |
| Output directory            | `apps/playground-react/dist`               | `apps/playground-cdn/dist`               |
| Environment variable        | `NODE_VERSION=22`                          | `NODE_VERSION=22`                        |
| Secrets and other variables | none                                       | none                                     |

Set `NODE_VERSION=22` as a plain environment variable. Do not add secrets or provider keys. The apps use fake data and memory state only.

## Local builds

The root scripts build dependencies first with Turbo filters.

```bash
npm ci
npm run build:playground-react
npm run build:playground-cdn
```

The React build runs Vite and moves the stylesheet link before the module script. The CDN build copies `modules/ads/dist/cdn/sd-ads-cdn.js` into the app output. It does not copy a source copy.

## Output files

Each output folder has these Cloudflare Pages files:

- `_headers` with `X-Robots-Tag: noindex, nofollow`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a strict Content-Security-Policy.
- `robots.txt` with `Disallow: /`.
- `_redirects` with the single-page fallback in the React output only.

The Content-Security-Policy allows scripts, styles, images, and connections from the same origin only. The CDN policy also allows `about:blank` frames for the local fake network unit. Both outputs show the banner `Test playground. Fake data. Not a product.`.

A live browser check loaded both built apps with the exact CSP header. Chromium reported no CSP console errors. The reserved slot height and the theme token style values still applied. The module `AdSlot` component sets inline style values through the browser style property, which Chromium permits with `style-src 'self'`. Keep the strict policy. Check it again if a browser or React version changes how style values are applied.

## Owner steps

1. Create the two Pages projects with the settings above.
2. Connect each project to the `develop` branch.
3. Open the preview URLs on a phone and a desktop.
4. Work through `docs/playground-checklist.md`.
5. Copy the staged workflow from `ci/ci.yml` into `.github/workflows/` and delete `ci/`.

## Custom subdomains

Custom subdomains are a later step. It needs a domain on Cloudflare. Use one subdomain per stack, for example `react-playground.example.com` and `angular-playground.example.com`. Add the domain later when the Angular playground exists.
