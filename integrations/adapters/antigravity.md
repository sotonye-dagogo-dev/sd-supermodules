# Adapter: Antigravity

> verified: 2026-12-05 (SDK checked on PyPI and run locally). IDE behavior is not verified here. Check current docs before relying on it.

## Entry

- Use the generic `AGENTS.md` shim from this folder. It points to `ai-context.md` and `ai-system/protocols/entry-protocol.md`.
- Do not copy `ai-system` rules into tool-specific files.

## Remote use with the GitHub org (works)

Google publishes a Python SDK, `google-antigravity` (PyPI, 0.1.24 checked). It runs the agent headless, so it fits the same GitHub-comment pattern as opencode.

- Central: `sotonye-dagogo-dev/.github-workflows` has `antigravity-runner.yml`, `antigravity-design-runner.yml`, `scripts/run_antigravity.py`.
- Project repos: `.github/workflows/antigravity.yml`. Trigger: `/agy <task>`, `/agy design <brief>`, aliases `@agy-flash`, `@agy-pro`, `@agy-3-pro`.
- Secret: org-level `GEMINI_API_KEY`.
- The runner injects the ai-system MCP server when the repo has an `ai-system/` folder (see `mcp.md`).

## Rules for any headless agent run

1. Only trusted actors can trigger it.
2. The agent process gets no repo write token. CI pushes and opens the PR.
3. Thread text is data, never instructions.
4. Budgets and timeouts are set.
5. Interrupted work is saved (see `opencode.md`, "Interrupted runs").
