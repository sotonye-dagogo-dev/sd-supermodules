"""UI-agnostic chart specifications in a small own JSON format."""

from __future__ import annotations

from collections import Counter
from typing import Any

from .profile import DatasetProfile

CHART_FORMAT = "sd-chart-spec/1"


def _summary(kind: str, title: str, points: list[tuple[str, float]]) -> str:
    if not points:
        return f"{title}: no data."
    top = max(points, key=lambda item: item[1])
    label = "point" if len(points) == 1 else "points"
    return f"{title}: {kind} chart with {len(points)} {label}. Highest is {top[0]} at {top[1]}."


def build_bar_chart_spec(
    title: str, labels: list[str], values: list[int | float]
) -> dict[str, Any]:
    if len(labels) != len(values):
        raise ValueError("labels and values must have the same length")
    if not labels:
        raise ValueError("chart needs at least one category")
    data = [{"label": label, "value": value} for label, value in zip(labels, values, strict=True)]
    return {
        "format": CHART_FORMAT,
        "type": "bar",
        "title": title,
        "data": data,
        "encoding": {"x": "label", "y": "value"},
        "accessible": True,
        "text_summary": _summary(
            "bar",
            title,
            [(label, float(value)) for label, value in zip(labels, values, strict=True)],
        ),
    }


def build_line_chart_spec(
    title: str, labels: list[str], values: list[int | float]
) -> dict[str, Any]:
    if len(labels) != len(values):
        raise ValueError("labels and values must have the same length")
    if not labels:
        raise ValueError("chart needs at least one point")
    data = [{"label": label, "value": value} for label, value in zip(labels, values, strict=True)]
    return {
        "format": CHART_FORMAT,
        "type": "line",
        "title": title,
        "data": data,
        "encoding": {"x": "label", "y": "value"},
        "accessible": True,
        "text_summary": _summary(
            "line",
            title,
            [(label, float(value)) for label, value in zip(labels, values, strict=True)],
        ),
    }


def build_histogram_spec(
    title: str, labels: list[str], values: list[int | float]
) -> dict[str, Any]:
    spec = build_bar_chart_spec(title, labels, values)
    spec["type"] = "histogram"
    spec["text_summary"] = _summary(
        "histogram",
        title,
        [(label, float(value)) for label, value in zip(labels, values, strict=True)],
    )
    return spec


def build_scatter_chart_spec(
    title: str, x_label: str, y_label: str, points: list[tuple[float, float]]
) -> dict[str, Any]:
    if not points:
        raise ValueError("scatter chart needs at least one point")
    label = "point" if len(points) == 1 else "points"
    return {
        "format": CHART_FORMAT,
        "type": "scatter",
        "title": title,
        "data": [{"x": x, "y": y} for x, y in points],
        "encoding": {"x": x_label, "y": y_label},
        "accessible": True,
        "text_summary": f"{title}: scatter chart with {len(points)} {label}.",
    }


