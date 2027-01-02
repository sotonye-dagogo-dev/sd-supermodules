# Playground Directive Plan

> **Metadata**
>
> - last-updated-by: cloud-session (plan-feature playground directive)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: re-verify when the playground directive, module exports, or app structure changes

> **Overview:** Planning output for `ai-system/planning/playground-directive.md`. Planning only. No source code, app, manifest, lockfile, or test file is changed by this plan.

---

## Feature Summary

The playground directive adds two static apps that show all ads and payments UI pieces in a browser. The owner uses them for the live UI test.

1. `apps/playground-react`: a Vite and React app.
2. `apps/playground-cdn`: a plain HTML app that uses the built ads CDN script.

Both apps use fake providers and the in-memory storage adapter only. They make no backend call and no outside origin request. They deploy as static sites on Cloudflare Pages.

The plan adds a shared scenarios package (`apps/playground-shared`), a browser-safe payments entry point, automated Playwright and axe tests (`apps/playground-tests`), Cloudflare Pages files, docs, and housekeeping. An Angular playground stays later.

## Scope and Current State

These facts are verified in the current code:

- The repo has no `apps/` folder. Root `package.json` lists only `modules/*` in `workspaces`.
- `modules/ads/src/index.ts` and `modules/shared/src/index.ts` have no runtime `node:` imports. Their runtime modules use browser-safe code. The contract files use `node:assert`, but the shared main entry does not export them.
- `modules/payments/src/index.ts` exports `./providers/paystack.js`, `./providers/monnify.js`, `./providers/signature.js`, `./webhook-pipeline.js`, `./contracts/payments-storage-contract.js`, and `./adapters/postgres/index.js`. This root entry pulls `node:crypto`, `node:buffer`, `node:assert`, and `pg` into a browser bundle.
- `node:crypto` appears in `modules/payments/src/ledger-service.ts`, `escrow.ts`, `checkout.ts`, `bank-transfer.ts`, `reconciliation.ts`, `webhook-pipeline.ts`, `providers/signature.ts`, `providers/paystack.ts`, `providers/monnify.ts`, and `contracts/payments-storage-contract.ts`.
- `ledger-service.ts` uses `createHash("sha256")` to hash idempotency input and `randomUUID` for ids. `escrow.ts` uses both. `checkout.ts`, `bank-transfer.ts`, and `reconciliation.ts` use `randomUUID`.
- `modules/payments/src/adapters/postgres/index.ts` imports `pg`. `modules/payments/package.json` lists `pg` as a regular dependency.
- `modules/payments/package.json` exports `.`, `./ui`, and `./styles/payments.css`. It has no browser-safe entry point.
- `modules/ads/src/cdn.ts` exports `createAdCdnScript(config)`, which returns a script string. `modules/ads` has no build script that writes a standalone browser CDN file. Its build only runs `tsc` and emits ES modules. P3 expects a built ads CDN script to copy.
- The ads UI component `modules/ads/src/ui/AdSlot.tsx` sets an inline `style` prop for reserved height and width. A strict `style-src 'self'` header can block that inline style attribute. This needs a check in P5.
- React 19.3.1 and React DOM 19.3.1 plus types exist in the repo. `vite`, `@vitejs/plugin-react`, `@playwright/test`, and `@axe-core/playwright` are not in the repo.
- No JSON Schema validator dependency exists in the repo. The directive does not authorize a new validator package.
- `.github/workflows/ci.yml` and `.github/workflows/release.yml` exist. Agents must not edit them. Existing stage folder `ci/` is absent.
- `.changeset/config.json` has an empty `ignore` list. `scripts/release-dry-run.mjs` runs `npm pack --dry-run --workspaces`.
- `detect_environment` reports headless true, `browser.available: false`, Node not installed yet, and planning tier 2. Dependencies are not installed in this planning session.

## Affected Modules and Files

