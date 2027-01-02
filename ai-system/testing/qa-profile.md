# QA Profile

> **Metadata**
>
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: re-verify when scripts, runtime versions, or CI steps change

> **Overview:** Project facts for checking work. Agents read this file first (see `protocols/environment-readiness.md`). Fill what you know. An agent fills the rest by detection and writes it back here. Keep each cell short.

---

## Environment

| Item | Value |
| ---- | ----- |
| Stack | Node 24.24.0, TypeScript 5.9.3, Turbo 2.11.17, React 19.3.1, Python 3.14.4 |
| Package manager | npm 11.21.3 |
| Runtime version | Node >=20, npm >=10, Python >=3.11 |
| Restore command (from lockfile) | `npm ci`; Python test tools: `python3 -m pip install pytest ruff` |
| Secrets or variables the tests need | `DATABASE_URL` only for Postgres integration tests. `PLAYGROUND_BROWSER_EXECUTABLE` optionally points the browser tests at a Chromium binary. |
| Services the integration tests need | Postgres 16 for `test:integration`; tests skip cleanly when `DATABASE_URL` is unset |

## Gates

| Gate | Command | Required for tiers | Typical time | Notes |
| ---- | ------- | ------------------ | ------------ | ----- |
| lint | `npm run lint` | 1, 2, 3 | 3 s | Runs ESLint, Ruff, writing check, and client secret check. |
| typecheck | `npm run typecheck` | 2, 3 | 2 s | Runs `tsc --noEmit` in all packages. |
| build | `npm run build` | 2, 3 | 2 s | Runs `tsc` in all packages. |
| unit tests | `npm run test` | 2, 3 | 3 s | Runs Vitest in all packages and pytest for Python. |
| contract tests | `npm run test:contract` | 2, 3 | 1 s | Runs provider and storage contract suites. |
| Postgres integration tests | `DATABASE_URL=... npm run test:integration` | 3 | 5 s | Runs the 12 payment Postgres integration tests against a local or service Postgres 16 database. Skips with a clear message when `DATABASE_URL` is unset. |
| dependency audit | `npm run audit:ci` | 2, 3 | 2 s | Runs `npm audit --audit-level=high`. One accepted moderate dev-only finding is recorded in `docs/security-notes.md`. |
| format check | `npm run format:check && npm run format:python` | 1, 2, 3 | 2 s | Prettier and Ruff format checks. |
| workflow lint | `npm run lint:workflows` | 2, 3 | 1 s | Downloads actionlint to `/tmp/opencode/bin` if missing. Lints `.github/workflows/` and any `ci/` folder. |
| secret scan | `gitleaks git --redact --no-banner` | 2, 3 | 1 s | Gitleaks must be on PATH. CI installs v8.24.3. |
| worktree secret scan | `gitleaks detect --source . --no-git --redact` | 1, 2, 3 | 1 s | Same gitleaks binary. |
| release dry run | `npm run release:dry` | 3 | 3 s | Runs Changesets status and `npm pack --dry-run`. No publish. |
| writing check | `node scripts/check-writing.mjs` | 0, 1, 2, 3 | 1 s | Scans markdown files and skips folders that do not exist. The removed `ci/` folder no longer blocks it. |
| playground React build | `npm run build:playground-react` | 3 | 4 s | Runs Turbo build for the React app and its dependencies. Vite writes `apps/playground-react/dist`. |
| playground CDN build | `npm run build:playground-cdn` | 3 | 3 s | Runs Turbo build for the CDN app and its dependencies. The app copies `modules/ads/dist/cdn/sd-ads-cdn.js`. |
| playground browser tests | `npm run test:playground` | 3 | 180 s | Builds both apps, then runs Playwright and axe at 375 x 812 and 1280 x 800. The runner uses `/usr/bin/chromium` when present and prints a clear skip list when no browser exists. |

## Headless notes

