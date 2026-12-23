# System Architecture

> **Metadata**
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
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
| ads | Multi-source ad insertion, house ads, tracking | `modules/ads/PRD.md`, `modules/ads/src/index.ts` | shared |
| data-kit | Data loading, cleaning, analysis, charting | `modules/data-kit/PRD.md`, `modules/data-kit/src/index.ts`, `modules/data-kit/core-py/` | shared |
| payments | Provider-neutral payments, double-entry ledger, wallets, webhook replay | `modules/payments/PRD.md`, `modules/payments/src/index.ts`, `modules/payments/src/webhook.ts` | shared |
| shared | Config, design tokens, event/ledger contracts, provider interface, storage interfaces, secret rules, contract harness | `modules/shared/README.md`, `modules/shared/src/` | none |

---

## Data Flow

### Standard Request Flow

Host application imports a module adapter, passes config and storage, invokes module functions, and renders UI components with shared design tokens.

### Provider and Storage Flow

Host project supplies server settings through the branded server config object. Modules never store secrets and never hold customer funds. Provider adapters use one interface. Storage adapters use repository interfaces. Hosts run the reference migrations. Webhooks pass through signature checks, replay protection, and reconciliation.

### CI and Release Flow

GitHub workflow templates are staged under `ci/ci.yml` and `ci/release.yml`. The owner copies them to `.github/workflows/` because agent runners do not commit that path. CI runs Node and Python jobs, contract tests, secret scan, workflow lint, and the writing check. Release runs Changesets in dry-run mode until the owner enables publish.

---

## Configuration Points

| Config Key | Purpose | Location | Default |
|-----------|---------|----------|---------|
| `currency` | Default ISO currency code | shared config | `NGN` |
| `locale` | Default locale | shared config | `en-NG` |
| `tokens` | Host token overrides | shared config | neutral token set |
| `pagination.defaultPageSize` | Default page size | shared config | 25 |
| `providers` | Server provider settings | server config only | empty |
| `features` | Feature switches | shared config | empty |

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
