# @sd-supermodules/payments

Provider-neutral payments, webhooks, wallets, and double-entry ledger.

## Status

Payments v1 is implemented for this slice. It includes integer minor-unit money, Paystack and test-mode Monnify adapters, webhook pipeline and replay log, ledger and wallet service, holds and escrow, fee rules, bank transfer proof state machine, reconciliation, checkout service, storage repositories, reference migrations, shared config, HTTP handlers, Next.js adapter, and checkout and wallet UI. No Angular adapter is included.

## Custody rule

The provider holds the money. The kit keeps the ledger. Do not add a design that moves custody into the kit.

## Money

All money uses integer minor units. NGN is the default currency.

- `toMinorUnits(amount, currency)` and `fromMinorUnits(amount, currency)` convert between major and minor units.
- `nairaToKobo(naira)` and `koboToNaira(kobo)` are NGN helpers.
- The module rejects floats in minor units, negatives, unsafe integers, and unknown currency codes.
- NGN, USD, EUR, GBP, GHS, KES, ZAR, XOF, CAD, AUD, JPY, CNY, INR, KWD, and BHD have defined minor-unit scales.

## Provider adapters

Both adapters use the shared provider interface. They return `ProviderResponse` objects with typed error codes and retry flags. Each HTTP call has a 15 second timeout and accepts an injected `fetch` for tests. Tests use fake HTTP only and never call a live provider.

### Paystack

`createPaystackAdapter({ config, fetch?, timeoutMs? })` creates an adapter with id `paystack` and kind `payment`.

Supported operations: `initialize`, `verify`, `transfer`, `verify-webhook`, and `parse-webhook`.

- `initialize` sends `amountMinor` as an integer in minor units. It requires `email` and `reference`. `currency` defaults to `NGN`.
- `verify` reads a reference and maps `success`, `failed`, and `reversed` to local statuses.
- `transfer` sends `amountMinor`, `recipient`, and `reference`. `source` defaults to `balance`.
- `verify-webhook` checks `x-paystack-signature` over the raw body with HMAC SHA512. `parse-webhook` checks the signature before JSON parsing.
- `parse-webhook` handles `charge.success`, `charge.failed`, `transfer.*`, and `dedicatedaccount.assign.success`.

Config uses server config `providers.paystack`: `apiKey` is required. `webhookSecret` is optional and falls back to `apiKey` because Paystack signs webhooks with its secret key. `baseUrl` is optional and defaults to `https://api.paystack.co`.

### Moniepoint (Monnify)

`createMonnifyAdapter({ config, fetch?, timeoutMs?, now? })` creates an adapter with id `monnify` and kind `payment`. The display label is `Moniepoint (Monnify)`.

Supported operations: `initialize`, `verify`, `verify-webhook`, and `parse-webhook`. Transfers are not supported in this adapter.

- `initialize` sends the amount in major units through `fromMinorUnits` and stores `metaData` values as strings.
- `verify` reads a reference through `/api/v2/transactions/{reference}` and converts the major-unit amount back with `toMinorUnits`.
- The access token from `/api/v1/auth/login` is cached until 30 seconds before expiry.
- `verify-webhook` checks `monnify-signature` over the raw body with HMAC-SHA512 using the client secret key. This follows the Monnify webhook documentation. `parse-webhook` checks the signature before JSON parsing and handles `SUCCESSFUL_TRANSACTION`.

Config uses server config `providers.monnify`: `apiKey` is required. The client secret key is read from `metadata.secretKey` and then `webhookSecret`. The contract code is read from `metadata.contractCode`. `testMode` must be `true`. `baseUrl` defaults to `https://sandbox.monnify.com`.

The adapter stays `test mode only` and `unverified` until the owner confirms a real test webhook and a live transaction. When `testMode` is not `true`, `isAvailable()` returns false and operations fail with `test_mode_required`. Provider examples in tests are documented examples only and stay `unverified-live`.

### Provider errors

Failures use these error codes: `invalid_request`, `provider_unavailable`, `authentication_failed`, `rate_limited`, `provider_rejected`, `invalid_response`, `invalid_signature`, `network_error`, `request_timeout`, `test_mode_required`, and `unsupported_capability`. Network errors, timeouts, rate limits, and provider 5xx responses set `retryable: true`.

