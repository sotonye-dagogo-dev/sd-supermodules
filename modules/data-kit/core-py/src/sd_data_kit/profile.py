"""Dataset profiling helpers with stable output."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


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


@dataclass(frozen=True)
class DatasetProfile:
    row_count: int
    columns: tuple[ColumnProfile, ...]


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _stable_key(value: Any) -> str:
    return f"{type(value).__name__}:{value!r}"


def _profile_column(name: str, values: list[Any]) -> ColumnProfile:
    missing = sum(1 for value in values if value is None)
    present = [value for value in values if value is not None]
    distinct = len({_stable_key(value) for value in present})
    numeric = bool(present) and all(_is_number(value) for value in present)

    if numeric:
        minimum: float | int | str | None = min(present)
        maximum: float | int | str | None = max(present)
        mean: float | None = sum(present) / len(present)
    else:
        text_values = sorted(str(value) for value in present)
        minimum = text_values[0] if text_values else None
        maximum = text_values[-1] if text_values else None
        mean = None

    return ColumnProfile(
        name=name,
        count=len(values),
        missing=missing,
        distinct=distinct,
        numeric=numeric,
        minimum=minimum,
        maximum=maximum,
        mean=mean,
    )


def profile_records(rows: list[dict[str, Any]]) -> DatasetProfile:
    """Profile a list of row dictionaries. Column order follows first-seen keys."""
    column_names: list[str] = []
    for row in rows:
        for key in row:
            if key not in column_names:
                column_names.append(key)

    columns = tuple(_profile_column(name, [row.get(name) for row in rows]) for name in column_names)
    return DatasetProfile(row_count=len(rows), columns=columns)
