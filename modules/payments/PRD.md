# Payment Processing Kit PRD

Status: draft
Version: 0.1.0
Last updated: 2026-12-26

## 1. Purpose

The payments kit gives host projects one provider-neutral API for payments, wallets, and reconciliation. It uses a double-entry ledger and typed events. The provider holds the money. The kit keeps the ledger only.

## 2. Users and host projects

- Host projects that collect payments, run wallets, or manage marketplace commissions.
- Product teams that need one payment flow across provider adapters.
- First pilot: Crellab.
- Second adopter: myharvesthub, after the parity tests in section 15 pass.
- Later adopters: the Transact Store reboot and other hosts.

## 3. Goals and non-goals

Goals:

- Provide one provider interface for payment adapters.
- Ship a Paystack adapter and a bank transfer fallback in v1.
- Verify webhooks, reject replayed events, and keep a replay log.
- Keep all money as integers in minor units.
- Keep an append-only double-entry ledger. Debits equal credits. A balance equals the sum of entries.
- Support wallets, holds, escrow, fees, commissions, and multi-currency with NGN as the default.
- Run reconciliation against provider records.
- Ship checkout and wallet UI.
- Keep provider secrets in server config only.

Non-goals:

- The kit does not hold customer funds.
- The kit does not store card data.
- The kit does not own a database.
- The kit does not replace provider compliance duties.

### Custody rule

**The provider holds the money and the kit keeps the ledger.**

Do not add a design that moves custody into the kit. Flag any design that adds stored value, pooled customer balances, interest, or direct fund holding. A custody drift is a release blocker.

### Version plan

| Version | Scope                                                                                                                                                                                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | Paystack adapter, bank transfer fallback, webhook verification and replay protection, double-entry ledger, wallets, holds and escrow, multi-currency with NGN default, fee and commission rules, reconciliation, checkout UI, wallet UI, rate limits. |
| v2      | Moniepoint (Monnify) live via adapter id `monnify` after owner confirmation, subscriptions, split payments, payouts. Moniepoint (Monnify) stays `test mode only` until the owner confirms a live transaction.                                         |
| Later   | Flutterwave and Stripe adapters, advanced escrow, reporting through the data kit.                                                                                                                                                                     |

## 4. Capabilities

| capability                             | version | priority | notes                                                         |
| -------------------------------------- | ------- | -------- | ------------------------------------------------------------- |
| Paystack adapter                       | v1      | High     | Initialize, verify, and handle Paystack events.               |
| Bank transfer fallback                 | v1      | High     | Proof upload and owner review flow.                           |
| Webhook verification and replay log    | v1      | High     | Signature check and idempotent replay guard.                  |
| Double-entry ledger                    | v1      | High     | Append-only entries. Debits equal credits.                    |
| Wallets and balances                   | v1      | High     | User, merchant, and platform wallets derive from the ledger.  |
| Holds and escrow                       | v1      | High     | Hold then release or reverse for marketplace jobs.            |
| Multi-currency                         | v1      | High     | NGN is the default. Currency code is required on each entry.  |
| Fee and commission rules               | v1      | High     | Rules live in config and post ledger entries.                 |
| Reconciliation job                     | v1      | High     | Compare ledger entries with provider records.                 |
| Checkout UI                            | v1      | High     | Card, wallet, and bank transfer fallback states.              |
| Wallet UI                              | v1      | Medium   | Top-up, spend, transfer, and history views.                   |
| Rate limits                            | v1      | Medium   | Protect payment and webhook routes.                           |
| Provider contract tests                | v1      | High     | Every adapter passes the shared suite.                        |
| Webhook replay tests                   | v1      | High     | Sanitized fixture replays cover duplicate and ignored events. |
| Moniepoint (Monnify) test-mode adapter | v1      | Medium   | Adapter id `monnify`. Test mode only. No live use.            |
| Moniepoint (Monnify) live enablement   | v2      | Medium   | Only after the owner confirms a live transaction.             |
| Subscriptions                          | v2      | Medium   | Recurring charges through a provider adapter.                 |
| Split payments                         | v2      | Medium   | Marketplace commission and seller share.                      |
| Payouts                                | v2      | Medium   | Provider-backed payouts with audit records.                   |
| Flutterwave adapter                    | Later   | Low      | Behind the same provider interface.                           |
| Stripe adapter                         | Later   | Low      | Behind the same provider interface.                           |
| Advanced escrow                        | Later   | Medium   | More hold rules and dispute states.                           |
| Reporting through data kit             | Later   | Low      | Read-only ledger and payment reports.                         |