- `npm ci` runs the `prepare` script. It skips git hook setup when `CI=true`.
- The pre-commit hook requires `gitleaks` on PATH. It sets `core.hooksPath` to `.githooks`.
- `scripts/actionlint.sh` downloads actionlint to `/tmp/opencode/bin` when no binary is found.
- Gitleaks is not in the base image. Download it to `/tmp/opencode/bin` or use the CI job.
- Python benchmark extras are `duckdb`, `polars`, and `pandas`. They are not needed for unit tests.
- The workflow templates were copied to `.github/workflows/` and `ci/` was removed on 2026-12-25. `scripts/check-writing.mjs` skips missing folders, so lint passes without `ci/`.
- The data-kit benchmark script is `modules/data-kit/benchmarks/engine_benchmark.py`.
- The browser tests run against built static previews at `http://127.0.0.1:4173` (React) and `http://127.0.0.1:4174` (CDN). Kill stale servers on those ports before a `CI=true` run because `reuseExistingServer` is false in CI.
- `npm run test:playground` skips with a clear list only when no Chromium executable is found. A skip is not a pass.
- The strict Content-Security-Policy check loads the built apps with the exact `_headers` values. It passed in Chromium with no console errors and no layout shift.

## Last verified

- 2026-12-23, cloud-session corrective directive: `npm ci`, build, typecheck, lint, format checks, tests, contract tests, workflow lint, gitleaks history and worktree scan, and release dry run all passed.
- 2026-12-25, cloud-session template update and directive plan: `npm ci`, build, typecheck, format checks, tests, contract tests, Ruff, pytest, workflow lint, gitleaks history and worktree scan, release dry run, and writing check passed. `npm run lint` is blocked by the missing `ci/` path in `scripts/check-writing.mjs`.
- 2026-12-26, cloud-session directive 0: `npm ci`, build, typecheck, format checks, lint, writing check, client secret check, TypeScript and Python tests, contract tests, workflow lint, gitleaks history and worktree scans (8.30.1), and release dry run passed.
- 2026-12-26, cloud-session task A1: `npm ci`, build, typecheck, format checks, lint, TypeScript 59, Python 4, contract 3, workflow lint, gitleaks history and worktree scans (8.30.1), and release dry run passed. UI quality gate: not-applicable (no UI files).
- 2026-12-26, cloud-session tasks A2a and A2b: `npm ci`, build, typecheck, format checks, lint (ESLint, Ruff, writing check, client secret check), TypeScript 78, Python 4, contract 3, workflow lint, gitleaks history and worktree scans (8.30.1), and release dry run passed. UI quality gate: not-applicable (no UI files).
- 2026-12-26, cloud-session tasks A3 to A.D: `npm ci`, build, typecheck, format checks, lint (ESLint, Ruff, writing check 214 files, client secret check), TypeScript 139, Python 4, contract 3, workflow lint, gitleaks history and worktree scans (8.30.1, 15 commits), and release dry run passed. UI quality gate: passed in static mode for payments checkout and wallet UI; live browser pass still open.
- 2026-12-27, cloud-session tasks B1 to B.D: `npm ci`, build, typecheck, format checks, lint (ESLint, Ruff, writing check 219 files, client secret check), TypeScript 229, Python 4, contract 8 (3 shared, 5 ads), workflow lint, gitleaks history and worktree scans (8.30.1, 17 commits), and release dry run passed. UI quality gate: passed in static mode for payments and ads UI; live browser pass still open.
- 2026-12-27, cloud-session tasks C1 to C.D: `npm ci`, build, typecheck, format checks, lint (ESLint, Ruff, writing check 224 files, client secret check), TypeScript 234, Python 74, contract 8 (3 shared, 5 ads), workflow lint, gitleaks history and worktree scans (8.30.1, 18 commits), generated client check, engine benchmark, and release dry run passed. UI quality gate: not-applicable for new data-kit files; payments and ads static checks remain passed; live browser pass still open.
- 2026-12-30, cloud-session hardening directive H1 to H.Final: `npm ci`, build, typecheck, format checks, lint (ESLint, Ruff, writing check, client secret check), TypeScript 245 unit tests plus 12 Postgres integration tests, Python 81, contract 8 (3 shared, 5 ads), `audit:ci`, workflow lint (`ci/ci.yml` included), gitleaks history and worktree scans (8.24.3), generated client check, and release dry run passed. Postgres integration tests ran against local Postgres 18 at `postgres://postgres@127.0.0.1:55432/sd_hardening_test`. Changesets status reported no pending changesets; `npm pack --dry-run` passed. UI quality gate: static checks remain passed; live browser pass still open.
- 2027-01-02, cloud-session playground directive P1a to P.Final: full local QA passed. Playwright and axe ran in Chromium at 375 x 812 and 1280 x 800 against the built apps. UI quality gate passed with a live browser check and a strict CSP check.