| Area | Files or folders | Directive |
| --- | --- | --- |
| Shared playground package | New `apps/playground-shared/` with scenario data, JSON Schema, themes, sample data, checklist generator, and contract README | P1 |
| Browser-safe payments entry | `modules/payments/src/browser.ts`, browser-safe runtime helper, `modules/payments/package.json`, `modules/payments/tests/`, affected service files, PRD change log | P2a |
| React playground app | New `apps/playground-react/` with Vite config, React UI, fake providers, tests, and static files | P2b, P2c, P5 |
| Ads CDN build artifact | `modules/ads` build script and output path, ads PRD change log, manifest if a script is added | P3a |
| CDN playground app | New `apps/playground-cdn/` with plain HTML, CSS, JS, build copy step, and static files | P3b, P5 |
| Browser tests | New `apps/playground-tests/` with Playwright config, tests, screenshots, and package manifest | P4a |
| Root workspace and scripts | `package.json`, `package-lock.json`, `turbo.json` if tasks need changes, `.changeset/config.json`, `scripts/release-dry-run.mjs` | P1, P2, P3, P4, P5, P7 |
| Staged CI | New `ci/ci.yml` only. Do not edit `.github/workflows/`. Stage `ci/release.yml` only if a workflow edit is needed. | P4b, P7 |
| Docs and housekeeping | New `docs/playground.md`, `docs/playground-deploy.md`, `docs/playground-checklist.md`; ads and payments README and PRD; `analysis/open-questions.md`; `docs/status.md`; QA profile; task queue | P6, P7 |
| Architecture docs | `ai-system/system-architecture.md`, `ai-system/index/repo-map.md`, `ai-system/index/dependency-graph.md`, `ai-system/index/file-summaries.md` after implementation sync | P1 to P7 |

The directive allows new files under `apps/` and `ci/`. Keep the module main entries backward compatible.

## Architecture Impact

### P1: Shared scenarios package

Add `apps/playground-shared` as a private workspace package. It holds data and helpers only. It has no React or DOM code, so a later Angular or other instance can use it.

- TypeScript types and a JSON Schema for scenarios: id, module, title, steps, expected results, and checklist metadata.
- Scenario records for ads, payments, and theming. The list must cover every item in P1. Bank transfer proof has a scenario that steps through pending, acknowledged, verified, and rejected.
- Fake Host A and Host B themes with light and dark values and alias maps to module tokens. Use shared token alias and discovery helpers. Host A uses names such as `--color-primary` and `--color-surface`. Host B uses names such as `--color-accent` and `--color-bg`.
- Sample data for house ads, products, comments, feed posts, and wallet users. Use fake names. Use inline SVG markup or same-origin SVG files for fake images. Do not use remote image URLs or data URI images in `<img>` tags, so `img-src 'self'` can stay strict.
- A checklist generator script that writes `docs/playground-checklist.md` from scenario data.
- `apps/playground-shared/README.md` with the instance contract: mount points, event log hook, reset hook, theme hook, and storage reset behavior.
- Schema validation runs in a test or script. Use a small local validator or typed checks because no validator dependency is authorized. If a validator package is needed, add an open question and keep the local check as the safe default.

### P2a: Browser safety and module change flags

This is the main risk in P2. The owner flagged it. The plan treats it as a first-class task.

Add a `./browser` export to `modules/payments`. It exposes:

- Money helpers.
- Ledger and wallet services.
- Escrow service.
- Checkout service.
- Bank transfer service and reconciliation helper, because the Payments tab uses those flows.
- UI components, or a re-export to `./ui`.
- In-memory payments storage adapter.

The `./browser` entry leaves out signature verification, provider signature modules, the webhook pipeline, and the Postgres adapter. The main `.` entry stays as it is for server hosts.

The current ledger, escrow, checkout, bank transfer, and reconciliation services import `node:crypto`. A browser entry cannot import them as-is. The safe change is:

