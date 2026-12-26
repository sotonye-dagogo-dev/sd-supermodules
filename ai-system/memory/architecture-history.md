# Architecture History

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A2a and A2b)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: historical entries do not go stale - only the current architecture (in system-architecture.md) needs re-verification

> **Overview:** Chronological record of how the system architecture has evolved. Useful for understanding why things are structured the way they are, and for identifying patterns in how the codebase has grown.

---

## History

### 2026-12-26 - Directive 0 shared theme and token layer

**State:**
The shared package has light and dark default themes with color, spacing, radius, type, motion, and elevation tokens. Shared config adds `tokenAliases` and `tokenDiscovery`. Token resolution applies defaults, then host CSS discovery or aliases, then explicit config overrides. Tailwind v3 preset output stays. A Tailwind v4 `@theme` CSS file is generated from the same tokens. The writing check skips missing optional folders.

**Rationale:**
The host design system stays authoritative while modules need a safe fallback. Two Tailwind outputs avoid breaking v3 hosts. The config schema stays the source of truth for defaults and validation.

**Implications:**
- Hosts can adopt the default theme with overrides or runtime discovery.
- Contrast tests guard the default theme values.
- Package manifests still do not list `styles/` in `files`. The Tailwind v4 CSS file is a repo reference output until the owner approves a manifest change.

### 2026-12-26 - Payments money module

**State:**
The payments package has a pure money module at `modules/payments/src/money.ts`. It uses a fixed currency table with minor-unit scales and NGN as the default. It provides major and minor unit conversion, NGN kobo helpers, rounding, bounds checks, and frozen money records. Provider code is not part of this step.

**Rationale:**
All payment and ledger code must agree on one integer minor-unit representation. A fixed table makes unknown currencies fail early. Decimal string scaling avoids float errors in conversion.

**Implications:**
- Provider adapters and ledger services should call these helpers instead of local multiply or divide logic.
- Supported currency changes are code changes to the registry, not free-form config values.

### 2026-12-26 - Payment provider adapters

**State:**
The payments package has Paystack and Monnify adapters under `modules/payments/src/providers/`. Both implement the shared `ProviderAdapter` interface and use a small HTTP helper with a 15 second timeout, injected fetch, and typed errors. Paystack supports initialize, verify, transfer, raw-body webhook signature check, and charge, transfer, and dedicated account events. Monnify supports initialize, verify, raw-body webhook signature check, and `SUCCESSFUL_TRANSACTION` in test mode only. Tests use fake HTTP and run the shared provider contract.

**Rationale:**
Host repos need one provider shape and consistent failure handling. Test mode only for Monnify follows the PRD and avoids live transactions before owner confirmation.

**Implications:**
- Task A3 can build the webhook pipeline on these signature checks and parsers.
- Task A9 should replace the temporary Monnify metadata fields for secret key and contract code with shared payments config.
- Provider adapters call money helpers for all unit conversion and never log or return provider credentials.
