# Lessons Learned

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A2a and A2b)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: each entry has its own staleness - check supersedes links

> **Overview:** Practical knowledge accumulated during development - things that worked well, things that didn't, and patterns worth repeating. Different from `repair-system.md` (tracks errors); this file tracks development process insights and architectural wisdom. Uses supersedes/superseded-by links for evolving practices.

---

## Entry Format

```
## [Lesson Title]

**Context:**
[What situation this came from]

**What We Learned:**
[The insight or pattern discovered]

**Apply When:**
[When future agents/developers should use this knowledge]

**Supersedes:** [link to any prior lesson this replaces, or None]
**Superseded by:** [link to any newer lesson that replaces this, or None]
```

---

## Lessons

## [Deep-freeze after defineProperty]

**Context:**
`loadServerConfig` froze the config object before adding the non-enumerable brand symbol. Tests failed with "object is not extensible".

**What We Learned:**
Add non-enumerable brand or hidden fields before calling deep freeze. Freeze order is part of the contract for branded objects.

**Apply When:**
Adding hidden metadata or brands to frozen config or domain objects.

**Supersedes:** None
**Superseded by:** None

## [Runner protects workflow paths]

**Context:**
The directive asked for `.github/workflows/ci.yml`, but the agent runner does not commit files under `.github/workflows/`.

**What We Learned:**
Stage workflow templates under `ci/` and document the owner copy step. Run actionlint on both `ci/` and `.github/workflows/`.

**Apply When:**
A task in this runner needs workflow changes under `.github/workflows/`.

**Supersedes:** None
**Superseded by:** None

## [Writing checker scans removed ci folder]

**Context:**
The owner copied workflows to `.github/workflows/` and removed the `ci/` staging folder. `scripts/check-writing.mjs` still calls `readdirSync(join(root, "ci"))` and fails with ENOENT. This blocks `npm run lint`.

**What We Learned:**
A checker must skip missing optional folders. `scripts/actionlint.sh` already checks if `ci/` exists. `scripts/check-writing.mjs` must do the same.

**Apply When:**
A workflow staging folder is removed or a checker scans optional paths.

**Supersedes:** None
**Superseded by:** None

## [Writing check scans its own rule docs]

**Context:**
The repo writing check flagged complex words in `ai-system/standards/writing-standard.md` because that file lists words to avoid.

**What We Learned:**
Skip rule definition files in the writing checker. Keep the rule text as the source of truth.

**Apply When:**
A checker scans docs that define checker rules.

**Supersedes:** None
**Superseded by:** None

## [Missing optional folders should skip cleanly]

**Context:**
Directive 0 removed the `ci/` staging folder after the owner copied workflows to `.github/workflows/`. `scripts/check-writing.mjs` failed with ENOENT until it returned early for missing folders.

**What We Learned:**
A folder scanner for optional paths must check whether the folder exists. The `existsSync` guard fixed lint without changing checks on existing folders.

**Apply When:**
A script walks folders that can be removed or created by an owner action.

**Supersedes:** [Writing checker scans removed ci folder]
**Superseded by:** None

## [Use decimal scaling for money conversion]

**Context:**
Task A1 required integer minor units with rounding tests. Naive float scaling fails known cases such as `1.005 * 100` rounding down in binary math.

**What We Learned:**
Convert the shortest decimal form of a major-unit number with integer scaling. Round half up from the first dropped decimal digit. This keeps `toMinorUnits` predictable and lets minor-unit APIs reject floats, negatives, and unsafe integers before storage.

**Apply When:**
Converting between major units and integer minor units in payments, wallets, ledger, providers, or reconciliation code.

**Supersedes:** None
**Superseded by:** None

## [Inject HTTP and verify raw webhook bodies in provider adapters]

**Context:**
Tasks A2a and A2b added Paystack and Monnify adapters. Tests must cover request shapes, errors, timeouts, and signatures without live provider calls.

**What We Learned:**
Passing a small fetch function into the adapter keeps tests deterministic and lets the adapter own timeouts through an `AbortController`. Verify webhook signatures against the original raw body before JSON parsing. Use timing safe comparison after a length check. Return typed provider error codes with retry flags instead of raw response bodies.

**Apply When:**
Adding payment, ad network, AI, or other external provider adapters and their contract tests.

**Supersedes:** None
**Superseded by:** None
