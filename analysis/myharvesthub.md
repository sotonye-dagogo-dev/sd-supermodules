# Analysis: myharvesthub

Repo: `sotonye-dagogo-dev/harvesthub-reboot` at commit `6672b5017d33ae98cb109d4504393b9ab10758fe`.
Website: `myharvesthub.com`.
The repository README title is `MyHarvestHub E-Commerce Platform`. Package name is `harvesthub-app`.
Read date: 2026-12-23.

Owner-confirmed facts: myharvesthub uses Paystack in live mode with a bank transfer fallback. It works in real use. The canonical repo is `harvesthub-reboot` and the live website is `myharvesthub.com`.

## 1. Stack and exact versions

| Item | Version | Source | Status |
| --- | --- | --- | --- |
| Next.js | `^15.1.0` in manifest, `15.5.12` in lockfile | `package.json`, `package-lock.json` (`node_modules/next`) | verified-in-code |
| React | `^19.0.0` | `package.json` | verified-in-code |
| TypeScript | `^5` | `package.json` | verified-in-code |
| Tailwind CSS | `^3.4.16` | `package.json` | verified-in-code |
| Prisma | `^7.5.0` client, `^7.5.0` CLI family | `package.json` | verified-in-code |
| Zod | `^3.22.4` | `package.json` | verified-in-code |
| jose | `^6.1.3` | `package.json` | verified-in-code |

## 2. Reusable code

| Area | File path | Symbol | Status | Notes |
| --- | --- | --- | --- | --- |
| ads | `app/api/ads/route.ts` | `POST` at line 24 | verified-in-code | Ad record create route. |
| ads | `app/api/ads/active/route.ts` | `GET` at line 9 | verified-in-code | Active ad list route. |
| ads | `app/api/ad-applications/route.ts` | `POST` at line 55 | verified-in-code | Ad application create route. |
| ads | `app/ad-application/page.tsx` | `AdApplicationPage` at line 55 | verified-in-code | Ad application form with card and bank transfer options. |
| ads | `app/(operations)/operations/ads/page.tsx` | n/a | verified-in-code | Operations ad management page. |
| payments | `lib/config/payments.ts` | `getPaymentProcessingRuntimeConfig` at line 25 | verified-in-code | Returns gateway mode and the bank transfer fallback flag at line 52. |
| payments | `lib/services/payments.ts` | `initializePayment` at line 338 | verified-in-code | Paystack payment start. |
| payments | `lib/services/payments.ts` | `verifyPayment` at line 374 | verified-in-code | Paystack verification. |
| payments | `app/api/payments/webhook/route.ts` | `POST` at line 363 | verified-in-code | Signature check at line 385, replay guard at line 404, reconcile calls at lines 462 and 470. |
| payments | `app/api/orders/[id]/proof-of-payment/route.ts` | `POST` at line 10 | verified-in-code | Bank transfer proof upload. |
| payments | `app/api/orders/[id]/proof-of-payment/acknowledge/route.ts` | `POST` at line 10 | verified-in-code | Vendor verify or reject action for proof. |
| wallets | `app/api/wallet/deposit/route.ts` | n/a | verified-in-code | Wallet deposit route. |
| wallets | `lib/services/orderLifecycle.ts` | n/a | verified-in-code | Order settlement and commission path. |
| data | `lib/services/orderLifecycle.ts` | n/a | verified-in-code | Order lifecycle records feed operations reports. |
| config | `lib/config/payments.ts` | `resolvePaymentProcessingEnabled` at line 14 | verified-in-code | Readiness check for the payment gateway. |
| config | `lib/config/env.ts` | n/a | verified-in-code | Typed environment access and defaults. |

## 3. Design system and token source

- Tailwind config path: `tailwind.config.ts` line 1. It maps CSS variables to Tailwind utilities through `dsColor`.
- Token source: `app/_styles/globals.css` line 1. It has a tiered palette and semantic token layer.
- Dark mode uses the `class` strategy at `tailwind.config.ts` line 11.
- Host token mapping is a strong reference for the shared Tailwind preset. Status: verified-in-code.

## 4. Auth and storage used

- Auth: JWT access and refresh tokens with `jose` in `lib/utils/jwt.ts` lines 55 to 138. Cookie helpers live in `lib/utils/cookies.ts`. Status: verified-in-code.
- Role guards live in `lib/utils/auth.ts` lines 104 to 151. Status: verified-in-code.
- Storage: PostgreSQL through Prisma in `prisma/schema.prisma`. Status: verified-in-code.
- The schema includes order, wallet, and proof-of-transfer models. Status: verified-in-code.

## 5. Gaps against shared rules

- Payment provider calls live in `lib/services/payments.ts`. Shared rules place provider calls behind one adapter interface. Status: verified-in-code.
- Webhook handling sits in one large route file with local helpers. Shared rules extract webhook verify and replay logic into reusable functions. Status: verified-in-code.
- Bank transfer proof flow is host-specific. Shared rules keep the proof record and state machine behind a storage interface. Status: verified-in-code.
- Provider configuration is read from environment settings across modules. Shared rules move it into one server config object. Status: verified-in-code.
- The ad code is a host feature set. Shared rules extract slot fill and tracking into the ads module. Status: verified-in-code.
- Live operation of Paystack and the bank transfer fallback is owner-confirmed, not proven by code. Status: owner-confirmed.

## 6. Extraction plan

1. Move Paystack verify and initialize calls into a payments adapter. Run the shared provider contract suite.
2. Move webhook signature verification and replay guard into the payments core. Reuse the sanitized payload tests.
3. Keep the bank transfer proof table in the host. Add a storage repository interface and SQL or Prisma reference migration.
4. Add parity tests for the live Paystack flow and the bank transfer fallback before cutover.
5. Move ad slot fill, active ad selection, and events into `@sd-supermodules/ads`.
6. Move token mapping into the shared Tailwind preset. Keep brand values in host config.

## 7. Questions for the owner

- Which bank transfer states must match the current live flow exactly?
- Which provider webhook payload samples can be sanitized and added as test fixtures?
- Which live transactions must the parity suite replay or check?

Resolved: `sotonye-dagogo-dev/harvesthub-reboot` is the canonical repo and `myharvesthub.com` is the live website. Status: `owner-confirmed`.
