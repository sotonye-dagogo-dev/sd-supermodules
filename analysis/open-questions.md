# Open Questions and Flags

Last updated: 2026-12-26.

## Resolved

1. **Secret management.** How do host projects supply provider keys safely?
   Resolution: keys enter through one server-side config object. They never enter client code. See `modules/shared/src/secrets/server-config.ts`.
2. **Database schema ownership.** How do hosts run module migrations?
   Resolution: the module owns no database. It ships reference SQL and Prisma migrations. The host runs them. See `modules/shared/migrations/`.
3. **Framework update 4.2.1.** Is there a real upstream `4.2.1` release?
   Resolution: Upstream published `4.2.1` with runner browser awareness. Applied on 2026-12-25 with `pull-template-update.md`. See `CHANGELOG.md`.
4. **Design system source.** Where is the owner design system that the default tokens must come from?
   Resolution: Directive 0.2 uses the ai-system design pack and ships the default theme in `modules/shared/docs/default-theme.md`. The host design system stays authoritative through token overrides, aliases, and runtime discovery.
5. **Along ad slot production status.** Is Along ad slot code live in production?
   Resolution: the inspected commit `e549406` has no ad slot code. Treat Along as greenfield for ads and as the ads pilot. No live ad claim is made.
6. **Transact Store access.** Which analysis repos could not be read, and what access do you need?
   Resolution: Transact Store will be rebooted. Analysis is skipped and no access is needed. Treat the reboot as a greenfield consumer of all modules. See `analysis/Transact-Store.md`.

## Open for the owner

1. **Copyright holder.** `LICENSE` says `My Mobile Dev Hub`. Who is the correct copyright holder?
2. **Package names and scopes.** Should the npm and PyPI packages use the `@sd-supermodules` scope and the `sd-supermodules` name?
   Current default: `@sd-supermodules/shared`, `@sd-supermodules/ads`, `@sd-supermodules/payments`, `@sd-supermodules/data-kit-client`, and Python package `sd-supermodules-data-kit`.
3. **Monnify naming check and live access.** Docs use adapter id `monnify` and label `Moniepoint (Monnify)`. Please check the provider dashboard for the name. Live access for Moniepoint (Monnify) needs owner confirmation. The adapter stays `test mode only` until the owner confirms a live transaction.
4. **myharvesthub repo mapping.** Is `sotonye-dagogo-dev/harvesthub-reboot` the canonical myharvesthub repo?
   Current default: yes. It is the reference base for payments and ads.
5. **Sanitized webhook payloads.** Can the owner provide sanitized real webhook payload samples from myharvesthub and Crellab?
   The repo uses sanitized shapes from inspected code paths. Replace them with real sanitized samples if fields differ.
6. **AdSense approval and policy pages.** Which host projects have AdSense approval, and which privacy, consent, and policy pages exist?
   Current default: house ads only until the owner confirms approval for a host.
7. **CI workflow copy and ownership.** Agents do not commit `.github/workflows/`. The owner copied the workflow files into `.github/workflows/` and removed `ci/`. The owner keeps control of future workflow changes.
