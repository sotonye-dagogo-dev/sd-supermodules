# Ads Module PRD
Status: reviewed
Version: 1.0.0
Last updated: 2026-12-21

## 1. Purpose
Let any host project earn revenue from ads. The module fills ad slots from several sources and renders them in the host's own style.

## 2. Users and host projects
Host applications requiring monetization. Pilot project: Along.

## 3. Goals and non-goals
Goals: support AdSense, Ad Manager, house ads, and frequency caps.
Non-goals: native advertiser self-serve dashboard in v1.

## 4. Capabilities
| capability | version | priority | notes |
| --- | --- | --- | --- |
| Slot fill logic | v1 | High | Waterfall selection |
| Impression tracking | v1 | High | De-duplicated logging |
| House ads fallback | v1 | High | Display when empty |
| Consent handling | v1 | High | GDPR and NDPR support |

## 5. Architecture
Core logic has no UI. Adapters wrap core for Next.js, Angular, and HTTP API.

## 6. Config
Schema supports provider keys, slot waterfall, and frequency limits. Defaults work out of the box.

## 7. Theming and UI
Components read design tokens (CSS variables). Clear "Sponsored" label.

## 8. Stack support
| stack | adapter | status | owner of tests |
| --- | --- | --- | --- |
| TypeScript / Next.js | nextjs-adapter | building | sd-supermodules team |

## 9. Data and events
Emits ad impression and click events to the data kit. Host stores campaign data through storage interface.

## 10. Security and compliance
Never edit network ad code. Clear sponsored labels. Consent verification before loading third-party scripts.

## 11. Quality bar
Unit test coverage >= 80%. Contract tests must pass for all adapters.

## 12. Docs
Quick start guide, configuration reference, and Next.js example.

## 13. Milestones
Milestone 1: Core slot engine and house ads. Milestone 2: AdSense integration and tracking.

## 14. Reference code
Along feed post ad slots and house ad fallback. Status: proven in production.

## 15. Adoption plan
Along first. Then Crellab and myharvesthub.

## 16. Risks and open questions
Linked to analysis/open-questions.md.

## 17. Change log
2026-12-21 | Initial draft | Created from concept patch.
