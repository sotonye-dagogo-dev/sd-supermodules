# sd-supermodules Playground Directive

Feed this file to the coding assistant. Use the ai-system. Write in ASD-STE100 style. Do not use em dashes.

## Goal

Build two playground apps that show every UI piece of the ads and payments modules running in a browser. The owner uses them for the live UI test. They deploy as static sites on Cloudflare Pages.

Build now:

1. `apps/playground-react`: a Vite and React app.
2. `apps/playground-cdn`: a plain HTML app that uses the CDN script.

Do not build an Angular playground now. It comes later, together with the Angular adapter. Make it easy to add later (see P1 and P7).

## Rules

1. The repo is public. No secrets, no real keys, no real provider calls.
2. The playgrounds use **fake providers and the in-memory storage adapter only**. Never load real AdSense, Ad Manager, Paystack, or Monnify code or scripts. A real ad click from the owner could count as invalid traffic and risk a future approval.
3. Everything runs in the browser. There is no backend. State lives in memory. A reset button clears it.
4. The apps are `private: true`. They are never published to npm. Exclude them from Changesets and the release workflow.
5. **Dependency changes are authorized only for:** `vite`, `@vitejs/plugin-react`, `@playwright/test`, and `@axe-core/playwright`. Flag any other new dependency in open questions. Use the React and React DOM versions already in the repo.
6. You cannot edit `.github/workflows/`. Stage workflow changes in a `ci/` folder. The owner copies them.
7. Do not change module behavior to suit the playground. If a module cannot run in the browser, flag it in `analysis/open-questions.md` and use a browser-safe entry point (see P2). Do not hide the problem.
8. If a choice needs the owner, add it to open questions and continue with a safe default.
9. One PR per task. Run the full local QA before each PR.

---

## P1: Shared scenarios package

Create `apps/playground-shared` (private). It holds data and helpers only. It has no framework code, so a later Angular or other instance can use it.

1. **Scenario definitions** as typed data with a JSON Schema. Each scenario has: id, module, title, steps, and expected results. Cover:
   - Ads: each of the five placements, consent blocked and allowed, ad-block fallback, frequency cap reached, viewability impression, click tracking, house ad fill, empty fill, source timeout then fallback.
   - Payments: successful checkout, failed checkout, duplicate webhook replay, wallet top-up, spend, transfer, withdrawal request, escrow hold, partial release, refund, bank transfer proof (pending, acknowledged, verified, rejected), idempotent double click, reconciliation mismatch report.
   - Theming: default theme, two fake host themes, light and dark mode.
2. **Fake host themes.** Define two fake hosts that use different CSS variable names:
   - Host A uses names like `--color-primary`, `--color-surface`.
   - Host B uses names like `--color-accent`, `--color-bg`.
   Each has light and dark values and an alias map to the module tokens. Use the alias and discovery features in `modules/shared`.
3. **Sample data:** house ads, products, comments, feed posts, wallet users. Use fake names and fake images (inline SVG or data URIs). No remote images.
4. **Checklist generator:** a script that writes `docs/playground-checklist.md` from the scenarios. The owner uses that file for the manual test pass on phone and desktop.
5. **Instance contract:** a short doc `apps/playground-shared/README.md` that lists what a new stack instance must provide (mount points, event log hook, reset hook) so Angular can be added later.

**Done when:** the schema validates all scenarios, and the checklist file is generated.

---

## P2: React playground

Create `apps/playground-react` with Vite and React.

**Browser safety check first.** Some payments code imports `node:crypto` (webhook signatures) and the Postgres adapter imports `pg`. These must not enter the browser bundle.
1. Check the package `exports` of `modules/payments` and `modules/ads`. Add a browser-safe entry point if needed. The entry exposes the money, ledger, wallet, escrow, checkout, UI, and memory adapter. It leaves out signature verification and the Postgres adapter.
2. The fake providers in the playground simulate the webhook step without real signatures. Label that clearly in the UI: "Signature check is covered by the unit tests."
3. Record any module change in the PRD change log and open questions.

**App layout.** A top bar with: theme switcher (default, Host A, Host B), light and dark toggle, and a reset button. Tabs: Ads, Payments, Theming, Event and ledger panel.

**Ads tab:**
- The five placements, each in a realistic mock (a feed, a comment list, a product grid, a page with banner and sidebar).
- Controls: consent off, analytics only, all on. An ad-block switch. A source timeout switch. A frequency cap slider.
- A fake network unit that is clearly labeled "Fake network ad (stand-in for AdSense)". It is a local component, not a script from any ad host.
- A live event log: impressions (with viewability timing), clicks, dedupe results, and the fill engine decision (which source, why).
- A layout shift meter using `PerformanceObserver` for `layout-shift`. Show the running total.

**Payments tab:**
- Users with wallets. Actions: top-up through the fake Paystack checkout, spend, transfer, request withdrawal.
- Fake Monnify marked "test mode only".
- Buttons: simulate success, failure, and duplicate webhook replay. A double-click test for idempotency.
- Escrow panel: hold, partial release, refund.
- Bank transfer proof flow with all states.
- Ledger panel: every entry, debit and credit totals, and a green or red balance check. A reconciliation demo that shows a mismatch report.
- Use the module checkout and wallet components where they exist. Do not rebuild them in the playground.

**Theming tab:** the same components under each theme and mode, side by side. Show the alias map and which tokens came from discovery. Include a Tailwind v4 import example.

