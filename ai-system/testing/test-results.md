# Test Results

> **Metadata**
> - last-updated-by: cloud-session (execute-feature B1 to B.D)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2026-12-27
**Run by:** cloud-session (execute-feature B1 to B.D)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 229 | 0 | 0 |
| Python unit | 4 | 0 | 0 |
| Contract | 8 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan history | 1 | 0 | 0 |
| Secret scan worktree | 1 | 0 | 0 |
| Release dry run | 1 | 0 | 0 |
| Writing check | 1 | 0 | 0 |

Notes:
- `npm ci`, build, typecheck, format checks, `npm run lint` (ESLint, Ruff, writing check, client secret check), TypeScript tests, contract tests, Ruff format check, pytest, workflow lint, gitleaks 8.30.1 history and worktree scans, and release dry run passed.
- The shared suite has 44 tests across 8 files, payments 94 across 15 files, ads 89 across 13 files, and data-kit client 2. Contract tests are 3 shared and 5 ads.
- New ads coverage includes slot schema, fill engine, house, AdSense, Ad Manager, and fake providers, consent gate and adapters, tracking, controls, HTTP and Next.js adapter, repositories and reference migrations, CDN script, admin service and pages, UI render states, and static UI checks.
- No live provider call ran. Ads and payments provider tests inject fake HTTP.
- UI quality gate: static mode. Contrast math from shared tokens, token use, focus-visible, reduced motion, and responsive rules passed for payments and ads UI. A live browser pass remains open because no browser is available.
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
