# Test Plan

> **Metadata**
> - last-updated-by: cloud-session (execute-feature B1 to B.D)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: re-verify if new features are added

> **Overview:** Defines what needs to be tested and at what level across unit, integration, and contract tests.

---

## Unit Tests
- Core business logic functions in modules (`ads`, `data-kit`, `payments`, `shared`).
- Payments money conversion, rounding, bounds, and currency validation.
- Payment provider request shapes, error mapping, timeouts, signature checks, and test mode lock with fake HTTP.
- Double-entry ledger calculation correctness, ledger and wallet idempotency, holds, escrow, fee rules, overdraft policy, and ledger invariants.
- Webhook pipeline signature checks, replay log, retry backoff, and failed and duplicate events.
- Bank transfer proof state machine transitions, reconciliation mismatch reports, checkout flow, HTTP handler parsing, and Next.js adapter responses.
- Payments configuration schema defaults and validation, plus server-only provider settings.
- Payments UI components render states, retry controls, labels, proof statuses, integer money format, token use, focus, reduced motion, and responsive rules.
- Ads slot contract validation, fill order, per-source timeouts, failure fallback, and all-skipped results.
- Ads house, AdSense, Ad Manager, and fake providers with fake HTTP and no live network call.
- Ads consent gate blocking third-party script loads, Along cookie adapter, category adapter, targeting, frequency caps, and ad-block house fallback.
- Ads viewability and click tracking with dedupe keys, page view ids, batching, and retries.
- Ads HTTP handlers, Next.js adapter, CDN script, storage repositories, admin guard and audit, and reference migrations.
- Ads UI render states, configurable `Sponsored` label, reserved space, token use, focus-visible, reduced motion, and responsive rules.
- Configuration validation schema rules.

## Contract Tests
- Adapter compliance test suites verifying that every stack adapter satisfies the core module contract.
- Payments provider contract checks for Paystack and Monnify operations.
- Ads provider contract checks for house, AdSense, Ad Manager, and fake providers.

## Integration Tests
- Webhook signature validation and idempotency handling.
- Checkout confirmation from webhook and verify calls with one ledger post per payment.
- Reconciliation of ledger and provider references in integer minor units without mutating the ledger.
- Storage repository behavior and reference SQL and Prisma migrations.
- Storage interface persistence mocking.
