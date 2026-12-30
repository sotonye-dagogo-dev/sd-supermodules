import json
from pathlib import Path

import pytest

from sd_data_kit import cli
from sd_data_kit.export import export_excel


def write_inputs(tmp_path: Path) -> tuple[Path, Path]:
    data = tmp_path / "sales.csv"
    data.write_text(
        "region,date,amount,note\n"
        "Lagos,2026-01-01,100,\n"
        "Abuja,2026-01-02,250,paid\n"
        "Lagos,2026-02-01,150,paid\n",
        encoding="utf-8",
    )
    pipeline = tmp_path / "pipeline.yaml"
    pipeline.write_text(
        "steps:\n"
        "  - type: drop_duplicates\n"
        "  - type: fill_missing\n"
        "    columns: [note]\n"
        "    strategy: value\n"
        "    value: missing\n",
        encoding="utf-8",
    )
    return data, pipeline


def test_cli_help_text():
    with pytest.raises(SystemExit) as exit_info:
        cli.main(["--help"])
    assert exit_info.value.code == 0
    for command in ("profile", "clean", "report", "suggest-charts", "serve"):
        with pytest.raises(SystemExit) as command_exit:
            cli.main([command, "--help"])
        assert command_exit.value.code == 0


def test_cli_serve_refuses_public_bind_without_token(monkeypatch, capsys):
    monkeypatch.delenv("SD_DATA_KIT_TOKEN", raising=False)
    code = cli.main(["serve", "--host", "0.0.0.0", "--port", "0"])
    assert code == 1
    assert "Refusing to bind" in capsys.readouterr().err


def test_cli_profile_writes_json(tmp_path: Path, capsys):
    data, _ = write_inputs(tmp_path)
    code = cli.main(["profile", str(data), "--output", str(tmp_path / "out")])
    assert code == 0
    output = tmp_path / "out" / "profile.json"
    assert capsys.readouterr().out.strip() == str(output)
    payload = json.loads(output.read_text(encoding="utf-8"))
    assert payload["row_count"] == 3
    assert payload["column_count"] == 4
    assert payload["columns"][2]["inferred_type"] == "integer"
    assert payload["columns"][2]["mean"] == 500 / 3
    assert payload["columns"][3]["missing"] == 1


def test_cli_clean_dry_run_and_outputs(tmp_path: Path, capsys):
    data, pipeline = write_inputs(tmp_path)
    dry_out = tmp_path / "dry"
    code = cli.main(
        [
            "clean",
            str(data),
            "--pipeline",
            str(pipeline),
            "--output",
            str(dry_out),
            "--dry-run",
        ]
    )
    assert code == 0
    assert capsys.readouterr().out.strip() == str(dry_out / "clean-log.json")
    dry_log = json.loads((dry_out / "clean-log.json").read_text(encoding="utf-8"))
    assert dry_log["dry_run"] is True
    assert dry_log["row_count"] == 3
    assert not (dry_out / "cleaned.csv").exists()

    csv_out = tmp_path / "csv"
    assert (
        cli.main(["clean", str(data), "--pipeline", str(pipeline), "--output", str(csv_out)]) == 0
    )
    assert (
        (csv_out / "cleaned.csv").read_text(encoding="utf-8").startswith("region,date,amount,note")
    )
    assert "missing" in (csv_out / "cleaned.csv").read_text(encoding="utf-8")

    json_out = tmp_path / "json"
    assert (
        cli.main(
            [
                "clean",
                str(data),
                "--pipeline",
                str(pipeline),
                "--output",
                str(json_out),
                "--format",
                "csv",
                "--output-format",
                "json",
            ]
        )
        == 0
    )
    rows = json.loads((json_out / "cleaned.json").read_text(encoding="utf-8"))
    assert rows[0]["note"] == "missing"


def test_cli_suggest_charts_and_report(tmp_path: Path, capsys):
    data, pipeline = write_inputs(tmp_path)
    charts_out = tmp_path / "charts"
    assert (
        cli.main(
            [
                "suggest-charts",
                str(data),
                "--pipeline",
                str(pipeline),
                "--output",
                str(charts_out),
            ]
        )
        == 0
    )
    charts = json.loads((charts_out / "charts.json").read_text(encoding="utf-8"))
    assert charts
    assert all(chart["accessible"] for chart in charts)
    assert capsys.readouterr().out.strip() == str(charts_out / "charts.json")

    report_out = tmp_path / "report"
    assert (
        cli.main(
            [
                "report",
                str(data),
                "--pipeline",
                str(pipeline),
                "--output",
                str(report_out),
                "--title",
                "Quarterly report",
            ]
        )
        == 0
    )
    assert (report_out / "report.html").exists()
    assert (report_out / "report.xlsx").exists()
    assert (report_out / "report.csv").exists()
    assert (report_out / "profile.json").exists()
    assert (report_out / "commentary.json").exists()
    assert (report_out / "charts.json").exists()
    html_text = (report_out / "report.html").read_text(encoding="utf-8")
    assert "Quarterly report" in html_text
    assert capsys.readouterr().out.strip() == str(report_out / "report.html")


def test_cli_reads_excel_and_returns_error_codes(tmp_path: Path, capsys):
    path = export_excel([{"a": 1}, {"a": 2}], tmp_path / "data.xlsx")
    assert cli.main(["profile", str(path), "--output", str(tmp_path / "out")]) == 0
    assert (
        json.loads((tmp_path / "out" / "profile.json").read_text(encoding="utf-8"))["row_count"]
        == 2
    )

    missing_code = cli.main(["profile", str(tmp_path / "missing.csv")])
    assert missing_code == 1
    assert "error:" in capsys.readouterr().err

    bad_pipeline = tmp_path / "bad.json"
    bad_pipeline.write_text("{bad", encoding="utf-8")
    data, _ = write_inputs(tmp_path)
    bad_code = cli.main(
        ["clean", str(data), "--pipeline", str(bad_pipeline), "--output", str(tmp_path / "bad")]
    )
    assert bad_code == 1
    assert "parse_error" in capsys.readouterr().err

    bad_format = cli.main(["profile", str(data), "--format", "xml"])
    assert bad_format == 1
    assert "unsupported_format" in capsys.readouterr().err
