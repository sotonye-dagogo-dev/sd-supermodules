# Test Results

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A3 to A.D)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2026-12-26
**Run by:** cloud-session (execute-feature A3 to A.D)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 139 | 0 | 0 |
| Python unit | 4 | 0 | 0 |
| Contract | 3 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan history | 1 | 0 | 0 |
| Secret scan worktree | 1 | 0 | 0 |
| Release dry run | 1 | 0 | 0 |
| Writing check | 1 | 0 | 0 |

Notes:
- `npm ci`, build, typecheck, format checks, `npm run lint` (ESLint, Ruff, writing check, client secret check), TypeScript tests, contract tests, Ruff format check, pytest, workflow lint, gitleaks 8.30.1 history and worktree scans, and release dry run passed.
- The payments suite has 94 tests across 15 files. The shared suite has 40 tests across 7 files.
- New payments coverage includes webhook pipeline, ledger and wallet, escrow and fees, bank transfer proof states, reconciliation, checkout, HTTP and Next.js adapter, repositories and reference migrations, UI render states, and static UI checks.
- No live provider call ran. All provider tests inject fake HTTP.
- UI quality gate: static mode. Contrast math from shared tokens, token use, focus order, reduced motion, and responsive rules passed. A live browser pass remains open because no browser is available.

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
