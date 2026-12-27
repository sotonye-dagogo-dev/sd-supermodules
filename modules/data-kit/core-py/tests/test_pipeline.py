import json
from pathlib import Path

import pytest

from sd_data_kit import (
    PipelineError,
    load_schema,
    parse_pipeline_text,
    run_pipeline,
    validate_pipeline,
    validate_schema,
)


def sample_rows():
    return [
        {"region": "Lagos", "category": "food", "amount": 100, "note": None},
        {"region": "Abuja", "category": "rent", "amount": 250, "note": "paid"},
        {"region": "Lagos", "category": "food", "amount": 100, "note": None},
        {"region": "Lagos", "category": "transport", "amount": 150, "note": "due"},
    ]


def test_pipeline_validation_rejects_bad_config():
    with pytest.raises(PipelineError) as missing:
        validate_pipeline({})
    assert missing.value.code == "validation_error"
    with pytest.raises(PipelineError) as unknown:
        validate_pipeline({"steps": [{"type": "explode"}]})
    assert unknown.value.code == "validation_error"
    with pytest.raises(PipelineError) as required:
        validate_pipeline({"steps": [{"type": "cast", "column": "amount"}]})
    assert required.value.code == "validation_error"
    valid = {
        "steps": [
            {"type": "drop_duplicates"},
            {"type": "fill_missing", "columns": ["note"], "strategy": "value", "value": "x"},
            {"type": "cast", "column": "amount", "to": "integer", "on_error": "null"},
            {"type": "rename", "mapping": {"amount": "total"}},
            {"type": "filter", "column": "total", "operator": "gt", "value": 10},
            {"type": "derive", "name": "double", "left": "total", "op": "add", "right": "total"},
            {
                "type": "join",
                "right": {"rows": [{"region": "Lagos", "zone": "south"}]},
                "left_on": "region",
                "right_on": "region",
                "how": "left",
            },
            {
                "type": "group_aggregate",
                "group_by": ["region"],
                "aggregations": [{"column": "total", "op": "sum"}],
            },
        ]
    }
    validate_pipeline(valid)


def test_parse_json_and_yaml_pipeline():
    json_text = json.dumps({"steps": [{"type": "drop_duplicates"}]})
    assert parse_pipeline_text(json_text) == {"steps": [{"type": "drop_duplicates"}]}
    yaml_text = """
# clean rows
steps:
  - type: filter
    column: amount
    operator: gt
    value: 100
  - type: fill_missing
    columns: [note]
    strategy: value
    value: missing
  - type: group_aggregate
    group_by: [region]
    aggregations:
      - column: amount
        op: sum
        as: total
"""
    config = parse_pipeline_text(yaml_text)
    assert config["steps"][0] == {
        "type": "filter",
        "column": "amount",
        "operator": "gt",
        "value": 100,
    }
    assert config["steps"][1]["columns"] == ["note"]
    assert config["steps"][2]["aggregations"] == [{"column": "amount", "op": "sum", "as": "total"}]
    validate_pipeline(config)
    with pytest.raises(PipelineError) as empty:
        parse_pipeline_text("   ")
    assert empty.value.code == "empty_pipeline"
    with pytest.raises(PipelineError) as broken:
        parse_pipeline_text('{"steps": [}')
    assert broken.value.code == "parse_error"


def test_drop_duplicates_first_last_subset_and_keep_false():
    rows = sample_rows()
    last_only = run_pipeline(
        rows,
        {"steps": [{"type": "drop_duplicates", "subset": ["region", "category"], "keep": "last"}]},
    )
    assert last_only.logs[0].rows_after == 3
    assert last_only.logs[0].changes["removed"] == 1
    assert [row["amount"] for row in last_only.rows if row["category"] == "food"] == [100]

    drop_all = run_pipeline(
        rows,
        {"steps": [{"type": "drop_duplicates", "subset": ["region", "category"], "keep": False}]},
    )
    assert drop_all.logs[0].changes["removed"] == 2
    assert drop_all.logs[0].rows_after == 2
    assert all(row["category"] in {"rent", "transport"} for row in drop_all.rows)


def test_fill_missing_strategies_and_logs():
    rows = [
        {"region": "Lagos", "amount": 10},
        {"region": "Lagos", "amount": None},
        {"region": "Abuja", "amount": 20},
        {"region": "Abuja", "amount": None},
    ]
    mean_result = run_pipeline(
        rows,
        {
            "steps": [
                {
                    "type": "fill_missing",
                    "columns": ["amount"],
                    "strategy": "mean",
                }
            ]
        },
    )
    assert [row["amount"] for row in mean_result.rows] == [10, 15.0, 20, 15.0]
    assert mean_result.logs[0].changes["filled"] == 2
    mode_result = run_pipeline(
        [{"a": "x"}, {"a": None}, {"a": "x"}],
        {"steps": [{"type": "fill_missing", "columns": ["a"], "strategy": "mode"}]},
    )
    assert [row["a"] for row in mode_result.rows] == ["x", "x", "x"]
    value_result = run_pipeline(
        [{"a": None}],
        {
            "steps": [
                {"type": "fill_missing", "columns": ["a"], "strategy": "value", "value": "none"}
            ]
        },
    )
    assert value_result.rows[0]["a"] == "none"


