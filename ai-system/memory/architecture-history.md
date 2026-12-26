# Architecture History

> **Metadata**
> - last-updated-by: cloud-session (directive 0 execution)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: historical entries do not go stale - only the current architecture (in system-architecture.md) needs re-verification

> **Overview:** Chronological record of how the system architecture has evolved. Useful for understanding why things are structured the way they are, and for identifying patterns in how the codebase has grown.

---

## History

### 2026-12-26 - Directive 0 shared theme and token layer

**State:**
The shared package has light and dark default themes with color, spacing, radius, type, motion, and elevation tokens. Shared config adds `tokenAliases` and `tokenDiscovery`. Token resolution applies defaults, then host CSS discovery or aliases, then explicit config overrides. Tailwind v3 preset output stays. A Tailwind v4 `@theme` CSS file is generated from the same tokens. The writing check skips missing optional folders.

**Rationale:**
The host design system stays authoritative while modules need a safe fallback. Two Tailwind outputs avoid breaking v3 hosts. The config schema stays the source of truth for defaults and validation.

**Implications:**
- Hosts can adopt the default theme with overrides or runtime discovery.
- Contrast tests guard the default theme values.
- Package manifests still do not list `styles/` in `files`. The Tailwind v4 CSS file is a repo reference output until the owner approves a manifest change.
