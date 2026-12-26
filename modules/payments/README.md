# @sd-supermodules/payments

Provider-neutral payments, webhooks, wallets, and double-entry ledger.

## Status

Package skeleton for the v1 build. It uses the shared ledger and event contracts.

## Custody rule

The provider holds the money. The kit keeps the ledger. Do not add a design that moves custody into the kit.

## Provider status

- Paystack: v1.
- Bank transfer fallback: v1.
- Moniepoint (Monnify), adapter id `monnify`: test mode only until the owner confirms a live transaction.
- Crellab code uses Monnify. Confirm the provider name with the owner.

## Tests

```bash
npm run test --workspace @sd-supermodules/payments
```
