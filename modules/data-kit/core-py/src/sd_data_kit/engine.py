"""Internal engine boundary for in-memory, large-file, and export work.

Callers use this module and never import an engine package directly.
Polars is preferred for in-memory work. DuckDB handles large files and SQL.
pandas is allowed for export only. A pure-Python engine is the safe fallback
when an optional engine package is absent.
"""

from __future__ import annotations

import importlib.util
from collections.abc import Callable, Iterable
from typing import Any

from .errors import EngineError

DEFAULT_LARGE_FILE_BYTES = 16 * 1024 * 1024
_IN_MEMORY_ORDER = ("polars", "duckdb", "python")
_LARGE_FILE_ORDER = ("duckdb", "polars", "python")


class EngineUnavailableError(EngineError):
    """An optional engine package is not installed."""


class EngineUsageError(EngineError):
    """A backend was used outside its boundary."""


def _has_module(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


def available_backends() -> tuple[str, ...]:
    """Return installed engines without importing them."""
    names = [name for name in ("polars", "duckdb", "pandas") if _has_module(name)]
    return tuple([*names, "python"])


class Engine:
    """Common table interface that hides the backing engine package."""

    backend: str = "python"

    def records(self) -> list[dict[str, Any]]:
        raise NotImplementedError

    def columns(self) -> list[str]:
        rows = self.records()
        names: list[str] = []
        for row in rows:
            for key in row:
                if key not in names:
                    names.append(key)
        return names

    def row_count(self) -> int:
        return len(self.records())

    def memory_estimate_bytes(self) -> int:
        return estimate_records_memory_bytes(self.records())

    def filter(self, predicate: Callable[[dict[str, Any]], bool]) -> Engine:
        rows = [row for row in self.records() if predicate(row)]
        return PythonEngine(rows, self.columns())

    def group_aggregate(
        self, group_by: list[str], aggregations: list[dict[str, str]]
    ) -> list[dict[str, Any]]:
        """Group records and apply count, sum, mean, min, or max operations."""
        rows = self.records()
        return _group_aggregate(rows, group_by, aggregations)

    def sql(self, query: str) -> list[dict[str, Any]]:
        raise EngineError(f"backend {self.backend} does not run SQL", code="sql_unsupported")


class PythonEngine(Engine):
    """Deterministic fallback engine with no third-party dependency."""

    backend = "python"

    def __init__(
        self,
        rows: Iterable[dict[str, Any]] | None = None,
        columns: list[str] | None = None,
    ) -> None:
        self._rows = [dict(row) for row in (rows or [])]
        self._columns = list(columns) if columns is not None else _discover_columns(self._rows)

    def records(self) -> list[dict[str, Any]]:
        return [dict(row) for row in self._rows]

    def columns(self) -> list[str]:
        return list(self._columns)

    def row_count(self) -> int:
        return len(self._rows)


class PolarsEngine(Engine):
    """Polars-backed engine for in-memory frames."""

    backend = "polars"

    def __init__(self, frame: Any, columns: list[str] | None = None) -> None:
        self._frame = frame
        self._columns_hint = columns

    @classmethod
    def from_records(cls, rows: Iterable[dict[str, Any]]) -> PolarsEngine:
        try:
            import polars as pl
        except ImportError as exc:  # pragma: no cover - depends on environment
            raise EngineUnavailableError(
                "Polars is not installed. Install polars or use the python backend.",
                code="engine_unavailable",
            ) from exc
        data = [dict(row) for row in rows]
        columns = _discover_columns(data)
        frame = pl.DataFrame(data, schema=None) if data else pl.DataFrame()
        return cls(frame, columns)

    def records(self) -> list[dict[str, Any]]:
        if self._frame.height == 0:
            return []
        return self._frame.to_dicts()

    def columns(self) -> list[str]:
        if self._columns_hint is not None:
            return list(self._columns_hint)
        return list(self._frame.columns)

    def row_count(self) -> int:
        return int(self._frame.height)

    def group_aggregate(
        self, group_by: list[str], aggregations: list[dict[str, str]]
    ) -> list[dict[str, Any]]:
        return _group_aggregate(self.records(), group_by, aggregations)


class DuckDbEngine(Engine):
    """DuckDB-backed engine for large files and SQL queries."""

    backend = "duckdb"

    def __init__(self, connection: Any, table_name: str = "data") -> None:
        self._connection = connection
        self._table_name = table_name
        self._columns_cache: list[str] | None = None

    @classmethod
    def from_records(cls, rows: Iterable[dict[str, Any]]) -> DuckDbEngine:
        try:
            import duckdb
        except ImportError as exc:  # pragma: no cover - depends on environment
            raise EngineUnavailableError(
                "DuckDB is not installed. Install duckdb or use the python backend.",
                code="engine_unavailable",
            ) from exc
        data = [dict(row) for row in rows]
        connection = duckdb.connect()
        columns = _discover_columns(data)
        if not columns:
            connection.execute("CREATE TABLE data (empty VARCHAR)")
            return cls(connection)
        column_types = {name: _duckdb_type(data, name) for name in columns}
        definitions = ", ".join(
            f"{sqlite_safe_identifier(name)} {column_types[name]}" for name in columns
        )
        connection.execute(f"CREATE TABLE data ({definitions})")
        placeholders = ", ".join("?" for _ in columns)
        quoted = ", ".join(sqlite_safe_identifier(name) for name in columns)
        rows_to_insert = [tuple(row.get(name) for name in columns) for row in data]
        connection.executemany(
            f"INSERT INTO data ({quoted}) VALUES ({placeholders})", rows_to_insert
        )
        return cls(connection)

    @classmethod
    def from_query(cls, query: str) -> DuckDbEngine:
        try:
            import duckdb
        except ImportError as exc:  # pragma: no cover - depends on environment
            raise EngineUnavailableError(
                "DuckDB is not installed. Query the python backend or install duckdb.",
                code="engine_unavailable",
            ) from exc
        connection = duckdb.connect()
        connection.execute(f"CREATE TABLE data AS {query}")
        return cls(connection)

    def records(self) -> list[dict[str, Any]]:
        cursor = self._connection.execute(f"SELECT * FROM {self._table_name}")
        names = [item[0] for item in cursor.description]
        return [dict(zip(names, row, strict=True)) for row in cursor.fetchall()]

    def columns(self) -> list[str]:
        if self._columns_cache is None:
            cursor = self._connection.execute(f"SELECT * FROM {self._table_name} LIMIT 0")
            self._columns_cache = [item[0] for item in cursor.description]
        return list(self._columns_cache)

    def row_count(self) -> int:
        row = self._connection.execute(f"SELECT COUNT(*) FROM {self._table_name}").fetchone()
        return int(row[0])

    def group_aggregate(
        self, group_by: list[str], aggregations: list[dict[str, str]]
    ) -> list[dict[str, Any]]:
        return _group_aggregate(self.records(), group_by, aggregations)

    def sql(self, query: str) -> list[dict[str, Any]]:
        cursor = self._connection.execute(query)
        if cursor.description is None:
            return []
        names = [item[0] for item in cursor.description]
        return [dict(zip(names, row, strict=True)) for row in cursor.fetchall()]

    def close(self) -> None:
        self._connection.close()


class PandasExportEngine(Engine):
    """pandas wrapper limited to export conversion."""

    backend = "pandas"

    def __init__(self, frame: Any) -> None:
        self._frame = frame

    @classmethod
    def from_records(cls, rows: Iterable[dict[str, Any]]) -> PandasExportEngine:
        try:
            import pandas as pd
        except ImportError as exc:  # pragma: no cover - depends on environment
            raise EngineUnavailableError(
                "pandas is not installed. Use the standard export writers.",
                code="engine_unavailable",
            ) from exc
        return cls(pd.DataFrame([dict(row) for row in rows]))

    def export_csv(self, path: str) -> None:
        self._frame.to_csv(path, index=False)

    def export_excel(self, path: str) -> None:
        self._frame.to_excel(path, index=False)

    def records(self) -> list[dict[str, Any]]:
        return [dict(row) for row in self._frame.to_dict(orient="records")]

    @classmethod
    def from_records_for_analysis(cls, rows: Iterable[dict[str, Any]]) -> PandasExportEngine:
        raise EngineUsageError(
            "pandas is an export path only and cannot run analysis.",
            code="pandas_export_only",
        )


def json_column_key(name: str) -> str:
    return str(name).replace("'", "''")


def _duckdb_type(data: list[dict[str, Any]], column: str) -> str:
    values = [row.get(column) for row in data if row.get(column) is not None]
    if not values:
        return "VARCHAR"
    if all(isinstance(value, bool) for value in values):
        return "BOOLEAN"
    if all(isinstance(value, int) and not isinstance(value, bool) for value in values):
        return "BIGINT"
    if all(isinstance(value, (int, float)) and not isinstance(value, bool) for value in values):
        return "DOUBLE"
    return "VARCHAR"


def _discover_columns(rows: list[dict[str, Any]]) -> list[str]:
    names: list[str] = []
    for row in rows:
        for key in row:
            if key not in names:
                names.append(key)
    return names


def estimate_records_memory_bytes(rows: list[dict[str, Any]]) -> int:
    """Give a deterministic rough memory estimate for loaded records."""
    total = 0
    for row in rows:
        total += 64
        for key, value in row.items():
            total += len(str(key).encode("utf-8")) + 8
            if isinstance(value, str):
                total += len(value.encode("utf-8")) + 8
            else:
                total += 32
    return total


def _group_aggregate(
    rows: list[dict[str, Any]], group_by: list[str], aggregations: list[dict[str, str]]
) -> list[dict[str, Any]]:
    buckets: dict[tuple[Any, ...], list[dict[str, Any]]] = {}
    for row in rows:
        key = tuple(row.get(column) for column in group_by)
        buckets.setdefault(key, []).append(row)
    output: list[dict[str, Any]] = []
    for key in sorted(buckets, key=lambda item: (str(type(item)), repr(item))):
        group_rows = buckets[key]
        result: dict[str, Any] = {
            column: value for column, value in zip(group_by, key, strict=True)
        }
        for aggregation in aggregations:
            name = aggregation.get("as") or f"{aggregation.get('op')}_{aggregation.get('column')}"
            op = aggregation.get("op")
            column = aggregation.get("column")
            if op == "count":
                result[name] = len(group_rows)
                continue
            values = [
                row.get(column)
                for row in group_rows
                if row.get(column) is not None and isinstance(row.get(column), (int, float))
            ]
            if op == "sum":
                result[name] = sum(values)
            elif op == "mean":
                result[name] = sum(values) / len(values) if values else None
            elif op == "min":
                result[name] = min(values) if values else None
            elif op == "max":
                result[name] = max(values) if values else None
            else:
                raise EngineError(f"unsupported aggregation {op}", code="bad_aggregation")
        output.append(result)
    return output


def create_engine(
    backend: str = "auto",
    *,
    rows: Iterable[dict[str, Any]] | None = None,
    size_bytes: int = 0,
    purpose: str = "analysis",
    large_file_bytes: int = DEFAULT_LARGE_FILE_BYTES,
) -> Engine:
    """Create an engine and route SQL to DuckDB, memory to Polars, export to pandas."""
    data = [dict(row) for row in (rows or [])]
    name = backend
    if purpose not in {"analysis", "export"}:
        raise EngineUsageError(f"unknown purpose {purpose}", code="bad_purpose")
    if name == "pandas":
        if purpose != "export":
            raise EngineUsageError(
                "pandas is an export path only.",
                code="pandas_export_only",
            )
        return PandasExportEngine.from_records(data)
    if name == "auto":
        order = _LARGE_FILE_ORDER if size_bytes >= large_file_bytes else _IN_MEMORY_ORDER
        name = next((item for item in order if item == "python" or _has_module(item)), "python")
    if name == "python":
        return PythonEngine(data)
    if name == "polars":
        if not _has_module("polars"):
            raise EngineUnavailableError("Polars is not installed.", code="engine_unavailable")
        return PolarsEngine.from_records(data)
    if name == "duckdb":
        if not _has_module("duckdb"):
            raise EngineUnavailableError("DuckDB is not installed.", code="engine_unavailable")
        return DuckDbEngine.from_records(data)
    raise EngineError(f"unknown engine {backend}", code="unknown_engine")


def default_engine_name(size_bytes: int = 0, *, purpose: str = "analysis") -> str:
    """Return the engine name that auto selection would use in this process."""
    if purpose == "export":
        return "pandas" if _has_module("pandas") else "python"
    order = _LARGE_FILE_ORDER if size_bytes >= DEFAULT_LARGE_FILE_BYTES else _IN_MEMORY_ORDER
    for name in order:
        if name == "python" or _has_module(name):
            return name
    return "python"


def sqlite_safe_identifier(name: str) -> str:
    """Quote an identifier with double quotes for generated SQL."""
    return '"' + name.replace('"', '""') + '"'
