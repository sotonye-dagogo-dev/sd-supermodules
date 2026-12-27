import csv
import zipfile
from pathlib import Path

import pytest

from sd_data_kit import (
    PDF_STATUS,
    ExportError,
    build_commentary,
    build_html_report,
    export_csv,
    export_excel,
    export_html_report,
    profile_records,
    suggest_charts,
)


def sample_rows():
    return [
        {"region": "Lagos", "amount": 100, "note": "a < b & c"},
        {"region": "Abuja", "amount": 250, "note": None},
        {"region": "Lagos", "amount": 150, "note": "paid"},
    ]


def test_export_csv_roundtrip_and_empty_columns(tmp_path: Path):
    path = export_csv(sample_rows(), tmp_path / "rows.csv")
    with path.open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert rows[0] == {"region": "Lagos", "amount": "100", "note": "a < b & c"}
    empty = export_csv([], tmp_path / "empty.csv", columns=["region", "amount"])
    assert empty.read_text(encoding="utf-8") == "region,amount\n"
    plain_empty = export_csv([], tmp_path / "plain.csv")
    assert plain_empty.read_text(encoding="utf-8") == ""


def test_export_csv_rejects_changing_headers(tmp_path: Path):
    rows = [{"a": 1}, {"a": 2, "b": 3}]
    with pytest.raises(ExportError) as error:
        export_csv(rows, tmp_path / "bad.csv")
    assert error.value.code == "csv_shape_changed"
    with pytest.raises(ExportError):
        export_csv([{"a": 1}], tmp_path)


def test_export_excel_contains_expected_parts(tmp_path: Path):
    path = tmp_path / "rows.xlsx"
    export_excel(sample_rows(), path)
    with zipfile.ZipFile(path) as archive:
        names = set(archive.namelist())
        sheet = archive.read("xl/worksheets/sheet1.xml").decode("utf-8")
    assert {
        "[Content_Types].xml",
        "_rels/.rels",
        "xl/workbook.xml",
        "xl/_rels/workbook.xml.rels",
        "xl/worksheets/sheet1.xml",
    } == names
    assert "a &lt; b &amp; c" in sheet
    assert 't="inlineStr"' in sheet
    empty = tmp_path / "empty.xlsx"
    export_excel([], empty)
    with zipfile.ZipFile(empty) as archive:
        assert "empty" in archive.read("xl/worksheets/sheet1.xml").decode("utf-8")


def test_html_report_escapes_and_includes_charts_and_rows():
    rows = sample_rows()
    profile = profile_records(rows)
    commentary = build_commentary(profile, rows)
    charts = suggest_charts(profile, rows)
    html_text = build_html_report(
        profile,
        commentary,
        charts,
        title="<Sales & more>",
        rows=rows,
    )
    assert "&lt;Sales &amp; more&gt;" in html_text
    assert "a &lt; b &amp; c" in html_text
    assert "Commentary" in html_text
    assert "Sample rows" in html_text
    assert "--color-primary" in html_text
    assert 'role="img"' in html_text
    assert "text_summary" not in html_text
    assert "Dataset has 3 rows" not in html_text or commentary.insights

    legacy = build_html_report(profile, ["Line one"], [])
    assert "<li>Line one</li>" in legacy
    empty_chart = build_html_report(
        profile,
        ["Line"],
        [
            {
                "format": "sd-chart-spec/1",
                "type": "bar",
                "title": "Empty chart",
                "data": [],
                "encoding": {"x": "label", "y": "value"},
                "accessible": True,
                "text_summary": "Empty chart has no data.",
            },
            {
                "format": "sd-chart-spec/1",
                "type": "scatter",
                "title": "Points",
                "data": [{"x": 1, "y": 2}],
                "encoding": {"x": "a", "y": "b"},
                "accessible": True,
                "text_summary": "Points scatter summary.",
            },
            {
                "format": "sd-chart-spec/1",
                "type": "line",
                "title": "Line",
                "data": [{"label": "a", "value": 1}, {"label": "b", "value": 2}],
                "encoding": {"x": "label", "y": "value"},
                "accessible": True,
                "text_summary": "Line summary text.",
            },
        ],
    )
    assert "<circle" in empty_chart
    assert "<polyline" in empty_chart


def test_export_html_report_writes_file_and_handles_write_error(tmp_path: Path):
    rows = sample_rows()
    profile = profile_records(rows)
    path = export_html_report(
        profile,
        build_commentary(profile, rows),
        suggest_charts(profile, rows),
        tmp_path / "report.html",
        rows=rows,
    )
    assert path.read_text(encoding="utf-8").startswith("<!doctype html>")
    with pytest.raises(ExportError) as error:
        export_html_report(profile, [], [], tmp_path)
    assert error.value.code == "write_error"
    assert PDF_STATUS == "v1.1"


def test_export_csv_consumes_generators_once(tmp_path: Path):
    def rows():
        yield {"a": 1}
        yield {"a": 2}

    path = export_csv(rows(), tmp_path / "stream.csv")
    assert path.read_text(encoding="utf-8") == "a\n1\n2\n"
    with pytest.raises(ExportError) as error:
        export_csv([{"a": 1}], tmp_path)
    assert error.value.code == "write_error"
