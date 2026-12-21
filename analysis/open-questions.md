# Open Questions and Flags

1. **Secret Management:** How do host projects supply provider keys securely without exposing them in client bundles? (Resolution: server-side adapter passes keys via config object, never store secrets in module).
2. **Database Schema Ownership:** Modules own no database, but ledger and analytics require table persistence. How do hosts run module migrations? (Resolution: host provides Prisma/SQL migration snippets or repository interface).
3. **Moniepoint Live Mode:** Moniepoint is currently tested in test mode only. When will live credentials be available for pilot testing in Crellab?
4. **AdSense Policy Compliance:** Google AdSense requires domain approval and privacy policy pages. Ensure pilot host Along meets readiness checklist.
