"""Deterministic rule-based commentary."""

from __future__ import annotations

from .profile import DatasetProfile


def generate_commentary(profile: DatasetProfile) -> list[str]:
    """Return stable commentary lines for a profile.

    The output depends only on the profile values. It contains no time or random value.
    """
    lines = [f"Dataset has {profile.row_count} rows and {len(profile.columns)} columns."]
    for column in profile.columns:
        missing_text = (
            "no missing values" if column.missing == 0 else f"{column.missing} missing values"
        )
        lines.append(
            f"Column {column.name} has {column.distinct} distinct values and {missing_text}."
        )
        if column.numeric and column.mean is not None:
            lines.append(
                f"Column {column.name} mean is {column.mean:.2f} "
                f"with min {column.minimum} and max {column.maximum}."
            )
    return lines
