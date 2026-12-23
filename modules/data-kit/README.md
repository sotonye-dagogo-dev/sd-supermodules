# @sd-supermodules/data-kit-client

TypeScript client for the sd-supermodules data kit.

## Status

Package skeleton for the v1 build. The Python core lives in `core-py/`.

## Tiers

- **Standalone tier (v1):** load any dataset, profile, clean, chart, generate rule-based commentary, and export. No AI dependency.
- **Enhanced tier (v3):** optional AI provider, question answering, and RAG. The kit never depends on AI or RAG.

## Python core

```bash
cd modules/data-kit/core-py
python3 -m pytest
python3 -m ruff check .
```

## Tests

```bash
npm run test --workspace @sd-supermodules/data-kit-client
```
