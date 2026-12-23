# sd-supermodules Corrective Directive

Feed this file to the coding assistant. The assistant works with the `ai-system` in the repo. Use ASD-STE100 style. Do not use em dashes.

## Goal

Fix the problems found in the first review of `sd-supermodules`. Build the shared base. Make the analysis files factual. Make the PRDs complete. Add CI. Work in the order below. Open one PR per task.

## Rules for this directive

1. **The repo is public and must stay public.** Never write secrets, key names, key values, or details that help an attacker into any file. Findings about weaknesses in live systems stay out of this repo. Write them in neutral words, or write “details held privately by the owner”.
2. **Do not invent.** Every claim about an existing project needs: repo, file path, and a symbol or line. If you cannot read the file, write `unverified`. Do not guess.
3. **Status labels.** Use only: `owner-confirmed`, `verified-in-code`, `unverified`. A claim that code runs in production needs `owner-confirmed`. The code alone cannot prove it.
4. **Do not change other repos.** Read only. If you lack access to a repo, stop that task. List the access you need in `analysis/open-questions.md`.
5. **Owner-confirmed facts you may use:** myharvesthub has Paystack in live mode with a bank transfer fallback, and it works in real use. Crellab has Paystack and Moniepoint connected, both in test mode. Crellab may have the better config structure. All four projects (Along, Crellab, myharvesthub, Transact Store) use Tailwind. Some projects use Next.js and may not be migrated yet. Treat any other production claim in the old analysis files as `unverified`.
6. **Flag, do not decide.** If a choice needs the owner, add it to `analysis/open-questions.md` and continue with a safe default.

---

## Task 0: Update the framework

1. Upgrade `ai-system` from 4.2.0 to 4.2.1. Use the owner’s standard update procedure.
2. Run `detect_environment` and `check_writing_standard`. Fix any finding in files this directive touches.
3. Update `ai-context.md`, `ai-system/index/state.md`, and `CHANGELOG.md`.
4. Move the framework files `MIGRATION.md`, `V2_TO_V3_MIGRATION.md`, and `V3_TO_V4_MIGRATION.md` out of the repo root. Put them under `ai-system/` if the framework allows it.

**Done when:** version files agree, the writing check passes, the root has no migration files.

---

## Task 1: Public repo hygiene

1. Read every file in `analysis/`. Remove secrets, key names, and weakness details about live systems. Use neutral words.
2. Add secret scanning (gitleaks or an equal tool) to CI and as a pre-commit hook.
3. Add a `SECURITY.md` with a contact route.
4. Add a rule to `ai-system` project context: no secrets and no attack details in this repo.

**Done when:** the scan passes on the full history of the default branch, and no analysis file names a weakness in a live system.

---

## Task 2: Tooling and CI

1. Root `package.json`: add `packageManager`, `engines`, and a lint-staged config. Keep `workspaces`.
2. `turbo.json`: use the current `tasks` format. Check the installed Turbo version first.
3. Add a base `tsconfig.base.json`. Each module extends it.
4. Add ESLint, Prettier, and Vitest at the root.
5. Create a package in each module. Names: `@sd-supermodules/shared`, `@sd-supermodules/ads`, `@sd-supermodules/payments`, `@sd-supermodules/data-kit-client`. Each has `package.json`, `src/`, `tests/`, and a `README.md`.
6. Data kit Python core: create `modules/data-kit/core-py/` with `pyproject.toml`, Ruff, and pytest. Root scripts must run both TypeScript and Python tasks.
7. Add `.github/workflows/ci.yml`: install, build, lint, test, contract tests, secret scan, `actionlint`, and the writing standard check. Add a Python job.
8. Add semantic versioning with Changesets. Add a release workflow. Use dry-run publish until the owner enables real publishing.
9. Add a `docs/adoption.md` with a Renovate example for host projects.

**Done when:** `npm run build`, `npm run lint`, and `npm run test` run real tasks in all packages, and CI is green on a clean clone.

---

## Task 3: Build the shared base

Build in `modules/shared`. Each item needs docs and tests.

1. **Config system.** JSON Schema is the source of truth. Write one loader. Validate on load. Give clear error messages with the path of the bad field. Defaults must work with no config.
2. **Design tokens.**
   - Default tokens as CSS variables.
   - Source: the owner’s design system. If you cannot find it, add the question to open questions and use a neutral token set with the same variable names.
   - Ship a **Tailwind preset** that maps the tokens.
   - Host mapping through config.
   - Tests: a host token override changes the output.
3. **Event contract.** Typed events with a version field. Include ad impression, ad click, payment succeeded, payment failed, ledger entry posted. Add schema tests.
4. **Ledger contract.** Double-entry record types. Money is an integer in minor units. State the invariants in code and tests: debits equal credits, entries are append-only, a balance equals the sum of entries.
5. **Provider interface pattern.** One shape for ad networks, payment providers, and AI providers. Include a fake provider for tests.
6. **Storage interface.** A repository pattern. Ship reference migrations (SQL and Prisma) for ledger, ads, and events. The module owns no database. The host runs the migrations. This answers open question 2.
7. **Secrets rule.** Keys enter through the server-side config object only. Never in client bundles. Add a lint rule or test that blocks key names in client code. This answers open question 1.
8. **Contract test harness.** One suite that every adapter must pass. Start with the Node adapter.

