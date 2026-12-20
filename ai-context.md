# Project AI Context

> **Metadata**
>
> - last-updated-by: pull-template-update (v4.2 upgrade)
> - last-verified-against-code: (set on first run)
> - installed-ai-system-version: 4.2.0
> - staleness-policy: re-verify before trusting if project structure has changed

> **Overview:** Project overview - the very first file any AI agent should read. Provides a 30-second orientation to what this project is, what stack it uses, and where to find everything.

---

## Quick Reference

| Field            | Value                             |
| ---------------- | --------------------------------- |
| Project Name     | [name]                            |
| Type             | [e.g. Web App / API / Mobile App] |
| Primary Language | [e.g. TypeScript]                 |
| Frontend         | [e.g. Next.js 14]                 |
| Backend          | [e.g. Node.js + Express]          |
| Database         | [e.g. PostgreSQL]                 |
| Styling          | [e.g. Tailwind CSS + Ant Design]  |
| Deployment       | [e.g. Vercel + Railway]           |
| Stack Packs      | [none / list installed packs]     |

---

## Key Modules

| Module   | Location | Purpose        |
| -------- | -------- | -------------- |
| [module] | [path]   | [what it does] |

---

## Entry Point

The AI system documentation lives in `ai-system/`.

Start with: `ai-system/protocols/entry-protocol.md`

Two catalogs worth knowing exist (read on demand, not up front):
- Skills catalog: `ai-system/skills/README.md` (Tier 3 - load a skill's `SKILL.md` when its trigger matches)
- Tool/resource registry: `ai-system/tools/registry.md` (Tier 3 - check before doing by hand what a registered tool does)
- Program link (cross-project goals, Tier 3): [path or URL of the Program Hub repo - set at bootstrap; see `program-hub-kit/README.md`]
- Live state & indexes: `ai-system/index/state.md` (check index files first before scanning source files)

---

## Active Development Focus

[1–2 sentences about what is currently being built or fixed]