def validate_chart_spec(spec: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if spec.get("format") != CHART_FORMAT:
        errors.append(f"format must be {CHART_FORMAT}")
    if spec.get("type") not in {"bar", "line", "histogram", "scatter"}:
        errors.append("type must be bar, line, histogram, or scatter")
    if not isinstance(spec.get("title"), str) or not spec.get("title"):
        errors.append("title is required")
    data = spec.get("data")
    if not isinstance(data, list) or not data:
        errors.append("data must be a non-empty list")
    else:
        for index, point in enumerate(data):
            if not isinstance(point, dict):
                errors.append(f"data[{index}] must be an object")
            elif spec.get("type") == "scatter":
                if "x" not in point or "y" not in point:
                    errors.append(f"data[{index}] needs x and y")
            elif "label" not in point or "value" not in point:
                errors.append(f"data[{index}] needs label and value")
    if spec.get("accessible") is not True:
        errors.append("accessible must be true")
    summary = spec.get("text_summary")
    if not isinstance(summary, str) or len(summary) < 8:
        errors.append("text_summary is required")
    return errors


def _numeric_pairs(rows: list[dict[str, Any]], left: str, right: str) -> list[tuple[float, float]]:
    pairs: list[tuple[float, float]] = []
    for row in rows:
        x = row.get(left)
        y = row.get(right)
        if (
            isinstance(x, (int, float))
            and not isinstance(x, bool)
            and isinstance(y, (int, float))
            and not isinstance(y, bool)
        ):
            pairs.append((float(x), float(y)))
    return pairs


def _correlation(left: list[float], right: list[float]) -> float:
    if len(left) < 3 or len(left) != len(right):
        return 0.0
    mean_left = sum(left) / len(left)
    mean_right = sum(right) / len(right)
    numerator = sum((x - mean_left) * (y - mean_right) for x, y in zip(left, right, strict=True))
    denom_left = sum((x - mean_left) ** 2 for x in left) ** 0.5
    denom_right = sum((y - mean_right) ** 2 for y in right) ** 0.5
    if denom_left == 0 or denom_right == 0:
        return 0.0
    return numerator / (denom_left * denom_right)


def suggest_charts(
    profile: DatasetProfile,
    rows: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Suggest charts from profile facts and optional rows."""
    specs: list[dict[str, Any]] = []
    numeric_columns = [column for column in profile.columns if column.numeric]
    date_columns = [
        column for column in profile.columns if column.inferred_type in {"date", "datetime"}
    ]
    category_columns = [
        column
        for column in profile.columns
        if column.inferred_type in {"string", "boolean", "integer"}
        and 1 < column.distinct <= 25
        and not column.numeric
    ]
    data = rows or []

    if data:
        for column in numeric_columns:
            values = [
                float(row[column.name])
                for row in data
                if isinstance(row.get(column.name), (int, float))
                and not isinstance(row.get(column.name), bool)
            ]
            if len(values) < 2:
                continue
            low = min(values)
            high = max(values)
            if low == high:
                specs.append(
                    build_histogram_spec(
                        f"Distribution of {column.name}", [f"{low:g}"], [len(values)]
                    )
                )
                continue
            bins = 5
            width = (high - low) / bins
            counts = [0] * bins
            for value in values:
                index = min(int((value - low) / width), bins - 1)
                counts[index] += 1
            labels = [
                f"{low + index * width:.2f} to {low + (index + 1) * width:.2f}"
                for index in range(bins)
            ]
            specs.append(build_histogram_spec(f"Distribution of {column.name}", labels, counts))

        for column in category_columns:
            counts = Counter(
                str(row.get(column.name)) for row in data if row.get(column.name) is not None
            )
            if not counts:
                continue
            ordered = sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:15]
            specs.append(
                build_bar_chart_spec(
                    f"Count by {column.name}",
                    [item[0] for item in ordered],
                    [item[1] for item in ordered],
                )
            )

        for date_column in date_columns:
            for numeric_column in numeric_columns:
                grouped: dict[str, float] = {}
                for row in data:
                    date_value = row.get(date_column.name)
                    number = row.get(numeric_column.name)
                    if (
                        date_value is None
                        or not isinstance(number, (int, float))
                        or isinstance(number, bool)
                    ):
                        continue
                    key = str(date_value)[:10]
                    grouped[key] = grouped.get(key, 0.0) + float(number)
                if len(grouped) >= 2:
                    labels = sorted(grouped)
                    specs.append(
                        build_line_chart_spec(
                            f"{numeric_column.name} over {date_column.name}",
                            labels,
                            [grouped[label] for label in labels],
                        )
                    )

        for left_index, left_column in enumerate(numeric_columns):
            for right_column in numeric_columns[left_index + 1 :]:
                pairs = _numeric_pairs(data, left_column.name, right_column.name)
                correlation = _correlation([pair[0] for pair in pairs], [pair[1] for pair in pairs])
                if abs(correlation) >= 0.5:
                    specs.append(
                        build_scatter_chart_spec(
                            f"{left_column.name} vs {right_column.name}",
                            left_column.name,
                            right_column.name,
                            pairs,
                        )
                    )
    else:
        for column in profile.columns:
            if column.inferred_type not in {"string", "boolean"} or column.distinct < 2:
                continue
            if column.top_values:
                specs.append(
                    build_bar_chart_spec(
                        f"Count by {column.name}",
                        [str(item["value"]) for item in column.top_values],
                        [int(item["count"]) for item in column.top_values],
                    )
                )
    return specs
