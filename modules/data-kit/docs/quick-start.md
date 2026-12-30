# Quick Start

This guide covers the Python CLI, the HTTP API, and the generated TypeScript client. The data kit is deterministic. It makes no AI call and no network call.

## Requirements

- Python 3.11 or later.
- Node 20 or later for the TypeScript client.
- Optional engines: Polars for in-memory work and Parquet, DuckDB for large files and SQL, pandas for export only. The pure Python fallback has no extra package.

## Run from the repo

Use the Python module path from the repo root. You can also run `python3 -m pip install -e modules/data-kit/core-py` to get the `sd-data-kit` command.

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit --help
```

## CLI quick start

Profile a sample dataset:

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit profile \
  modules/data-kit/samples/sales.csv \
  --output /tmp/data-kit-out
```

The command writes `/tmp/data-kit-out/profile.json` and prints the path.

Clean rows with a YAML pipeline:

```bash
cat > /tmp/data-kit-clean.yaml <<'YAML'
steps:
  - type: fill_missing
    columns: [quantity]
    strategy: mean
  - type: filter
    column: amount
    operator: gte
    value: 30000
  - type: group_aggregate
    group_by: [region]
    aggregations:
      - column: amount
        op: sum
        as: total_amount
YAML

PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit clean \
  modules/data-kit/samples/sales.csv \
  --pipeline /tmp/data-kit-clean.yaml \
  --output /tmp/data-kit-clean-out
```

The command writes `clean-log.json` and `cleaned.csv`. Add `--dry-run` to write only `clean-log.json`. Add `--output-format json` to write `cleaned.json`.

Write a report with charts and commentary:

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit report \
  modules/data-kit/samples/sales.csv \
  --title "Sales report" \
  --output /tmp/data-kit-report
```

The folder has `report.html`, `report.xlsx`, `report.csv`, `profile.json`, `commentary.json`, and `charts.json`.

Write chart specs only:

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit suggest-charts \
  modules/data-kit/samples/support-tickets.json \
  --output /tmp/data-kit-charts
```

## HTTP API quick start

Start the local API:

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit serve --host 127.0.0.1 --port 8000
```

The default server keeps no upload. Add `--store` to keep uploads in memory and get a `dataset_id`.

For a shared host, set `SD_DATA_KIT_TOKEN` and send an `Authorization: Bearer <token>` header on each request. The server refuses a non-loopback bind without a token unless you pass `--insecure`. CORS headers stay off until you pass `--cors-origin` or set `ApiConfig.allowed_origins`.

Check health and upload a file:

```bash
curl http://127.0.0.1:8000/health
curl -F file=@modules/data-kit/samples/sales.csv http://127.0.0.1:8000/v1/datasets
```

With `--store`, use the returned `dataset_id` for later calls:

```bash
curl -H "content-type: application/json" \
  -d '{"dataset_id":"ds-1"}' \
  http://127.0.0.1:8000/v1/profile

curl -H "content-type: application/json" \
  -d '{"dataset_id":"ds-1"}' \
  -o /tmp/data-kit-report.html \
  "http://127.0.0.1:8000/v1/report?format=html"
```

Send the file on every request when storage is off. Use multipart fields `file`, `pipeline`, and `dry_run` for `/v1/pipeline`.

## TypeScript client quick start

```ts
import { createDataKitApiClient } from "@sd-supermodules/data-kit-client";

const client = createDataKitApiClient({ baseUrl: "http://127.0.0.1:8000" });
const health = await client.getHealth();
console.log(health.status);

const uploaded = await client.uploadDataset({
  file: "region,amount\nLagos,100\nAbuja,250\n",
  filename: "sales.csv",
});
console.log(uploaded.profile?.row_count);

const charts = await client.getChartSpecs({
  file: "region,amount\nLagos,100\nAbuja,250\n",
  filename: "sales.csv",
});
console.log(charts.charts);

const report = await client.downloadReport(
  { file: "region,amount\nLagos,100\nAbuja,250\n", filename: "sales.csv" },
  { format: "csv" },
);
console.log(new TextDecoder().decode(report.data));
```

## Sample datasets

Three ready datasets and their expected output live under `modules/data-kit/samples/`:

| Dataset                 | Format                                           | Expected output                                  |
| ----------------------- | ------------------------------------------------ | ------------------------------------------------ |
| `sales.csv`             | CSV with dates, regions, categories, and numbers | `samples/expected/sales.expected.json`           |
| `support-tickets.json`  | JSON array with a missing value and dates        | `samples/expected/support-tickets.expected.json` |
| `sensor-readings.jsonl` | JSON Lines with two sensors and timestamps       | `samples/expected/sensor-readings.expected.json` |

The test `modules/data-kit/core-py/tests/test_samples.py` compares each sample output to its expected file.
