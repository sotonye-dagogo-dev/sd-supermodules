# Playground

The playground is the UI acceptance test for the ads and payments modules. It has two static apps. Both use fake providers, fake data, and in-memory storage only. No backend runs and no outside origin request is allowed.

## Apps

| App                      | Stack                           | Purpose                                                                                               |
| ------------------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/playground-react`  | Vite and React                  | Runs all ads, payments, and theming scenarios with the module UI components.                          |
| `apps/playground-cdn`    | Plain HTML, CSS, and JavaScript | Loads the built ads CDN script on blog, feed, and gallery pages. Payments stay out of scope.          |
| `apps/playground-shared` | TypeScript data package         | Holds scenarios, the JSON Schema, fake Host A and B themes, sample data, and the checklist generator. |
| `apps/playground-tests`  | Playwright and axe              | Runs the browser checks against the built apps at 375 x 812 and 1280 x 800.                           |

All app packages are `private: true`. They are excluded from Changesets and the release dry run.

## Run locally

Install dependencies from the lockfile first.

```bash
npm ci
```

Run the React app on `http://127.0.0.1:4173`:

```bash
npm run build:playground-react
npm run preview --workspace @sd-supermodules/playground-react -- --port 4173
```

Run the CDN app on `http://127.0.0.1:4174`:

```bash
npm run build:playground-cdn
npm run preview --workspace @sd-supermodules/playground-cdn
```

For development, use `npm run dev --workspace @sd-supermodules/playground-react`. The CDN dev command builds and serves the output.

## Run tests

Build both apps and run the browser suite:

```bash
npm run test:playground
```

The test runner finds a local Chromium or Playwright Chromium. If no browser exists, it prints each skipped check and exits with code 0. A skip is not a pass.

The suite fails on any request outside the app origin. It checks Sponsored labels, consent gating, house fallback, layout shift below 0.1, frequency caps, event dedupe, payments ledger balance, idempotency, bank transfer states, reconciliation, themes, and axe results in light and dark modes.

The unit tests for the apps run in the normal root test command:

```bash
npm run test
```

## Scenarios and checklist

`apps/playground-shared/src/scenarios.ts` holds the 23 scenarios. The generator writes the manual checklist.

```bash
npm run generate:checklist --workspace @sd-supermodules/playground-shared
```

The output is `docs/playground-checklist.md`. The schema is `apps/playground-shared/schemas/scenario.schema.json`. Both apps read the scenario data, fake themes, and fake sample data from the shared package.

## Browser safety

The React app imports payments from `@sd-supermodules/payments/browser`. It exports money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and the memory storage adapter. It does not export signature checks, provider signature modules, the webhook pipeline, or the Postgres adapter.

The browser-facing services use a pure TypeScript SHA-256 helper and `globalThis.crypto.randomUUID` with a fallback. Server entries keep `node:crypto` for signatures and webhooks. `pg` stays in the Postgres adapter only. The built React output has no `node:crypto`, `pg`, `node:buffer`, or `node:assert` names and no real provider script URLs.

The webhook simulation card shows `Signature check is covered by the unit tests.`.

## Add a new stack instance

A new stack can use the same scenarios and data without importing React. Follow `apps/playground-shared/README.md` and provide these items.

1. Mount the app in an element with `data-playground-root`. Keep it usable at 375 px and 1280 px width.
2. Show the banner `Test playground. Fake data. Not a product.` on every page.
3. Render the five ad placements with the module UI component and a reserved size hint.
4. Render payments with the module checkout, wallet, bank transfer, and transaction UI components.
5. Connect an event log hook that shows the event name, source, dedupe key, and time.
6. Connect a reset hook that replaces memory storage and clears state, logs, caps, idempotency records, controls, and theme state.
7. Connect a theme hook that accepts `default`, `host-a`, and `host-b` with `light` or `dark` mode. Apply host aliases, resolve tokens, and set the root variables.

Do not load real AdSense, Ad Manager, Paystack, or Monnify code. Do not call a backend. Do not use remote images. Keep every request on the same origin.

## Deploy

See `docs/playground-deploy.md` for the Cloudflare Pages project settings, headers, and custom subdomain note.
