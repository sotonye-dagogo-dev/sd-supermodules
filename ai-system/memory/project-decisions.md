# Project Decisions

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A2a and A2b)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: each entry has its own staleness - check supersedes links

> **Overview:** Log of significant architectural, technical, and product decisions. Agents consult this before proposing changes to avoid contradicting prior reasoning. Uses supersedes/superseded-by links so contradictory entries are explicitly resolved rather than both appearing equally valid.

---

## Decision Format

```
## [Decision Title]

**Decision:** [What was decided]
**Date:** [YYYY-MM-DD]
**Made by:** [Role / Agent / Developer]
**Supersedes:** [link to any prior decision this replaces, or None]
**Superseded by:** [link to any newer decision that replaces this, or None]

**Reason:**
[Why this choice was made]

**Alternatives Considered:**
[What else was evaluated and why it was rejected]

**Implications:**
[What this decision affects going forward]
```

---

## Decisions

### Module default theme is a fallback and host tokens win

**Decision:** Ship a light and dark default theme with matching token names. Resolve tokens in this order: selected default mode, host CSS variable discovery through `tokenAliases` or matching token names, then explicit config `tokens`. A missing alias adds a warning and keeps the default value. Hosts can turn discovery off with `tokenDiscovery.enabled`.
**Date:** 2026-12-26
**Made by:** cloud-session (directive 0 execution)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The host design system is authoritative. The module default theme is a safe fallback. The order lets a host discover its CSS variables at runtime and still keep one explicit config override path.

**Alternatives Considered:**
- Make module tokens the source of truth. Rejected because it conflicts with the host design system authority.
- Give config tokens lower priority than discovery. Rejected because explicit config should be predictable.

**Implications:**
- Tailwind v3 uses the preset. Tailwind v4 uses the generated `@theme` CSS output.
- Component styles read CSS variables and do not hardcode raw values.
- Contrast tests guard WCAG AA for the default theme.

### Skips missing folders in the writing checker

**Decision:** `scripts/check-writing.mjs` returns when a target folder does not exist.
**Date:** 2026-12-26
**Made by:** cloud-session (directive 0 execution)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The owner copied workflow files to `.github/workflows/` and removed the `ci/` staging folder. Task 0.D requires the tier 3 gates to pass. The guard is a small QA fix with no behavior change for existing folders.

**Alternatives Considered:**
- Create a temporary `ci/` folder for QA. Rejected because the folder should not remain and lint would still fail for the owner.

**Implications:**
- `npm run lint` passes without the removed folder.
- New optional markdown folders can be removed without breaking the check.

### PDF extraction backend for the design-asset viewer

**Decision:** Use the single multi-format converter (`markitdown`) if the project is Python-heavy; use the PDF classify-then-extract library (`pdf-inspector`) if the project is Rust/WASM-friendly. Reaffirm at implementation time of the design-asset viewer.
**Date:** [YYYY-MM-DD]
**Made by:** bootstrap-project (seeds the v3 decision)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The viewer (§7 of the v3 spec) needs PDF text/structure extraction in one thin wrapper. `tools/registry.md` evaluates both candidates as "adopt (approach)." Picking one is a stack-fit decision (see `tools/integrations/markitdown.md` and `tools/integrations/pdf-inspector.md`), not a fixed default.

**Alternatives Considered:**
- A PDF-only Rust extractor as a hard dependency - rejected as over-coupling where the stack is not Rust/WASM.
- No extraction at all (render-only viewer) - rejected because agents must be able to read a PDF spec as Markdown.

**Implications:**
- The design-asset viewer's extraction utility is a thin wrapper around whichever backend the stack favors.
- Do not add both backends unless measurements justify it.

### update-ai-system.md triggers: conditional, not unconditional