## 5. Architecture

- Core logic is in TypeScript under `modules/payments`.
- Provider adapters use the shared provider interface in `modules/shared/src/providers/provider.ts`. Status: `verified-in-code`.
- Ledger types and invariants live in `modules/shared/src/ledger/ledger.ts`. Status: `verified-in-code`.
- Storage interfaces live in `modules/shared/src/storage/interfaces.ts`. Status: `verified-in-code`.
- Event types live in `modules/shared/src/events/events.ts`. Status: `verified-in-code`.
- Server config and secret access live in `modules/shared/src/secrets/server-config.ts`. Status: `verified-in-code`.
- The payments package entry point in `modules/payments/src/index.ts` states the custody rule, builds versioned payment events, and exports the money, provider, webhook, ledger, escrow, bank transfer, reconciliation, checkout, HTTP, and Next.js modules. Status: `verified-in-code`.
- The money module in `modules/payments/src/money.ts` keeps integer minor units, supports multi-currency with NGN as the default, and rejects floats, negatives, and unknown currencies. Status: `verified-in-code`.
- The Paystack adapter in `modules/payments/src/providers/paystack.ts` supports `initialize`, `verify`, `transfer`, raw-body webhook signature check, and webhook parsing for charge, transfer, and dedicated account events. Status: `verified-in-code`.
- The Monnify adapter in `modules/payments/src/providers/monnify.ts` uses adapter id `monnify` and supports `initialize`, `verify`, raw-body webhook signature check, and `SUCCESSFUL_TRANSACTION` parsing. It stays `test mode only` and `unverified`. Status: `verified-in-code` for the adapter code; `unverified-live` for behavior against a real Monnify webhook.
- Both adapters pass the shared provider contract with fake HTTP tests and keep a 15 second request timeout. Status: `verified-in-code`.
- Webhook parsing and replay helpers live in `modules/payments/src/webhook.ts`. Status: `verified-in-code`.
- Sanitized webhook fixtures and replay tests live in `modules/payments/tests/fixtures/` and `modules/payments/tests/webhook-replay.test.ts`. Status: `verified-in-code`.
- Reference SQL and Prisma migrations for the ledger, ads, and events live in `modules/shared/migrations/`. Status: `verified-in-code`.
- The module owns no database. The host runs migrations. Reference payments migrations now exist for payment, wallet, hold, replay-log, proof, and withdrawal tables. Hosts must apply them before v1 release.
- The checkout UI and wallet UI wrap the core. They use tokens and contain no provider logic. Status: `verified-in-code`.
- Storage repositories and the in-memory adapter live in `modules/payments/src/repositories.ts`. Status: `verified-in-code`.
- The ledger and wallet service lives in `modules/payments/src/ledger-service.ts`. Escrow, holds, and fee rules live in `modules/payments/src/escrow.ts` and `modules/payments/src/fees.ts`. Status: `verified-in-code`.
- The webhook pipeline lives in `modules/payments/src/webhook-pipeline.ts`. Status: `verified-in-code`.
- The bank transfer proof state machine lives in `modules/payments/src/bank-transfer.ts`. Status: `verified-in-code`.
- Reconciliation lives in `modules/payments/src/reconciliation.ts`. Status: `verified-in-code`.
- Checkout lives in `modules/payments/src/checkout.ts`. The shared payments config section lives in `modules/shared/src/config/schema.ts`. Status: `verified-in-code`.
- Framework-neutral HTTP handlers live in `modules/payments/src/http.ts`. The Next.js adapter lives in `modules/payments/src/adapters/next.ts`. No Angular adapter is in this slice. Status: `verified-in-code`.
- Reference SQL and Prisma migrations for payments, wallets, holds, processed webhook events, transfer proofs, and withdrawal requests live in `modules/payments/migrations/`. Status: `verified-in-code`.
- H2 hardening adds durable `idempotency_keys`, a `wallet_balances` projection, append-only ledger triggers, deferred balanced-transaction triggers, and unique `(provider, event_id)` on processed webhook events. Ledger posting, idempotency write, and balance update share one storage transaction. The memory and Postgres adapters pass one shared storage contract. Status: `verified-in-code`.
- Balance check choice: the Postgres adapter uses a row lock with `SELECT ... FOR UPDATE` on the wallet balance row. It does not use a serializable transaction. Reason: the lock is scoped to one wallet row, ordinary transactions stay at read committed, lock order is explicit, and contention stays local. Reconciliation uses a repeatable-read transaction for one consistent snapshot. Status: `verified-in-code`.
- Default wallet policy uses `CHECK (balance_minor >= 0)` on `wallet_balances`. Hosts whose wallet policy allows configured overdraft use the documented variant that replaces the check and keeps the app-level overdraft policy. Status: `verified-in-code` in `modules/shared/docs/migrations.md` and `docs/security-notes.md`.
- The Postgres reference adapter lives in `modules/payments/src/adapters/postgres/`. It uses `pg`, parameterized queries only, and reads the connection string from server-only host config. Public config strips the database section. Status: `verified-in-code`.
- Checkout and wallet components live in `modules/payments/src/ui/` with styles in `modules/payments/styles/payments.css` and the spec in `modules/payments/docs/ui-spec.md`. Status: `verified-in-code`.
- The parity test list and host disagreement log live in `modules/payments/docs/parity.md`. Status: `verified-in-code`.

