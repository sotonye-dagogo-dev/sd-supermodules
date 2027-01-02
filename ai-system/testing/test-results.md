# Test Results

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2027-01-02
**Run by:** cloud-session (execute-feature playground directive P1a to P.Final)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 265 | 0 | 12 integration when `DATABASE_URL` unset |
| Playwright and axe browser tests | 96 | 0 | 0 |
| TypeScript Postgres integration | 0 | 0 | 12 with `DATABASE_URL` unset |
| Python unit | 81 | 0 | 0 |
| Contract | 8 | 0 | 0 |
| Dependency audit (`audit:ci`) | 1 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan worktree | 0 | 0 | 1 (gitleaks not installed) |
| Release dry run | 1 | 0 | 0 |
| Writing check | 1 | 0 | 0 |

Notes:
- `npm ci`, `npm run build`, `npm run typecheck`, `npm run format:check`, `npm run format:python`, `npm run lint` (ESLint, Ruff, writing check, client secret check), `npm run test`, `npm run test:contract`, `npm run audit:ci`, `npm run lint:workflows`, `npm run release:dry`, and Ruff and pytest passed.
- TypeScript unit suites: shared 48, payments 103, ads 92, data-kit client 7, playground-shared 10, playground-cdn 3, playground-react 2. Total 265.
- Browser tests: 96 passed in real Chromium at 375 x 812 and 1280 x 800. The suite ran against the built React preview and CDN static server. No browser test skipped.
- Python core has 81 tests. Contract tests are 3 shared and 5 ads.
- Postgres integration tests skipped with a clear console message because `DATABASE_URL` is unset. Staged `ci/ci.yml` uses Postgres 16.
- `npm run audit:ci` passed with no high or critical finding. One moderate `minimatch` finding under dev dependency `@typescript-eslint/typescript-estree` is accepted in `docs/security-notes.md`.
- A clean copy with no `node_modules` or `dist` passed `npm ci`, `npm run build:playground-react`, and `npm run build:playground-cdn`. Both outputs include `_headers`, `robots.txt`, the test banner, and the React `_redirects` file. The React bundle has no `node:crypto`, `node:buffer`, `node:assert`, or `pg`.
- Gitleaks is not installed in this runner, so the worktree and history scans did not run. The client secret check passed. The previous gitleaks scans passed.
- UI quality gate: passed in live browser mode. Axe found no serious or critical violations on every React and CDN page in light and dark mode. Layout shift stayed below 0.1 at both widths. A strict CSP check with exact Cloudflare headers passed with no console errors.
- These results are from the final run after the docs and source edits.

**Overall Status:** Passing.

---

## Active Failures

None.

---

## History

| Date | Passed | Failed | Notes |
| --- | ---: | ---: | --- |
| 2026-12-23 | 60 | 0 | Corrective directive full QA run. |
| 2026-12-25 | 53 | 1 | Template update and directive plan. Writing checker fails on removed `ci/` path. |
| 2026-12-26 | 62 | 0 | Directive 0 fixes and full tier 3 QA run. |
| 2026-12-26 | 71 | 0 | Task A1 money module and full QA run. |
| 2026-12-26 | 90 | 0 | Tasks A2a and A2b provider adapters and full QA run. |
| 2026-12-26 | 151 | 0 | Tasks A3 to A.D payments v1 core, UI, parity, and full tier 3 QA run. |
| 2026-12-27 | 233 | 0 | Tasks B1 to B.D ads v1 core, providers, consent, tracking, UI, adapters, storage, admin, docs, and full tier 3 QA run. 229 TS plus 4 Python. |
| 2026-12-27 | 308 | 0 | Tasks C1 to C.D data-kit v1 core, CLI, API, generated client, docs, samples, and full tier 3 QA run. 234 TS plus 74 Python. |
| 2026-12-30 | 346 | 0 | Hardening directive H1 to H.Final. 245 TS unit, 12 Postgres integration, 81 Python, 8 contract, plus QA gates. |
| 2027-01-02 | 450 | 0 | Playground directive P1a to P.Final. 265 TS unit, 96 browser, 81 Python, 8 contract, plus QA gates. 12 integration skipped without `DATABASE_URL`. |
