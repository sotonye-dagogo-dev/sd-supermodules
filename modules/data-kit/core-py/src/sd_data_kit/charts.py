"""UI-agnostic chart specifications."""

from __future__ import annotations

from typing import Any


def build_bar_chart_spec(
    title: str, labels: list[str], values: list[int | float]
) -> dict[str, Any]:
    if len(labels) != len(values):
        raise ValueError("labels and values must have the same length")
    if not labels:
        raise ValueError("chart needs at least one category")
    return {
        "type": "bar",
        "title": title,
        "data": [
            {"label": label, "value": value} for label, value in zip(labels, values, strict=True)
        ],
        "accessible": True,
    }
