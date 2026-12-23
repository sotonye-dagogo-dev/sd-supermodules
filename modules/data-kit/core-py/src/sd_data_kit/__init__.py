"""Deterministic Python core for the sd-supermodules data kit."""

from .charts import build_bar_chart_spec
from .commentary import generate_commentary
from .profile import ColumnProfile, DatasetProfile, profile_records

__all__ = [
    "ColumnProfile",
    "DatasetProfile",
    "build_bar_chart_spec",
    "generate_commentary",
    "profile_records",
]
