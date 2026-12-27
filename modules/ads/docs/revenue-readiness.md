# Ads Revenue Readiness Checklist

The owner must confirm each cell before a host turns on paid ad networks. House ads can run without network approval. AdSense needs account approval and policy review before it can serve ads. Network policies limit ad placement, ad density, and content. Approval is not guaranteed by installing the module.

## Required checks per host

| Check                    | What to confirm                                                                   | Evidence to store                               |
| ------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------------- |
| Content volume           | Enough original pages and feed content for reviewers                              | Page count, sample URLs, last update date       |
| Traffic level            | Real sessions and page views over a recent window                                 | Analytics export and date range                 |
| Privacy and policy pages | Privacy policy, cookie policy, terms, and contact page exist and name ad partners | Public URLs and review date                     |
| Consent flow             | Categories, reject option, withdrawal path, and consent records                   | Consent tool name, screenshots, record location |
| AdSense approval state   | Approved, pending, rejected, or not started                                       | Account id and approval date or status          |
| `ads.txt` file           | Published at the site root and lists authorized sellers                           | Public URL and last check date                  |
| Ad Manager account       | Account exists, network code recorded, slot mapping set                           | Network code owner confirmation and slot map    |

## Host status

These rows come from the current analysis. They are starting points, not approval.

| Host           | Content volume | Traffic level  | Privacy and policy pages | Consent flow                                                                                  | AdSense approval | `ads.txt`      | Ad Manager account | Approval status                      |
| -------------- | -------------- | -------------- | ------------------------ | --------------------------------------------------------------------------------------------- | ---------------- | -------------- | ------------------ | ------------------------------------ |
| Along          | unverified     | unverified     | unverified               | `CookieConsent` sets one boolean cookie and has no category gate. Status: `verified-in-code`. | unverified       | unverified     | unverified         | blocked until checks are confirmed   |
| Crellab        | unverified     | unverified     | unverified               | unverified                                                                                    | unverified       | unverified     | unverified         | unverified                           |
| myharvesthub   | unverified     | unverified     | unverified               | unverified                                                                                    | unverified       | unverified     | unverified         | unverified                           |
| Transact Store | not-applicable | not-applicable | not-applicable           | Reboot planned. Analysis skipped. Status: `owner-confirmed`.                                  | not-applicable   | not-applicable | not-applicable     | not-applicable for greenfield reboot |

## Approval rules

1. Do not enable AdSense or Ad Manager until the consent gate allows the configured category and no third-party script loads before consent.
2. Do not promise income from ads until content volume, traffic, approval, and policy checks are confirmed.
3. Do not edit network ad code. Mount it as supplied in the reserved slot.
4. Keep a clear Sponsored label on every native and house ad.
5. Reserve space for every slot. A layout shift is a release blocker.
6. Keep placement density within the network policy and the `ads.networkPolicy.maxAdsPerPage` setting.
7. Check the `ads.txt` file and Ad Manager network code before launch. A missing `ads.txt` file can block revenue.
8. House ads may run earlier as a pilot. They do not count as network approval.

## Launch order

1. Complete the host checklist with the owner.
2. Add category consent if the host only has a single cookie.
3. Add a house-only feed slot and check the label, spacing, and events.
4. Publish policy pages and `ads.txt`.
5. Apply for AdSense approval or confirm the Ad Manager account.
6. Add the network provider after approval and keep house ads as fallback.
7. Watch fills, viewability events, click rate, and layout shift for a week before wider rollout.

## Change log

| Date       | Change            | Reason                |
| ---------- | ----------------- | --------------------- |
| 2026-12-27 | Initial checklist | Directive B task B11. |
