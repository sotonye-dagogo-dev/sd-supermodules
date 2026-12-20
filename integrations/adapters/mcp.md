# Adapter: MCP Clients (Model Context Protocol)

> **verified:** 2026-12-01 (implemented in `mcp-server/index.js`).

## Overview

`ai-system` ships with a stdio MCP server at `mcp-server/index.js` (at template root) so any MCP-compatible AI tool can discover and read the kit without scanning the filesystem manually.

## What the Server Exposes

- **Resources (`ai-system://...`):** All Markdown files in `ai-system/`, `ai-context.md`, `program-hub-kit/`, and `integrations/adapters/`.
- **Prompts:** Every command in `ai-system/commands/*.md` as a prompt accepting an optional `directive` argument.
- **Tools:**
  - `get_orientation` - returns Tier 1 core (or `small-model-profile.md` when `compact=true`) plus `index/state.md`
  - `list_commands` / `get_command` - inspect or load command pipelines
  - `list_skills` / `get_skill` / `get_pack` - inspect core skills and optional stack packs
  - `search_repair_system` - search `repair-system.md` and `repair-seeds/*.md` by symptom or stack
  - `search_docs` - search `ai-system/` docs
  - `check_system_health` - run deterministic v4 compliance checks (Tier 1 size, line caps, command contracts, adapter shims, preflight receipts)
  - `detect_environment` - read-only QA facts (headless, stack, restore command, installed or not, gate commands, change tier). Call it before you say a check cannot run
  - `check_writing_standard` - check docs or text against `standards/writing-standard.md`
  - `list_evals` / `get_eval` - inspect obedience eval transcripts

## Configuration Example

```json
{
  "mcpServers": {
    "ai-system": {
      "command": "node",
      "args": ["/absolute/path/to/ai-system-template/mcp-server/index.js", "--root", "/absolute/path/to/your-project"]
    }
  }
}
```

Omit `--root` when pointing at the `ai-system-template` repository itself. See `mcp-server/README.md` for details.

## CI runners (injected by default)

Every runner in `sotonye-dagogo-dev/.github-workflows` (opencode, opencode design, Antigravity, Cline, Kilo) starts this server for the agent when the repo has an `ai-system/` (or `.ai-system/`) folder:

1. A setup step fetches `mcp-server/` from this template repo (ref set by `AI_SYSTEM_MCP_REF`, default `main`) and runs `npm ci`.
2. It self-tests an MCP handshake against the project, so a broken setup disables the MCP instead of the run.
3. Each tool is configured to launch it with `--root <project>`:
   - opencode: global `~/.config/opencode/opencode.json`
   - Kilo: `KILO_CONFIG_CONTENT`
   - Cline: `cline_mcp_settings.json`
   - Antigravity: SDK `McpStdioServer`
4. The job summary says whether the agent really launched it.

The central server reads the project's own `ai-system/`, so the kit that is installed in the repo is what the agent sees. The server is read-only.