1. Add one browser-safe runtime helper for sync SHA-256 hex and UUID creation.
2. Use `globalThis.crypto.randomUUID` where available, with the same safe fallback pattern as `modules/shared/src/events/events.ts`.
3. Use a small pure TypeScript SHA-256 helper for the sync request hash. Web Crypto `subtle.digest` is async and does not fit the current sync service methods.
4. Remove `node:crypto` imports from the browser-facing services only.
5. Keep `node:crypto` in signature checks, provider adapters, the webhook pipeline, and contract tests. Keep `pg` in the Postgres adapter only.
6. Add known-answer SHA-256 tests so the hash output stays the same. Verify all existing ledger, escrow, checkout, and reconciliation tests still pass.

This is a module change. Record it in the payments PRD change log and `analysis/open-questions.md`, with the exact files and reason. Do not hide it inside the playground code.

Check the `modules/ads` exports too. Current runtime code has no node-only import. The main ads entry needs no browser-safe split for runtime use, except the CDN build artifact task P3a if it changes package output. Record the audit result in the plan log and the PRD change log if any ads file changes.

The fake payments providers simulate success, failure, and duplicate webhook replay without real signatures. The UI must show the text: "Signature check is covered by the unit tests."

### P2b and P2c: React playground

Add `apps/playground-react` with Vite and React. Use the module checkout, wallet, and ads UI components. Do not rebuild them.

- Top bar: theme switcher (default, Host A, Host B), light and dark toggle, reset button, and the banner "Test playground. Fake data. Not a product."
- Tabs: Ads, Payments, Theming, Event and ledger panel.
- Ads tab: five placements in realistic mocks, consent controls, ad-block switch, source timeout switch, frequency cap slider, local fake network unit with the label "Fake network ad (stand-in for AdSense)", live event log, and layout shift meter using `PerformanceObserver` for `layout-shift`.
- Payments tab: wallet users, fake Paystack checkout, test-mode-only fake Monnify, success, failure, duplicate webhook replay, double-click idempotency test, escrow hold, partial release, refund, bank transfer proof flow with all states, ledger panel with debit and credit totals and balance check, and a reconciliation mismatch report.
- Theming tab: the same components under each theme and mode side by side, the alias map, discovered tokens, and a Tailwind v4 import example.
- State lives in memory. The reset button clears app state, storage, event log, idempotency records, and ledger state.
- No real AdSense, Ad Manager, Paystack, or Monnify code or script loads. All fake providers are local code.
- The app must work at 375 px and 1280 px width.

Set Vite build checks to scan the final bundle for `node:crypto`, `pg`, `node:buffer`, `node:assert`, `postgres`, and real provider script URLs. Use the `./browser` entry for payments imports.

### P3a and P3b: CDN playground

P3 expects a built ads CDN script from `modules/ads`, but the current module only exports a script string builder. Add a small module build step that writes a standalone browser file from `createAdCdnScript` after the TypeScript build. Use neutral defaults such as `fillEndpoint: "/api/ads/fill"`. This is a module build-output change, not a behavior change. Record it in the ads PRD change log and open questions.

The CDN app build copies that built file into its `dist`. It does not copy a hand-written script.

The app has plain HTML, CSS, and JavaScript. It has three pages: blog with banner and sidebar slots, feed with a feed slot, and gallery with a card slot. Each page mounts slots from a config object.

There is no backend. The CDN script posts to its fill endpoint. The CDN app uses a small same-origin browser fetch shim or service worker to answer `/api/ads/fill` and `/api/ads/events` with the local fake fill engine and event log. It makes no outside origin request. This preserves the real built script path.

Add consent toggle, ad-block simulation, theme switch with CSS variables, event log, local fake network element, reset control, and the test banner. Payments CDN is out of scope, with a README line that says so.

### P4: Automated browser tests

Add `apps/playground-tests` with Playwright and `@axe-core/playwright`. Tests run against built and served static apps.

