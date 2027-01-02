# Lessons Learned

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: each entry has its own staleness - check supersedes links

> **Overview:** Practical knowledge accumulated during development - things that worked well, things that didn't, and patterns worth repeating. Different from `repair-system.md` (tracks errors); this file tracks development process insights and architectural wisdom. Uses supersedes/superseded-by links for evolving practices.

---

## Entry Format

```
## [Lesson Title]

**Context:**
[What situation this came from]

**What We Learned:**
[The insight or pattern discovered]

**Apply When:**
[When future agents/developers should use this knowledge]

**Supersedes:** [link to any prior lesson this replaces, or None]
**Superseded by:** [link to any newer lesson that replaces this, or None]
```

---

## Lessons

## [Deep-freeze after defineProperty]

**Context:**
`loadServerConfig` froze the config object before adding the non-enumerable brand symbol. Tests failed with "object is not extensible".

**What We Learned:**
Add non-enumerable brand or hidden fields before calling deep freeze. Freeze order is part of the contract for branded objects.

**Apply When:**
Adding hidden metadata or brands to frozen config or domain objects.

**Supersedes:** None
**Superseded by:** None

## [Runner protects workflow paths]

**Context:**
The directive asked for `.github/workflows/ci.yml`, but the agent runner does not commit files under `.github/workflows/`.

**What We Learned:**
Stage workflow templates under `ci/` and document the owner copy step. Run actionlint on both `ci/` and `.github/workflows/`.

**Apply When:**
A task in this runner needs workflow changes under `.github/workflows/`.

**Supersedes:** None
**Superseded by:** None

## [Writing checker scans removed ci folder]

**Context:**
The owner copied workflows to `.github/workflows/` and removed the `ci/` staging folder. `scripts/check-writing.mjs` still calls `readdirSync(join(root, "ci"))` and fails with ENOENT. This blocks `npm run lint`.

**What We Learned:**
A checker must skip missing optional folders. `scripts/actionlint.sh` already checks if `ci/` exists. `scripts/check-writing.mjs` must do the same.

**Apply When:**
A workflow staging folder is removed or a checker scans optional paths.

**Supersedes:** None
**Superseded by:** None

## [Writing check scans its own rule docs]

**Context:**
The repo writing check flagged complex words in `ai-system/standards/writing-standard.md` because that file lists words to avoid.

**What We Learned:**
Skip rule definition files in the writing checker. Keep the rule text as the source of truth.

**Apply When:**
A checker scans docs that define checker rules.

**Supersedes:** None
**Superseded by:** None

## [Missing optional folders should skip cleanly]

**Context:**
Directive 0 removed the `ci/` staging folder after the owner copied workflows to `.github/workflows/`. `scripts/check-writing.mjs` failed with ENOENT until it returned early for missing folders.

**What We Learned:**
A folder scanner for optional paths must check whether the folder exists. The `existsSync` guard fixed lint without changing checks on existing folders.

**Apply When:**
A script walks folders that can be removed or created by an owner action.

**Supersedes:** [Writing checker scans removed ci folder]
**Superseded by:** None

## [Use decimal scaling for money conversion]

**Context:**
Task A1 required integer minor units with rounding tests. Naive float scaling fails known cases such as `1.005 * 100` rounding down in binary math.

**What We Learned:**
Convert the shortest decimal form of a major-unit number with integer scaling. Round half up from the first dropped decimal digit. This keeps `toMinorUnits` predictable and lets minor-unit APIs reject floats, negatives, and unsafe integers before storage.

**Apply When:**
Converting between major units and integer minor units in payments, wallets, ledger, providers, or reconciliation code.

**Supersedes:** None
**Superseded by:** None

## [Inject HTTP and verify raw webhook bodies in provider adapters]

**Context:**
Tasks A2a and A2b added Paystack and Monnify adapters. Tests must cover request shapes, errors, timeouts, and signatures without live provider calls.

**What We Learned:**
Passing a small fetch function into the adapter keeps tests deterministic and lets the adapter own timeouts through an `AbortController`. Verify webhook signatures against the original raw body before JSON parsing. Use timing safe comparison after a length check. Return typed provider error codes with retry flags instead of raw response bodies.

**Apply When:**
Adding payment, ad network, AI, or other external provider adapters and their contract tests.

**Supersedes:** None
**Superseded by:** None

## [Guard replay and ledger idempotency before posting]

**Context:**
Tasks A3 to A7 added webhook replay, checkout confirmation, and ledger posting paths. Provider retries and host retries can deliver the same event more than once.

**What We Learned:**
Check signature and parse before looking up replay state. Use insert-if-absent for the replay key so only one worker can claim an event. Use idempotency keys on ledger and wallet operations too. Status checks alone are not enough under concurrent calls. Reconciliation should report differences and never edit the ledger.

**Apply When:**
Adding webhook handlers, payment confirmations, ledger posts, withdrawals, escrow operations, or reconciliation jobs.

**Supersedes:** None
**Superseded by:** None

## [Static UI gate needs source checks and render tests]

**Context:**
Task A11b added React checkout and wallet components in a runner with no browser. The UI quality gate requires evidence for contrast, token use, focus, reduced motion, and responsive rules.

**What We Learned:**
Use server render tests for every UI state and static source checks for raw colors, fixed widths, positive tabindex, focus-visible rules, reduced-motion blocks, and mobile single-column rules. Keep contrast math on the shared token tests. State clearly that static mode does not prove pixel behavior and leave the live browser pass open.

**Apply When:**
Adding React, HTML, or CSS components when no browser tool is available.

**Supersedes:** None
**Superseded by:** None

## [Check workspace dependency needs before adding React]

