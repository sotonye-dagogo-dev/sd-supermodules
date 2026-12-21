# sd-supermodules

`sd-supermodules` is a monorepo of reusable software modules designed for multiple projects. Each module is built once and used across many applications.

## Architecture

1. **Monorepo Structure**: One folder per module under `modules/`.
2. **Core Logic**: Pure business logic with zero framework or UI dependencies.
3. **Adapters**: Stack-specific wrappers (TypeScript, Next.js, Angular, HTTP API).
4. **Configuration & Storage**: Bring your own configuration and storage interface. Host projects supply database storage and API keys.
5. **Design System**: UI components read CSS variables (design tokens).

## Modules

- **`modules/ads`**: Multi-source ad insertion, impression tracking, and native ads.
- **`modules/data-kit`**: Data loading, profiling, cleaning, charting, and rule-based commentary.
- **`modules/payments`**: Provider-neutral payments (Paystack, bank transfers) and double-entry ledger.
- **`modules/shared`**: Shared core types, config schemas, and event contracts.

## Development

The repository is governed by the `ai-system` framework.

```bash
npm install
npm run build
npm run test
npm run lint
```
