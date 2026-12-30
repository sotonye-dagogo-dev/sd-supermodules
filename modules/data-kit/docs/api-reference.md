# API Reference

## Security warning

The HTTP API can upload and process files. By default it binds to loopback and has no bearer token. A token is optional for local use. Set the token in `SD_DATA_KIT_TOKEN` or `ApiConfig.auth_token` before you serve shared or public clients. The API checks the token with a constant-time compare.

The server refuses to bind to a non-loopback host when no token is set. The `serve` command has an explicit `--insecure` flag to override this check. Use it only on a trusted local network.

The API sends no CORS headers by default. Set `ApiConfig.allowed_origins` or repeat `--cors-origin` for browser hosts that must call it. Keep upload limits and host row scope hooks in place for multi-tenant use.

## Python core

Install or import the package `sd_data_kit`. All public names are exported from `sd_data_kit`.

### Load

- `load_records(source, format=None, encoding=None, delimiter=None, limits=None, sheet=None, header=True)` returns a list of row dictionaries.
- `iter_records(...)` yields rows lazily.
- `LoadLimits(max_bytes=..., max_rows=..., max_columns=...)` sets load caps.
- `detect_format`, `detect_encoding`, and `detect_delimiter` expose the detection helpers.

Load errors raise `DataLoadError` with a stable `code`: `file_not_found`, `unsupported_format`, `bad_source`, `size_limit_exceeded`, `row_limit_exceeded`, `column_limit_exceeded`, `parse_error`, `encoding_error`, `invalid_excel`, `invalid_parquet`, or `missing_engine`.

### Profile

- `profile_records(rows)` returns `DatasetProfile`.
- `profile_to_dict(profile)` returns a plain dictionary.
- `profile_to_json(profile)` returns stable JSON text.
- `profile.column(name)` returns one `ColumnProfile` or raises `KeyError`.

### Pipeline

- `parse_pipeline_text(text)` parses JSON or simple YAML.
- `load_pipeline_config(source)` loads a dictionary or file path.
- `validate_pipeline(config)` checks the JSON Schema and raises `PipelineError` on failure.
- `run_pipeline(rows, config, dry_run=False)` returns `PipelineResult` with `rows`, `logs`, and `dry_run`.

Pipeline errors raise `PipelineError` with codes such as `validation_error`, `parse_error`, `invalid_step`, `cast_error`, `filter_error`, and `derive_error`.

### Chart specs

- `build_bar_chart_spec`, `build_histogram_spec`, `build_line_chart_spec`, and `build_scatter_chart_spec` build specs in format `sd-chart-spec/1`.
- `validate_chart_spec(spec)` returns readable errors.
- `suggest_charts(profile, rows=None)` suggests histogram, bar, line, and scatter specs.

### Commentary

- `build_commentary(profile, rows, pipeline_result=None, top_n=10)` returns `CommentaryReport`.
- `generate_commentary(profile)` returns stable summary lines from the v0 API.
- `load_templates(locale="en")` returns the template dictionary.

Insight types: `trend`, `seasonality`, `outliers`, `missing_data`, `correlation`, `skew`, `top_bottom_categories`, `concentration`, `quality_warning`, and `pipeline_change`.

### Export

- `export_csv(rows, path, columns=None)` writes CSV.
- `export_excel(rows, path)` writes a minimal OOXML workbook.
- `export_html_report(profile, commentary, charts, path, title=..., rows=...)` writes a standalone HTML report with inline SVG charts and host tokens.
- `build_html_report(...)` returns the HTML text without writing a file.

PDF export is marked v1.1. `PDF_STATUS` is `v1.1`. The v1 HTML report can be printed to PDF by a host or browser. No PDF package dependency is added in v1.

### Engine boundary

- `create_engine(backend="auto", rows=None, purpose="analysis", size_bytes=0)` returns an `Engine`.
- `default_engine_name(purpose="analysis", size_bytes=0)` returns the selected backend name.
- `available_backends()` lists installed optional engines plus `python`.
- `Engine` hides Polars, DuckDB, and pandas from callers.

### API server

- `DataKitApi(config=None, row_scope=None)` handles `ApiRequest` objects directly.
- `ApiResponse` holds `status`, `body`, and `headers`.
- `serve(host="127.0.0.1", port=8000, api=None)` runs the local server.
- `create_server(...)` creates a test server on an ephemeral port.

## HTTP endpoints

All endpoints return JSON unless noted. Errors return `{"error": "...", "code": "..."}`. Status codes: `200` success, `400` bad input or file, `403` row scope denied, `404` unknown route, `413` size limit, and `500` unexpected internal error.

### `GET /health`

Returns `status`, `version`, `ai_enabled`, and `network_enabled`. The last two are always `false` in v1.

### `GET /openapi.json`

Returns the OpenAPI 3.1 document generated from the route table.

### `POST /v1/datasets`

Accepts multipart form data with file field `file`. Returns `dataset_id`, `stored`, `retention`, `filename`, and `profile`. Storage is off by default. The reply has `stored: false`, `dataset_id: null`, and `retention: "none"`. With storage on, `retention` is `"memory"`.

File checks: extension must be in `allowed_extensions`, file must not be empty except CSV, JSONL, and NDJSON streams, and size must fit `max_upload_bytes`.

### `POST /v1/profile`

Accepts multipart with `file`, or JSON with `dataset_id`. Returns `filename` and `profile`.

### `POST /v1/pipeline`

Accepts multipart with `file`, `pipeline` JSON text, and optional `dry_run`, or JSON with `dataset_id` or file field text plus `pipeline` and `dry_run`. Returns `filename`, `dry_run`, `row_count`, first 20 rows in `preview`, and `logs`.

### `POST /v1/commentary`

Accepts a file or `dataset_id`. Returns `filename` and `commentary`.

### `POST /v1/charts`

Accepts a file or `dataset_id`. Returns `filename` and `charts`.

### `POST /v1/report`

Accepts a file or `dataset_id`. Query `format` is `html`, `csv`, or `xlsx`. Default is `html`. Returns a download with `content-disposition`. HTML includes profile, commentary, charts, and sample rows. CSV returns the scoped rows. XLSX returns a workbook.

The route table and schemas are in `modules/data-kit/core-py/src/sd_data_kit/api.py`. The checked-in OpenAPI file is `modules/data-kit/openapi.json`. Regenerate it with `python3 modules/data-kit/scripts/generate-openapi.py`, then run `node modules/data-kit/scripts/generate-client.mjs` to update `modules/data-kit/src/generated.ts`.

## TypeScript client

The package `@sd-supermodules/data-kit-client` exports `DataKitApiClient`, `DataKitApiError`, generated request and response types, `createDataKitApiClient`, and `createDataKitClient`.

Methods: `getHealth`, `getOpenApi`, `uploadDataset`, `getProfile`, `runPipeline`, `getCommentary`, `getChartSpecs`, and `downloadReport`. Methods accept optional `{ headers, signal }` request options. `downloadReport` returns `{ status, contentType, filename, data }`.