- Run each relevant P1 scenario on the React app and the CDN app where it applies.
- Cover each required check in P4: Sponsored label, no third-party script with consent off, house ad fallback, layout shift under 0.1, one impression per ad per page view, one click per click, balanced ledger after each payment flow, double-click posts once, theme and dark mode token changes, and no serious or critical axe violations on each page in both modes.
- Run at 375 x 812 and 1280 x 800.
- Fail if the page requests any origin other than its own.
- Save screenshots of each scenario as test artifacts.
- Add root script `npm run test:playground`.
- Use the `ai-system` `browser.available` signal. If no browser exists, print a clear skip message and list every skipped check. Do not report skipped tests as passed.
- Stage the CI job in `ci/ci.yml` with Playwright browser install and `npm run test:playground`. Do not edit `.github/workflows/`.

Test servers use Vite preview and a small Node static server from built files. Do not add a new static server dependency.

### P5: Cloudflare Pages setup

Root scripts `build:playground-react` and `build:playground-cdn` build dependencies first with Turbo filters.

Add `docs/playground-deploy.md` with the exact project names, branch, root directory, build commands, output folders, and `NODE_VERSION=22`. Document custom subdomains as a later step that needs a domain.

Each app gets `_headers`, `robots.txt`, and the test banner in the built output. The React app also gets `_redirects` for single-page fallback.

Headers include `X-Robots-Tag: noindex, nofollow`, `X-Content-Type-Options: nosniff`, a referrer policy, and a strict Content-Security-Policy for own origin scripts, styles, images, and connections.

CSP risk: `AdSlot` sets inline style attributes for reserved space. A strict `style-src 'self'` blocks inline style attributes. During P5, check for console CSP errors in browsers. If the module inline style conflicts, flag the conflict and pick a safe default. Options are to keep strict `style-src 'self'` and document the reserved-space effect, or add a narrow style exception and record it as a security flag. Do not hide a CSP relaxation.

### P6 and P7: Docs and housekeeping

Write `docs/playground.md` with purpose, local run commands, test commands, and scenario flow. Add the "Add a new stack instance" section using the P1 contract. Link the playground from ads and payments READMEs as the UI acceptance test.

Update ads and payments PRDs with the playground acceptance test and change log lines, including every module change made for browser safety or the CDN build. Update `analysis/open-questions.md`: add Angular playground with the Angular adapter for later, custom subdomains and domain for later, and keep the live browser pass open until the owner confirms it. Update `docs/status.md`, task queue, QA profile, and test plan.

Confirm Changesets and release ignore `apps/*`. Set `private: true` on every app package. Update `.changeset/config.json` `ignore` if needed. Update `scripts/release-dry-run.mjs` if `npm pack --dry-run --workspaces` tries to pack private apps. Stage `ci/release.yml` only if a workflow change is required.

## Data Flow

1. `apps/playground-shared` supplies scenario data, sample data, themes, and alias maps to both apps and the checklist generator.
2. React app controls build config and fake provider inputs. Ads flows call the ads fill engine, consent gate, frequency cap service, and tracking helpers. They render module ad UI components and record events in the in-memory event log.
3. React app payments flows call the payments `./browser` entry, the checkout, ledger, wallet, escrow, bank transfer, and reconciliation services, and local fake providers. Storage is the in-memory payments adapter. The event and ledger panel reads the same memory state.
4. Theme controls resolve shared tokens, apply host alias maps, run runtime discovery, and set CSS variables for the module UI components.
5. CDN app loads the copied built ads script from its own origin. A same-origin local fetch shim answers fill and event requests from the fake fill engine. Slot elements show house ads or local fake network elements.
6. The reset button replaces memory state with fresh storage and clears logs, caps, and theme state.

## UI and UX Alignment

