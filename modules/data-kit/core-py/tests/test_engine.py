import pytest

from sd_data_kit import (
    DEFAULT_LARGE_FILE_BYTES,
    DuckDbEngine,
    EngineError,
    EngineUnavailableError,
    EngineUsageError,
    PandasExportEngine,
    PolarsEngine,
    PythonEngine,
    available_backends,
    create_engine,
    default_engine_name,
)


def table_rows():
    return [
        {"region": "Lagos", "amount": 100, "quantity": 2},
        {"region": "Abuja", "amount": 250, "quantity": 3},
        {"region": "Lagos", "amount": 150, "quantity": 1},
    ]


def test_python_engine_hides_rows_and_supports_aggregate():
    engine = create_engine("python", rows=table_rows())
    assert engine.backend == "python"
    assert engine.columns() == ["region", "amount", "quantity"]
    assert engine.row_count() == 3
    assert engine.memory_estimate_bytes() > 0
    filtered = engine.filter(lambda row: row["amount"] > 100)
    assert [row["amount"] for row in filtered.records()] == [250, 150]
    grouped = engine.group_aggregate(
        ["region"],
        [
            {"column": "*", "op": "count", "as": "rows"},
            {"column": "amount", "op": "sum", "as": "total"},
            {"column": "amount", "op": "mean", "as": "average"},
            {"column": "amount", "op": "min", "as": "minimum"},
            {"column": "amount", "op": "max", "as": "maximum"},
        ],
    )
    assert grouped == [
        {
            "region": "Abuja",
            "rows": 1,
            "total": 250,
            "average": 250.0,
            "minimum": 250,
            "maximum": 250,
        },
        {
            "region": "Lagos",
            "rows": 2,
            "total": 250,
            "average": 125.0,
            "minimum": 100,
            "maximum": 150,
        },
    ]


def test_python_engine_rejects_sql_and_unknown_aggregate():
    engine = PythonEngine(table_rows())
    with pytest.raises(EngineError) as sql_error:
        engine.sql("SELECT 1")
    assert sql_error.value.code == "sql_unsupported"
    with pytest.raises(EngineError) as aggregate_error:
        engine.group_aggregate(["region"], [{"column": "amount", "op": "median"}])
    assert aggregate_error.value.code == "bad_aggregation"


def test_pandas_is_export_only():
    with pytest.raises(EngineUsageError) as error:
        create_engine("pandas", rows=table_rows(), purpose="analysis")
    assert error.value.code == "pandas_export_only"
    with pytest.raises(EngineUsageError) as factory_error:
        PandasExportEngine.from_records_for_analysis(table_rows())
    assert factory_error.value.code == "pandas_export_only"


def test_auto_select_matches_installed_backends():
    assert "python" in available_backends()
    engine = create_engine("auto", rows=table_rows())
    assert engine.backend == default_engine_name()
    assert engine.records() == table_rows()
    large = create_engine("auto", rows=table_rows(), size_bytes=DEFAULT_LARGE_FILE_BYTES)
    assert large.backend == default_engine_name(size_bytes=DEFAULT_LARGE_FILE_BYTES)
    export_name = default_engine_name(purpose="export")
    assert export_name in {"pandas", "python"}


def test_optional_engines_are_lazy_and_fail_clear_when_missing():
    import importlib.util

    if importlib.util.find_spec("polars") is None:
        with pytest.raises(EngineUnavailableError) as error:
            create_engine("polars", rows=table_rows())
        assert error.value.code == "engine_unavailable"
    else:
        engine = create_engine("polars", rows=table_rows())
        assert isinstance(engine, PolarsEngine)
        assert engine.records() == table_rows()
        grouped = engine.group_aggregate(
            ["region"], [{"column": "amount", "op": "sum", "as": "total"}]
        )
        assert [row["total"] for row in grouped] == [250, 250]

    if importlib.util.find_spec("duckdb") is None:
        with pytest.raises(EngineUnavailableError) as error:
            create_engine("duckdb", rows=table_rows())
        assert error.value.code == "engine_unavailable"
    else:
        engine = create_engine("duckdb", rows=table_rows())
        assert isinstance(engine, DuckDbEngine)
        assert engine.row_count() == 3
        assert engine.columns() == ["region", "amount", "quantity"]
        rows = engine.sql(
            "SELECT region, SUM(amount) AS total FROM data GROUP BY region ORDER BY region"
        )
        assert [(row["region"], int(row["total"])) for row in rows] == [
            ("Abuja", 250),
            ("Lagos", 250),
        ]
        engine.close()


def test_create_engine_validates_arguments():
    with pytest.raises(EngineError) as error:
        create_engine("unknown")
    assert error.value.code == "unknown_engine"
    with pytest.raises(EngineUsageError) as purpose_error:
        create_engine("python", rows=[], purpose="storage")
    assert purpose_error.value.code == "bad_purpose"