def test_cast_types_errors_and_on_error_null():
    rows = [
        {"age": "42", "price": "3.5", "active": "yes", "date": "2026-01-02T10:00:00"},
        {"age": "bad", "price": "2", "active": "no", "date": "2026-02-03"},
    ]
    config = {
        "steps": [
            {"type": "cast", "column": "age", "to": "integer", "on_error": "null"},
            {"type": "cast", "column": "price", "to": "number"},
            {"type": "cast", "column": "active", "to": "boolean"},
            {"type": "cast", "column": "date", "to": "date"},
        ]
    }
    result = run_pipeline(rows, config)
    assert result.rows[0] == {
        "age": 42,
        "price": 3.5,
        "active": True,
        "date": "2026-01-02",
    }
    assert result.rows[1]["age"] is None
    assert result.rows[1]["active"] is False
    assert result.logs[0].changes["nulled"] == 1
    with pytest.raises(PipelineError) as error:
        run_pipeline(rows, {"steps": [{"type": "cast", "column": "age", "to": "integer"}]})
    assert error.value.code == "cast_error"
    with pytest.raises(PipelineError) as boolean_error:
        run_pipeline(
            [{"flag": "maybe"}],
            {"steps": [{"type": "cast", "column": "flag", "to": "boolean"}]},
        )
    assert boolean_error.value.code == "cast_error"


def test_rename_filter_operators_and_errors():
    rows = [
        {"name": "alpha", "amount": 10, "note": None},
        {"name": "beta", "amount": 20, "note": "paid"},
        {"name": "gamma", "amount": 30, "note": "due"},
    ]
    renamed = run_pipeline(rows, {"steps": [{"type": "rename", "mapping": {"name": "label"}}]})
    assert renamed.logs[0].columns_after == ("label", "amount", "note")
    assert renamed.rows[0]["label"] == "alpha"

    cases = [
        ({"column": "amount", "operator": "eq", "value": 20}, ["beta"]),
        ({"column": "amount", "operator": "ne", "value": 20}, ["alpha", "gamma"]),
        ({"column": "amount", "operator": "gt", "value": 10}, ["beta", "gamma"]),
        ({"column": "amount", "operator": "gte", "value": 20}, ["beta", "gamma"]),
        ({"column": "amount", "operator": "lt", "value": 20}, ["alpha"]),
        ({"column": "amount", "operator": "lte", "value": 20}, ["alpha", "beta"]),
        ({"column": "amount", "operator": "in", "value": [10, 30]}, ["alpha", "gamma"]),
        ({"column": "name", "operator": "contains", "value": "et"}, ["beta"]),
        ({"column": "note", "operator": "is_null"}, ["alpha"]),
        ({"column": "note", "operator": "not_null"}, ["beta", "gamma"]),
    ]
    for step, expected in cases:
        result = run_pipeline(rows, {"steps": [{"type": "filter", **step}]})
        assert [row["name"] for row in result.rows] == expected
    with pytest.raises(PipelineError) as in_error:
        run_pipeline(
            rows, {"steps": [{"type": "filter", "column": "amount", "operator": "in", "value": 10}]}
        )
    assert in_error.value.code == "filter_error"
    with pytest.raises(PipelineError) as compare_error:
        run_pipeline(
            rows, {"steps": [{"type": "filter", "column": "name", "operator": "gt", "value": 5}]}
        )
    assert compare_error.value.code == "filter_error"


def test_derive_operations_and_errors():
    rows = [{"a": 10, "b": 2, "text": "hi"}]
    result = run_pipeline(
        rows,
        {
            "steps": [
                {"type": "derive", "name": "add", "left": "a", "right": "b", "op": "add"},
                {"type": "derive", "name": "sub", "left": "a", "right": "b", "op": "subtract"},
                {"type": "derive", "name": "mul", "left": "a", "right": "b", "op": "multiply"},
                {"type": "derive", "name": "div", "left": "a", "right": "b", "op": "divide"},
                {"type": "derive", "name": "rounded", "left": "a", "right": "b", "op": "round"},
                {
                    "type": "derive",
                    "name": "label",
                    "left": "text",
                    "right": "a",
                    "op": "concat",
                    "separator": ":",
                },
            ]
        },
    )
    assert result.rows[0]["add"] == 12
    assert result.rows[0]["sub"] == 8
    assert result.rows[0]["mul"] == 20
    assert result.rows[0]["div"] == 5.0
    assert result.rows[0]["rounded"] == 10
    assert result.rows[0]["label"] == "hi:10"
    assert result.logs[-1].columns_after[-1] == "label"
    with pytest.raises(PipelineError) as divide_error:
        run_pipeline(
            [{"a": 1, "b": 0}],
            {"steps": [{"type": "derive", "name": "x", "left": "a", "right": "b", "op": "divide"}]},
        )
    assert divide_error.value.code == "derive_error"
    with pytest.raises(PipelineError) as unknown_error:
        run_pipeline(
            [{"a": None}], {"steps": [{"type": "derive", "name": "x", "left": "a", "op": "power"}]}
        )
    assert unknown_error.value.code == "derive_error"


