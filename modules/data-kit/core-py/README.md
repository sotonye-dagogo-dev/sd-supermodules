# sd-supermodules-data-kit (Python core)

Deterministic Python core for the data kit standalone tier. It has no AI dependency and makes no network call.

## Scope

- Load CSV, Excel, JSON, JSONL, and Parquet from a path or stream with encoding, delimiter, and header detection. Parquet needs optional Polars.
- Apply size, row, and column limits.
- Profile columns and datasets into a typed report that matches `schemas/profile.schema.json`.
- Run cleaning pipelines from JSON or YAML with schema checks, step logs, and dry run.
- Build and validate chart specs in format `sd-chart-spec/1`. Suggest histograms, bars, lines, and scatter plots.
- Build deterministic rule-based commentary from data templates. Match `schemas/commentary.schema.json`.
- Export CSV, Excel, and HTML reports with inline SVG charts and commentary. PDF is marked v1.1.
- Serve a local HTTP API with OpenAPI from route code, upload limits, file checks, row scope hook, and optional in-memory store.
- Provide CLI commands `profile`, `clean`, `report`, `suggest-charts`, and `serve`.

## Layout

- `src/sd_data_kit/engine.py`: engine boundary for Polars, DuckDB, pandas export only, and Python fallback.
- `src/sd_data_kit/loaders.py`: path and stream loaders.
- `src/sd_data_kit/profile.py`: profiler.
- `src/sd_data_kit/pipeline.py`: pipeline parser, validation, and steps.
- `src/sd_data_kit/charts.py`: chart specs and suggestions.
- `src/sd_data_kit/commentary.py`: rule-based commentary.
- `src/sd_data_kit/templates/commentary_en.json`: data templates.
- `src/sd_data_kit/export.py`: CSV, XLSX, and HTML writers.
- `src/sd_data_kit/cli.py`: CLI entry point.
- `src/sd_data_kit/api.py`: HTTP handler, server, and OpenAPI route table.
- `src/sd_data_kit/schema.py`: small JSON Schema validator for the local schemas.

## Checks

Run from the repo root:

```bash
python3 -m ruff check modules/data-kit/core-py modules/data-kit/benchmarks
python3 -m ruff format --check modules/data-kit/core-py modules/data-kit/benchmarks
python3 -m pytest modules/data-kit/core-py -q
```

The optional benchmark extras are `duckdb`, `pandas`, and `polars`.
