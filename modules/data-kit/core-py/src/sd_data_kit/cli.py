"""Command line interface for the data kit core."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from .api import ApiConfig, DataKitApi, serve
from .charts import suggest_charts
from .commentary import build_commentary
from .errors import DataKitError
from .export import export_csv, export_excel, export_html_report
from .loaders import load_records
from .pipeline import run_pipeline
from .profile import profile_records


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="sd-data-kit",
        description="Deterministic data profiling, cleaning, charts, and reports. No AI.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)
    profile_parser = subparsers.add_parser("profile", help="Profile a dataset to a folder")
    profile_parser.add_argument("input", help="Input file path")
    profile_parser.add_argument("--output", default="out", help="Output folder")
    profile_parser.add_argument("--format", help="Input format override")

    clean_parser = subparsers.add_parser("clean", help="Run a cleaning pipeline")
    clean_parser.add_argument("input", help="Input file path")
    clean_parser.add_argument("--pipeline", required=True, help="Pipeline JSON or YAML path")
    clean_parser.add_argument("--output", default="out", help="Output folder")
    clean_parser.add_argument(
        "--dry-run", action="store_true", help="Show effects without writing rows"
    )
    clean_parser.add_argument("--format", help="Input format override")
    clean_parser.add_argument(
        "--output-format", choices=["csv", "json"], default="csv", help="Output format"
    )

    report_parser = subparsers.add_parser("report", help="Write an HTML report to a folder")
    report_parser.add_argument("input", help="Input file path")
    report_parser.add_argument("--output", default="out", help="Output folder")
    report_parser.add_argument("--pipeline", help="Optional pipeline JSON or YAML path")
    report_parser.add_argument("--title", default="Data kit report", help="Report title")
    report_parser.add_argument("--format", help="Input format override")

    charts_parser = subparsers.add_parser(
        "suggest-charts", help="Write suggested chart specs to a folder"
    )
    charts_parser.add_argument("input", help="Input file path")
    charts_parser.add_argument("--output", default="out", help="Output folder")
    charts_parser.add_argument("--pipeline", help="Optional pipeline JSON or YAML path")
    charts_parser.add_argument("--format", help="Input format override")

    serve_parser = subparsers.add_parser("serve", help="Run the local HTTP API")
    serve_parser.add_argument("--host", default="127.0.0.1", help="Bind host")
    serve_parser.add_argument("--port", type=int, default=8000, help="Bind port")
    serve_parser.add_argument(
        "--store", action="store_true", help="Keep uploaded datasets in memory"
    )
    serve_parser.add_argument(
        "--cors-origin",
        action="append",
        default=[],
        help="Allowed browser origin for CORS. Repeat for more than one.",
    )
    serve_parser.add_argument(
        "--insecure",
        action="store_true",
        help="Allow a non-loopback bind without a bearer token. Use with care.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "serve":
            api = DataKitApi(
                ApiConfig(
                    store_enabled=args.store,
                    allowed_origins=tuple(args.cors_origin),
                )
            )
            serve(args.host, args.port, api=api, insecure=args.insecure)
            return 0
        rows = load_records(args.input, format=getattr(args, "format", None))
        output = Path(args.output)
        if args.command == "profile":
            profile = profile_records(rows)
            _write_json(output / "profile.json", profile.to_dict())
            print(output / "profile.json")
            return 0
        if args.command == "clean":
            result = run_pipeline(rows, args.pipeline, dry_run=args.dry_run)
            log_path = output / "clean-log.json"
            _write_json(
                log_path,
                {
                    "dry_run": result.dry_run,
                    "row_count": len(result.rows),
                    "logs": [log.to_dict() for log in result.logs],
                },
            )
            if args.dry_run:
                print(log_path)
                return 0
            if args.output_format == "json":
                target = output / "cleaned.json"
                _write_json(target, [dict(row) for row in result.rows])
            else:
                target = export_csv(result.rows, output / "cleaned.csv")
            print(target)
            return 0
        if args.command in {"report", "suggest-charts"}:
            pipeline_result = None
            active_rows = rows
            if args.pipeline:
                pipeline_result = run_pipeline(rows, args.pipeline)
                active_rows = [dict(row) for row in pipeline_result.rows]
            profile = profile_records(active_rows)
            charts = suggest_charts(profile, active_rows)
            if args.command == "suggest-charts":
                _write_json(output / "charts.json", charts)
                print(output / "charts.json")
                return 0
            commentary = build_commentary(profile, active_rows, pipeline_result)
            _write_json(output / "profile.json", profile.to_dict())
            _write_json(output / "commentary.json", commentary.to_dict())
            _write_json(output / "charts.json", charts)
            report_path = export_html_report(
                profile,
                commentary,
                charts,
                output / "report.html",
                title=args.title,
                rows=active_rows,
            )
            export_excel(active_rows, output / "report.xlsx")
            export_csv(active_rows, output / "report.csv")
            print(report_path)
            return 0
    except DataKitError as exc:
        print(f"error: {exc.message} ({exc.code})", file=sys.stderr)
        return 1
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