- The playground uses shared tokens and existing module UI components. Do not redefine colors or spacing in app CSS.
- Host A and Host B themes show alias mapping and discovery from `modules/shared`.
- Enforce accessible labels, focus order, keyboard controls, reduced motion, and no serious or critical axe findings.
- Reserve ad slot space to keep layout shift under 0.1.
- Target widths are 375 px mobile and 1280 px desktop.
- Show the test banner in both apps.
- Show the fake network label and the signature note as required.
- UI quality gate applies because the directive adds CSS, HTML, and TSX files. At planning time, `detect_environment` reports `browser.available: false`, so the gate mode is static in this runner. Coding sessions run live checks only when the signal is true. Playwright and axe jobs in staged CI run live browser checks. Report skipped browser checks as skipped, not passed.

## Risks and Edge Cases

- Browser bundle leak of `node:crypto`, `node:buffer`, `node:assert`, or `pg`. Use a dedicated `./browser` entry, keep server entries unchanged, and scan the built bundle in tests.
- Sync hash API mismatch with Web Crypto. Web Crypto digest is async. Use a small pure TypeScript SHA-256 helper for sync paths and prove parity with known vectors. Flag this module change in the PRD and open questions.
- Real provider scripts or keys. Never import real AdSense, Ad Manager, Paystack, or Monnify scripts. Use fake local providers only. Fake values must not look like real keys. No secrets in the public repo.
- Outside network requests. Use only same-origin assets, inline SVG or same-origin SVG images, and a local fetch shim for the CDN script. Playwright fails on any other origin.
- Consent gate regressions. With consent off, no third-party script node may appear. The fake network unit is a local component, not a script.
- Layout shift. Reserve slot space in every state. Use `PerformanceObserver` and test total under 0.1. Keep a safe fallback when the observer is missing.
- CDN build artifact gap. Current module has no built CDN file. Add a build step, copy the real built file, and record the module change.
- CSP and inline style attributes. `AdSlot` uses inline style for reserved size. Verify CSP behavior and flag any relaxation. Keep images own-origin by avoiding data URI `<img>` sources.
- Schema validation without a dependency. No validator library is authorized. Use a local check and flag any package need in open questions.
- Release exclusion. Private apps must stay out of Changesets and `npm pack`. Verify `release:dry` output.
- Workspace and lockfile changes. Add `apps/*` to workspaces and only the authorized dependencies: `vite`, `@vitejs/plugin-react`, `@playwright/test`, `@axe-core/playwright`. Reuse existing React and React DOM versions. Flag any other need.
- Workflow ownership. Only stage files under `ci/`. Do not edit `.github/workflows/`.
- Browser availability. This runner has no browser signal. Browser tests may skip with a clear list. Staged CI installs browsers. Do not claim a live pass without a real run.
- Memory reset. Reset must clear storage, event log, theme, caps, and idempotency. Each test starts from a clean page or reset.
- Responsive layouts. Avoid fixed widths and `100vw`. Check mobile and desktop.
- Monnify. Keep fake Monnify in test mode only with a clear label.
- Fake host themes. Confirm alias names map to module tokens and dark mode changes computed token values.

## QA Plan

### Planning Session

Change tier 0 for docs only. Run `node scripts/check-writing.mjs` and Prettier format check after restoring packages if needed. Do not run app builds or tests until the coding session.

### Implementation Tiers and Gates

| Work type | Tier | Gates |
| --- | --- | --- |
| Planning docs only | 0 | Writing check and format check |
| App code only | 2 | `npm ci`, format check, lint, typecheck, build, unit tests for the app or package changed |
| Module entry, manifests, lockfile, workspaces, CI | 3 | Same as above plus full TypeScript and Python tests, contract tests, Postgres integration when `DATABASE_URL` is set, `audit:ci`, workflow lint, gitleaks scans, release dry run, writing check, and UI quality gate |
| UI files | 2 or 3 | Code gates plus `protocols/ui-quality-gate.md` static checks; live checks only when `browser.available` is true |

### Commands

