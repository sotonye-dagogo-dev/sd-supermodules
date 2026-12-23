# Status

Last updated: 2026-12-23

## What is done

- **Task 0: Framework update.** `VERSION`, `ai-context.md`, and `CHANGELOG.md` report 4.2.1. Migration notes moved to `ai-system/migrations/`. The root has no migration files. The writing check passes.
- **Task 1: Public repo hygiene.** `analysis/` files were rewritten with neutral wording and evidence labels. Added `SECURITY.md`, `.gitleaks.toml`, `.githooks/pre-commit`, and the no-secrets rule in `ai-system/project-context.md`. Gitleaks passed on the full history and worktree.
- **Task 2: Tooling and CI.** Root `package.json` has `packageManager`, `engines`, scripts, and `lint-staged`. `turbo.json` uses the Turbo 2 `tasks` format. Added `tsconfig.base.json`, ESLint, Prettier, Vitest, Changesets, and package skeletons for shared, ads, payments, and data-kit-client. Added the Python core under `modules/data-kit/core-py/`. Added `docs/adoption.md` with a Renovate example.
- **Task 3: Shared base.** `modules/shared` has config schema and loader with path errors, CSS tokens and Tailwind preset, versioned event contract, double-entry ledger invariants, provider interface and fake provider, storage interfaces with SQL and Prisma reference migrations, server-only secret config and client scan rules, and a provider and storage contract test harness. The Node memory adapter passes both contract suites.
- **Task 4: Analysis.** `analysis/Along.md`, `analysis/Crellab.md`, `analysis/myharvesthub.md`, and `analysis/Transact-Store.md` contain the required sections and evidence labels. `analysis/open-questions.md` lists resolved and open items.
- **Task 5: PRDs.** All three PRDs are `Status: draft`, `Version: 0.1.0`, and have all 17 sections. They include version plan tables, required additions, reference evidence, and change logs. Added sanitized webhook replay fixtures and tests in `modules/payments`. Added and ran the data-kit engine benchmark script and recorded results in the data-kit PRD.
- **Task 6: Open questions.** Kept the two resolved items and added the seven owner questions plus framework and workflow notes.
- **Final docs.** Added `docs/status.md`, test results, QA profile, and fresh index files.

## QA gates

| Gate                    | Status | Notes                                                                             |
| ----------------------- | ------ | --------------------------------------------------------------------------------- |
| Install from lockfile   | passed | `npm ci` completed in the clean workspace.                                        |
| Build                   | passed | `npm run build` in all 4 packages.                                                |
| Typecheck               | passed | `npm run typecheck` in all 4 packages.                                            |
| Lint                    | passed | `npm run lint`, Ruff, writing check, and client secret check passed.              |
| Format check            | passed | Prettier and Ruff format checks passed.                                           |
| Unit tests              | passed | 41 TypeScript tests and 4 Python tests passed.                                    |
| Contract tests          | passed | 3 contract tests passed.                                                          |
| Workflow lint           | passed | `actionlint` found no issues in `ci/*.yml`.                                       |
| Secret scan             | passed | Gitleaks found no leaks in git history or worktree.                               |
| Release dry run         | passed | Changesets status and `npm pack --dry-run` passed. No package was published.      |
| Python engine benchmark | passed | Script ran on small, medium, and large datasets. Results are in the data-kit PRD. |

## What is open

- `.github/workflows/` is protected by the runner rule. CI and release workflows are staged under `ci/ci.yml` and `ci/release.yml`. The owner must copy them into `.github/workflows/`.
- Upstream `ai-system-template` main reports 4.2.0 at run time. The repo metadata uses 4.2.1 as a local corrective update. The owner should confirm the 4.2.1 source before a template pull.
- Transact Store repository access is missing. Analysis for it is header plus access list only.
- Crellab code names its second provider `Monnify`. The owner statement says `Moniepoint`. This needs owner confirmation before live use.
- Along ad slot production status, AdSense approval, policy pages, and consent status need owner confirmation.
- Payment, wallet, hold, and replay-log host migrations are not built yet. Current reference migrations cover ledger, ads, and events.
- The ads package has slot descriptor and event skeleton only. The full fill engine, dashboard, and stack adapters are v1 build work.
- The data kit CLI, HTTP API, Angular component, and web component are planned for later slices.
- Local commit, push, and PR creation are forbidden by the system rules for this session. The edited files are ready for the runner or owner to commit and open a pull request.

## What needs the owner

See `analysis/open-questions.md` for the full list.

1. Owner design system source for default tokens.
2. Copyright holder in `LICENSE`.
3. npm and PyPI package names or scopes.
4. Along ad slot production status with `owner-confirmed` evidence.
5. Moniepoint live access and the Monnify name mismatch.
6. AdSense approval, policy pages, and consent pages for each host.
7. Repository access for Transact Store.
8. Confirmation of the 4.2.1 framework source.
9. Copy of `ci/*.yml` into `.github/workflows/`.
10. Confirmation that `sotonye-dagogo-dev/harvesthub-reboot` is the canonical myharvesthub repo.
11. Sanitized real webhook payload samples from myharvesthub and Crellab.
