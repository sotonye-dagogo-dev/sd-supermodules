"""Deterministic rule-based commentary with data templates and no AI."""

from __future__ import annotations

import json
import math
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .pipeline import PipelineResult
from .profile import ColumnProfile, DatasetProfile

_TEMPLATE_PATH = Path(__file__).resolve().parent / "templates" / "commentary_en.json"


@dataclass(frozen=True)
class Insight:
    type: str
    strength: float
    evidence: dict[str, Any]
    template: str
    text: str
    rank: int = 0

    def to_dict(self) -> dict[str, Any]:
        return {
            "type": self.type,
            "strength": round(self.strength, 4),
            "evidence": self.evidence,
            "template": self.template,
            "text": self.text,
            "rank": self.rank,
        }


@dataclass(frozen=True)
class CommentaryReport:
    insights: tuple[Insight, ...]
    template_locale: str = "en"

    def to_dict(self) -> dict[str, Any]:
        return {
            "locale": self.template_locale,
            "insight_count": len(self.insights),
            "insights": [insight.to_dict() for insight in self.insights],
        }

    def lines(self) -> list[str]:
        return [insight.text for insight in self.insights]


def load_templates(locale: str = "en") -> dict[str, str]:
    if locale != "en":
        locale = "en"
    return json.loads(_TEMPLATE_PATH.read_text(encoding="utf-8"))


def _format_number(value: float, digits: int = 2) -> str:
    rounded = round(value, digits)
    if rounded == int(rounded):
        return str(int(rounded))
    return f"{rounded:.{digits}f}".rstrip("0").rstrip(".")


def generate_commentary(profile: DatasetProfile) -> list[str]:
    """Return stable summary lines for a profile. Kept for the v0 API."""
    templates = load_templates()
    lines = [
        templates["dataset_summary"].format(
            row_count=profile.row_count, column_count=len(profile.columns)
        )
    ]
    for column in profile.columns:
        missing_text = (
            templates["column_missing_none"]
            if column.missing == 0
            else templates["column_missing_some"].format(missing=column.missing)
        )
        lines.append(
            templates["column_summary"].format(
                column=column.name, distinct=column.distinct, missing_text=missing_text
            )
        )
        if column.numeric and column.mean is not None:
            lines.append(
                templates["column_numeric_summary"].format(
                    column=column.name,
                    mean=_format_number(column.mean),
                    minimum=column.minimum,
                    maximum=column.maximum,
                )
            )
    return lines


def _numeric_values(rows: list[dict[str, Any]], column: str) -> list[float]:
    values: list[float] = []
    for row in rows:
        value = row.get(column)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            values.append(float(value))
    return values


def _quantile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    if len(ordered) == 1:
        return ordered[0]
    position = (len(ordered) - 1) * fraction
    lower = int(math.floor(position))
    upper = int(math.ceil(position))
    if lower == upper:
        return ordered[lower]
    return ordered[lower] * (upper - position) + ordered[upper] * (position - lower)


def _skew(values: list[float]) -> float:
    if len(values) < 3:
        return 0.0
    mean = sum(values) / len(values)
    variance = sum((value - mean) ** 2 for value in values) / len(values)
    if variance == 0:
        return 0.0
    stdev = variance**0.5
    return sum(((value - mean) / stdev) ** 3 for value in values) / len(values)


def _pearson(left: list[float], right: list[float]) -> float:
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


def _date_column_insights(
    columns: list[ColumnProfile],
    rows: list[dict[str, Any]],
    templates: dict[str, str],
) -> list[Insight]:
    insights: list[Insight] = []
    date_columns = [column for column in columns if column.inferred_type in {"date", "datetime"}]
    numeric_columns = [column for column in columns if column.numeric]
    for date_column in date_columns:
        for numeric_column in numeric_columns:
            grouped: dict[str, float] = {}
            for row in rows:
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
                periods = sorted(grouped)
                first_period = periods[0]
                last_period = periods[-1]
                first_value = grouped[first_period]
                last_value = grouped[last_period]
                if first_value != 0:
                    change_percent = ((last_value - first_value) / abs(first_value)) * 100
                else:
                    change_percent = 0.0
                strength = min(1.0, abs(change_percent) / 100)
                evidence = {
                    "column": numeric_column.name,
                    "period_column": date_column.name,
                    "first_period": first_period,
                    "last_period": last_period,
                    "first_value": round(first_value, 4),
                    "last_value": round(last_value, 4),
                    "change_percent": round(change_percent, 2),
                }
                insights.append(
                    Insight(
                        type="trend",
                        strength=strength,
                        evidence=evidence,
                        template="trend",
                        text=templates["trend"].format(
                            column=numeric_column.name,
                            first_value=_format_number(first_value),
                            first_period=first_period,
                            last_value=_format_number(last_value),
                            last_period=last_period,
                            change_percent=_format_number(change_percent),
                        ),
                    )
                )
            if len(rows) >= 4:
                period_left: dict[str, float] = {}
                for row in rows:
                    date_value = row.get(date_column.name)
                    numeric_value = row.get(numeric_column.name)
                    if date_value is None or not isinstance(numeric_value, (int, float)):
                        continue
                    try:
                        month = str(date_value)[5:7]
                        group = date_column.name
                        period_left[month] = period_left.get(month, 0.0) + float(numeric_value)
                    except (IndexError, ValueError):
                        continue
                else:
                    group = date_column.name
                if len(period_left) >= 2:
                    mean_value = sum(period_left.values()) / len(period_left)
                    if mean_value != 0:
                        high_group = max(period_left, key=lambda item: (period_left[item], item))
                        low_group = min(period_left, key=lambda item: (period_left[item], item))
                        spread = (period_left[high_group] - period_left[low_group]) / abs(
                            mean_value
                        )
                        if abs(spread) >= 0.2:
                            insights.append(
                                Insight(
                                    type="seasonality",
                                    strength=min(1.0, abs(spread)),
                                    evidence={
                                        "column": numeric_column.name,
                                        "group_column": group,
                                        "high_group": high_group,
                                        "low_group": low_group,
                                        "spread": round(spread, 4),
                                    },
                                    template="seasonality",
                                    text=templates["seasonality"].format(
                                        column=numeric_column.name,
                                        high_group=high_group,
                                        low_group=low_group,
                                        group_column=group,
                                    ),
                                )
                            )
    return insights