- Restore: `npm ci`; Python test tools with `python3 -m pip install pytest ruff` if missing.
- Format: `npm run format:check && npm run format:python`.
- Lint: `npm run lint`.
- Typecheck: `npm run typecheck`.
- Build: `npm run build`.
- Unit tests: `npm run test`.
- Contract tests: `npm run test:contract`.
- Postgres integration: `DATABASE_URL=... npm run test:integration`.
- Audit: `npm run audit:ci`.
- Workflow lint: `npm run lint:workflows`.
- Secret scan: `gitleaks detect --source . --no-git --redact` and `gitleaks git --redact`.
- Release dry run: `npm run release:dry`.
- Writing check: `node scripts/check-writing.mjs`.
- Playground builds: `npm run build:playground-react` and `npm run build:playground-cdn`.
- Playground browser tests: `npm run test:playground`.
- Bundle check: scan built app output for `node:crypto`, `pg`, `node:buffer`, `node:assert`, and outside URLs.
- Deploy file check: confirm `_headers`, `robots.txt`, and (React only) `_redirects` exist in each app output folder.

### Required Closed Checks

- Every P1 scenario runs from the React UI.
- The CDN pages cover the ads scenarios that apply.
- The React bundle has no node-only code and no `pg`.
- No app makes a request to an outside origin.
- Playwright and axe checks pass, or skips are listed with the reason and skipped checks.
- `_headers`, `robots.txt`, and the test banner exist in built output.
- Apps are private and excluded from publishing.
- Docs and checklist exist.
- Both apps build from a clean clone with documented commands.

## Task Plan

Task ids follow the directive with splits where the work needs more than one safe session. Sizes are XS, S, M, L, or XL. One PR per task.

| Id | Size | Task | Depends on | Main files | Done when |
| --- | --- | --- | --- | --- | --- |
| P1a | [M] | Build shared scenarios, schema, themes, and sample data | none | New `apps/playground-shared/` | Schema validates all ads, payments, and theming scenarios. Host A and B alias maps and light and dark values exist. Sample data has fake names and no remote images. No framework code. |
| P1b | [S] | Add checklist generator and instance contract | P1a | `apps/playground-shared/`, `docs/playground-checklist.md` | Generator writes the checklist from scenario data. README lists mount points, event log hook, reset hook, and theme hook. |
| P2a | [L] | Audit exports and add browser-safe payments entry with flagged module changes | P1a | `modules/payments/src/browser.ts`, runtime helper, service files, `modules/payments/package.json`, tests, PRD, open questions | `./browser` exports money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and memory adapter. It excludes signature checks and Postgres. Bundle guard test passes. Known-answer hash tests pass. Payments PRD change log and open questions record every module change. |
| P2b | [L] | Build React app shell, Ads tab, and Theming tab | P1b, P2a | New `apps/playground-react/` | Top bar, banner, tabs, five placements, ad controls, fake network label, event log, layout shift meter, reset, and theme side-by-side view work. All ads and theming scenarios run. |
| P2c | [L] | Build React Payments tab with fake providers and ledger panel | P1b, P2a, P2b | `apps/playground-react/` | Every payments scenario runs. Fake Paystack and test-mode-only fake Monnify work. Webhook simulation is labeled with the signature note. Ledger balanced check, escrow, bank transfer states, double-click idempotency, and reconciliation report work. Uses module UI components. |
| P2d | [S] | Verify React bundle safety and responsive checks | P2b, P2c | `apps/playground-react/` tests | Built bundle has no `node:crypto`, `pg`, `node:buffer`, `node:assert`, or postgres adapter. App works at 375 px and 1280 px. UI static gate passes; live gate runs if browser exists. |
| P3a | [S] | Add built ads CDN script artifact and flag module change | P1a | `modules/ads/` build script, package files, tests, ads PRD, open questions | Build writes a standalone CDN file from `createAdCdnScript`. Artifact test passes. Ads PRD change log and open questions record the build change. |
| P3b | [M] | Build CDN playground app with three pages and event log | P1b, P3a | New `apps/playground-cdn/` | Build copies the real built ads CDN file. Blog, feed, and gallery pages mount slots from config. Consent, ad-block, theme, reset, event log, local fake network, and banner work. No outside request. Payments out-of-scope note exists. |
| P4a | [L] | Add Playwright and axe browser test suite | P2d, P3b | New `apps/playground-tests/`, root `package.json` | Tests cover every P4 check at 375 and 1280 widths, block outside origins, save screenshots, and support clear skip reporting when `browser.available` is false. Root `test:playground` exists. |
| P4b | [S] | Stage CI browser job | P4a | New `ci/ci.yml` only | CI job installs Playwright browsers and runs `npm run test:playground`. Workflow lint passes. `.github/workflows/` unchanged. |
| P5 | [M] | Add Cloudflare Pages build scripts, headers, robots, redirects, and deploy doc | P2d, P3b | Root `package.json`, `docs/playground-deploy.md`, app static files | `build:playground-react` and `build:playground-cdn` build dependencies first. Both apps build from clean clone with documented commands. Headers, robots, redirects, and banner are in output. CSP behavior is checked and any conflict is flagged. |
| P6 | [S] | Write playground docs and link from module READMEs | P5 | `docs/playground.md`, ads and payments READMEs | Docs cover purpose, local run, tests, scenarios, and stack instance steps. READMEs link the playground as UI acceptance test. |
| P7 | [S] | Update PRDs, open questions, status, QA profile, and release exclusions | P5, P6 | PRDs, `analysis/open-questions.md`, `docs/status.md`, QA profile, task queue, `.changeset/config.json`, release script or staged `ci/release.yml` | PRDs record playground acceptance and module changes. Open questions add Angular later, subdomains later, and keep live browser pass open. Changesets and release dry run ignore `apps/*`. |
| P.Final | [M] | Run full playground QA and write handoff summary | P1a, P1b, P2a, P2b, P2c, P2d, P3a, P3b, P4a, P4b, P5, P6, P7 | Handoff docs and indexes | Clean clone builds pass. Bundle scans pass. No outside origin. Playwright and axe pass or skip honestly. Deploy files and banner exist. Release ignores apps. Handoff lists tasks, gates, browser run and skip details, module changes, dependency changes, and owner items. |

