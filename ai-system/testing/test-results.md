# Test Results

> **Metadata**
> - last-updated-by: cloud-session (template update and directive plan)
> - last-verified-against-code: 2026-12-25
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2026-12-25
**Run by:** cloud-session (template update and directive plan)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 41 | 0 | 0 |
| Python unit | 4 | 0 | 0 |
| Contract | 3 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan history | 1 | 0 | 0 |
| Secret scan worktree | 1 | 0 | 0 |
| Release dry run | 1 | 0 | 0 |
| Writing check | 1 | 0 | 0 |

Notes:
- `npm ci`, build, typecheck, format checks, TypeScript tests, contract tests, Ruff lint, Ruff format check, pytest, workflow lint, gitleaks history and worktree scans, and release dry run passed.
- The writing check passed when run with a temporary empty `ci/` folder. `npm run lint` fails in `scripts/check-writing.mjs` because the repo no longer has a `ci/` folder.
- `npm run test` exits non-zero because `npm run test:python` first failed before pytest was installed. pytest passed after install.

**Overall Status:** Passing with one known lint script path issue.

---

## Active Failures

| Test | Error | Status | Assigned To |
| --- | --- | --- | --- |
| `npm run lint` writing check | `ENOENT` for missing `ci/` folder in `scripts/check-writing.mjs` | Open | ai-system |

---

## History

| Date | Passed | Failed | Notes |
| --- | ---: | ---: | --- |
| 2026-12-23 | 60 | 0 | Corrective directive full QA run. |
| 2026-12-25 | 53 | 1 | Template update and directive plan. Writing checker fails on removed `ci/` path. |
