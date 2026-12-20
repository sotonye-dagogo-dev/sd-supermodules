# Adapter: Cline

> verified: 2026-12-05 (CLI 3.0.76 run locally: flags, provider ids, MCP launch). The VS Code extension is not verified here.

## Why it is in the set

Cline is a bring-your-own-key client with no account or quota gate of its own. A limit on one tool (for example opencode) does not block it. Only the model provider you point it at can limit it.

## Entry

- Use the generic `AGENTS.md` shim. The runner prompt also tells the agent to read `ai-context.md` first.
- If you add a `.clinerules` file, keep it pointer-only.

## Remote (GitHub Actions)

- Central: `cline-runner.yml`, `cline-design-runner.yml`, `scripts/run_cline.py`, `config/cline-pools.json`.
- Project repos: `.github/workflows/cline.yml`. Trigger: `/cline <task>` or `/cl <task>`, `/cline design <brief>`, optional `@cl-<alias>`.
- The runner tries the chosen alias, then the fallback order. It moves on only when a provider fails and no files changed yet.
- The ai-system MCP server is injected by default (see `mcp.md`).

## Local (VS Code)

Install the extension, choose a provider, paste a key, and add the MCP server from `mcp.md`.
