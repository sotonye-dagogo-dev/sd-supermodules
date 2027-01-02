# Open Questions and Flags

Last updated: 2027-01-02.

## Resolved

1. **Secret management.** How do host projects supply provider keys safely?
   Resolution: keys enter through one server-side config object. They never enter client code. See `modules/shared/src/secrets/server-config.ts`.
2. **Database schema ownership.** How do hosts run module migrations?
   Resolution: the module owns no database. It ships reference SQL and Prisma migrations. The host runs them. See `modules/shared/migrations/` and `modules/shared/docs/migrations.md`. Status: `owner-confirmed` for Postgres as the v1 integration database; `verified-in-code` for the reference migrations.
3. **Framework update 4.2.1.** Is there a real upstream `4.2.1` release?
   Resolution: Upstream published `4.2.1` with runner browser awareness. Applied on 2026-12-25 with `pull-template-update.md`. See `CHANGELOG.md`.
4. **Design system source.** Where is the owner design system that the default tokens must come from?
   Resolution: Directive 0.2 uses the ai-system design pack and ships the default theme in `modules/shared/docs/default-theme.md`. The host design system stays authoritative through token overrides, aliases, and runtime discovery.
5. **Along ad slot production status.** Is Along ad slot code live in production?
   Resolution: the inspected commit `e549406` has no ad slot code. Treat Along as greenfield for ads and as the ads pilot. No live ad claim is made.
6. **Transact Store access.** Which analysis repos could not be read, and what access do you need?
   Resolution: Transact Store will be rebooted. Analysis is skipped and no access is needed. Treat the reboot as a greenfield consumer of all modules. See `analysis/Transact-Store.md`.
7. **Copyright holder.** Who is the copyright holder in `LICENSE`?
   Resolution: `Sotonye Dagogo`, year 2026. Status: `owner-confirmed`.
8. **Package names and scopes.** Which npm and Python names are kept?
   Resolution: keep the npm scope `@sd-supermodules` and the Python package name `sd-data-kit` (distribution name `sd-supermodules-data-kit`). Publishing stays dry-run only. Status: `owner-confirmed`.
9. **Monnify evidence.** Has Crellab verified a real Monnify webhook?
   Resolution: the owner does not know if Crellab ever verified a real Monnify webhook. Monnify stays `test mode only` and `unverified`. The provider documentation rule is HMAC-SHA512 over the raw body with the client secret key. The Crellab disagreement is recorded in `modules/payments/PRD.md`. Status: `owner-confirmed` for the status; `unverified` for live evidence.
10. **myharvesthub repo and website.** What are the canonical repo and website names?
    Resolution: repo `sotonye-dagogo-dev/harvesthub-reboot`; website `myharvesthub.com`. Status: `owner-confirmed`.
11. **Sample webhooks.** Are there real webhook samples?
    Resolution: no real samples exist yet. Use documented provider examples and label them `unverified-live`. Status: `owner-confirmed`.
12. **Payments browser safety.** How do browser apps use payments without `node:crypto` or `pg`?
    Resolution: `@sd-supermodules/payments/browser` exports the browser-safe services, UI, and memory adapter. Browser-facing services use `sha256Hex` and `randomUUID` from `browser-runtime.ts`, which matches `node:crypto` SHA-256 in known-answer tests. Signature checks, providers, webhooks, and contracts keep `node:crypto`. The Postgres adapter keeps `pg`. The main `.` entry stays backward compatible. Status: `verified-in-code`.
13. **Ads CDN build artifact.** Where does the CDN playground get the ads CDN script?
    Resolution: the ads build runs `scripts/build-cdn.mjs` and writes `dist/cdn/sd-ads-cdn.js` from `createAdCdnScript` with neutral defaults `fillEndpoint: "/api/ads/fill"` and `eventsEndpoint: "/api/ads/events"`. The CDN playground copies this built file. Status: `verified-in-code`.

## Open for the owner

1. **Monnify live check.** Confirm the webhook signature with a real test webhook from the Monnify dashboard and confirm the provider label. Live access and live transactions stay blocked until the owner confirms them. Monnify stays `test mode only`, `unverified`, and `unverified-live`.
2. **Real webhook samples.** Can the owner provide sanitized real webhook payload samples from myharvesthub and Crellab? The repo uses documented provider examples until then.
3. **Live browser UI pass.** The payments and ads UI pass static checks. The Playwright and axe suite runs in a real Chromium and passed locally. The owner manual pass on the Cloudflare preview URLs stays open until the owner confirms it.
4. **Host adoption items.** Each host still needs to apply the reference migrations, confirm AdSense approval and policy and consent pages, finish cutover parity sign-off, and adopt the new peer dependency and API guard settings. The owner must copy `ci/ci.yml` into `.github/workflows/` and then delete `ci/` because agents cannot edit `.github/workflows/`.
5. **Angular playground.** Add the Angular playground later, together with the Angular adapter. The shared scenarios and instance contract are ready for it. Status: later.
6. **Custom subdomains and domain.** Add custom subdomains and a Cloudflare domain later. Use one subdomain per stack. This needs the owner to provide a domain on Cloudflare. Status: later.
