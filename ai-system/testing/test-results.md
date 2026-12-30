# Test Results

> **Metadata**
> - last-updated-by: cloud-session (execute-feature hardening directive H1 to H.Final)
> - last-verified-against-code: 2026-12-30
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2026-12-30
**Run by:** cloud-session (execute-feature hardening directive H1 to H.Final)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 245 | 0 | 12 integration when `DATABASE_URL` unset |
| TypeScript Postgres integration | 12 | 0 | 0 with `DATABASE_URL` set |
| Python unit | 81 | 0 | 0 |
| Contract | 8 | 0 | 0 |
| Dependency audit (`audit:ci`) | 1 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan history | 1 | 0 | 0 |
| Secret scan worktree | 1 | 0 | 0 |
| Release dry run | 1 | 0 | 0 |
| Writing check | 1 | 0 | 0 |

Notes:
- `npm ci`, `npm run build`, `npm run typecheck`, `npm run format:check`, `npm run format:python`, `npm run lint` (ESLint, Ruff, writing check, client secret check), `npm run test`, `npm run test:contract`, `npm run audit:ci`, `npm run lint:workflows`, gitleaks 8.24.3 history and worktree scans, generated client check, `npm run release:dry`, and Ruff and pytest passed.
- The shared suite has 48 tests across 10 files, payments 99 unit tests across 18 files plus 12 Postgres integration tests, ads 91 across 14 files, and data-kit client 7 across 2 files. Python core has 81 tests. Contract tests are 3 shared and 5 ads.
- Postgres integration tests ran against local Postgres 18 at `postgres://postgres@127.0.0.1:55432/sd_hardening_test`. The staged `ci/ci.yml` uses Postgres 16. Without `DATABASE_URL`, the integration suite skips with a console warning.
- `npm run audit:ci` passed with no high or critical finding. One moderate `minimatch` finding under dev dependency `@typescript-eslint/typescript-estree` is accepted in `docs/security-notes.md`.
- No live provider, AI, network, or database call ran outside the local Postgres test database. Payment and ads provider tests inject fake HTTP.
- UI quality gate: static checks remain passed; a live browser pass remains open because no browser is available.
- These results are from the final run after the docs and ai-system edits.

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