Reference design inputs:

- Use the myharvesthub flow and webhook behavior as the live behavior baseline. Owner-confirmed for live use.
- Use the Crellab config structure as an input for config shape. It is test mode only.

## 6. Config

- Shared config schema and loader are in `modules/shared/src/config/schema.ts` and `modules/shared/src/config/loader.ts`. Status: `verified-in-code`.
- Default currency is NGN.
- Default state disables no-name network calls until the host supplies server provider settings.
- Provider settings enter through one server config object only.
- Client code gets public values through `publicConfig`.
- Host config sets currency, fee rules, commission rules, and provider order.
- Example:

```ts
import { createServerConfig } from "@sd-supermodules/shared";

const serverConfig = createServerConfig({
  currency: "NGN",
  providers: {
    paystack: { testMode: true },
  },
});
```

- Fee and commission rules use integer basis points or fixed minor units. Never use floating point money.
- A provider with no complete server settings is unavailable. The host decides whether to show the bank transfer fallback.

## 7. Theming and UI

- Checkout and wallet UI use CSS variables from `@sd-supermodules/shared`.
- Hosts override token values through config. Class names do not change.
- Components include a checkout summary, payment method selector, bank transfer proof form, wallet balance card, and transaction list.
- UI states cover loading, empty, pending, success, failure, and retry.
- Bank transfer proof state shows pending, verified, or rejected in clear words.
- Card data fields are provider-hosted or provider-supplied. The kit does not store card data.
- Accessibility: form labels, focus order, error text tied to fields, and color contrast.

## 8. Stack support

| stack                | adapter      | status             | owner of tests       |
| -------------------- | ------------ | ------------------ | -------------------- |
| TypeScript / Node.js | node-adapter | implemented for v1 | sd-supermodules team |
| Next.js UI           | nextjs-ui    | implemented for v1 | sd-supermodules team |
| Angular UI           | angular-ui   | planned for later  | sd-supermodules team |
| HTTP API             | http-api     | implemented for v1 | sd-supermodules team |

## 9. Data and events

Events emitted:

