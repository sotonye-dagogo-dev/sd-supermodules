"""CSV, Excel, and HTML report exports."""

from __future__ import annotations

import csv
import html
import zipfile
from collections.abc import Iterable
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

from .commentary import CommentaryReport
from .errors import ExportError
from .profile import DatasetProfile

PDF_STATUS = "v1.1"


def _columns(rows: list[dict[str, Any]]) -> list[str]:
    names: list[str] = []
    for row in rows:
        for key in row:
            if key not in names:
                names.append(key)
    return names


def export_csv(
    rows: Iterable[dict[str, Any]],
    path: str | Path,
    *,
    columns: list[str] | None = None,
) -> Path:
    """Write CSV rows with a stable header. Consumes the iterator once."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    iterator = iter(rows)
    try:
        first = next(iterator)
    except StopIteration:
        header = columns or []
        try:
            with target.open("w", newline="", encoding="utf-8") as handle:
                if header:
                    csv.DictWriter(handle, fieldnames=header).writeheader()
        except OSError as exc:
            raise ExportError(f"cannot write CSV file: {exc}", code="write_error") from exc
        return target
    explicit_columns = columns is not None
    header = list(columns) if columns is not None else list(first.keys())
    allowed = set(header)
    try:
        with target.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=header, extrasaction="ignore")
            writer.writeheader()
            writer.writerow(first)
            for row_number, row in enumerate(iterator, start=2):
                if not explicit_columns:
                    extra = [key for key in row if key not in allowed]
                    if extra:
                        raise ExportError(
                            "CSV row "
                            f"{row_number} has new columns after the header: {', '.join(extra)}",
                            code="csv_shape_changed",
                        )
                writer.writerow(row)
    except OSError as exc:
        raise ExportError(f"cannot write CSV file: {exc}", code="write_error") from exc
    return target


def _column_letter(index: int) -> str:
    letters = ""
    number = index + 1
    while number:
        number, remainder = divmod(number - 1, 26)
        letters = chr(65 + remainder) + letters
    return letters


def _xml_cell(value: Any, reference: str) -> str:
    if value is None:
        return f'<c r="{reference}"/>'
    if isinstance(value, bool):
        return f'<c r="{reference}" t="b"><v>{1 if value else 0}</v></c>'
    if isinstance(value, (int, float)):
        return f'<c r="{reference}"><v>{value}</v></c>'
    text = escape(str(value))
    return f'<c r="{reference}" t="inlineStr"><is><t xml:space="preserve">{text}</t></is></c>'


def export_excel(rows: list[dict[str, Any]], path: str | Path) -> Path:
    """Write a minimal OOXML workbook without a third-party dependency."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    columns = _columns(rows)
    if not columns:
        columns = ["empty"]
    sheet_rows: list[str] = []
    header_cells = "".join(
        _xml_cell(column, f"{_column_letter(index)}1") for index, column in enumerate(columns)
    )
    sheet_rows.append(f'<row r="1">{header_cells}</row>')
    for row_index, row in enumerate(rows, start=2):
        cells = "".join(
            _xml_cell(row.get(column), f"{_column_letter(index)}{row_index}")
            for index, column in enumerate(columns)
        )
        sheet_rows.append(f'<row r="{row_index}">{cells}</row>')
    dimension = f"A1:{_column_letter(len(columns) - 1)}{max(len(rows) + 1, 1)}"
    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<dimension ref="{dimension}"/><sheetData>'
        + "".join(sheet_rows)
        + "</sheetData></worksheet>"
    )
    workbook_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>'
    )
    workbook_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        'Target="worksheets/sheet1.xml"/></Relationships>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="xl/workbook.xml"/></Relationships>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" '
        'ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        "</Types>"
    )
    try:
        with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("[Content_Types].xml", content_types)
            archive.writestr("_rels/.rels", root_rels)
            archive.writestr("xl/workbook.xml", workbook_xml)
            archive.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
            archive.writestr("xl/worksheets/sheet1.xml", sheet_xml)
    except OSError as exc:
        raise ExportError(f"cannot write Excel file: {exc}", code="write_error") from exc
    return target


