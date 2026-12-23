# Lessons Learned

> **Metadata**
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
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

## [Writing check scans its own rule docs]

**Context:**
The repo writing check flagged complex words in `ai-system/standards/writing-standard.md` because that file lists words to avoid.

**What We Learned:**
Skip rule definition files in the writing checker. Keep the rule text as the source of truth.

**Apply When:**
A checker scans docs that define checker rules.

**Supersedes:** None
**Superseded by:** None