- `payment.succeeded` with payment id, provider, reference, amount, currency, and optional customer id.
- `payment.failed` with payment id, provider, reference, amount, currency, and optional reason.
- `ledger.entry.posted` with transaction id, entry id, account id, direction, amount, and currency.
- Event names and payload rules are in the shared event contract. Status: `verified-in-code`.

Events consumed:

- None in v1.
- v2 subscriptions may consume host billing events.

Data the host must store:

- Ledger accounts, transactions, and entries.
- Payments and provider references.
- Wallets, holds, and escrow states.
- Webhook replay log and receipt times.
- Bank transfer proof records and review history.
- Reconciliation results.

Storage uses the shared repository interfaces. The host runs the migrations.

## 10. Security and compliance

Threats and rules:

- Verify every webhook signature before parsing or acting. Status: implemented in provider adapters and the webhook pipeline; verified in tests.
- Reject replayed events with an idempotency key. Status: `createWebhookReplayGuard` in `modules/payments/src/webhook.ts`. Status: `verified-in-code`.
- Store money as integer minor units. Status: `verified-in-code` in the shared ledger.
- Keep the ledger append-only. There are no update or delete methods. Status: `verified-in-code`.
- Keep a replay log and audit trail.
- Apply rate limits to payment and webhook routes.
- Never write secrets, key names, key values, or live weakness details in this repo or in client code.
- Use the server config object for provider settings. Status: `verified-in-code`.
- Run the client secret scan before commit. Status: `verified-in-code` in `scripts/check-client-secrets.mjs`.
- Do not store card data in the kit.
- Use provider-hosted payment pages or tokenization. Keep the kit out of card data scope.
- Reconciliation compares provider records with ledger entries and flags differences.
- Webhook test fixtures contain sanitized shapes only. No live authorization data or secrets.
- **Custody check:** any design that holds customer funds, pools balances, or offers stored value is out of scope. Flag it in review.
- Legal points to check: provider terms, NDPR and GDPR, KYC and AML duties, consumer refund rules, and tax reporting.

## 11. Quality bar

- Unit and integration coverage of 90 percent or more for ledger, wallet, webhook, and provider code.
- Strict ledger invariant tests: debits equal credits, integer minor units, append-only entries, balance equals sum of entries.
- Provider contract tests for every adapter.
- Webhook replay tests from sanitized real payload shapes. Status: `verified-in-code` in `modules/payments/tests/webhook-replay.test.ts`.
- Replay tests prove duplicate events do not post twice and unknown events are ignored safely.
- Reconciliation tests cover matching totals, missing entries, and amount mismatch.
- Checkout and wallet UI tests cover loading, empty, error, success, and retry states.
- Accessibility checks for forms, labels, focus, and contrast.
- Performance target: webhook handling returns within 5 seconds without blocking on long reconciliation work.

## 12. Docs

- `modules/payments/README.md`: package overview, custody rule, and provider status.
- `docs/adoption.md`: host install, config, and migration steps.
- Quick start guide for Paystack checkout.
- Webhook configuration and replay guide.
- Payment flow examples for card, wallet, bank transfer fallback, hold, and release.
- Ledger and reporting reference.
- Checkout and wallet UI guide at `modules/payments/docs/ui-spec.md`.
- Storage and migration notes at `modules/payments/docs/migrations.md`.
- Parity test list and host disagreement log at `modules/payments/docs/parity.md`.
- Playground UI acceptance test at `docs/playground.md` and `apps/playground-react`.
- PRD at `modules/payments/PRD.md`.

## 13. Milestones

| Milestone | scope                                                                                         | exit check                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| M1        | Ledger, wallet, hold, fee, and commission core                                                | Ledger invariant tests pass. Storage contract tests pass.                                                        |
| M2        | Paystack adapter, bank transfer fallback, webhook verify and replay                           | Provider contract tests pass. Webhook replay tests pass.                                                         |
| M3        | Reconciliation, checkout UI, wallet UI, rate limits                                           | Reconciliation tests pass. UI state tests and accessibility checks pass.                                         |
| M4        | v2 Moniepoint (Monnify) live via adapter id `monnify`, subscriptions, split payments, payouts | Moniepoint (Monnify) live test passes only after owner confirmation. Subscription, split, and payout tests pass. |

