# Playground Shared

Shared data and helpers for the static playground apps. The package has no framework code. Both the React and CDN apps read the same scenario list, fake themes, and fake sample data.

## Contents

- Scenario types, a local validator, and a JSON Schema file in `schemas/scenario.schema.json`.
- Ads, payments, and theming scenarios in `src/scenarios.ts`.
- Fake Host A and Host B themes with light values, dark values, and alias maps.
- Fake sample data for house ads, products, comments, feed posts, and wallet users.
- Same-origin SVG images under `public/images`.
- The checklist generator in `scripts/generate-checklist.mjs`.

## Run

```bash
npm run build --workspace @sd-supermodules/playground-shared
npm run test --workspace @sd-supermodules/playground-shared
npm run generate:checklist --workspace @sd-supermodules/playground-shared
```

The checklist generator writes `docs/playground-checklist.md`.

## Instance Contract

A new stack instance must provide these mount points and hooks.

| Contract item               | Required behavior                                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mount point: app root       | Render the app in an element with `data-playground-root`. Keep the app usable at 375 px and 1280 px width.                                                                  |
| Mount point: test banner    | Show the text `Test playground. Fake data. Not a product.` on every page.                                                                                                   |
| Mount point: ad slots       | Render the five placements: banner, sidebar, feed post, comment item, and gallery card. Pass `AdSlot` or the matching placement component a reserved size hint.             |
| Mount point: payments cards | Use the module checkout, wallet, bank transfer, and transaction UI components. Do not rebuild those components.                                                             |
| Mount point: event log      | Provide an `onEvent(event)` hook. Show each event name, source, dedupe key when present, and time. Reset the log on reset.                                                  |
| Hook: reset                 | Clear in-memory state, storage, event log, frequency caps, idempotency records, theme state, and controls. Recreate memory storage instead of mutating old records.         |
| Hook: theme                 | Accept theme id `default`, `host-a`, or `host-b` and mode `light` or `dark`. Apply host variables, run token alias mapping, then apply resolved tokens to the root element. |
| Hook: storage reset         | Replace the memory payments storage adapter and the memory ads storage adapter with fresh instances.                                                                        |
| Hook: event log hook        | Expose a local event sink for ad impressions, ad clicks, payment events, and ledger events.                                                                                 |

## Theme Rules

Host A aliases module tokens to names such as `--color-canvas` and `--color-ink`. Host B aliases module tokens to names such as `--color-accent` and `--color-bg`. The Theming tab must show the alias map, discovered token values, and a Tailwind v4 import example.

## Safety Rules

Use fake data only. Do not load real provider scripts. Do not call a backend. Do not use remote images. Keep every request on the same origin.
