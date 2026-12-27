import json
import math

from sd_data_kit import (
    load_schema,
    profile_records,
    profile_to_dict,
    profile_to_json,
    validate_schema,
)


def rich_rows():
    return [
        {
            "name": "Alice",
            "score": 10,
            "ratio": 1.5,
            "active": True,
            "joined": "2026-01-01",
            "when": "2026-01-01T10:00:00",
            "note": None,
        },
        {
            "name": "Bob",
            "score": 20,
            "ratio": 2.5,
            "active": False,
            "joined": "2026-01-02",
            "when": "2026-01-02T11:30:00",
            "note": "ok",
        },
        {
            "name": "Alice",
            "score": 10,
            "ratio": 1.5,
            "active": True,
            "joined": "2026-01-01",
            "when": "2026-01-01T10:00:00",
            "note": None,
        },
        {
            "name": "Cara",
            "score": 30,
            "ratio": 3.5,
            "active": True,
            "joined": "2026-01-03",
            "when": "2026-01-03T12:00:00",
            "note": "ok",
        },
    ]


def test_profile_records_matches_schema_and_computes_stats():
    profile = profile_records(rich_rows())
    data = profile.to_dict()
    assert validate_schema(data, load_schema("profile.schema.json")) == []
    assert data["row_count"] == 4
    assert data["column_count"] == 7
    assert data["duplicate_rows"] == 1
    assert data["memory_estimate_bytes"] > 0

    score = profile.column("score")
    assert score.inferred_type == "integer"
    assert score.numeric is True
    assert score.missing == 0
    assert score.distinct == 3
    assert score.minimum == 10
    assert score.maximum == 30
    assert score.mean == 17.5
    assert score.median == 15.0
    assert score.stdev is not None
    assert score.quantiles is not None
    assert score.quantiles["p25"] == 10.0
    assert score.quantiles["p50"] == 15.0
    assert score.quantiles["p75"] == 22.5
    assert score.quantiles["p90"] == 27.0
    assert score.quantiles["p95"] == 28.5
    assert score.top_values[0] == {"value": 10, "count": 2, "rate": 0.5}

    ratio = profile.column("ratio")
    assert ratio.inferred_type == "number"
    assert ratio.numeric is True
    assert ratio.mean == 2.25

    active = profile.column("active")
    assert active.inferred_type == "boolean"
    assert active.numeric is False

    joined = profile.column("joined")
    assert joined.inferred_type == "date"
    assert joined.date_range == {"min": "2026-01-01", "max": "2026-01-03"}

    when = profile.column("when")
    assert when.inferred_type == "datetime"
    assert when.date_range is not None
    assert when.date_range["min"].startswith("2026-01-01T10:00:00")

    note = profile.column("note")
    assert note.inferred_type == "string"
    assert note.missing == 2
    assert note.missing_rate == 0.5
    assert note.non_null == 2

    name = profile.column("name")
    assert name.distinct == 3
    assert name.minimum == "Alice"
    assert name.maximum == "Cara"


def test_profile_handles_edge_types_and_empty_data():
    profile = profile_records(
        [
            {"all_null": None, "mixed": 1, "empty": ""},
            {"all_null": None, "mixed": "two", "empty": "x"},
        ]
    )
    assert profile.column("all_null").inferred_type == "null"
    assert profile.column("all_null").missing_rate == 1.0
    assert profile.column("mixed").inferred_type == "mixed"
    assert profile.column("empty").missing == 0

    empty = profile_records([])
    assert empty.row_count == 0
    assert empty.columns == ()
    assert empty.to_dict()["column_count"] == 0
    assert validate_schema(empty.to_dict(), load_schema("profile.schema.json")) == []

    floats = profile_records([{"value": math.nan}, {"value": 2.0}])
    encoded = profile_to_json(floats)
    assert "NaN" not in encoded
    assert json.loads(encoded)["row_count"] == 2
    assert profile_to_dict(floats)["columns"][0]["inferred_type"] == "mixed"


def test_profile_json_is_stable():
    first = profile_to_json(profile_records(rich_rows()))
    second = profile_to_json(profile_records(rich_rows()))
    assert first == second
    with_columns = profile_records([{"b": 1}, {"a": 2}])
    assert [column.name for column in with_columns.columns] == ["b", "a"]