## 14. Reference code

### myharvesthub

Owner-confirmed facts: myharvesthub uses Paystack in live mode with a bank transfer fallback. It works in real use. Status: `owner-confirmed`.

Code evidence:

- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `lib/config/payments.ts` `getPaymentProcessingRuntimeConfig` line 25 and `bankTransferFallbackEnabled` line 52. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `lib/services/payments.ts` `isGatewayReady` line 98, `initializePayment` line 338, and `verifyPayment` line 374. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/payments/webhook/route.ts` `POST` line 363. It checks the signature at line 385, uses the replay guard at line 414, and calls reconciliation at lines 462 and 470. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/orders/[id]/proof-of-payment/route.ts` `POST` line 10 creates a proof with status `PENDING` at line 53. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/orders/[id]/proof-of-payment/acknowledge/route.ts` `POST` line 10 sets `PAYMENT_VERIFIED` at line 59. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/checkout/page.tsx` defines `PaymentMethod` line 45 with `BANK_TRANSFER_PROOF` and reads `bankTransferFallbackEnabled` line 291. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `lib/services/orderLifecycle.ts` `releaseOrderSettlement` line 237. Status: `verified-in-code`.

### Crellab

Owner-confirmed facts: Crellab has Paystack and Moniepoint (Monnify) connected in test mode. Adapter id is `monnify`. Status: `owner-confirmed`. Both stay `test mode only`. Status: `owner-confirmed`.

Code evidence:

