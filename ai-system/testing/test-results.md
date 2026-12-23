# Test Results

> **Metadata**
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
> - staleness-policy: overwritten on every test run - always current

> **Overview:** Latest test run results. Updated by agents after running tests. Gives a quick snapshot of current project health.

---

## Last Run

**Date:** 2026-12-23
**Run by:** cloud-session (corrective directive)

**Results:**

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| TypeScript unit | 41 | 0 | 0 |
| Python unit | 4 | 0 | 0 |
| Contract | 3 | 0 | 0 |
| Workflow lint | 1 | 0 | 0 |
| Secret scan history | 1 | 0 | 0 |
| Secret scan worktree | 1 | 0 | 0 |
| Engine benchmark | 9 | 0 | 0 |

Notes:
- TypeScript unit counts: shared 27, ads 3, payments 9, data-kit-client 2.
- Contract tests are also inside the shared 27 count and ran again through `test:contract`.
- Engine benchmark rows: 3 sizes times 3 engines.
- `npm ci`, build, typecheck, lint, format checks, writing check, client secret check, and release dry run passed.
- Build, lint, test, and contract tasks ran real work in all four TypeScript packages. Python lint and tests ran in `modules/data-kit/core-py`.

**Overall Status:** Passing

---

## Active Failures

| Test | Error | Status | Assigned To |
| --- | --- | --- | --- |
| None | None | - | - |

---

## History

| Date | Passed | Failed | Notes |
| --- | ---: | ---: | --- |
| 2026-12-23 | 60 | 0 | Corrective directive full QA run. |
