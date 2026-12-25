# Open Questions and Flags

Last updated: 2026-12-25.

## Resolved

1. **Secret management.** How do host projects supply provider keys safely?
   Resolution: keys enter through one server-side config object. They never enter client code. See `modules/shared/src/secrets/server-config.ts`.
2. **Database schema ownership.** How do hosts run module migrations?
   Resolution: the module owns no database. It ships reference SQL and Prisma migrations. The host runs them. See `modules/shared/migrations/`.
3. **Framework update 4.2.1.** Is there a real upstream `4.2.1` release?
   Resolution: Upstream published `4.2.1` with runner browser awareness. Applied on 2026-12-25 with `pull-template-update.md`. See `CHANGELOG.md`.

## Open for the owner

1. **Design system source.** Where is the owner design system that the default tokens must come from?
   A neutral token set is shipped with matching variable names.
2. **Copyright holder.** `LICENSE` says `My Mobile Dev Hub`. Who is the correct copyright holder?
3. **Package names and scopes.** Should the npm and PyPI packages use the `@sd-supermodules` scope and the `sd-supermodules` name?
   Current default: `@sd-supermodules/shared`, `@sd-supermodules/ads`, `@sd-supermodules/payments`, `@sd-supermodules/data-kit-client`, and Python package `sd-supermodules-data-kit`.
4. **Along ad slot production status.** Is Along ad slot code live in production?
   This needs owner-confirmed status. The inspected commit has no ad slot code.
5. **Moniepoint live access.** When will Moniepoint live access be available?
   Crellab code uses Monnify, not Moniepoint. Please confirm the provider name. Both providers stay in test mode until the owner confirms a live transaction.
6. **AdSense approval and policy pages.** Which host projects have AdSense approval, and which privacy and consent pages exist?
7. **Analysis repository access.** Which analysis repos could not be read, and what access do you need?
   `Transact Store` was not found in the public accounts. See `analysis/Transact-Store.md`.
8. **CI workflow copy.** Agent runners do not commit `.github/workflows/`.
   The owner copied the workflow files into `.github/workflows/` and removed `ci/`. `scripts/check-writing.mjs` still expects `ci/` and needs a path guard.
9. **myharvesthub repo mapping.** Is `sotonye-dagogo-dev/harvesthub-reboot` the canonical myharvesthub repo?
10. **Sanitized webhook payloads.** Can the owner provide sanitized real webhook payload samples from myharvesthub and Crellab?
   The repo uses sanitized shapes from inspected code paths. Replace them with real sanitized samples if fields differ.
