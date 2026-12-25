# Development History

> **Metadata**
>
> - last-updated-by: cloud-session (sync-context and update-ai-system)
> - last-verified-against-code: 2026-12-25
> - staleness-policy: historical entries do not go stale

> **Overview:** Chronological log of completed development work. Each sprint ends with a summary entry. Agents add entries after completing tasks. Useful for understanding what has been built, when decisions were made, and what patterns have emerged.

---

## Entry Format

```
## [Date] - [Sprint or Session Title]

**Summary:**
[2-4 sentence overview of what was accomplished]

**Completed:**
- [task 1]
- [task 2]

**Key Changes:**
- [important architectural or behavioural change]

**Next Sprint Focus:**
[What comes next]
```

---

## History

---

## [DATE] - Project Initialization

**Summary:**
Project repository created and ai-system documentation structure initialized. Bootstrap prompt run to establish initial architecture understanding. Task queue populated with first sprint tasks.

**Completed:**

- ai-system directory created with all template files
- Initial project scan completed

**Key Changes:**

- None yet - project start

**Next Sprint Focus:**
Begin first development tasks from task-queue.md

---

## [2026-12-23] - Corrective Directive Pass

**Summary:**
Completed the corrective directive for hygiene, tooling, shared base, evidence-based analysis, draft PRDs, and status docs. All local QA gates passed after a clean `npm ci` install. CI workflow templates are staged under `ci/` because the runner does not commit `.github/workflows/`.

**Completed:**

- Framework metadata moved to 4.2.1 and migration notes moved under `ai-system/migrations/`.
- Added secret scan config, pre-commit hook, security policy, and no-secrets project rule.
- Added Turbo 2 tasks, base TypeScript config, ESLint, Prettier, Vitest, Changesets, package skeletons, Python core, and adoption guide.
- Built shared base: config, tokens, events, ledger, providers, storage interfaces, migrations, secret rules, and contract harness.
- Rewrote analysis files for Along, Crellab, myharvesthub, and Transact Store access list with evidence labels.
- Rewrote three PRDs as draft 0.1.0 with version plans and required additions.
- Added sanitized webhook replay fixtures and tests. Ran data-kit engine benchmark and recorded results.
- Updated open questions, status, QA profile, test results, and index docs.

**Key Changes:**

- Shared config schema and loader are the base for module config.
- Server config is branded and stripped from public config.
- Ledger and provider/storage contract tests now exist with a Node memory adapter.
- Analysis and PRD claims use only `owner-confirmed`, `verified-in-code`, and `unverified`.
- Workflow templates live in `ci/` for owner copy.

**Next Sprint Focus:**
Owner copy of CI workflows, Transact Store access, and Phase 2 module builds.

---

## [2026-12-25] - Template Update and Directive Set Plan

**Summary:**
Applied the real upstream `ai-system` `4.2.1` patch and prepared the plan for the directive set fixes and slice 1 builds. Verified all local gates that can run in the headless runner.

**Completed:**

- Applied upstream `4.2.1` changes to `ai-system/protocols/ui-quality-gate.md`, `ai-system/tools/registry.md`, and the `CHANGELOG.md` entry.
- Wrote the planning artifact `ai-system/planning/directive-set-slice-1-plan.md`.
- Appended sized tasks for Directive 0, A, B, and C to `ai-system/planning/task-queue.md`.
- Refreshed the index files, QA profile, test results, and status docs for the removed `ci/` folder and the new plan.

**Key Changes:**

- Frameworks docs now match real upstream `4.2.1` content.
- Directive 0 runs first, then payments, ads, and data-kit v1 builds run in parallel.
- `scripts/check-writing.mjs` fails when `ci/` is absent. The fix is open for owner review.

**Next Sprint Focus:**
Run Directive 0 fixes, then start Directives A, B, and C.
