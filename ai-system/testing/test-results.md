# Test Results

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A1)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2026-12-26
**Run by:** cloud-session (execute-feature A1)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 59 | 0 | 0 |
| Python unit | 4 | 0 | 0 |
| Contract | 3 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan history | 1 | 0 | 0 |
| Secret scan worktree | 1 | 0 | 0 |
| Release dry run | 1 | 0 | 0 |
| Writing check | 1 | 0 | 0 |

Notes:
- `npm ci`, build, typecheck, format checks, `npm run lint` (ESLint, Ruff, writing check, client secret check), TypeScript tests, contract tests, Ruff format check, pytest, workflow lint, gitleaks history and worktree scans, and release dry run passed.
- The payments suite has 18 tests. The new money module adds 9 tests for NGN conversion, multi-currency scales, rounding, bounds, floats, negatives, and unknown currencies.
- UI quality gate: not-applicable (no UI files changed).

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