def build_commentary(
    profile: DatasetProfile,
    rows: list[dict[str, Any]] | None = None,
    pipeline_result: PipelineResult | None = None,
    *,
    top_n: int = 10,
    top_categories_n: int = 3,
) -> CommentaryReport:
    """Rank deterministic insights from profile, rows, and optional pipeline output."""
    templates = load_templates()
    active_rows = list(rows or [])
    insights: list[Insight] = []

    if profile.duplicate_rows > 0:
        insights.append(
            Insight(
                type="quality_warning",
                strength=min(1.0, profile.duplicate_rows / max(profile.row_count, 1)),
                evidence={
                    "duplicate_rows": profile.duplicate_rows,
                    "row_count": profile.row_count,
                },
                template="duplicates",
                text=templates["duplicates"].format(
                    duplicate_rows=profile.duplicate_rows, row_count=profile.row_count
                ),
            )
        )

    for column in profile.columns:
        if column.non_null == 0:
            insights.append(
                Insight(
                    type="missing_data",
                    strength=1.0,
                    evidence={
                        "column": column.name,
                        "missing": column.missing,
                        "missing_rate": 1.0,
                    },
                    template="all_null",
                    text=templates["all_null"].format(column=column.name),
                )
            )
            continue
        if column.missing > 0:
            insights.append(
                Insight(
                    type="missing_data",
                    strength=min(1.0, column.missing_rate),
                    evidence={
                        "column": column.name,
                        "missing": column.missing,
                        "missing_rate": round(column.missing_rate, 4),
                    },
                    template="missing",
                    text=templates["missing"].format(
                        column=column.name,
                        missing=column.missing,
                        missing_rate=_format_number(column.missing_rate * 100),
                    ),
                )
            )
        if column.distinct == 1:
            insights.append(
                Insight(
                    type="quality_warning",
                    strength=0.6,
                    evidence={"column": column.name, "distinct": 1},
                    template="constant",
                    text=templates["constant"].format(column=column.name),
                )
            )
        if column.missing_rate >= 0.5 and column.non_null > 0:
            insights.append(
                Insight(
                    type="quality_warning",
                    strength=min(1.0, column.missing_rate),
                    evidence={
                        "column": column.name,
                        "missing_rate": round(column.missing_rate, 4),
                    },
                    template="column_quality",
                    text=templates["column_quality"].format(
                        column=column.name,
                        missing_rate=_format_number(column.missing_rate * 100),
                    ),
                )
            )

    if active_rows:
        numeric_columns = [column for column in profile.columns if column.numeric]
        for column in numeric_columns:
            values = _numeric_values(active_rows, column.name)
            if len(values) < 3:
                continue
            q1 = _quantile(values, 0.25)
            q3 = _quantile(values, 0.75)
            iqr = q3 - q1
            low = q1 - 1.5 * iqr
            high = q3 + 1.5 * iqr
            outlier_values = [value for value in values if value < low or value > high]
            method = "iqr"
            if not outlier_values:
                mean = sum(values) / len(values)
                variance = sum((value - mean) ** 2 for value in values) / len(values)
                stdev = variance**0.5
                if stdev > 0:
                    outlier_values = [value for value in values if abs((value - mean) / stdev) > 3]
                    method = "zscore"
            if outlier_values:
                insights.append(
                    Insight(
                        type="outliers",
                        strength=min(1.0, len(outlier_values) / len(values) + 0.2),
                        evidence={
                            "column": column.name,
                            "outlier_count": len(outlier_values),
                            "method": method,
                            "lower_bound": round(low, 4),
                            "upper_bound": round(high, 4),
                        },
                        template="outliers",
                        text=templates["outliers"].format(
                            column=column.name,
                            outlier_count=len(outlier_values),
                            method=method,
                        ),
                    )
                )
            skew = _skew(values)
            if abs(skew) >= 0.5:
                direction = "right" if skew > 0 else "left"
                insights.append(
                    Insight(
                        type="skew",
                        strength=min(1.0, abs(skew) / 2),
                        evidence={
                            "column": column.name,
                            "skew": round(skew, 4),
                            "direction": direction,
                        },
                        template="skew",
                        text=templates["skew"].format(
                            column=column.name,
                            direction=direction,
                            skew=_format_number(skew),
                        ),
                    )
                )

        numeric_names = [column.name for column in numeric_columns]
        for left_index, left_name in enumerate(numeric_names):
            for right_name in numeric_names[left_index + 1 :]:
                pairs = [
                    (float(row[left_name]), float(row[right_name]))
                    for row in active_rows
                    if isinstance(row.get(left_name), (int, float))
                    and not isinstance(row.get(left_name), bool)
                    and isinstance(row.get(right_name), (int, float))
                    and not isinstance(row.get(right_name), bool)
                ]
                if len(pairs) < 3:
                    continue
                correlation = _pearson([pair[0] for pair in pairs], [pair[1] for pair in pairs])
                if abs(correlation) >= 0.5:
                    insights.append(
                        Insight(
                            type="correlation",
                            strength=abs(correlation),
                            evidence={
                                "left": left_name,
                                "right": right_name,
                                "correlation": round(correlation, 4),
                                "sample_size": len(pairs),
                            },
                            template="correlation",
                            text=templates["correlation"].format(
                                left=left_name,
                                right=right_name,
                                correlation=_format_number(correlation),
                            ),
                        )
                    )

        category_columns = [
            column
            for column in profile.columns
            if column.inferred_type in {"string", "boolean"} and 1 < column.distinct <= 25
        ]
        for column in category_columns:
            counts = Counter(
                str(row.get(column.name)) for row in active_rows if row.get(column.name) is not None
            )
            if len(counts) < 2:
                continue
            ordered = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
            top_value, top_count = ordered[0]
            bottom_value, bottom_count = ordered[-1]
            insights.append(
                Insight(
                    type="top_bottom_categories",
                    strength=min(1.0, top_count / max(sum(counts.values()), 1)),
                    evidence={
                        "column": column.name,
                        "top_value": top_value,
                        "top_count": top_count,
                        "bottom_value": bottom_value,
                        "bottom_count": bottom_count,
                    },
                    template="top_bottom_categories",
                    text=templates["top_bottom_categories"].format(
                        column=column.name,
                        top_value=top_value,
                        top_count=top_count,
                        bottom_value=bottom_value,
                        bottom_count=bottom_count,
                    ),
                )
            )
            top_items = ordered[:top_categories_n]
            share = sum(count for _, count in top_items) / sum(counts.values())
            insights.append(
                Insight(
                    type="concentration",
                    strength=share,
                    evidence={
                        "column": column.name,
                        "top_n": top_categories_n,
                        "share": round(share, 4),
                        "top_values": [item[0] for item in top_items],
                    },
                    template="concentration",
                    text=templates["concentration"].format(
                        top_n=top_categories_n,
                        column=column.name,
                        share=_format_number(share * 100),
                    ),
                )
            )

        insights.extend(_date_column_insights(profile.columns, active_rows, templates))

    if pipeline_result is not None:
        for log in pipeline_result.logs:
            if log.rows_before != log.rows_after:
                evidence = {
                    "step": log.step,
                    "type": log.type,
                    "rows_before": log.rows_before,
                    "rows_after": log.rows_after,
                }
                insights.append(
                    Insight(
                        type="pipeline_change",
                        strength=min(
                            1.0, abs(log.rows_after - log.rows_before) / max(log.rows_before, 1)
                        ),
                        evidence=evidence,
                        template="pipeline_change",
                        text=templates["pipeline_change"].format(
                            step=log.step,
                            type=log.type,
                            rows_before=log.rows_before,
                            rows_after=log.rows_after,
                        ),
                    )
                )

    ranked = sorted(
        insights,
        key=lambda item: (
            -round(item.strength, 6),
            item.type,
            json.dumps(item.evidence, sort_keys=True, default=str),
        ),
    )
    limit = max(top_n, 0)
    final = tuple(
        Insight(
            type=item.type,
            strength=item.strength,
            evidence=item.evidence,
            template=item.template,
            text=item.text,
            rank=index,
        )
        for index, item in enumerate(ranked[:limit], start=1)
    )
    return CommentaryReport(insights=final)
