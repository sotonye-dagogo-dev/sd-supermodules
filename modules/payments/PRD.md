# Payment Processing Kit PRD
Status: reviewed
Version: 1.0.0
Last updated: 2026-12-21

## 1. Purpose
A provider-neutral payments layer with wallets and a double-entry ledger.

## 2. Users and host projects
Projects requiring payment collection and wallet balances. Pilot project: Crellab.

## 3. Goals and non-goals
Goals: Paystack integration, double-entry ledger, wallets, and webhook hardening.
Non-goals: Holding customer funds directly.

## 4. Capabilities
| capability | version | priority | notes |
| --- | --- | --- | --- |
| Double-entry ledger | v1 | High | Immutable audit trail |
| Paystack checkout | v1 | High | One-time charge & bank transfer |
| Wallets & balances | v1 | High | Top-up, spend, transfer |
| Webhook idempotency | v1 | High | Signature check & replay log |

## 5. Architecture
Core ledger logic in TypeScript with pluggable provider adapters.

## 6. Config
Config schema for provider keys, webhook secrets, and commission rules.

## 7. Theming and UI
Checkout and wallet UI components styled with design tokens.

## 8. Stack support
| stack | adapter | status | owner of tests |
| --- | --- | --- | --- |
| TypeScript / Node.js | node-adapter | building | sd-supermodules team |

## 9. Data and events
Emits payment success and ledger transaction events. Host stores ledger entries through storage interface.

## 10. Security and compliance
Store money as integers. Webhook signature verification and idempotency keys.

## 11. Quality bar
Unit and integration test coverage >= 90%. Strict ledger invariant checks.

## 12. Docs
Quick start guide, webhook configuration, and payment flow examples.

## 13. Milestones
Milestone 1: Ledger core and Paystack checkout. Milestone 2: Wallets and reconciliation.

## 14. Reference code
myharvesthub Paystack live implementation and Crellab config structure. Status: proven in production (myharvesthub).

## 15. Adoption plan
Crellab first. Then myharvesthub after parity tests pass.

## 16. Risks and open questions
Linked to analysis/open-questions.md.

## 17. Change log
2026-12-21 | Initial draft | Created from concept patch.