def test_join_cardinality_suffix_and_outer(tmp_path: Path):
    left = [
        {"region": "Lagos", "amount": 100},
        {"region": "Abuja", "amount": 50},
        {"region": "Kano", "amount": 25},
    ]
    right_rows = [
        {"region": "Lagos", "zone": "south", "amount": 1},
        {"region": "Lagos", "zone": "island", "amount": 2},
        {"region": "Abuja", "zone": "north", "amount": 3},
        {"region": "Ibadan", "zone": "west", "amount": 4},
    ]
    inner = run_pipeline(
        left,
        {
            "steps": [
                {
                    "type": "join",
                    "right": {"rows": right_rows},
                    "on": "region",
                    "how": "inner",
                    "suffix": "_r",
                }
            ]
        },
    )
    assert len(inner.rows) == 3
    assert inner.logs[0].changes["matched"] == 3
    assert inner.logs[0].changes["unmatched_left"] == 1
    assert inner.logs[0].changes["unmatched_right"] == 1
    assert inner.rows[0]["amount_r"] == 1

    left_join = run_pipeline(
        left,
        {
            "steps": [
                {
                    "type": "join",
                    "right": {"rows": right_rows},
                    "left_on": "region",
                    "right_on": "region",
                    "how": "left",
                }
            ]
        },
    )
    assert len(left_join.rows) == 4
    assert left_join.rows[-1] == {"region": "Kano", "amount": 25}

    outer = run_pipeline(
        left,
        {
            "steps": [
                {
                    "type": "join",
                    "right": {"rows": right_rows},
                    "on": "region",
                    "how": "outer",
                }
            ]
        },
    )
    assert len(outer.rows) == 5
    assert outer.rows[-1]["region"] == "Ibadan"

    right_path = tmp_path / "right.csv"
    right_path.write_text("region,zone\nLagos,south\n", encoding="utf-8")
    from_file = run_pipeline(
        left,
        {
            "steps": [
                {
                    "type": "join",
                    "right": {"path": str(right_path)},
                    "on": "region",
                    "how": "inner",
                }
            ]
        },
    )
    assert len(from_file.rows) == 1
    assert from_file.rows[0]["zone"] == "south"

    with pytest.raises(PipelineError) as bad_right:
        run_pipeline(left, {"steps": [{"type": "join", "right": "bad", "on": "region"}]})
    assert bad_right.value.code == "invalid_step"
    with pytest.raises(PipelineError) as missing_right:
        run_pipeline(left, {"steps": [{"type": "join", "right": {}, "on": "region"}]})
    assert missing_right.value.code == "invalid_step"


def test_group_aggregate_and_pipeline_dry_run_and_schema():
    rows = sample_rows()
    original = json.loads(json.dumps(rows))
    config = {
        "steps": [
            {"type": "drop_duplicates"},
            {
                "type": "group_aggregate",
                "group_by": ["region"],
                "aggregations": [
                    {"column": "*", "op": "count", "as": "rows"},
                    {"column": "category", "op": "distinct", "as": "categories"},
                    {"column": "amount", "op": "sum", "as": "total"},
                    {"column": "amount", "op": "mean", "as": "average"},
                    {"column": "amount", "op": "min", "as": "minimum"},
                    {"column": "amount", "op": "max", "as": "maximum"},
                ],
            },
        ]
    }
    assert validate_schema(config, load_schema("pipeline.schema.json")) == []
    dry = run_pipeline(rows, config, dry_run=True)
    assert dry.dry_run is True
    assert [dict(row) for row in dry.rows] == original
    assert dry.logs[0].rows_after == 3
    assert dry.logs[1].rows_after == 2
    assert rows == original

    applied = run_pipeline(rows, config)
    assert [dict(row) for row in applied.rows] == [
        {
            "region": "Abuja",
            "rows": 1,
            "categories": 1,
            "total": 250,
            "average": 250.0,
            "minimum": 250,
            "maximum": 250,
        },
        {
            "region": "Lagos",
            "rows": 2,
            "categories": 2,
            "total": 250,
            "average": 125.0,
            "minimum": 100,
            "maximum": 150,
        },
    ]
    with pytest.raises(PipelineError) as bad_aggregate:
        run_pipeline(
            rows,
            {
                "steps": [
                    {
                        "type": "group_aggregate",
                        "group_by": ["region"],
                        "aggregations": [{"column": "amount", "op": "median"}],
                    }
                ]
            },
        )
    assert bad_aggregate.value.code == "validation_error"


def test_pipeline_handles_empty_rows():
    result = run_pipeline([], {"steps": [{"type": "drop_duplicates"}]})
    assert result.rows == ()
    assert result.logs[0].rows_before == 0