**Done when:** every scenario in P1 can be run from the UI, the app builds with no node-only code in the bundle, and the app works at 375 px and at 1280 px width.

---

## P3: CDN playground

Create `apps/playground-cdn`. Plain HTML, CSS, and JavaScript. No framework.

1. A build step copies the built ads CDN script from `modules/ads` into the app `dist`. Use the real built file, not a copy in source.
2. Pages: a blog-style page with a banner and sidebar slot, a feed-style page with a feed slot, and a gallery page with a card slot. Each page mounts slots from a config object.
3. Controls: consent toggle, ad-block simulation, theme switch (using CSS variables).
4. An event log like the React app.
5. Fake providers only. The fake network ad is a local element.
6. Payments CDN demo is out of scope. Write a line in the README.

**Done when:** all three pages work without a build step in the browser beyond the file copy, and the event log shows impressions and clicks.

---

## P4: Automated browser tests

Use Playwright and `@axe-core/playwright`. Tests live in `apps/playground-tests`. They run against the built and served apps.

1. Run each relevant scenario from P1 against the React app and the CDN app where it applies.
2. Required checks:
   - Each placement renders and shows the "Sponsored" label.
   - With consent off, no third-party script node is added.
   - The ad-block fallback shows a house ad.
   - Layout shift total stays under 0.1 on each page.
   - Impression fires once per ad per page view. Click fires once per click.
   - After every payment flow, the ledger shows balanced totals.
   - Double-click on pay posts once.
   - A theme switch changes the computed value of a module token. Dark mode changes it again.
   - Axe reports no serious or critical violations on each page, in both modes.
3. Run each test at a mobile viewport (375 x 812) and a desktop viewport (1280 x 800).
4. **No outside network.** The tests fail if the page requests any origin other than its own.
5. Save screenshots of each scenario as test artifacts.
6. Use the ai-system `browser.available` signal. If no browser exists, skip with a clear message and list what was skipped. Do not report skipped tests as passed.
7. Add `npm run test:playground` at the root.
8. Stage a CI job in `ci/ci.yml` that installs Playwright browsers and runs the tests. The owner copies it.

**Done when:** the tests pass in a runner with a browser, or the skip is clear and honest.

---

## P5: Cloudflare Pages setup

The owner connects the projects in Cloudflare. You prepare the repo.

1. Root scripts: `build:playground-react` and `build:playground-cdn`. Each builds its dependencies first (use Turbo filters).
2. Write `docs/playground-deploy.md` with these settings for each Pages project:
   - Project names: `sd-playground-react` and `sd-playground-cdn`.
   - Production branch: `develop`.
   - Root directory: repo root.
   - Build command: `npm ci && npm run build:playground-react` (and the CDN equivalent).
   - Output directory: `apps/playground-react/dist` (and the CDN equivalent).
   - Environment variable: `NODE_VERSION=22`.
   - No secrets and no other variables.
3. In each app, add Cloudflare Pages files:
   - `_headers`: `X-Robots-Tag: noindex, nofollow`, a strict Content-Security-Policy (own origin only for scripts, styles, images, and connections), `X-Content-Type-Options: nosniff`, and a referrer policy.
   - `robots.txt` with `Disallow: /`.
   - `_redirects` for the single-page fallback in the React app only.
4. Add a short section on custom subdomains for later (one per stack, for example a React subdomain and an Angular subdomain). Mark it as a later step that needs a domain on Cloudflare.
5. Add a visible banner in each app: "Test playground. Fake data. Not a product."

**Done when:** both apps build from a clean clone with the documented commands, and the headers and robots files are in the output folders.

---

## P6: Docs

1. `docs/playground.md`: what it is, how to run each app locally, how to run the tests, how the scenarios work.
2. Add a section "Add a new stack instance" (for Angular, Laravel, and others). It uses the instance contract from P1.
3. Link the playground from the ads and payments READMEs as the acceptance test for each UI adapter.

---

## P7: Housekeeping

1. Update the ads and payments PRDs: the playground is the UI acceptance test. Add a change log line.
2. Update `analysis/open-questions.md`. Add: Angular playground together with the Angular adapter (later). Custom subdomains and domain (later). Keep the live browser pass open until the owner confirms it.
3. Update `docs/status.md`, the task queue, and the QA profile.
4. Check that Changesets and the release workflow ignore the `apps/*` packages.

---

## Order

1. P1, then P2 and P3 in parallel.
2. P4 after P2 and P3.
3. P5, P6, and P7 last.

## Final handoff

Write a handoff summary with: tasks done, gate results, which browser tests ran and which were skipped, module changes made for browser safety, dependency changes, and open items for the owner.

## Owner steps after merge to `develop` (for reference, not for the assistant)

1. Copy the staged workflow file from `ci/` into `.github/workflows/`, then delete `ci/`.
2. In Cloudflare, create two Pages projects from the repo using the settings in `docs/playground-deploy.md`.
3. Open the preview URLs on a phone and a desktop. Work through `docs/playground-checklist.md`.
4. Send the findings to the planning assistant.

## Final done check

- Both apps build from a clean clone.
- The React bundle has no node-only code and no `pg`.
- No app makes a request to any outside origin.
- Every scenario runs from the React UI. The CDN pages cover the ads scenarios that apply.
- Playwright and axe checks pass, or skips are reported honestly.
- `_headers`, `robots.txt`, and the test banner are in place.
- The apps are excluded from publishing.
- Docs and the checklist exist.