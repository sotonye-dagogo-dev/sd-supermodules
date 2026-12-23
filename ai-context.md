# Project AI Context

> **Metadata**
>
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
> - installed-ai-system-version: 4.2.1
> - staleness-policy: re-verify before trusting if project structure has changed

> **Overview:** Project overview - the very first file any AI agent should read. Provides a 30-second orientation to what this project is, what stack it uses, and where to find everything.

---

## Quick Reference

| Field            | Value                           |
| ---------------- | ------------------------------- |
| Project Name     | sd-supermodules                 |
| Type             | Monorepo of Reusable Modules    |
| Primary Language | TypeScript and Python           |
| Frontend         | Next.js / Angular (adapters)    |
| Backend          | Node.js + HTTP API              |
| Database         | Host-supplied storage interface |
| Styling          | Tailwind CSS                    |
| Deployment       | Vercel / GitHub Actions         |
| Stack Packs      | none                            |

---

## Key Modules

| Module   | Location           | Purpose                                           |
| -------- | ------------------ | ------------------------------------------------- |
| ads      | `modules/ads`      | Multi-source ad insertion and native ads          |
| data-kit | `modules/data-kit` | Data profiling, cleaning, analysis, charts        |
| payments | `modules/payments` | Provider-neutral payments and double-entry ledger |
| shared   | `modules/shared`   | Shared core types, config, tokens, events         |

---

## Entry Point

The AI system documentation lives in `ai-system/`.

Start with: `ai-system/protocols/entry-protocol.md`

Migration notes from older framework versions live under `ai-system/migrations/`.

Two catalogs worth knowing exist (read on demand, not up front):

- Skills catalog: `ai-system/skills/README.md` (Tier 3 - load a skill's `SKILL.md` when its trigger matches)
- Tool/resource registry: `ai-system/tools/registry.md` (Tier 3 - check before doing by hand what a registered tool does)
- Program link (cross-project goals, Tier 3): [none set]
- Live state & indexes: `ai-system/index/state.md` (check index files first before scanning source files)

---

## Active Development Focus

Shared base, evidence-based analysis, draft PRDs, and tooling are in place. Next: owner copy of CI workflows, then Phase 2 core module builds.
