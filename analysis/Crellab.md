# Analysis: Crellab

Repo: `sotonye-dagogo-dev/crelab` at commit `1227545cb1de401ac2775f62b89d3bd53b85c04d`.
Read date: 2026-12-23.

Owner-confirmed facts: Crellab has Paystack and Moniepoint (Monnify) connected in test mode. Crellab may have a good config structure.
Code note: the inspected repo uses adapter id `monnify` at `lib/payments/monnify.ts`. Docs label the provider `Moniepoint (Monnify)` and keep it `test mode only`. The owner naming check with the provider dashboard stays open in `analysis/open-questions.md` item 3.

## 1. Stack and exact versions

| Item | Version | Source | Status |
| --- | --- | --- | --- |
| Next.js | `^15.5.20` in manifest, `15.5.20` in lockfile | `package.json`, `package-lock.json` (`node_modules/next`) | verified-in-code |
| React | `^19.2.7` | `package.json` | verified-in-code |
| TypeScript | `^5.9.3` | `package.json` | verified-in-code |
| Tailwind CSS | `^4.3.2` | `package.json` | verified-in-code |
| Drizzle ORM | `^0.45.2` | `package.json` | verified-in-code |
| Better Auth | `1.6` | `package.json` | verified-in-code |
| Zod | `^4.4.3` | `package.json` | verified-in-code |

## 2. Reusable code

| Area | File path | Symbol | Status | Notes |
| --- | --- | --- | --- | --- |
| ads | no ad code found in inspected paths | n/a | verified-in-code | Search covered `app`, `lib`, `services`, and `config`. |
| payments | `lib/payments/paystack.ts` | `paystackAdapter` at line 52 | verified-in-code | One provider adapter shape with init, verify, and webhook checks. |
| payments | `lib/payments/monnify.ts` | `monnifyAdapter` at line 421, adapter id `monnify` | verified-in-code | Amount helpers at lines 92 and 99. Webhook check at line 103. Docs label is `Moniepoint (Monnify)`. Test mode only. |
| payments | `app/api/webhooks/paystack/route.ts` | `POST` at line 13 | verified-in-code | Handles `charge.success`, transfer events, and dedicated account events. |
| payments | `app/api/webhooks/monnify/route.ts` | `POST` at line 26 | verified-in-code | Handles `SUCCESSFUL_TRANSACTION`. Adapter id `monnify`, label `Moniepoint (Monnify)`. Test mode only. |
| wallets | `services/WalletService.ts` | `WalletService` at line 94 | verified-in-code | Wallet operations and idempotent top-ups. |
| wallets | `services/EscrowService.ts` | `EscrowService` at line 245 | verified-in-code | Escrow hold and release flow. |
| data | no standalone analytics package found | n/a | verified-in-code | Admin analytics routes exist under `app/api/admin/analytics`. |
| config | `config/platform.config.ts` | `DEFAULT_CONFIG` at line 4 | verified-in-code | One typed platform config object. |

## 3. Design system and token source

- Token source: `app/globals.css` at line 3 (`@theme` block). Status: verified-in-code.
- Tailwind CSS v4 is configured by `postcss.config.mjs`. There is no `tailwind.config.*` file.
- Token values include `--color-bg` at value `#0A0A0A` and `--color-accent` at value `#E8FF47`.
- Host token mapping: `config/platform.config.ts` has brand colors such as `primaryColor`, but the CSS token file is the current visual source.

## 4. Auth and storage used

- Auth: Better Auth at `lib/auth.ts` line 43. Status: verified-in-code.
- Storage: PostgreSQL with Drizzle ORM in `drizzle/schema.ts`. Migrations live in `drizzle/migrations/`.
- Tables include `user` at line 40, `wallets` at line 195, `processed_webhook_events` at line 253, and `payments` at line 260. Status: verified-in-code.
- Other services: Supabase client dependency, Sanity client dependency, and Redis-backed idempotency helpers. Status: verified-in-code.

## 5. Gaps against shared rules

- Provider selection and test mode live in `config/platform.config.ts` lines 50 to 54. Provider modules read environment settings directly. Shared rules move credentials into one server config object. Status: verified-in-code.
- The adapter shape is close to the shared provider interface. Shared rules add one contract test suite for all adapters. Status: verified-in-code.
- The code uses adapter id `monnify`. Docs label the provider `Moniepoint (Monnify)`. The owner naming check with the provider dashboard stays open. Status: verified-in-code for the adapter id. Test mode only. Status: owner-confirmed for test mode.
- The payout and refund code paths exist in `lib/payments/monnify.ts`. Shared rules need explicit custody notes before reuse. Status: verified-in-code.
- The config object mixes public copy, fees, and provider switches. Shared rules split public config from server-only config. Status: verified-in-code.
- No production claim is verified. Owner says both providers are in test mode. Status: owner-confirmed for test mode.

## 6. Extraction plan

1. Move the provider adapter shape into `@sd-supermodules/payments` and run the shared provider contract suite.
2. Move money conversion helpers `nairaToKobo` and `koboToNaira` into the payments money module.
3. Move the webhook route logic into reusable handlers. Add replay tests from sanitized payloads.
4. Move the platform config shape into `@sd-supermodules/shared` config with JSON Schema validation.
5. Keep host-specific category, booking, and copy settings in Crellab.
6. Mark the `monnify` adapter as `test mode only` until the owner confirms a live transaction. Use label `Moniepoint (Monnify)` in docs.

## 7. Questions for the owner

- Confirm the label `Moniepoint (Monnify)` in the provider dashboard. Docs use adapter id `monnify`.
- Is the `monnify` config entry the same provider as Moniepoint? Docs treat it as one provider with two names.
- When will live credentials be available? The adapter stays `test mode only` until then.
- Which config keys must stay public and which must move to the server config?
