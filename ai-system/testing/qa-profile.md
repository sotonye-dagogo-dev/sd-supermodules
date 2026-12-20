# QA Profile

> **Metadata**
>
> - last-updated-by: v4.1.0 (template)
> - last-verified-against-code: (set on first run)
> - staleness-policy: re-verify when scripts, runtime versions, or CI steps change

> **Overview:** Project facts for checking work. Agents read this file first (see `protocols/environment-readiness.md`). Fill what you know. An agent fills the rest by detection and writes it back here. Keep each cell short.

---

## Environment

| Item | Value |
| ---- | ----- |
| Stack | (for example: Node 20, Angular 18) |
| Package manager | (auto-detect if empty) |
| Runtime version | (read from `.nvmrc`, `engines`, or `.tool-versions`) |
| Restore command (from lockfile) | (auto-detect if empty) |
| Secrets or variables the tests need | none |
| Services the integration tests need | none |

## Gates

| Gate | Command | Required for tiers | Typical time | Notes |
| ---- | ------- | ------------------ | ------------ | ----- |
| lint | | 1, 2, 3 | | |
| typecheck | | 2, 3 | | |
| build | | 2, 3 | | |
| unit tests | | 2, 3 | | How to run only changed tests, if the tool can |
| integration tests | | 3 | | Needs: |
| end-to-end tests | | 3 | | Run only if it works headless |

## Headless notes

- (Anything a session on a clean machine must know: extra setup, known slow steps, flaky tests.)

## Last verified

- (date, session, what was run, result)
