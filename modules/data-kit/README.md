# @sd-supermodules/data-kit-client

Data kit v1: deterministic Python core, CLI, HTTP API, and generated TypeScript client. The kit loads, profiles, cleans, charts, comments, and exports data. It makes no AI call and no network call.

## Tiers

- **Standalone tier (v1):** load any dataset, profile, clean, chart, generate rule-based commentary, and export. No AI dependency. No owned database.
- **Enhanced tier (v3):** optional AI provider, question answering, and RAG. The kit never depends on AI or RAG.

v1 includes:

- Python core with CSV, Excel, JSON, JSONL, and Parquet loaders.
- Engine boundary for Polars, DuckDB, pandas export only, and pure Python fallback.
- Profiler with typed JSON output and schema.
- JSON or YAML pipeline with schema checks, logs, and dry run.
- Chart specs in format `sd-chart-spec/1` with validation and suggestions.
- Deterministic rule-based commentary with data templates.
- CSV, Excel, and HTML report export. PDF is marked v1.1.
- CLI commands: `profile`, `clean`, `report`, `suggest-charts`, and `serve`.
- HTTP API with OpenAPI output, upload limits, file checks, row scope hook, and memory store off by default.
- Generated TypeScript client in this package.

## Quick start

From the repo root:

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit --help
```

See `docs/quick-start.md` for CLI, API, and TypeScript client examples.

## Package layout

| Path               | Contents                                                                    |
| ------------------ | --------------------------------------------------------------------------- |
| `core-py/`         | Python package `sd_data_kit` and tests.                                     |
| `src/index.ts`     | Public exports and `createDataKitClient`, `createDataKitApiClient`.         |
| `src/generated.ts` | Generated client from `openapi.json`. Do not edit by hand.                  |
| `openapi.json`     | Checked-in OpenAPI document generated from route code.                      |
| `schemas/`         | JSON Schema files for profile, pipeline, and commentary.                    |
| `samples/`         | Three sample datasets and expected output files.                            |
| `docs/`            | Quick start, config reference, API reference, chart spec, and sample guide. |
| `scripts/`         | OpenAPI and TypeScript client generators.                                   |
| `benchmarks/`      | Engine benchmark script.                                                    |

## Python core

```bash
cd modules/data-kit/core-py
python3 -m pytest
python3 -m ruff check .
python3 -m ruff format --check .
```

Optional engines for benchmarks and Parquet:

```bash
python3 -m pip install duckdb pandas polars
```

## Generated client

```bash
npm run generate:openapi --workspace @sd-supermodules/data-kit-client
npm run generate:client --workspace @sd-supermodules/data-kit-client
npm run check:generated --workspace @sd-supermodules/data-kit-client
```

Run the package checks:

```bash
npm run typecheck --workspace @sd-supermodules/data-kit-client
npm run lint --workspace @sd-supermodules/data-kit-client
npm run test --workspace @sd-supermodules/data-kit-client
npm run build --workspace @sd-supermodules/data-kit-client
```

## Docs

- `docs/quick-start.md`
- `docs/config-reference.md`
- `docs/api-reference.md`
- `docs/chart-spec.md`
- `docs/sample-datasets.md`
- `PRD.md`