def _svg_chart(spec: dict[str, Any], width: int = 640, height: int = 240) -> str:
    kind = spec.get("type")
    data = spec.get("data", [])
    title = html.escape(str(spec.get("title", "")))
    if not data:
        return f'<svg role="img" aria-label="{title}" viewBox="0 0 {width} {height}"></svg>'
    points: list[tuple[str, float, float | None]] = []
    if kind == "scatter":
        max_x = max(float(item.get("x", 0)) for item in data) or 1
        max_y = max(float(item.get("y", 0)) for item in data) or 1
        circles = []
        for item in data:
            x = 40 + (float(item.get("x", 0)) / max_x) * (width - 60)
            y = height - 30 - (float(item.get("y", 0)) / max_y) * (height - 50)
            circles.append(
                f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3" fill="var(--color-primary, #2563eb)"/>'
            )
        return (
            f'<svg role="img" aria-label="{title}" viewBox="0 0 {width} {height}">'
            f"<title>{title}</title>{''.join(circles)}</svg>"
        )
    for item in data:
        points.append(
            (
                str(item.get("label", "")),
                float(item.get("value", 0)),
                None,
            )
        )
    max_value = max((point[1] for point in points), default=1.0)
    if max_value <= 0:
        max_value = 1.0
    bar_width = max(8.0, (width - 60) / max(len(points), 1) - 4)
    if kind in {"bar", "histogram"}:
        shapes = []
        for index, (label, value, _) in enumerate(points):
            bar_height = (value / max_value) * (height - 60)
            x = 40 + index * (bar_width + 4)
            y = height - 30 - bar_height
            shapes.append(
                f'<rect x="{x:.1f}" y="{y:.1f}" width="{bar_width:.1f}" '
                f'height="{bar_height:.1f}" fill="var(--color-primary, #2563eb)">'
                f"<title>{html.escape(label)}: {value:g}</title></rect>"
            )
        return (
            f'<svg role="img" aria-label="{title}" viewBox="0 0 {width} {height}">'
            f"<title>{title}</title>{''.join(shapes)}</svg>"
        )
    step = (width - 60) / max(len(points) - 1, 1)
    coordinates = []
    for index, (_label, value, _) in enumerate(points):
        x = 40 + index * step
        y = height - 30 - (value / max_value) * (height - 60)
        coordinates.append(f"{x:.1f},{y:.1f}")
    return (
        f'<svg role="img" aria-label="{title}" viewBox="0 0 {width} {height}">'
        f'<title>{title}</title><polyline fill="none" stroke="var(--color-primary, #2563eb)" '
        f'stroke-width="2" points="{" ".join(coordinates)}"/></svg>'
    )


def build_html_report(
    profile: DatasetProfile,
    commentary: CommentaryReport | list[str],
    charts: list[dict[str, Any]],
    *,
    title: str = "Data kit report",
    rows: list[dict[str, Any]] | None = None,
) -> str:
    """Build a standalone HTML report with tokens, charts, and commentary."""
    lines = commentary.lines() if isinstance(commentary, CommentaryReport) else list(commentary)
    safe_title = html.escape(title)
    profile_rows = "".join(
        "<tr>"
        f"<td>{html.escape(column.name)}</td>"
        f"<td>{html.escape(column.inferred_type)}</td>"
        f"<td>{column.count}</td>"
        f"<td>{column.missing}</td>"
        f"<td>{column.distinct}</td>"
        f"<td>{html.escape(str(column.minimum))}</td>"
        f"<td>{html.escape(str(column.maximum))}</td>"
        f"<td>{'' if column.mean is None else html.escape(f'{column.mean:.4g}')}</td>"
        "</tr>"
        for column in profile.columns
    )
    commentary_items = "".join(f"<li>{html.escape(line)}</li>" for line in lines)
    chart_sections = "".join(
        f'<section class="chart"><h3>{html.escape(str(spec.get("title", "")))}</h3>'
        f'<p class="summary">{html.escape(str(spec.get("text_summary", "")))}</p>'
        f"{_svg_chart(spec)}</section>"
        for spec in charts
    )
    sample_rows = ""
    if rows:
        columns = _columns(rows)[:12]
        header = "".join(f"<th>{html.escape(str(name))}</th>" for name in columns)
        body = "".join(
            "<tr>"
            + "".join(
                f"<td>{html.escape('' if row.get(name) is None else str(row.get(name)))}</td>"
                for name in columns
            )
            + "</tr>"
            for row in rows[:20]
        )
        sample_rows = (
            f'<section class="sample"><h2>Sample rows</h2><table><thead><tr>{header}</tr></thead>'
            f"<tbody>{body}</tbody></table></section>"
        )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{safe_title}</title>
<style>
:root {{
  --color-background: #f8fafc;
  --color-surface: #ffffff;
  --color-text-primary: #0f172a;
  --color-text-muted: #475569;
  --color-border: #7c8ca3;
  --color-primary: #2563eb;
  --spacing-4: 16px;
  --spacing-6: 24px;
  --radius-md: 8px;
  --font-sans: ui-sans-serif, system-ui, sans-serif;
}}
body {{
  margin: 0;
  padding: var(--spacing-6);
  background: var(--color-background);
  color: var(--color-text-primary);
  font-family: var(--font-sans);
  line-height: 1.5;
}}
main {{ max-width: 960px; margin: 0 auto; }}
section {{
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--spacing-4);
  margin-bottom: var(--spacing-4);
}}
table {{ width: 100%; border-collapse: collapse; font-size: 14px; }}
th, td {{ border-bottom: 1px solid var(--color-border); padding: 6px; text-align: left; }}
.summary {{ color: var(--color-text-muted); }}
@media (max-width: 640px) {{
  body {{ padding: var(--spacing-4); }}
  table {{ display: block; overflow-x: auto; }}
}}
@media (prefers-reduced-motion: reduce) {{
  * {{ transition: none !important; animation: none !important; }}
}}
</style>
</head>
<body>
<main>
<h1>{safe_title}</h1>
<section>
<h2>Overview</h2>
<p>Rows: {profile.row_count}. Columns: {len(profile.columns)}.
Duplicate rows: {profile.duplicate_rows}.</p>
<table>
<thead><tr><th>Column</th><th>Type</th><th>Count</th><th>Missing</th><th>Distinct</th>
<th>Min</th><th>Max</th><th>Mean</th></tr></thead>
<tbody>{profile_rows}</tbody>
</table>
</section>
<section>
<h2>Commentary</h2>
<ul>{commentary_items}</ul>
</section>
{chart_sections}
{sample_rows}
</main>
</body>
</html>
"""


def export_html_report(
    profile: DatasetProfile,
    commentary: CommentaryReport | list[str],
    charts: list[dict[str, Any]],
    path: str | Path,
    *,
    title: str = "Data kit report",
    rows: list[dict[str, Any]] | None = None,
) -> Path:
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    text = build_html_report(profile, commentary, charts, title=title, rows=rows)
    try:
        target.write_text(text, encoding="utf-8")
    except OSError as exc:
        raise ExportError(f"cannot write HTML report: {exc}", code="write_error") from exc
    return target
