# Test Plan

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A1)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: re-verify if new features are added

> **Overview:** Defines what needs to be tested and at what level across unit, integration, and contract tests.

---

## Unit Tests
- Core business logic functions in modules (`ads`, `data-kit`, `payments`, `shared`).
- Payments money conversion, rounding, bounds, and currency validation.
- Double-entry ledger calculation correctness.
- Configuration validation schema rules.

## Contract Tests
- Adapter compliance test suites verifying that every stack adapter satisfies the core module contract.

## Integration Tests
- Webhook signature validation and idempotency handling.
- Storage interface persistence mocking.
