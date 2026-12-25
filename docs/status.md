# Status

Last updated: 2026-12-25

## What is done

- **Task 0: Framework update.** `VERSION`, `ai-context.md`, and `CHANGELOG.md` report `4.2.1` with the real upstream `4.2.1` patch content (runner browser awareness). Migration notes are under `ai-system/migrations/`.
- **Task 1: Public repo hygiene.** `analysis/` files were rewritten with neutral wording and evidence labels. Added `SECURITY.md`, `.gitleaks.toml`, `.githooks/pre-commit`, and the no-secrets rule in `ai-system/project-context.md`. Gitleaks passed on the full history and worktree.
- **Task 2: Tooling and CI.** Root `package.json` has `packageManager`, `engines`, scripts, and `lint-staged`. `turbo.json` uses the Turbo 2 `tasks` format. Added `tsconfig.base.json`, ESLint, Prettier, Vitest, Changesets, and package skeletons for shared, ads, payments, and data-kit-client. Added the Python core under `modules/data-kit/core-py/`. Added `docs/adoption.md` with a Renovate example.
- **Task 3: Shared base.** `modules/shared` has config schema and loader with path errors, CSS tokens and Tailwind preset, versioned event contract, double-entry ledger invariants, provider interface and fake provider, storage interfaces with SQL and Prisma reference migrations, server-only secret config and client scan rules, and a provider and storage contract test harness. The Node memory adapter passes both contract suites.
- **Task 4: Analysis.** `analysis/Along.md`, `analysis/Crellab.md`, `analysis/myharvesthub.md`, and `analysis/Transact-Store.md` contain the required sections and evidence labels. `analysis/open-questions.md` lists resolved and open items.
- **Task 5: PRDs.** All three PRDs are `Status: draft`, `Version: 0.1.0`, and have all 17 sections. They include version plan tables, required additions, reference evidence, and change logs. Added sanitized webhook replay fixtures and tests in `modules/payments`. Added and ran the data-kit engine benchmark script and recorded results in the data-kit PRD.
- **Task 6: Open questions.** Kept the two resolved items and added the seven owner questions plus framework and workflow notes.
- **Final docs.** Added `docs/status.md`, test results, QA profile, and fresh index files.
- **Template update 2026-12-25.** Applied the real upstream `ai-system` `4.2.1` patch: UI quality gate browser check and Playwright MCP registry row. Updated the changelog entry.
- **Directive set planning 2026-12-25.** Added `ai-system/planning/directive-set-slice-1-plan.md` and appended sized slice 1 tasks to `ai-system/planning/task-queue.md`. Directive 0 runs first, then A, B, and C in parallel.
- **Workflow copy 2026-12-25.** `.github/workflows/` has the CI and release workflows. The `ci/` staging folder was removed.

## QA gates

| Gate                  | Status  | Notes                                                                                                                                                               |
| --------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install from lockfile | passed  | `npm ci` completed. No tracked file changed.                                                                                                                        |
| Build                 | passed  | `npm run build` in all 4 packages.                                                                                                                                  |
| Typecheck             | passed  | `npm run typecheck` in all 4 packages.                                                                                                                              |
| Lint                  | blocked | ESLint and Ruff passed. `npm run lint` stops at `scripts/check-writing.mjs` because `ci/` was removed. The writing text check passes with a temporary `ci/` folder. |
| Format check          | passed  | Prettier and Ruff format checks passed.                                                                                                                             |
| Unit tests            | passed  | 41 TypeScript tests and 4 Python tests passed.                                                                                                                      |
| Contract tests        | passed  | 3 contract tests passed.                                                                                                                                            |
| Workflow lint         | passed  | `actionlint` found no issues in `.github/workflows/`.                                                                                                               |
| Secret scan           | passed  | Gitleaks found no leaks in git history or worktree.                                                                                                                 |
| Release dry run       | passed  | Changesets status and `npm pack --dry-run` passed. No package was published.                                                                                        |

## What is open

- `scripts/check-writing.mjs` still scans the removed `ci/` folder. It blocks `npm run lint` until the script skips missing folders.
- The directive set plan is ready. Directive 0 fixes are next: default theme, aliases and discovery, Tailwind v4 output, PRD reference updates, and open question cleanup.
- Transact Store repository access is missing. The directive set plan marks its analysis as skipped on reboot.
- Crellab code names its second provider `Monnify`. The directive says use adapter id `monnify` and label `Moniepoint (Monnify)`. It stays test mode only.
- Payment, wallet, hold, and replay-log host migrations are not built yet. Current reference migrations cover ledger, ads, and events.
- The ads package has slot descriptor and event skeleton only. The full fill engine, dashboard, and stack adapters are v1 build work.
- The data kit CLI, HTTP API, Angular component, and web component are planned for later slices.
- Local commit, push, and PR creation are forbidden by the system rules for this session. The edited files are ready for the runner or owner to commit.

## What needs the owner

See `analysis/open-questions.md` for the full list.

1. Owner design system source for default tokens.
2. Copyright holder in `LICENSE`.
3. npm and PyPI package names or scopes.
4. Along ad slot production status with `owner-confirmed` evidence.
5. Moniepoint (Monnify) naming check with the provider dashboard.
6. AdSense approval, policy pages, and consent pages for each host.
7. Repository access for Transact Store or confirmation of the reboot plan.
8. Confirmation that `sotonye-dagogo-dev/harvesthub-reboot` is the canonical myharvesthub repo.
9. Sanitized real webhook payload samples from myharvesthub and Crellab.
10. Confirmation of the `scripts/check-writing.mjs` fix or permission to patch it.