**Done when:** each item has tests, docs, and a passing CI run.

---

## Task 4: Redo the analysis with evidence

Repos: Along, Crellab, myharvesthub, Transact Store.

For each repo, write `analysis/<repo>.md` with these sections:

1. Stack and exact versions (from `package.json` and lockfiles).
2. Reusable code. Table: area (ads, payments, wallets, data, config) | file path | symbol | status label | notes.
3. Design system and token source. Include the Tailwind config path.
4. Auth and storage used.
5. Gaps against the shared rules. Use neutral words (see Rule 1).
6. Extraction plan: what moves into which module, and in what order.
7. Questions for the owner.

Special checks:

- **Along:** find the feed ad slot code. Show where ad logic couples to feed components. Write an extraction plan for a standalone slot fill engine. Check consent handling.
- **Crellab:** document the config structure. List the Paystack and Moniepoint webhook handlers. Mark Moniepoint `test mode only`.
- **myharvesthub:** document the live Paystack flow, webhook handling, and the bank transfer fallback. List what parity tests must cover.
- **Transact Store:** state whether the module can attach through the REST API or the CDN script.

If you cannot read a repo, write only the file header and a list of the access you need.

**Done when:** every claim has a path and a status label, and no claim says “proven” without `owner-confirmed`.

---

## Task 5: Complete the PRDs

For all three PRDs:

- Set `Status: draft` and `Version: 0.1.0`. The owner has not reviewed them.
- Add a version plan table. Every capability has v1, v2, or later.
- Fill all 17 sections of the skeleton. Remove one-line placeholders.
- Every reference code claim names a repo, a file, and a status label.
- Update the change log.

### Ads additions

- Providers: AdSense (v1), Ad Manager free tier (v1), house ads (v1), other networks (later).
- Move AdSense into v1. Keep tracking, consent, and labels in v1.
- v2: self-serve native ads. List the parts: advertiser accounts, campaign builder, moderation, budgets, targeting, reports, top-ups and payouts through the payments module.
- Add the **revenue readiness checklist**: content volume, traffic level, policy pages, consent flow, and approval status for each host.
- Stack table rows: Next.js, Angular, HTTP API, CDN script.
- Rules: never edit network ad code. Native ads carry a clear “Sponsored” label.

### Data kit additions

- Two tiers. Standalone tier: any dataset from any source, profile, clean, chart, rule-based commentary, export. Enhanced tier (v3): AI provider, question answering, optional RAG. The kit never depends on AI or RAG.
- Commentary must be deterministic. Add tests: same input gives the same text.
- **Engine benchmark task:** compare DuckDB, Polars, and pandas on sample datasets of small, medium, and large size. Measure load time, memory, and common operations. Record the results in the PRD and keep the script in the repo.
- Show the generated query for any AI-written query.
- Delivery list: Python core, CLI, HTTP API, TypeScript client, Angular component, web component.

### Payments additions

- v1: Paystack, bank transfer fallback, webhooks, double-entry ledger, wallets, reconciliation, checkout and wallet UI.
- Add multi-currency with NGN default, holds and escrow, and fee and commission rules to the capability table.
- v2: Moniepoint live, subscriptions, split payments, payouts. Moniepoint stays `test mode only` until the owner confirms a live transaction.
- Add webhook replay tests from real payload shapes. Use sanitized samples only.
- State the custody rule: the provider holds the money and the kit keeps the ledger. Flag any design that drifts toward custody.
- Add the parity test list for myharvesthub adoption.

**Done when:** each PRD passes the writing check, has no empty section, and shows `draft`.

---

## Task 6: Open questions update

Update `analysis/open-questions.md`. Keep the two resolved items. Add these for the owner:

1. Where is the owner’s design system, so the default tokens can come from it?
2. Who is the copyright holder in `LICENSE`? The file now says “My Mobile Dev Hub”.
3. Which npm and PyPI names or scopes should the packages use?
4. Is Along’s ad slot code live in production? (owner-confirmed needed)
5. When will Moniepoint live credentials be available?
6. Which host projects have AdSense approval, and which privacy and consent pages exist?
7. Which analysis repos could you not read, and what access do you need?

---

## Order and rules of work

1. Task 0, then 1, then 2.
2. Tasks 3, 4, and 5 can run in parallel after Task 2.
3. Task 6 stays open until the end.
4. One PR per task. Small commits. Run the full CI before each PR.
5. At the end, write `docs/status.md` with: what is done, what is open, and what needs the owner.

## Final done check

- CI is green on a clean clone.
- The secret scan passes.
- The shared base exists with tests and docs.
- Analysis files are evidence-based and contain no attack details.
- PRDs are complete and marked `draft`.
- `analysis/open-questions.md` lists every open item.
- `docs/status.md` exists.
