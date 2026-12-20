# File Summaries (Index-First Lookup)

> **Metadata**
>
> - last-updated-by: (set by bootstrap-project / sync-context)
> - last-verified-against-code: (YYYY-MM-DD)
> - staleness-policy: auto-regenerable by `sync-context.md`. If `last-changed` is older than the file's latest git commit date (`git log -1 --format=%cs -- <path>`), flag and regenerate.

> **Overview:** 1–3 lines per source file: purpose, public exports, and `last-changed` date. Open a source file only after this index or `repo-map.md` points to it.

---

## Entries

Format: `### <path>` followed by 1–3 concise lines (`Purpose`, `Exports`, `Last-changed`).

### [src/example.ts]
- **Purpose:** [One-line responsibility]
- **Exports:** `[symbolA, symbolB]`
- **Last-changed:** `YYYY-MM-DD`

### mcp-server/lib/design.js
- **Purpose:** Design guidance and design data tools; both degrade when the optional design pack is absent.
- **Exports:** `getDesignGuidance(paths, topic)`, `searchDesignData(paths, kind, query)`, `designPackAvailable(paths)`
- **Last-changed:** `2026-12-09`

### ai-system/protocols/ui-quality-gate.md
- **Purpose:** Always-present UI gate: when it applies, live or static mode, four status words, five static check areas.
- **Exports:** n/a (protocol document)
- **Last-changed:** `2026-12-09`

### ai-system/skills/packs/design/PACK.md
- **Purpose:** Pack 12 manifest: five skills, data files, and attribution; states that core works without it.
- **Exports:** n/a (pack manifest)
- **Last-changed:** `2026-12-09`

### ai-system/tools/integrations/design-sources.md
- **Purpose:** The ten pinned design sources with SHA, license, what we use, what we skipped, install commands.
- **Exports:** n/a (index document; JSON twin is `design-sources.json`)
- **Last-changed:** `2026-12-09`
