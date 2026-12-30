# Config Reference

The data kit reads settings from Python arguments, request bodies, and shared host config. The API reads one optional bearer token from `SD_DATA_KIT_TOKEN`. Other core settings do not read environment variables. Source credentials stay in host server config. The module owns no database.

## CLI options

Run `python3 -m sd_data_kit <command> --help` for the full help text.

| Command                                        | Option            | Default           | Purpose                                                                   |
| ---------------------------------------------- | ----------------- | ----------------- | ------------------------------------------------------------------------- |
| all data commands                              | `input`           | none              | Path to CSV, Excel, JSON, JSONL, or Parquet.                              |
| `profile`, `clean`, `report`, `suggest-charts` | `--output`        | `out`             | Output folder. Created when missing.                                      |
| `profile`, `clean`, `report`, `suggest-charts` | `--format`        | from suffix       | Input format override. Values: `csv`, `json`, `jsonl`, `xlsx`, `parquet`. |
| `clean`                                        | `--pipeline`      | required          | Path to JSON or YAML pipeline.                                            |
| `clean`                                        | `--dry-run`       | off               | Write the log only. Keep input rows.                                      |
| `clean`                                        | `--output-format` | `csv`             | Cleaned row output: `csv` or `json`.                                      |
| `report`                                       | `--pipeline`      | none              | Optional pipeline before profile and report.                              |
| `report`                                       | `--title`         | `Data kit report` | HTML report title.                                                        |
| `suggest-charts`                               | `--pipeline`      | none              | Optional pipeline before chart suggestions.                               |
| `serve`                                        | `--host`          | `127.0.0.1`       | API bind host.                                                            |
| `serve`                                        | `--port`          | `8000`            | API bind port.                                                            |
| `serve`                                        | `--store`         | off               | Keep uploads in memory for `dataset_id` reuse.                            |
| `serve`                                        | `--cors-origin`   | none              | Allowed browser origin for CORS headers. Repeat for more than one.        |
| `serve`                                        | `--insecure`      | off               | Allow a non-loopback bind without a token. Use only on trusted networks.  |

Exit codes:

- `0` means success.
- `1` means an input, pipeline, load, or write error. The error prints to stderr with a code when available.
- `2` means bad command line arguments from `argparse`.

## Loader options

`LoadLimits` and `iter_records` or `load_records` control load behavior.

| Option        | Default            | Purpose                                                                            |
| ------------- | ------------------ | ---------------------------------------------------------------------------------- |
| `format`      | from file suffix   | Override the file format.                                                          |
| `encoding`    | detected           | Text encoding. The loader detects UTF-8, UTF-16, UTF-32, cp1252, and latin-1.      |
| `delimiter`   | detected           | CSV delimiter. The loader tries comma, semicolon, tab, and pipe.                   |
| `header`      | `True`             | Use the first CSV row as column names. When false, names are `column_1` and so on. |
| `sheet`       | first sheet        | Excel sheet name.                                                                  |
| `max_bytes`   | `52428800` (50 MB) | Byte limit. `0` disables the cap.                                                  |
| `max_rows`    | `None`             | Row limit. `None` or `0` disables the cap.                                         |
| `max_columns` | `10000`            | Column limit. `0` disables the cap.                                                |

CSV values are typed when they look like a canonical integer, float, or boolean. Empty cells become `None`. Values with leading zeros stay text. JSON and Excel keep their native types. Parquet needs the optional Polars engine and returns `missing_engine` when it is absent.

## API config

`ApiConfig` sets server behavior.

| Field                | Default                                             | Purpose                                                       |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| `max_upload_bytes`   | `5242880` (5 MB)                                    | Upload limit for files and request bodies.                    |
| `allowed_extensions` | `csv`, `json`, `jsonl`, `ndjson`, `xlsx`, `parquet` | Accepted upload file types.                                   |
| `store_enabled`      | `False`                                             | Keep uploads in memory. Off by default. No disk write occurs. |
| `max_store_items`    | `20`                                                | Oldest stored dataset is dropped after this count.            |
| `max_rows`           | `None`                                              | Row limit for each upload.                                    |
| `report_title`       | `Data kit report`                                   | HTML report title.                                            |
| `top_n`              | `10`                                                | Top value count for commentary rules.                         |
| `auth_token`         | `None`                                              | Optional bearer token. Falls back to `SD_DATA_KIT_TOKEN`.     |
| `allowed_origins`    | `()`                                                | Browser origins allowed to receive CORS headers.              |

