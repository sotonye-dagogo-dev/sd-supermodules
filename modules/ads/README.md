# @sd-supermodules/ads

Multi-source ad slot engine and house ad fallback.

## Status

Package skeleton for the v1 build. It defines the slot descriptor and the versioned impression event.

## Contract

- Native ads carry a clear `Sponsored` label.
- Never edit network ad code.
- Consent is checked before any third-party script loads.

## Tests

```bash
npm run test --workspace @sd-supermodules/ads
```
