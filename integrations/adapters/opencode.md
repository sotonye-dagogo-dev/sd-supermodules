# Adapter: opencode (GitHub comment workflow)

> verified: 2026-09 (owner setup). Re-verify models on models.dev before changes.

- Repo with workflows: `sotonye-dagogo-dev/.github-workflows`
- Trigger: issue/PR comment, `/oc <directive>`, plus model aliases (@nemo, @mimo, @gpt, @gemini, @flash, @poolside)
- Model choice: alias block in the workflow sets `SELECTED_MODEL` as `provider/model_id`
- Instruction entry: repo `AGENTS.md` shim (see `AGENTS.md` here) -> `ai-context.md`
- Known past bug (fixed): PRs opened against `main` instead of `develop`

## Interrupted runs (all runners)

When a run is cut off (rate limit, timeout, cancel), the runner saves the work instead of losing it:

- Partial changes go to a WIP branch (or the PR branch) as a WIP commit.
- A DRAFT pull request is opened, or the existing PR is updated.
- If `ai-system/checkpoints/in-progress.md` exists, a "Runner Interruption" note is appended to it.
- Comment `/oc Execute command: resume-session.md` on the draft PR. For `/agy`, `/cline` and `/kilo`, `resume` is enough (the runner prompt handles it).
- Limit: if the runner machine itself dies, nothing can be saved. Keep checkpoint files updated as you work.

## Other tools

Same pattern, bring-your-own-key: see `cline.md`, `kilo.md`, `antigravity.md`. All runners inject the ai-system MCP server (see `mcp.md`).
