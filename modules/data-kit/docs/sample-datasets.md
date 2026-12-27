# Sample Datasets

The `modules/data-kit/samples/` folder has three datasets. Each dataset has a full expected output file under `samples/expected/`. The expected file covers the profile, commentary report, and chart specs. `test_samples.py` checks exact equality.

## 1. `sales.csv`

Twelve sales rows over four months. Columns: `order_date`, `region`, `category`, `amount`, `quantity`. The file has one empty `quantity` cell. The loader types numbers as numbers.

Expected output: `samples/expected/sales.expected.json`.

Highlights:

- 12 rows and 5 columns.
- `quantity` has one missing value.
- 7 suggested charts: 2 histograms, 2 bar charts, 2 line charts, and 1 scatter chart.
- 10 commentary insights, including a trend, seasonality, correlation, skew, concentration, and missing data.

Try:

```bash
PYTHONPATH=modules/data-kit/core-py/src python3 -m sd_data_kit report \
  modules/data-kit/samples/sales.csv \
  --title "Sales report" \
  --output /tmp/data-kit-sales
```

## 2. `support-tickets.json`

Ten support tickets as a JSON array. Columns: `ticket_id`, `channel`, `priority`, `opened_at`, `response_hours`, `resolved`. One ticket has no `response_hours`.

Expected output: `samples/expected/support-tickets.expected.json`.

Highlights:

- 10 rows and 6 columns.
- `response_hours` has one missing value and one potential outlier.
- 6 suggested charts: 1 histogram, 4 bar charts, and 1 line chart.
- 10 commentary insights, including skew, outliers, missing data, and category summaries.

## 3. `sensor-readings.jsonl`

Twelve sensor readings in JSON Lines format. Columns: `recorded_at`, `sensor`, `temperature`, `humidity`. The rows cover two sensors over two days.

Expected output: `samples/expected/sensor-readings.expected.json`.

Highlights:

- 12 rows and 4 columns.
- 5 suggested charts: 2 histograms, 1 bar chart, and 2 line charts.
- 4 commentary insights, including trend and concentration.

## Rebuild expected files

After a deliberate change to the profile, commentary, or chart rules, rebuild the expected files and review the diff:

```bash
python3 - <<'PY'
import json
from pathlib import Path
import sys

sys.path.insert(0, "modules/data-kit/core-py/src")
from sd_data_kit import build_commentary, load_records, profile_records, suggest_charts

samples = Path("modules/data-kit/samples")
for name in ("sales.csv", "support-tickets.json", "sensor-readings.jsonl"):
    rows = load_records(samples / name)
    profile = profile_records(rows)
    payload = {
        "source": name,
        "row_count": len(rows),
        "profile": profile.to_dict(),
        "commentary": build_commentary(profile, rows).to_dict(),
        "charts": suggest_charts(profile, rows),
    }
    target = samples / "expected" / f"{Path(name).stem}.expected.json"
    target.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
PY
```