- Repo `sotonye-dagogo-dev/crelab`: `config/platform.config.ts` `DEFAULT_CONFIG` line 3 has provider selection and test mode flags at lines 50 to 54. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/crelab`: `lib/payments/paystack.ts` `paystackAdapter` line 52. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/crelab`: `lib/payments/monnify.ts` `monnifyAdapter` line 421, `nairaToKobo` line 92, and `koboToNaira` line 99. Adapter id `monnify`. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/crelab`: `services/WalletService.ts` `WalletService` line 94 and `services/EscrowService.ts` `EscrowService` line 245. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/crelab`: `app/api/webhooks/paystack/route.ts` `POST` line 13 handles `charge.success`, transfer events, and dedicated account events. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/crelab`: `app/api/webhooks/monnify/route.ts` `POST` line 26 handles `SUCCESSFUL_TRANSACTION` at line 63. Status: `verified-in-code`.
- Provider name note: docs use adapter id `monnify` and label `Moniepoint (Monnify)`. The owner naming check with the provider dashboard stays open in `analysis/open-questions.md` item 3.
- Moniepoint (Monnify) stays `test mode only` and `unverified` until the owner confirms a real test webhook and a live transaction. Status: `owner-confirmed` for test mode; `unverified` for webhook signature evidence.
- Webhook signature disagreement: the Monnify webhook documentation specifies HMAC-SHA512 of the raw body with the client secret key as the HMAC key. The Crellab handler at `lib/payments/monnify.ts` uses SHA-512(secret + raw body) in `verifyMonnifySignature`, and `app/api/webhooks/monnify/route.ts` accepts an unsigned request when only the sandbox secret is configured. The kit follows the provider documentation. Crellab host code is not edited.

### Transact Store

Analysis is skipped. The reboot is planned and greenfield. No old repository analysis is needed. Status: `owner-confirmed` for the reboot plan.

## 15. Adoption plan

### Crellab first

1. Add one server config object for provider settings.
2. Run provider contract tests in test mode.
3. Map wallet and escrow flows to the shared ledger and storage interfaces.
4. Run webhook replay tests with sanitized samples.
5. Keep both providers in test mode until the owner confirms a live transaction.
6. Confirm the `Moniepoint (Monnify)` label in the provider dashboard before live use.

### myharvesthub second

Keep the current live flow until every parity test passes. The owner must sign off before cutover.

Parity test list:

1. Paystack initialize sends amount in minor units and returns a reference.
2. Payment verify success updates payment and order state once.
3. Webhook signature check accepts valid and rejects invalid signatures.
4. Replaying the same webhook reference drops the duplicate and posts no second ledger entry.
5. Repeated order state updates do not duplicate status history.
6. The webhook handles `charge.success` and ignores other event types as before.
7. Runtime config marks the gateway not ready when settings are missing.
8. The bank transfer fallback flag controls checkout method visibility.
9. Proof upload is accepted only for bank transfer orders and starts as `PENDING`.
10. Proof acknowledge verified sets payment verified once and appends history once.
11. Proof acknowledge rejected records rejection and blocks repeat review.
12. Rejecting a proof does not set payment verified.
13. Checkout method selection matches current card, wallet, and fallback behavior.
14. Ledger debits equal credits for each payment flow.
15. Wallet balance equals the sum of ledger entries.
16. Payout hold and commission references match `releaseOrderSettlement` behavior.
17. Reconciliation reports match and mismatch cases in minor units.
18. Error paths cover missing reference, bad payload, duplicate proof action, and provider failure.
19. Checkout and wallet UI states match current success, pending, failure, and retry views.
20. Sanitized fixtures match the live payload shapes in the host before cutover.

### Later hosts

1. The Transact Store reboot after its stack review. It is a greenfield consumer of all modules.
2. Other hosts after provider contract tests and security review.

## 16. Risks and open questions

- The playground is the UI acceptance test for the payments components and the browser-safe entry. It uses fake providers and in-memory storage only. A failed playground check blocks UI changes.
- The `./browser` entry exports money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and the memory adapter. It leaves out signature checks, the webhook pipeline, provider signature modules, and the Postgres adapter.
- Browser-facing services use `sha256Hex` and `randomUUID` from `browser-runtime.ts`. Keep `node:crypto` in signature, provider, webhook, and contract code. Keep `pg` in the Postgres adapter only.

- Custody drift is a release blocker. Flag any design that holds funds or pools balances.
- Moniepoint (Monnify) live access needs owner confirmation. Adapter id is `monnify`. Monnify stays `test mode only` and `unverified`. See `analysis/open-questions.md` open item 1 and resolved item 9.
- The owner naming check for `Moniepoint (Monnify)` with the provider dashboard is open. See `analysis/open-questions.md` open item 1.
- Real sanitized webhook payload shapes need owner confirmation. Documented examples are `unverified-live`. See `analysis/open-questions.md` open item 2 and resolved item 11.
- The myharvesthub repo is `sotonye-dagogo-dev/harvesthub-reboot` and the website is `myharvesthub.com`. Status: `owner-confirmed`. See resolved item 10.
- The module default theme is a fallback. Hosts keep their own design system. See `modules/shared/docs/default-theme.md` and resolved item 4.
- Package scope and name are owner-confirmed: keep `@sd-supermodules` and `sd-data-kit`, dry-run publish only. See resolved item 8.
- Copyright holder is owner-confirmed as `Sotonye Dagogo`, year 2026. See resolved item 7.
- Provider terms, KYC and AML rules, and data protection duties need legal review.
- Reconciliation must use provider records. A ledger-only check can hide provider differences.
- A live cutover without parity tests can break real orders. Keep the old flow until all parity tests pass.

## 17. Change log

| Date       | Change                                    | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21 | Initial draft                             | Created from concept patch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-23 | Draft 0.1.0 rewrite                       | Added version plan, multi-currency, holds and escrow, fee rules, custody rule, sanitized webhook replay tests, evidence labels, and myharvesthub parity list.                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-26 | Directive 0.5, 0.7, 0.8 docs update       | Renamed provider docs to adapter id `monnify` with label `Moniepoint (Monnify)`. Kept `test mode only`. Marked Transact Store reboot as greenfield. Updated open question references.                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-26 | Task A1 money module                      | Added integer minor-unit money helpers with NGN kobo conversion, multi-currency scales, rounding, bounds checks, and rejection of floats, negatives, and unknown currencies.                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-26 | Tasks A2a and A2b provider adapters       | Added Paystack and Monnify adapters on the shared provider interface with fake HTTP tests, contract checks, raw-body signature checks, safe error mapping, timeouts, and test mode lock for Monnify.                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-26 | Tasks A3 to A.D payments v1 core          | Added webhook pipeline and replay log, ledger and wallet service, holds, escrow, fee rules, overdraft control, ledger invariant suite, bank transfer proof state machine, reconciliation, checkout service, storage repositories, reference SQL and Prisma migrations, shared payments config section, HTTP handlers, Next.js adapter, UI spec and React components, and parity list.                                                                                                                                                                                        |
| 2026-12-26 | myharvesthub and Crellab disagreement log | myharvesthub runs Paystack live with bank transfer fallback. Crellab runs Paystack and Monnify in test mode. They also differ on provider set, Prisma vs Drizzle storage, host proof route vs wallet and escrow services, settlement path, config shape, and Tailwind v3 vs v4. The shared defaults are recorded in `modules/payments/docs/parity.md`.                                                                                                                                                                                                                       |
| 2026-12-26 | Task A.D QA and docs                      | Ran tier 3 QA: 139 TypeScript tests, 4 Python tests, 3 contract tests, build, typecheck, lint, format, workflow lint, secret scans, and release dry run passed. UI static gate passed with a live browser pass still open. Added React 19, React DOM 19, and their types to the payments workspace for the UI build and render tests. Updated status, README, UI, migration, and parity docs.                                                                                                                                                                                |
| 2026-12-30 | H1 webhook signature hardening            | Read the Monnify webhook documentation and the Crellab handler. Monnify uses HMAC-SHA512 of the raw body with the client secret key. Crellab uses SHA-512(secret + raw body); the disagreement is recorded above. Fixed the Monnify verifier and added openssl known-answer tests for Monnify and Paystack. Marked Monnify `test mode only` and `unverified`, marked documented examples `unverified-live`, and added the real test webhook question.                                                                                                                        |
| 2026-12-30 | H2 real persistence                       | Added `idempotency_keys`, `wallet_balances` with a non-negative check by default, append-only ledger triggers, deferred balanced-transaction triggers, and unique webhook `(provider, event_id)`. Added `withTransaction` to shared and payments storage, persisted idempotency and balance projection in ledger and escrow, memory contract updates, and a Postgres reference adapter with server-only database config. Recorded the `SELECT ... FOR UPDATE` row lock choice and reason above. Added 12 Postgres integration tests and staged `ci/ci.yml` with Postgres 16. |
| 2026-12-30 | H3 React peer dependency                  | Moved React and React DOM to optional peer dependencies with range `>=18 <20`. Kept React 19 and its types in devDependencies for tests. Added a smoke test that renders a component and checks that the built output imports React without bundling it. Updated README tested versions. This answers the owner review note about React 19.                                                                                                                                                                                                                                  |
| 2026-12-30 | H5 dependency audit and H7 docs           | Upgraded `vitest` and `@vitest/coverage-v8` to 5.1.2. Added `audit:ci` and staged the audit step. Recorded the remaining moderate dev-only transitive finding and H2 design choices in `docs/security-notes.md`. Applied the owner-confirmed LICENSE holder, package names, Monnify unverified status, harvesthub-reboot and myharvesthub.com names, and open question updates.                                                                                                                                                                                              |
| 2027-01-02 | Playground directive P2a and P7           | Added the browser-safe `./browser` entry with money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and memory storage exports. Added `browser-runtime.ts` with pure TypeScript SHA-256 and UUID fallback. Updated `ledger-service.ts`, `escrow.ts`, `checkout.ts`, `bank-transfer.ts`, and `reconciliation.ts` to use it. Kept `node:crypto` in signature, provider, webhook, and contract code and `pg` in the Postgres adapter. Added known-answer SHA-256 tests and browser bundle checks. Added the static playground as the UI acceptance test.  |