**Decision:** `update-ai-system.md` fires only on the conditional triggers defined in each command's `Chains to` row (architecture-affecting work in `execute-feature.md`, an emptied sprint table in `dev-cycle.md`, always in `refactor-codebase.md`, major drift in `resume-session.md`, and always in `cloud-session.md`) - not after every task unconditionally.
**Date:** [YYYY-MM-DD]
**Made by:** v3 upgrade (opencode session)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The v3 spec (§10.3) explicitly flagged this as a judgment call. `update-ai-system.md` is the *heavier* sibling of `sync-context.md` by v2's own design; running the full deep sync after every trivial `[XS]`/`[S]` task would burn tokens on work that only `sync-context.md`'s lightweight check needs. The conditional set is the point where skipping the deep sync is actually risky.

**Alternatives Considered:**
- Unconditional invocation on the four named commands - rejected: predicts many trivial-task deep syncs per day, violating the token/context-economy goal (§12). It remains a one-line override per command if the operator prefers it.

**Implications:**
- Five commands now carry mandatory `Chains to` triggers that invoke `update-ai-system.md` automatically under their conditions - its own `Does NOT` contract is worded accordingly (invoked explicitly or via a command's mandated chain trigger, never on a schedule).
- `verification-rules.md` and `audit-drift.md` check chain order mechanically from `session-log.md`, so a skipped trigger is caught, not trusted.

### Money module uses integer minor units with half-up rounding

**Decision:** The payments money module keeps a fixed currency table with minor-unit scales. NGN is the default. `toMinorUnits` parses the decimal form of the major-unit number and rounds half up. `fromMinorUnits`, `assertMinorUnits`, and `createMoney` reject floats, negatives, and unsafe integers. Unknown and lower-case currency codes are rejected.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A1)
**Supersedes:** None
**Superseded by:** None

**Reason:**
Decimal string scaling avoids common binary float errors such as `1.005 * 100`. A fixed currency table lets the module reject unknown codes before a provider call. Half-up rounding gives one predictable result for major-unit inputs.

**Alternatives Considered:**
- Multiply the major-unit number by a power of ten and call `Math.round`. Rejected because binary float error can round `1.005` down to `100` minor units.
- Accept any 3-letter currency code. Rejected because the task requires rejection of unknown currencies and each currency needs a known minor-unit scale.

**Implications:**
- Provider adapters and ledger code should use these helpers for all money conversion.
- New currencies require an explicit entry in `CURRENCIES` with the correct minor-unit scale.
- Boolean and string inputs fail the runtime number checks even though TypeScript types block them.

### Provider adapters use injected HTTP, raw-body signatures, and typed errors

**Decision:** Payment provider adapters expose operations through the shared `ProviderAdapter` interface. Each adapter takes a branded server config and an optional injected `fetch` plus a 15 second timeout. HTTP helpers map non-2xx statuses to typed error codes with retry flags and do not copy provider response bodies into error messages. Webhook verification hashes the exact raw body, and webhook parsing verifies the signature before JSON parsing. Paystack uses HMAC SHA512 with `providers.paystack.webhookSecret` and falls back to `apiKey`. Monnify uses SHA512 of the secret key followed by the raw body. Monnify reads its secret key from `metadata.secretKey` then `webhookSecret`, and its contract code from `metadata.contractCode`. Monnify requires `testMode: true` and fails other modes with `test_mode_required`.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A2a and A2b)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The shared interface keeps provider behavior consistent across hosts. Injected HTTP lets unit and contract tests avoid global fetch and live calls. Raw-body checks prevent parse then verify mistakes. Monnify needs a secret key and contract code before task A9 adds a shared payments config section, so metadata is the only allowed server-config slot in the current schema.

**Alternatives Considered:**
- Read credentials from environment variables inside the adapter. Rejected by the server config secrets rule.
- Verify webhooks after `JSON.parse`. Rejected because re-serialized JSON can change bytes and break signatures.
- Allow Monnify live mode with the API key only. Rejected because the PRD requires test mode only until the owner confirms a live transaction.

**Implications:**
- Task A9 should move Monnify secret key and contract code fields into shared payments config and keep backward compatibility for `metadata` if needed.
- Tests must inject fake HTTP and never call provider networks.
- Paystack transfer stays Paystack only until a later scope adds Monnify transfers.
