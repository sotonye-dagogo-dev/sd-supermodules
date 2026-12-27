# System Architecture

> **Metadata**
> - last-updated-by: cloud-session (execute-feature B1 to B.D, sync-context, and update-ai-system)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: re-verify before trusting if any architecture-affecting commits have been made since last-verified-against-code

> **Overview:** How the system is structured - layers, modules, data flow, and configuration. Agents designing or changing structure must read this first.

---

## Architecture Diagram

```
Host Project (Next.js / Angular / Python / etc.)
        ↓
   Module Adapter (Stack-specific wrapper)
        ↓
   Module Core (Pure business logic, zero framework/UI dependencies)
        ↓
   Shared Base (Config schema, tokens, ledger contract, events, storage interfaces)
        ↓
   Host-supplied Storage & External Providers (Paystack, AdSense, DuckDB)
```

---

## Module Breakdown

| Module | Responsibility | Key Files | Dependencies |
|--------|---------------|-----------|--------------|
| ads | Multi-source ad slots, fill engine, house, AdSense, Ad Manager, and fake providers, consent gate, targeting, frequency caps, tracking, HTTP and Next.js adapters, CDN script, storage, native UI, and admin pages | `modules/ads/PRD.md`, `modules/ads/src/`, `modules/ads/migrations/`, `modules/ads/docs/` | shared, React for UI |
| data-kit | Data loading, cleaning, analysis, charting | `modules/data-kit/PRD.md`, `modules/data-kit/src/index.ts`, `modules/data-kit/core-py/` | shared |
| payments | Provider-neutral payments, Paystack and test-mode Monnify adapters, webhook pipeline, double-entry ledger, wallets, holds, escrow, fees, reconciliation, checkout, HTTP and Next.js adapters, and React UI | `modules/payments/PRD.md`, `modules/payments/src/`, `modules/payments/migrations/`, `modules/payments/docs/` | shared, React for UI |
| shared | Config, design tokens, event/ledger contracts, provider interface, storage interfaces, secret rules, contract harness | `modules/shared/README.md`, `modules/shared/src/`, `modules/shared/styles/tailwind-v4.css` | none |

---

## Data Flow

### Standard Request Flow

Host application imports a module adapter, passes config and storage, invokes module functions, and renders UI components with shared design tokens.

### Provider and Storage Flow

Host project supplies server settings through the branded server config object. Modules never store secrets and never hold customer funds. Provider adapters use one interface. The Paystack adapter supports initialize, verify, transfer, and raw-body webhook checks. The Monnify adapter supports initialize, verify, and raw-body webhook checks in test mode only. Storage adapters use repository interfaces. Hosts run the reference migrations. Webhooks pass through signature checks, replay protection, and reconciliation. The payments money module keeps all amounts as integer minor units. It rejects floats, negatives, and unknown currencies. NGN is the default currency.

The payments core also provides `LedgerService` and wallet operations, holds and escrow, configured fee and commission rules, the `BankTransferService` proof state machine, `reconcilePayments`, and `CheckoutService`. Framework-neutral handlers live in `modules/payments/src/http.ts` and the Next.js `Request` and `Response` adapter lives in `modules/payments/src/adapters/next.ts` with no Next.js package import. Checkout and wallet UI components live in `modules/payments/src/ui/` and read shared token CSS from `modules/payments/styles/payments.css`. Reference payments migrations live in `modules/payments/migrations/` for SQL and Prisma, with a Drizzle note in `modules/payments/docs/migrations.md`. No custody moves into the kit.

The ads core provides the slot contract from `modules/ads/schemas/ad-slot.schema.json`, the fill engine in `modules/ads/src/fill.ts`, house, AdSense, Ad Manager, and fake providers under `modules/ads/src/providers/`, the consent gate in `modules/ads/src/consent.ts`, targeting and frequency caps, viewability and click tracking in `modules/ads/src/tracking.ts`, and ad storage in `modules/ads/src/repositories.ts`. It never edits network ad code and checks consent before any third-party script loads. Framework-neutral handlers live in `modules/ads/src/http.ts`, the Next.js `Request` and `Response` adapter lives in `modules/ads/src/adapters/next.ts` with no Next.js package import, and the CDN script is in `modules/ads/src/cdn.ts`. Native renderers live in `modules/ads/src/ui/` and admin pages in `modules/ads/src/admin/ui/` with shared token CSS in `modules/ads/styles/ads.css`. Reference ads migrations live in `modules/ads/migrations/` for SQL and Prisma. The module owns no database and no advertiser flow. The self-serve flow is v2.