**Context:**
The payments UI needs React to compile TSX and run server render tests. The payments workspace did not list React, React DOM, or their types before task A11b.

**What We Learned:**
Check whether the workspace already provides peer packages before editing a manifest or lockfile. If a new dependency is needed, add it to the owning package, update the lockfile with npm, restore from the lockfile, and record the change for review. Do not hide a dependency addition inside a docs or UI commit.

**Apply When:**
A module adds framework components or tests that import a package not listed in its manifest.

**Supersedes:** None
**Superseded by:** None

## [Gate network scripts before load and test skipped attempts]

**Context:**
Directive B added AdSense and Ad Manager providers, a consent gate, and a fill engine. Network scripts must wait for consent, and a fill where every provider skips is a failure rather than an empty result.

**What We Learned:**
Check consent inside the script load path, not only in the UI. Keep network script text unchanged and return a typed consent or timeout result. In the fill engine, distinguish skipped, failed, and empty results so an all-skipped attempt reports `all_failed`. Static CDN tests should assert consent checks, lazy viewport loading, and inline script support.

**Apply When:**
Adding ad network providers, consent flows, or fill waterfalls with multiple sources.

**Supersedes:** None
**Superseded by:** None

## [Infer CSV types without dropping meaningful text]

**Context:**
Task C2 added CSV loaders and sample datasets. Numeric and date-like columns need useful profiles and charts while codes with leading zeros must stay text.

**What We Learned:**
Use strict canonical integer and float patterns with full-string matching. Keep values with leading zeros as strings and turn empty cells into null. Booleans map from true and false text. Dates stay ISO strings so profiles can detect date ranges without timezone drift.

**Apply When:**
Loading CSV or other text rows into a profiler, pipeline, or chart engine.

**Supersedes:** None
**Superseded by:** None

## [Format generated code with the repo formatter inside the generator]

**Context:**
Task C10 generated `src/generated.ts` from OpenAPI. The raw template did not match Prettier wrapping, so `format:check` failed even when `check:generated` passed.

**What We Learned:**
Run Prettier inside the generator with the resolved repo config and compare against the formatted output. Keep the generated check and format check aligned on the same bytes.

**Apply When:**
Adding any checked-in generated TypeScript, JSON, or documentation artifact with a drift check.

**Supersedes:** None
**Superseded by:** None

## [Prove no network and no AI from the import graph and runtime]

**Context:**
Directive C forbids AI, RAG, and network calls in the data-kit v1 core and requires a proof test.

**What We Learned:**
Test the package import graph for forbidden modules, scan the source for network and AI calls, and block socket creation during core operations. Deterministic commentary templates and a pure standard-library fallback make the proof concrete.

**Apply When:**
A module promises offline, deterministic, or no-AI behavior in v1.

**Supersedes:** None
**Superseded by:** None

## [Use independent known-answer tests for webhook signatures]

**Context:**
H1 found that Monnify tests signed with the same helper that verified, so a wrong rule passed. The Crellab handler also disagreed with the provider docs.

**What We Learned:**
Compute fixed expected signatures with an external tool such as `openssl`, hard-code them in tests, and include wrong secret, altered body, whitespace, empty, and wrong-length cases. A self-signed test only proves internal consistency.

**Apply When:**
Testing webhook or request signature verification for any provider.

**Supersedes:** None
**Superseded by:** None

## [Test transaction behavior on a real database, not only memory]

**Context:**
H2 moved idempotency and balance checks out of in-memory maps. Memory transaction snapshots cannot prove row locks, database triggers, or SQL uniqueness.

**What We Learned:**
Run one contract on memory and Postgres adapters, then add gated integration tests on a real database for parallel spends, idempotency races, webhook replay, rollback, triggers, and snapshot isolation. Skip with a clear message when `DATABASE_URL` is unset.

**Apply When:**
Changing storage transactions, constraints, or concurrency behavior.

**Supersedes:** None
**Superseded by:** None

## [Check the browser bundle at runtime, not only its module graph]

**Context:**
Playground P2d made the payments runtime import type aliases for service classes to fix a lint rule. Typecheck passed, but the built browser bundle threw `LedgerService is not defined` because the value import was erased.

**What We Learned:**
Keep value imports for classes used with `new` or as runtime values. Use `import type` only for type positions. Run the built app in a real browser and watch page errors, because a static module scan can pass while the rendered app fails.

**Apply When:**
Adding browser entry points, changing imports for lint, or wiring classes into a React or plain browser app.

**Supersedes:** None
**Superseded by:** None

## [Wait for stylesheets before mounting the app to protect layout shift]

**Context:**
The mobile layout shift check failed with a shift near 1.0 after the stylesheet load changed slot sizes. The module UI reserves space, but the initial CSS had not applied when the first render laid out the page.

**What We Learned:**
Wait for stylesheet links to load before the first React render and set default theme tokens before mount. Stress the page with delayed CSS routes and repeated reloads. Keep the layout-shift observer in the app so the browser test can read the running total.

**Apply When:**
Building static apps with reserved ad slots, strict CSP headers, and performance checks on layout shift.

**Supersedes:** None
**Superseded by:** None

## [Check strict CSP with the exact production headers]

**Context:**
The playground uses a strict `style-src 'self'` policy while module UI components set inline style values for reserved height and theme tokens.

**What We Learned:**
Serving the built apps with the exact `_headers` values and checking browser console errors proves whether the policy works in the target Chromium. CSSOM style updates can be permitted where inline style attributes would fail. Keep the manual check and rerun it when browser or React versions change.

**Apply When:**
Deploying a static app with a strict CSP and module components that set runtime style values.

**Supersedes:** None
**Superseded by:** None
