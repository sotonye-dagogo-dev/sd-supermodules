"""Benchmark DuckDB, Polars, and pandas on small, medium, and large CSV files.

Run:
    python3 modules/data-kit/benchmarks/engine_benchmark.py
    python3 modules/data-kit/benchmarks/engine_benchmark.py --json results.json
"""

from __future__ import annotations

import argparse
import csv
import json
import random
import subprocess
import sys
import tempfile
import time
from pathlib import Path

SIZES = {"small": 5_000, "medium": 250_000, "large": 1_000_000}
REGIONS = ["Lagos", "Abuja", "Kano", "Ibadan", "Port Harcourt"]
CATEGORIES = ["food", "transport", "rent", "utilities", "other"]


def generate_dataset(path: Path, rows: int) -> None:
    rng = random.Random(42)
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["id", "region", "category", "amount", "quantity"])
        for index in range(rows):
            writer.writerow(
                [
                    index,
                    REGIONS[index % len(REGIONS)],
                    CATEGORIES[rng.randrange(len(CATEGORIES))],
                    rng.randrange(100, 10_000),
                    rng.randrange(1, 8),
                ]
            )


def read_rss_mb() -> float:
    try:
        with Path("/proc/self/status").open(encoding="utf-8") as handle:
            for line in handle:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1]) / 1024.0
    except OSError:
        pass
    return 0.0


def run_duckdb(csv_path: str) -> dict[str, object]:
    import duckdb

    before = read_rss_mb()
    start = time.perf_counter()
    con = duckdb.connect()
    con.execute("CREATE TABLE data AS SELECT * FROM read_csv_auto(?)", [csv_path])
    load_ms = (time.perf_counter() - start) * 1000
    after_load = read_rss_mb()

    start = time.perf_counter()
    result = con.execute(
        "SELECT region, COUNT(*) AS rows, SUM(amount) AS total "
        "FROM data WHERE amount > 100 GROUP BY region ORDER BY region"
    ).fetchall()
    query_ms = (time.perf_counter() - start) * 1000
    total = con.execute("SELECT COUNT(*), SUM(amount) FROM data").fetchone()
    return {
        "load_ms": round(load_ms, 2),
        "query_ms": round(query_ms, 2),
        "memory_mb": round(max(after_load - before, 0.0), 2),
        "rows": int(total[0]),
        "sum_amount": int(total[1]),
        "groups": [[row[0], int(row[1]), int(row[2])] for row in result],
    }


def run_polars(csv_path: str) -> dict[str, object]:
    import polars as pl

    before = read_rss_mb()
    start = time.perf_counter()
    frame = pl.read_csv(csv_path)
    load_ms = (time.perf_counter() - start) * 1000
    after_load = read_rss_mb()

    start = time.perf_counter()
    grouped = (
        frame.filter(pl.col("amount") > 100)
        .group_by("region")
        .agg(pl.len().alias("rows"), pl.col("amount").sum().alias("total"))
        .sort("region")
    )
    query_ms = (time.perf_counter() - start) * 1000
    return {
        "load_ms": round(load_ms, 2),
        "query_ms": round(query_ms, 2),
        "memory_mb": round(max(after_load - before, 0.0), 2),
        "rows": frame.height,
        "sum_amount": int(frame.select(pl.col("amount").sum()).item()),
        "groups": [
            [row["region"], int(row["rows"]), int(row["total"])]
            for row in grouped.to_dicts()
        ],
    }


def run_pandas(csv_path: str) -> dict[str, object]:
    import pandas as pd

    before = read_rss_mb()
    start = time.perf_counter()
    frame = pd.read_csv(csv_path)
    load_ms = (time.perf_counter() - start) * 1000
    after_load = read_rss_mb()

    start = time.perf_counter()
    grouped = (
        frame[frame["amount"] > 100]
        .groupby("region", as_index=False)
        .agg(rows=("amount", "size"), total=("amount", "sum"))
        .sort_values("region")
    )
    query_ms = (time.perf_counter() - start) * 1000
    return {
        "load_ms": round(load_ms, 2),
        "query_ms": round(query_ms, 2),
        "memory_mb": round(max(after_load - before, 0.0), 2),
        "rows": len(frame),
        "sum_amount": int(frame["amount"].sum()),
        "groups": [
            [row["region"], int(row["rows"]), int(row["total"])]
            for _, row in grouped.iterrows()
        ],
    }


ENGINES = {"duckdb": run_duckdb, "polars": run_polars, "pandas": run_pandas}


def run_single(engine: str, csv_path: str) -> dict[str, object]:
    started = time.perf_counter()
    result = ENGINES[engine](csv_path)
    result["total_ms"] = round((time.perf_counter() - started) * 1000, 2)
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", dest="json_path")
    parser.add_argument("--single", choices=sorted(ENGINES))
    parser.add_argument("--csv")
    parser.add_argument("--sizes", default="small,medium,large")
    args = parser.parse_args()

    if args.single:
        if not args.csv:
            parser.error("--single requires --csv")
        print(json.dumps(run_single(args.single, args.csv)))
        return 0

    selected = [name.strip() for name in args.sizes.split(",") if name.strip()]
    results: dict[str, dict[str, object]] = {}

    with tempfile.TemporaryDirectory() as temp_dir:
        for size_name in selected:
            rows = SIZES[size_name]
            csv_path = Path(temp_dir) / f"{size_name}.csv"
            generate_dataset(csv_path, rows)
            results[size_name] = {"rows": rows, "engines": {}}
            for engine in ENGINES:
                completed = subprocess.run(
                    [
                        sys.executable,
                        str(Path(__file__).resolve()),
                        "--single",
                        engine,
                        "--csv",
                        str(csv_path),
                    ],
                    check=True,
                    capture_output=True,
                    text=True,
                )
                results[size_name]["engines"][engine] = json.loads(completed.stdout)

    print("| size | rows | engine | load ms | query ms | total ms | memory MB |")
    print("| --- | ---: | --- | ---: | ---: | ---: | ---: |")
    for size_name, data in results.items():
        for engine, metrics in data["engines"].items():
            print(
                f"| {size_name} | {data['rows']} | {engine} | "
                f"{metrics['load_ms']} | {metrics['query_ms']} | {metrics['total_ms']} | "
                f"{metrics['memory_mb']} |"
            )

    if args.json_path:
        Path(args.json_path).write_text(json.dumps(results, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