### CI and Release Flow

The owner copied the CI and release workflow templates from the old `ci/` folder into `.github/workflows/` and removed `ci/`. CI runs Node and Python jobs, contract tests, secret scan, workflow lint, and the writing check. Release runs Changesets in dry-run mode until the owner enables publish. `scripts/check-writing.mjs` skips folders that do not exist, so the removed `ci/` folder no longer blocks lint.

---

## Configuration Points

| Config Key | Purpose | Location | Default |
|-----------|---------|----------|---------|
| `currency` | Default ISO currency code | shared config | `NGN` |
| `locale` | Default locale | shared config | `en-NG` |
| `tokens` | Host token overrides | shared config | light theme values applied by mode |
| `tokenAliases` | Map module token names to host CSS variables | shared config | empty |
| `tokenDiscovery` | Read host CSS variables at runtime and fall back to defaults | shared config | `{ enabled: true }` |
| `pagination.defaultPageSize` | Default page size | shared config | 25 |
| `payments.defaultProvider` | Default payment provider | shared config | `paystack` |
| `payments.providerModes` | Test or live mode per provider | shared config | test mode for `paystack` and `monnify` |
| `payments.currencies` | Enabled payment currencies | shared config | `["NGN"]` |
| `payments.bankTransferFallbackEnabled` | Bank transfer proof fallback switch | shared config | true |
| `payments.feeRules` | Fixed or basis-point fee rules in integer units | shared config | empty |
| `payments.commissionBps` | Marketplace commission in basis points | shared config | 0 |
| `payments.wallet.allowOverdraft` | Allow wallet overdraft up to the configured limit | shared config | false |
| `payments.wallet.maxOverdraftMinor` | Maximum overdraft in integer minor units | shared config | 0 |
| `ads.sourceOrder` | Ad provider fill order | shared config | `["house"]` |
| `ads.fillTimeoutMs` | Per-source fill timeout | shared config | 2000 |
| `ads.label` | Native ad label | shared config | `Sponsored` |
| `ads.consent` | Consent cookie name and category | shared config | `cookieConsent`, `ads` |
| `ads.tracking` | Viewability and batching settings | shared config | 50 percent, 1000 ms |
| `ads.frequencyCaps` | Viewer and session caps | shared config | empty |
| `ads.fallback` | House fallback and ad-block fallback switch | shared config | enabled |
| `ads.networkPolicy` | Network policy settings | shared config | empty |
| `ads.slotMappings` | Map host slot ids to network unit ids | shared config | empty |
| `providers` | Server provider settings and secrets | server config only | empty |
| `features` | Feature switches | shared config | empty |

The shared tokens and config code lives in `modules/shared/src/tokens/tokens.ts`, `modules/shared/src/config/schema.ts`, and `modules/shared/src/config/loader.ts`. The token layer provides light and dark default themes, token resolution with aliases and runtime host discovery, a Tailwind v3 preset, and Tailwind v4 `@theme` CSS output. The default theme notes and contrast results live in `modules/shared/docs/default-theme.md`.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Monorepo Manager | Turbo | 2.11.17 |
| Language | TypeScript | 5.9.3 |
| Runtime | Node.js | 24.24.0, engines >=20 |
| Package Manager | npm | 11.21.3 |
| Python Core | Python | 3.14.4, requires >=3.11 |
| Testing | Vitest, pytest | 3.2.7, 9.2.0 |
| Lint and Format | ESLint, Prettier, Ruff | 9.39.5, 3.10.3, 0.17.8 |
| Release | Changesets | 2.31.1 |