When a token is set, every route requires `Authorization: Bearer <token>` or returns `401` with code `unauthorized`. The server refuses a non-loopback bind when no token is set unless `insecure=True` or `--insecure` is passed. CORS headers are off by default.

Row scope:

Pass `row_scope` to `DataKitApi(config, row_scope=hook)`. The hook receives lower-case request headers and a copy of rows. It returns only the rows the caller may see. Raise `RowScopeDenied` to return `403` with code `row_scope_denied`. Any other exception maps to the same `403` response. The hook runs on uploads and on stored dataset reads.

## Pipeline config

A pipeline is a JSON or YAML object with a non-empty `steps` list. The schema is `modules/data-kit/schemas/pipeline.schema.json`. Each step logs rows before, rows after, columns before, columns after, and a change summary.

| Step              | Required fields                               | Optional fields                | Notes                                                                                                                          |
| ----------------- | --------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `drop_duplicates` | `type`                                        | `subset`, `keep`               | `keep` is `first`, `last`, or `false`. `false` drops all rows in a duplicate group.                                            |
| `fill_missing`    | `type`                                        | `columns`, `strategy`, `value` | `strategy` is `value`, `mean`, `median`, or `mode`. Default is `value`.                                                        |
| `cast`            | `column`, `to`                                | `on_error`                     | `to` is `string`, `integer`, `number`, `boolean`, or `date`. `on_error` is `error` or `null`.                                  |
| `rename`          | `mapping`                                     | none                           | Map old column names to new names.                                                                                             |
| `filter`          | `column`, `operator`                          | `value`                        | Operators: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `contains`, `is_null`, `not_null`.                                      |
| `derive`          | `name`, `left`, `op`                          | `right`, `separator`, `digits` | Ops: `concat`, `add`, `subtract`, `multiply`, `divide`, `round`.                                                               |
| `join`            | `right`, and `on` or `left_on` and `right_on` | `how`, `suffix`                | `right` holds `rows` or `path` and optional `format`. `how` is `inner`, `left`, or `outer`.                                    |
| `group_aggregate` | `group_by`, `aggregations`                    | none                           | Aggregation ops: `count`, `sum`, `mean`, `min`, `max`, `distinct`. Use `as` for the output name. Use column `*` for row count. |

Dry run validates and runs each step for logs. It returns the original input rows in `PipelineResult`, and the API reply sets `dry_run` to `true`.

## Profiler and schema

`profile_records` returns `DatasetProfile`. Call `to_dict()` for JSON. The shape matches `modules/data-kit/schemas/profile.schema.json`. `PROFILE_SCHEMA_VERSION` is `1.0.0`.

Column fields: `name`, `count`, `missing`, `distinct`, `numeric`, `minimum`, `maximum`, `mean`, `inferred_type`, `missing_rate`, `median`, `stdev`, `quantiles`, `top_values`, `date_range`, and `non_null`.

Dataset fields: `schema_version`, `row_count`, `column_count`, `duplicate_rows`, `memory_estimate_bytes`, and `columns`.

## Commentary config

Commentary uses `modules/data-kit/core-py/src/sd_data_kit/templates/commentary_en.json`. `load_templates(locale)` falls back to `en` for unknown locales. `build_commentary(profile, rows, pipeline_result=None, top_n=10)` is deterministic. Same input gives same rank order and text. Insight output matches `modules/data-kit/schemas/commentary.schema.json`.

Commentary states facts from data. It does not claim causes. No AI provider, RAG, or network call is used.

## Engine selection

`create_engine(backend, rows=..., purpose=..., size_bytes=...)` is the internal engine boundary. Hosts call core functions and do not import engines.

| Backend  | Use                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------- |
| `auto`   | Pick from installed packages. Polars first for memory. DuckDB first for large files at 16 MB or more. |
| `polars` | In-memory frames. Needs `polars`.                                                                     |
| `duckdb` | Large files and SQL. Needs `duckdb`.                                                                  |
| `python` | Standard-library fallback. Always available.                                                          |
| `pandas` | Export only. Any analysis purpose raises `pandas_export_only`.                                        |

Missing optional engines raise `EngineUnavailableError` with code `engine_unavailable`.

## Shared config and TypeScript client

`createDataKitClient({ config })` loads `@sd-supermodules/shared` config and exposes `currency` as `defaultCurrency`. `createDataKitApiClient({ baseUrl, fetchImpl })` creates the generated OpenAPI client. The default base URL is `http://localhost:8000`. Use `fetchImpl` to inject a host fetch when needed.
