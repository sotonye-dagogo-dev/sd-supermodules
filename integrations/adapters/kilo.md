# Adapter: Kilo

> verified: 2026-12-05 (`@kilocode/cli` 7.8.40 run locally: `kilo run`, `KILO_CONFIG_CONTENT`, MCP launch). The VS Code extension is not verified here.

## Why it is in the set

Kilo CLI is a fork of opencode, so commands, config and habits carry over. Use it with your own keys (kenari, OpenRouter, Google). Do not depend on a Kilo-hosted model, so a Kilo account limit cannot block you.

## Entry

- Use the generic `AGENTS.md` shim.
- Kilo reads `kilo.json` (project) and `~/.config/kilo/kilo.json` (global). The runner passes config inline with `KILO_CONFIG_CONTENT`.

## Remote (GitHub Actions)

- Central: `kilo-runner.yml`, `scripts/run_kilo.py`, `config/kilo-pools.json`.
- Project repos: `.github/workflows/kilo.yml`. Trigger: `/kilo <task>`, optional `@kl-<alias>`.
- Same fallback and interruption behavior as Cline.
- The ai-system MCP server is injected by default (see `mcp.md`).