## Dependency Changes

Authorized new packages only:

- `vite`
- `@vitejs/plugin-react`
- `@playwright/test`
- `@axe-core/playwright`

Reuse React and React DOM versions in the repo: `19.3.1`, plus existing type packages. Add `apps/*` to root `workspaces`. Update the lockfile with `npm install` or the package manager during implementation, then verify `npm ci` works. Flag any other dependency in open questions.

## Open Questions to Add During Implementation

1. Angular playground together with the Angular adapter, for later.
2. Custom subdomains and domain for Cloudflare Pages, for later.
3. Keep the live browser pass open until the owner confirms it on phone and desktop.
4. Browser-safe payments entry module changes: the new `./browser` export, the sync SHA-256 and UUID helper, and removal of `node:crypto` from the browser-facing services. Ask the owner to review the module change list.
5. Ads CDN build artifact change if added: a build script that writes the standalone CDN script from the existing builder.
6. Any CSP style exception if the strict header conflicts with module inline styles. Prefer no exception until the check proves it is needed.
7. Any schema validator package need. The safe default uses no new package.

## Task Order

1. P1a, then P1b.
2. P2a first for browser safety. Then P2b and P3a/P3b in parallel.
3. P2c after P2b, then P2d.
4. P4a after P2d and P3b, then P4b.
5. P5 after P2d and P3b.
6. P6, then P7.
7. P.Final last.

## Final Done Check

- Both apps build from a clean clone with documented commands.
- The React bundle has no node-only code and no `pg`.
- No app makes a request to an outside origin.
- Every scenario runs from the React UI. The CDN pages cover the ads scenarios that apply.
- Playwright and axe checks pass, or skips are reported honestly.
- `_headers`, `robots.txt`, the redirects file, and the test banner are in place.
- The apps are excluded from publishing.
- Docs and checklist exist.
- Module changes are listed in PRDs, open questions, and the handoff.
