# Project Context

> **Metadata**
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
> - staleness-policy: re-verify if >10 sessions old or after major scope changes

> **Overview:** Why this project exists, who it serves, and what constraints govern development. Agents should read this to understand the "why" behind the work.

---

## Project Purpose

`sd-supermodules` is a monorepo of reusable software modules designed to be shared across multiple projects (such as Along, Crellab, myharvesthub, and Transact Store). Each module is built once with a pure core and stack adapters, ensuring fixes and enhancements propagate automatically to all adopting host projects.

---

## Target Users

| User Type | Needs | Key Interactions |
|-----------|-------|-----------------|
| Host Project Developers | Reusable modules with clean APIs, type safety, and minimal integration friction | Installing packages, configuring options, providing storage interfaces |
| End Users of Host Apps | Seamless payments, monetized ad slots, and reliable data analytics | Interacting with UI components and checkout flows |

---

## Business Constraints

- Modules must own no database; host projects supply storage interfaces.
- Modules must take provider keys from the host (bring your own key); modules never store secrets.
- Every module must work with sensible defaults and no mandatory config files unless customized.
- This repo is public. Never commit secrets, key names, key values, or attack details about live systems. Findings about a live system stay with the owner in private.
- Reference migrations belong to the host. The module ships the files and the host runs them.

---

## Current Project Phase

Phase: Phase 1 - Foundation & Bootstrap

Active sprint focus: Initializing monorepo structure, shared base contracts, and module PRDs.

---

## Tech Decisions Already Made

| Decision | Reason |
|----------|--------|
| Monorepo with Turbo | Fast builds, shared dependency caching, clean module separation |
| Bring-your-own-key & storage | Decouples modules from specific DB and credential backends |
| Framework-agnostic core logic | Enables adapters for Next.js, Angular, Python, and HTTP APIs |
