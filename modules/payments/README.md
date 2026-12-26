# @sd-supermodules/payments

Provider-neutral payments, webhooks, wallets, and double-entry ledger.

## Status

The v1 build now includes the money module and the Paystack and Monnify provider adapters. It uses the shared ledger, event, and provider contracts.

## Money

All money uses integer minor units. NGN is the default currency.

- `toMinorUnits(amount, currency)` and `fromMinorUnits(amount, currency)` convert between major and minor units.
- `nairaToKobo(naira)` and `koboToNaira(kobo)` are NGN helpers.
- The module rejects floats in minor units, negatives, unsafe integers, and unknown currency codes.
- NGN, USD, EUR, GBP, GHS, KES, ZAR, XOF, CAD, AUD, JPY, CNY, INR, KWD, and BHD have defined minor-unit scales.

## Custody rule

The provider holds the money. The kit keeps the ledger. Do not add a design that moves custody into the kit.

## Provider adapters

Both adapters use the shared provider interface. They return `ProviderResponse` objects with typed error codes and retry flags. Each HTTP call has a 15 second timeout and accepts an injected `fetch` for tests. Tests use fake HTTP only and never call a live provider.

### Paystack

`createPaystackAdapter({ config, fetch?, timeoutMs? })` creates an adapter with id `paystack` and kind `payment`.

Supported operations: `initialize`, `verify`, `transfer`, `verify-webhook`, and `parse-webhook`.

- `initialize` sends `amountMinor` as an integer in minor units. It requires `email` and `reference`. `currency` defaults to `NGN`.
- `verify` reads a reference and maps `success`, `failed`, and `reversed` to local statuses.
- `transfer` sends `amountMinor`, `recipient`, and `reference`. `source` defaults to `balance`.
- `verify-webhook` checks `x-paystack-signature` over the raw body with HMAC SHA512. `parse-webhook` checks the signature before JSON parsing.
- `parse-webhook` handles `charge.success`, `transfer.*`, and `dedicatedaccount.assign.success`.

Config uses server config `providers.paystack`: `apiKey` is required. `webhookSecret` is optional and falls back to `apiKey` because Paystack signs webhooks with its secret key. `baseUrl` is optional and defaults to `https://api.paystack.co`.

### Moniepoint (Monnify)

`createMonnifyAdapter({ config, fetch?, timeoutMs?, now? })` creates an adapter with id `monnify` and kind `payment`. The display label is `Moniepoint (Monnify)`.

Supported operations: `initialize`, `verify`, `verify-webhook`, and `parse-webhook`. Transfers are not supported in this adapter.

- `initialize` sends the amount in major units through `fromMinorUnits` and stores `metaData` values as strings.
- `verify` reads a reference through `/api/v2/transactions/{reference}` and converts the major-unit amount back with `toMinorUnits`.
- The access token from `/api/v1/auth/login` is cached until 30 seconds before expiry.
- `verify-webhook` checks `monnify-signature` over the raw body with SHA512 of the secret key followed by the body. `parse-webhook` checks the signature before JSON parsing and handles `SUCCESSFUL_TRANSACTION`.

Config uses server config `providers.monnify`: `apiKey` is required. The client secret key is read from `metadata.secretKey` and then `webhookSecret`. The contract code is read from `metadata.contractCode`. `testMode` must be `true`. `baseUrl` defaults to `https://sandbox.monnify.com`. The shared payments config section in task A9 can replace these metadata fields.

The adapter stays `test mode only` until the owner confirms a live transaction. When `testMode` is not `true`, `isAvailable()` returns false and operations fail with `test_mode_required`.

### Provider errors

Failures use these error codes: `invalid_request`, `provider_unavailable`, `authentication_failed`, `rate_limited`, `provider_rejected`, `invalid_response`, `invalid_signature`, `network_error`, `request_timeout`, `test_mode_required`, and `unsupported_capability`. Network errors, timeouts, rate limits, and provider 5xx responses set `retryable: true`.

## Provider status

- Paystack: v1 adapter implemented with unit and contract tests.
- Bank transfer fallback: v1.
- Moniepoint (Monnify), adapter id `monnify`: test mode adapter implemented. Live use stays blocked until the owner confirms a live transaction.
- Crellab code uses Monnify. Confirm the provider name with the owner.

## Tests

```bash
npm run test --workspace @sd-supermodules/payments
```
