# @sd-supermodules/payments

Provider-neutral payments, webhooks, wallets, and double-entry ledger.

## Status

The v1 build now includes the money module. It uses the shared ledger and event contracts.

## Money

All money uses integer minor units. NGN is the default currency.

- `toMinorUnits(amount, currency)` and `fromMinorUnits(amount, currency)` convert between major and minor units.
- `nairaToKobo(naira)` and `koboToNaira(kobo)` are NGN helpers.
- The module rejects floats in minor units, negatives, unsafe integers, and unknown currency codes.
- NGN, USD, EUR, GBP, GHS, KES, ZAR, XOF, CAD, AUD, JPY, CNY, INR, KWD, and BHD have defined minor-unit scales.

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
