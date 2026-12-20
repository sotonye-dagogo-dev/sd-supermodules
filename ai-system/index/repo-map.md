# Repository Map

> **Metadata**
>
> - last-updated-by: (set on first update)
> - last-verified-against-code: (set after map review)
> - staleness-policy: auto-regenerable by `sync-context.md` / `update-ai-system.md`.

> **Overview:** One line per directory and key file (`path | purpose | owner module`). Agents must search this index and `index/file-summaries.md` before scanning source files.

---

## Map (One Line Per Directory / Key File)

| Path | Purpose | Owner Module |
| --- | --- | --- |
| `ai-context.md` | 30-second orientation, stack, packs, program link | `ai-system` |
| `ai-system/index/state.md` | Current phase, active slice, last green test, blockers (<30 lines) | `ai-system` |
| `ai-system/index/file-summaries.md` | 1–3 line source file summaries with `last-changed` dates | `ai-system` |
| `ai-system/protocols/ui-quality-gate.md` | UI quality gate: live and static modes, four status words, static fallback checks | `ai-system` |
| `ai-system/skills/packs/design/` | Optional pack 12: UI gates, interface review, DESIGN.md synthesis, diagrams, design data | `ai-system` |
| `ai-system/tools/integrations/design-sources.md` | Pinned design source index: repo, SHA, license, used, skipped, install | `ai-system` |
| `ai-system/tools/integrations/design-sources.json` | Machine-readable provenance map for `search_design_data` | `ai-system` |
| `[src/]` | `[Application source root - set at bootstrap]` | `[core]` |
| `[tests/]` | `[Test suites - set at bootstrap]` | `[qa]` |

---

## Entry Points

| Purpose | File |
| --- | --- |
| App / server entry | `[e.g. src/index.ts]` |
| Config / env validation | `[e.g. src/config/env.ts]` |
