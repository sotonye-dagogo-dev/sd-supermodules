# Development History

> **Metadata**
>
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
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
