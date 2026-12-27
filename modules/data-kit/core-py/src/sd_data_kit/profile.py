"""Dataset profiling with stable typed output."""

from __future__ import annotations

import json
import math
import re
import statistics
from collections import Counter
from collections.abc import Iterable
from dataclasses import asdict, dataclass
from datetime import date, datetime
from typing import Any

from .engine import estimate_records_memory_bytes

PROFILE_SCHEMA_VERSION = "1.0.0"
_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_DATETIME_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}")


@dataclass(frozen=True)
class ColumnProfile:
    name: str
    count: int
    missing: int
    distinct: int
    numeric: bool
    minimum: float | int | str | None
    maximum: float | int | str | None
    mean: float | None
    inferred_type: str = "string"
    missing_rate: float = 0.0
    median: float | None = None
    stdev: float | None = None
    quantiles: dict[str, float] | None = None
    top_values: tuple[dict[str, Any], ...] = ()
    date_range: dict[str, str] | None = None
    non_null: int = 0

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["top_values"] = [dict(item) for item in self.top_values]
        return data


@dataclass(frozen=True)
class DatasetProfile:
    row_count: int
    columns: tuple[ColumnProfile, ...]
    duplicate_rows: int = 0
    memory_estimate_bytes: int = 0
    schema_version: str = PROFILE_SCHEMA_VERSION

    def to_dict(self) -> dict[str, Any]:
        return {
            "schema_version": self.schema_version,
            "row_count": self.row_count,
            "column_count": len(self.columns),
            "duplicate_rows": self.duplicate_rows,
            "memory_estimate_bytes": self.memory_estimate_bytes,
            "columns": [column.to_dict() for column in self.columns],
        }

    def column(self, name: str) -> ColumnProfile:
        for column in self.columns:
            if column.name == name:
                return column
        raise KeyError(name)


def _is_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and not (isinstance(value, float) and (math.isnan(value) or math.isinf(value)))
    )


def _stable_key(value: Any) -> str:
    return f"{type(value).__name__}:{value!r}"


def _json_value(value: Any) -> Any:
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def _quantile(sorted_values: list[float], fraction: float) -> float:
    if len(sorted_values) == 1:
        return float(sorted_values[0])
    position = (len(sorted_values) - 1) * fraction
    lower = int(math.floor(position))
    upper = int(math.ceil(position))
    if lower == upper:
        return float(sorted_values[lower])
    weight = position - lower
    return float(sorted_values[lower] * (1 - weight) + sorted_values[upper] * weight)


def _parse_date(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if not isinstance(value, str):
        return None
    if _DATE_PATTERN.match(value):
        try:
            return date.fromisoformat(value).isoformat()
        except ValueError:
            return None
    if _DATETIME_PATTERN.match(value):
        try:
            return datetime.fromisoformat(value.replace(" ", "T")).isoformat()
        except ValueError:
            return None
    return None


def _infer_type(present: list[Any]) -> tuple[str, bool, list[str] | None]:
    if not present:
        return "null", False, None
    if all(isinstance(value, bool) for value in present):
        return "boolean", False, None
    if all(isinstance(value, int) and not isinstance(value, bool) for value in present):
        return "integer", True, None
    if all(_is_number(value) for value in present):
        return "number", True, None
    parsed_dates = [_parse_date(value) for value in present]
    if all(value is not None for value in parsed_dates):
        values = [value for value in parsed_dates if value is not None]
        if all(_DATE_PATTERN.match(value[:10]) and len(value) == 10 for value in values):
            return "date", False, values
        return "datetime", False, values
    if all(isinstance(value, str) for value in present):
        return "string", False, None
    return "mixed", False, None


def _profile_column(name: str, values: list[Any]) -> ColumnProfile:
    missing = sum(1 for value in values if value is None)
    present = [value for value in values if value is not None]
    distinct = len({_stable_key(value) for value in present})
    inferred_type, numeric, parsed_dates = _infer_type(present)
    total = len(values)
    missing_rate = (missing / total) if total else 0.0

    minimum: float | int | str | None
    maximum: float | int | str | None
    mean: float | None = None
    median: float | None = None
    stdev: float | None = None
    quantiles: dict[str, float] | None = None
    date_range: dict[str, str] | None = None
    top_values: tuple[dict[str, Any], ...] = ()

    if numeric and present:
        numbers = [float(value) for value in present]
        ordered = sorted(numbers)
        minimum = min(present)
        maximum = max(present)
        mean = sum(numbers) / len(numbers)
        median = statistics.median(numbers)
        stdev = statistics.pstdev(numbers) if len(numbers) > 1 else 0.0
        quantiles = {
            "p25": round(_quantile(ordered, 0.25), 6),
            "p50": round(_quantile(ordered, 0.50), 6),
            "p75": round(_quantile(ordered, 0.75), 6),
            "p90": round(_quantile(ordered, 0.90), 6),
            "p95": round(_quantile(ordered, 0.95), 6),
        }
    elif parsed_dates and present:
        ordered_dates = sorted(parsed_dates)
        minimum = ordered_dates[0]
        maximum = ordered_dates[-1]
        date_range = {"min": ordered_dates[0], "max": ordered_dates[-1]}
    else:
        text_values = sorted(str(value) for value in present)
        minimum = text_values[0] if text_values else None
        maximum = text_values[-1] if text_values else None

    if present:
        counter = Counter(_stable_key(value) for value in present)
        examples: dict[str, Any] = {}
        for value in present:
            examples.setdefault(_stable_key(value), value)
        ranked = sorted(counter.items(), key=lambda item: (-item[1], item[0]))[:5]
        top_values = tuple(
            {
                "value": _json_value(examples[key]),
                "count": count,
                "rate": round(count / len(present), 6),
            }
            for key, count in ranked
        )

    return ColumnProfile(
        name=name,
        count=total,
        missing=missing,
        distinct=distinct,
        numeric=numeric,
        minimum=_json_value(minimum),
        maximum=_json_value(maximum),
        mean=mean,
        inferred_type=inferred_type,
        missing_rate=round(missing_rate, 6),
        median=median,
        stdev=stdev,
        quantiles=quantiles,
        top_values=top_values,
        date_range=date_range,
        non_null=len(present),
    )


def _row_key(row: dict[str, Any]) -> str:
    return json.dumps(row, sort_keys=True, default=str, separators=(",", ":"))


def profile_records(rows: Iterable[dict[str, Any]]) -> DatasetProfile:
    """Profile rows. Column order follows first-seen keys."""
    row_list = [dict(row) for row in rows]
    column_names: list[str] = []
    for row in row_list:
        for key in row:
            if key not in column_names:
                column_names.append(key)

    columns = tuple(
        _profile_column(name, [row.get(name) for row in row_list]) for name in column_names
    )
    keys = [_row_key(row) for row in row_list]
    duplicate_rows = len(keys) - len(set(keys))
    return DatasetProfile(
        row_count=len(row_list),
        columns=columns,
        duplicate_rows=duplicate_rows,
        memory_estimate_bytes=estimate_records_memory_bytes(row_list),
    )


def profile_to_dict(profile: DatasetProfile) -> dict[str, Any]:
    return profile.to_dict()


def profile_to_json(profile: DatasetProfile) -> str:
    return json.dumps(profile.to_dict(), sort_keys=True, indent=2)
