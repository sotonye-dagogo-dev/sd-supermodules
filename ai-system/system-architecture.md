# System Architecture

> **Metadata**
> - last-updated-by: bootstrap-project.md
> - last-verified-against-code: 2026-12-21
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
   Shared Base (Config schema, tokens, double-entry ledger, event bus)
        ↓
   Host-supplied Storage & External Providers (Paystack, AdSense, DuckDB)
```

---

## Module Breakdown

| Module | Responsibility | Key Files | Dependencies |
|--------|---------------|-----------|--------------|
| ads | Multi-source ad insertion, house ads, tracking | `modules/ads/PRD.md` | shared, payments |
| data-kit | Data loading, cleaning, analysis, charting | `modules/data-kit/PRD.md` | shared |
| payments | Provider-neutral payments, double-entry ledger, wallets | `modules/payments/PRD.md` | shared |
| shared | Monorepo config, design tokens, event/ledger types | `modules/shared/README.md` | none |

---

## Data Flow

### Standard Request Flow
Host application imports module adapter, passes configuration and storage interface, invokes module functions, and renders UI components using shared design tokens.

### Authentication & Provider Flow
Host project supplies API keys and bearer tokens. Modules never store secrets or handle fund custody directly; provider adapters communicate with external payment gateways (e.g. Paystack) and ad networks.

---

## Configuration Points

| Config Key | Purpose | Location | Default |
|-----------|---------|----------|---------|
| `NODE_ENV` | Environment mode | `.env` | development |
| `ENABLE_DESIGN_VIEWER` | Mounts dev-only design viewer | `.env` | false |

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Monorepo Manager | Turbo | ^1.10.0 |
| Language | TypeScript | ^5.0.0 |
| Runtime | Node.js | ^18+ / 20+ |
| Testing | Jest / Vitest | - |
