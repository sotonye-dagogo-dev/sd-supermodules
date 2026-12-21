# Test Plan

> **Metadata**
> - last-updated-by: bootstrap-project.md
> - last-verified-against-code: 2026-12-21
> - staleness-policy: re-verify if new features are added

> **Overview:** Defines what needs to be tested and at what level across unit, integration, and contract tests.

---

## Unit Tests
- Core business logic functions in modules (`ads`, `data-kit`, `payments`, `shared`).
- Double-entry ledger calculation correctness.
- Configuration validation schema rules.

## Contract Tests
- Adapter compliance test suites verifying that every stack adapter satisfies the core module contract.

## Integration Tests
- Webhook signature validation and idempotency handling.
- Storage interface persistence mocking.