## Webhook pipeline

`createWebhookPipeline({ provider, secret, storage?, routes?, handler?, now?, maxAttempts?, baseDelayMs?, maxDelayMs? })` reads the raw body, verifies the provider signature, parses the event, records the replay key, rejects duplicates, dispatches routes or a handler, stores the result, and maps retry backoff. Statuses are `processed`, `duplicate`, `ignored`, `invalid-signature`, `invalid-payload`, `retry`, and `failed`.

## Ledger, wallet, and escrow

- `LedgerService` uses the shared `Ledger` and posts balanced append-only entries. Chart accounts are user wallet, merchant wallet, platform revenue, provider clearing, and escrow holding.
- Idempotency keys cover top-up, receive payment, spend, transfer, withdrawal request, settlement, and escrow operations.
- Wallet balance checks deny overdraft by default. `payments.wallet.allowOverdraft` and `maxOverdraftMinor` allow a configured limit.
- `EscrowService` supports active, partially released, released, partially captured, and captured holds. Capture applies configured fees and commission.
- `calculateConfiguredFees` uses `payments.feeRules` and `payments.commissionBps` in integer minor units or basis points.

## Bank transfer and reconciliation

- `BankTransferService` supports `PENDING`, `ACKNOWLEDGED`, `VERIFIED`, and `REJECTED` proof states with history entries and strict transitions. It accepts proofs only for `bank_transfer` payment methods.
- `reconcilePayments` compares ledger and provider records in integer minor units. It returns a mismatch report and a `reconciliation.mismatch` event. A mismatch never edits the ledger.

## Checkout, config, and HTTP

- `createCheckoutService({ config, adapters, storage?, ledger?, events?, now? })` creates a payment, picks the provider from config, returns a redirect or bank transfer action, confirms from a webhook or verify call, posts ledger entries once, and emits `payment.succeeded` or `payment.failed`.
- Shared config has a public `payments` section: `defaultProvider`, `providerModes`, `currencies`, `bankTransferFallbackEnabled`, `feeRules`, `commissionBps`, and `wallet`. Provider secrets stay in server config `providers`.
- `createPaymentsHttpHandlers` exposes framework-neutral checkout, payment read, verify, wallet balance, and webhook handlers.
- `createNextPaymentsHandler` adapts the handlers to Next.js App Router `Request` and `Response`. No Next.js package import is required.

## Storage and migrations

`modules/payments/src/repositories.ts` defines the storage interfaces and `createMemoryPaymentsStorage()` for payments, wallets, holds, processed webhook events, transfer proofs, and withdrawal requests. The module owns no database. Reference SQL and Prisma migrations live in `modules/payments/migrations/`, with a Drizzle note in `modules/payments/docs/migrations.md`.

## UI

The checkout and wallet components live in `modules/payments/src/ui/` and styles live in `modules/payments/styles/payments.css`. They use shared tokens only. React and React DOM are optional peer dependencies with range `>=18 <20`. Headless hosts do not need to install React. The workspace tests run with React 19.3.1 and React DOM 19.3.1. The built UI imports React from the host and does not bundle a copy. The peer metadata answers the owner review note about React 19. See `modules/payments/docs/ui-spec.md` for props, states, tokens, accessibility targets, and the static UI quality gate. The parity list and host disagreement log live in `modules/payments/docs/parity.md`.

## Provider status

- Paystack: v1 adapter implemented with unit and contract tests.
- Bank transfer fallback: v1.
- Moniepoint (Monnify), adapter id `monnify`: test mode adapter implemented. Status: `test mode only`, `unverified`. Live use stays blocked until the owner confirms a real test webhook and a live transaction.
- Crellab code uses Monnify. Confirm the provider name with the owner.

## Playground

The static React playground is the UI acceptance test for the payments UI and the browser-safe entry. See `docs/playground.md` and `apps/playground-react`. The fake provider flows show `Signature check is covered by the unit tests.`.

## Tests

```bash
npm run test --workspace @sd-supermodules/payments
npm run test:contract
```
