"""Cleaning and transform pipeline validated by JSON Schema."""

from __future__ import annotations

import copy
import json
import statistics
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .errors import PipelineError
from .loaders import load_records
from .schema import load_schema, validate_schema

_TYPE_CASTS = {
    "string": str,
    "integer": int,
    "number": float,
    "boolean": "boolean",
    "date": "date",
}
_OPERATORS = {"eq", "ne", "gt", "gte", "lt", "lte", "in", "contains", "is_null", "not_null"}


@dataclass(frozen=True)
class StepLog:
    step: int
    type: str
    rows_before: int
    rows_after: int
    columns_before: tuple[str, ...]
    columns_after: tuple[str, ...]
    changes: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return {
            "step": self.step,
            "type": self.type,
            "rows_before": self.rows_before,
            "rows_after": self.rows_after,
            "columns_before": list(self.columns_before),
            "columns_after": list(self.columns_after),
            "changes": self.changes,
        }


@dataclass(frozen=True)
class PipelineResult:
    rows: tuple[dict[str, Any], ...]
    logs: tuple[StepLog, ...]
    dry_run: bool

    def to_dict(self) -> dict[str, Any]:
        return {
            "dry_run": self.dry_run,
            "rows": [dict(row) for row in self.rows],
            "logs": [log.to_dict() for log in self.logs],
        }


def parse_pipeline_text(text: str) -> dict[str, Any]:
    """Parse a JSON or simple YAML pipeline definition."""
    stripped = text.strip()
    if not stripped:
        raise PipelineError("pipeline config is empty", code="empty_pipeline")
    if stripped.startswith(("{", "[")):
        try:
            value = json.loads(stripped)
        except json.JSONDecodeError as exc:
            raise PipelineError(f"pipeline JSON error: {exc.msg}", code="parse_error") from exc
    else:
        value = _parse_simple_yaml(stripped)
    if not isinstance(value, dict):
        raise PipelineError("pipeline config must be an object", code="parse_error")
    return value


def load_pipeline_config(source: str | Path | dict[str, Any]) -> dict[str, Any]:
    if isinstance(source, dict):
        return copy.deepcopy(source)
    path = Path(source)
    if not path.exists():
        raise PipelineError(f"pipeline file not found: {path}", code="file_not_found")
    return parse_pipeline_text(path.read_text(encoding="utf-8"))


def _parse_scalar(text: str) -> Any:
    stripped = text.strip()
    lowered = stripped.lower()
    if lowered in {"null", "none", "~", ""}:
        return None
    if lowered == "true":
        return True
    if lowered == "false":
        return False
    if (stripped.startswith('"') and stripped.endswith('"')) or (
        stripped.startswith("'") and stripped.endswith("'")
    ):
        return stripped[1:-1]
    if stripped == "[]":
        return []
    if stripped == "{}":
        return {}
    if stripped.startswith("[") and stripped.endswith("]"):
        inner = stripped[1:-1].strip()
        if not inner:
            return []
        return [_parse_scalar(part.strip()) for part in inner.split(",")]
    try:
        return int(stripped)
    except ValueError:
        pass
    try:
        return float(stripped)
    except ValueError:
        return stripped


def _parse_simple_yaml(text: str) -> Any:
    lines: list[tuple[int, str]] = []
    for raw in text.splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        content = _strip_yaml_comment(raw).rstrip()
        if not content.strip():
            continue
        indent = len(content) - len(content.lstrip(" "))
        lines.append((indent, content.strip()))
    if not lines:
        return {}

    def parse_block(index: int, indent: int) -> tuple[Any, int]:
        if lines[index][1].startswith("- "):
            items: list[Any] = []
            while (
                index < len(lines)
                and lines[index][0] == indent
                and lines[index][1].startswith("- ")
            ):
                item_text = lines[index][1][2:].strip()
                index += 1
                if ":" in item_text and not item_text.startswith(("'", '"')):
                    key, _, rest = item_text.partition(":")
                    item: dict[str, Any] = {key.strip(): _parse_scalar(rest)}
                    while index < len(lines) and lines[index][0] > indent:
                        child_indent = lines[index][0]
                        child_text = lines[index][1]
                        if child_text.startswith("- "):
                            nested, index = parse_block(index, child_indent)
                            item.setdefault("_items", []).append(nested)
                            continue
                        child_key, _, child_rest = child_text.partition(":")
                        if child_rest.strip():
                            item[child_key.strip()] = _parse_scalar(child_rest)
                            index += 1
                        else:
                            if index + 1 >= len(lines):
                                item[child_key.strip()] = None
                                continue
                            nested, index = parse_block(index + 1, lines[index + 1][0])
                            item[child_key.strip()] = nested
                    if "_items" in item:
                        item = item["_items"] if len(item) == 1 else item
                    items.append(item)
                else:
                    items.append(_parse_scalar(item_text))
            return items, index
        mapping: dict[str, Any] = {}
        while index < len(lines) and lines[index][0] == indent:
            line = lines[index][1]
            if line.startswith("- "):
                break
            key, separator, rest = line.partition(":")
            if not separator:
                raise PipelineError(f"invalid YAML line: {line}", code="parse_error")
            key = key.strip()
            rest = rest.strip()
            index += 1
            if rest:
                mapping[key] = _parse_scalar(rest)
            elif index < len(lines) and lines[index][0] > indent:
                nested, index = parse_block(index, lines[index][0])
                mapping[key] = nested
            else:
                mapping[key] = None
        return mapping, index

    parsed, _ = parse_block(0, lines[0][0])
    return parsed


def _strip_yaml_comment(line: str) -> str:
    quote: str | None = None
    for index, char in enumerate(line):
        if char in {"'", '"'}:
            if quote is None:
                quote = char
            elif quote == char:
                quote = None
        elif char == "#" and quote is None and (index == 0 or line[index - 1].isspace()):
            return line[:index]
    return line


def validate_pipeline(config: dict[str, Any]) -> None:
    schema = load_schema("pipeline.schema.json")
    errors = validate_schema(config, schema)
    if errors:
        raise PipelineError("; ".join(errors), code="validation_error")


def _columns_of(rows: list[dict[str, Any]]) -> tuple[str, ...]:
    names: list[str] = []
    for row in rows:
        for key in row:
            if key not in names:
                names.append(key)
    return tuple(names)


def _cast_value(value: Any, target: str) -> Any:
    if value is None:
        return None
    if target == "string":
        return str(value)
    if target == "integer":
        if isinstance(value, bool):
            raise ValueError("cannot cast boolean to integer")
        return int(float(value))
    if target == "number":
        if isinstance(value, bool):
            raise ValueError("cannot cast boolean to number")
        return float(value)
    if target == "boolean":
        if isinstance(value, bool):
            return value
        lowered = str(value).strip().lower()
        if lowered in {"true", "1", "yes"}:
            return True
        if lowered in {"false", "0", "no"}:
            return False
        raise ValueError(f"cannot cast {value!r} to boolean")
    if target == "date":
        text = str(value).strip()
        if len(text) >= 10:
            return text[:10]
        raise ValueError(f"cannot cast {value!r} to date")
    raise ValueError(f"unknown cast type {target}")


def _fill_value(values: list[Any], strategy: str, value: Any) -> Any:
    if strategy == "value":
        return value
    present = [item for item in values if item is not None]
    if not present:
        return value
    if strategy == "mean":
        numbers = [float(item) for item in present if isinstance(item, (int, float))]
        return sum(numbers) / len(numbers) if numbers else value
    if strategy == "median":
        numbers = [float(item) for item in present if isinstance(item, (int, float))]
        return statistics.median(numbers) if numbers else value
    if strategy == "mode":
        counts: dict[Any, int] = {}
        for item in present:
            counts[item] = counts.get(item, 0) + 1
        return sorted(counts.items(), key=lambda pair: (-pair[1], str(pair[0])))[0][0]
    raise ValueError(f"unknown fill strategy {strategy}")


def _compare(value: Any, operator: str, expected: Any) -> bool:
    if operator == "eq":
        return value == expected
    if operator == "ne":
        return value != expected
    if operator == "gt":
        return value is not None and value > expected
    if operator == "gte":
        return value is not None and value >= expected
    if operator == "lt":
        return value is not None and value < expected
    if operator == "lte":
        return value is not None and value <= expected
    if operator == "in":
        if not isinstance(expected, (list, tuple, set)):
            raise ValueError("filter value for in must be a list")
        return value in expected
    if operator == "contains":
        if value is None:
            return False
        if isinstance(value, str):
            return str(expected) in value
        return expected in value if isinstance(value, (list, tuple, set)) else False
    if operator == "is_null":
        return value is None
    if operator == "not_null":
        return value is not None
    raise ValueError(f"unknown operator {operator}")


def _apply_derive(row: dict[str, Any], step: dict[str, Any]) -> Any:
    left = row.get(step["left"])
    right = row.get(step.get("right")) if "right" in step else None
    op = step["op"]
    if op not in {"concat", "add", "subtract", "multiply", "divide", "round"}:
        raise ValueError(f"unknown derive op {op}")
    if op == "concat":
        separator = step.get("separator", "")
        return separator.join(str(item) for item in (left, right) if item is not None)
    if left is None:
        return None
    if op in {"add", "subtract", "multiply", "divide"} and right is None:
        raise ValueError("binary derive needs a right column")
    if op == "add":
        return left + right
    if op == "subtract":
        return left - right
    if op == "multiply":
        return left * right
    if op == "divide":
        if right == 0:
            raise ValueError("division by zero")
        return left / right
    if op == "round":
        digits = int(step.get("digits", 2))
        return round(float(left), digits)
    raise ValueError(f"unknown derive op {op}")


def _run_step(
    rows: list[dict[str, Any]], step: dict[str, Any], index: int
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    kind = step["type"]
    changes: dict[str, Any] = {}
    if kind == "drop_duplicates":
        subset = step.get("subset") or list(_columns_of(rows))
        keep = step.get("keep", "first")
        keys = [json.dumps([row.get(column) for column in subset], default=str) for row in rows]
        if keep is False or (isinstance(keep, str) and keep.lower() == "false"):
            counts: dict[str, int] = {}
            for key in keys:
                counts[key] = counts.get(key, 0) + 1
            result = [dict(row) for row, key in zip(rows, keys, strict=True) if counts[key] == 1]
            changes["removed"] = len(rows) - len(result)
            changes["subset"] = subset
            return result, changes
        seen: set[str] = set()
        result: list[dict[str, Any]] = []
        order = list(range(len(rows)))
        if keep == "last":
            order.reverse()
        kept_indices: set[int] = set()
        for row_index in order:
            key = keys[row_index]
            if key in seen:
                continue
            seen.add(key)
            kept_indices.add(row_index)
        for row_index, row in enumerate(rows):
            if row_index in kept_indices:
                result.append(dict(row))
        changes["removed"] = len(rows) - len(result)
        changes["subset"] = subset
        return result, changes
    if kind == "fill_missing":
        columns = step.get("columns") or list(_columns_of(rows))
        strategy = step.get("strategy", "value")
        result = [dict(row) for row in rows]
        filled = 0
        for column in columns:
            values = [row.get(column) for row in result]
            replacement = _fill_value(values, strategy, step.get("value"))
            if replacement is None:
                continue
            for row in result:
                if row.get(column) is None:
                    row[column] = replacement
                    filled += 1
        changes["filled"] = filled
        changes["strategy"] = strategy
        changes["columns"] = columns
        return result, changes
    if kind == "cast":
        column = step["column"]
        target = step["to"]
        if target not in _TYPE_CASTS:
            raise PipelineError(f"unknown cast type {target}", code="invalid_step")
        result = [dict(row) for row in rows]
        converted = 0
        skipped = 0
        for row in result:
            value = row.get(column)
            if value is None:
                continue
            try:
                row[column] = _cast_value(value, target)
                converted += 1
            except (TypeError, ValueError):
                if step.get("on_error", "error") == "null":
                    row[column] = None
                    skipped += 1
                else:
                    raise PipelineError(
                        f"step {index} cannot cast {column} to {target}",
                        code="cast_error",
                    ) from None
        changes["converted"] = converted
        changes["nulled"] = skipped
        changes["column"] = column
        changes["to"] = target
        return result, changes
    if kind == "rename":
        mapping = step["mapping"]
        result = [{mapping.get(key, key): value for key, value in row.items()} for row in rows]
        changes["renamed"] = mapping
        return result, changes
    if kind == "filter":
        column = step["column"]
        operator = step["operator"]
        if operator not in _OPERATORS:
            raise PipelineError(f"unknown filter operator {operator}", code="invalid_step")
        expected = step.get("value")
        result = []
        for row_number, row in enumerate(rows, start=1):
            try:
                keep_row = _compare(row.get(column), operator, expected)
            except (TypeError, ValueError) as exc:
                raise PipelineError(
                    f"step {index} filter on {column} failed on row {row_number}: {exc}",
                    code="filter_error",
                ) from None
            if keep_row:
                result.append(dict(row))
        changes["removed"] = len(rows) - len(result)
        changes["column"] = column
        changes["operator"] = operator
        return result, changes
    if kind == "derive":
        name = step["name"]
        result = []
        for row_index, row in enumerate(rows):
            new_row = dict(row)
            try:
                new_row[name] = _apply_derive(new_row, step)
            except (TypeError, ValueError) as exc:
                raise PipelineError(
                    f"step {index} derive {name} failed on row {row_index + 1}: {exc}",
                    code="derive_error",
                ) from None
            result.append(new_row)
        changes["column"] = name
        changes["op"] = step["op"]
        return result, changes
    if kind == "join":
        right_config = step["right"]
        if not isinstance(right_config, dict):
            raise PipelineError(f"step {index} join right must be an object", code="invalid_step")
        right_rows = right_config.get("rows")
        if right_rows is None:
            if "path" not in right_config:
                raise PipelineError(
                    f"step {index} join right needs rows or path", code="invalid_step"
                )
            right_rows = load_records(right_config["path"], format=right_config.get("format"))
        if not isinstance(right_rows, list):
            raise PipelineError(f"step {index} join right rows must be a list", code="invalid_step")
        left_on = step.get("left_on", step.get("on"))
        right_on = step.get("right_on", step.get("on"))
        how = step.get("how", "inner")
        suffix = step.get("suffix", "_right")
        right_index: dict[Any, list[dict[str, Any]]] = {}
        for right_row in right_rows:
            right_index.setdefault(right_row.get(right_on), []).append(right_row)
        result = []
        matched = 0
        unmatched_left = 0
        seen_right: set[int] = set()
        for left_row in rows:
            matches = right_index.get(left_row.get(left_on), [])
            if not matches:
                unmatched_left += 1
                if how in {"left", "outer"}:
                    result.append(dict(left_row))
                continue
            for right_row in matches:
                matched += 1
                seen_right.add(id(right_row))
                merged = dict(left_row)
                for key, value in right_row.items():
                    target = key if key not in merged or key == right_on else f"{key}{suffix}"
                    merged[target] = value
                result.append(merged)
        unmatched_right = sum(1 for right_row in right_rows if id(right_row) not in seen_right)
        if how == "outer":
            left_keys = {row.get(left_on) for row in rows}
            for right_row in right_rows:
                if right_row.get(right_on) not in left_keys:
                    result.append(dict(right_row))
        changes["matched"] = matched
        changes["unmatched_left"] = unmatched_left
        changes["unmatched_right"] = unmatched_right
        changes["how"] = how
        return result, changes
    if kind == "group_aggregate":
        group_by = step["group_by"]
        aggregations = step["aggregations"]
        buckets: dict[tuple[Any, ...], list[dict[str, Any]]] = {}
        for row in rows:
            buckets.setdefault(tuple(row.get(column) for column in group_by), []).append(row)
        result = []
        for key in sorted(buckets, key=lambda item: (str(type(item)), repr(item))):
            group_rows = buckets[key]
            output: dict[str, Any] = {
                column: value for column, value in zip(group_by, key, strict=True)
            }
            for aggregation in aggregations:
                column = aggregation["column"]
                op = aggregation["op"]
                alias = aggregation.get("as") or f"{op}_{column}"
                values = [row.get(column) for row in group_rows]
                numbers = [
                    value
                    for value in values
                    if isinstance(value, (int, float)) and not isinstance(value, bool)
                ]
                if op == "count":
                    output[alias] = (
                        len(group_rows)
                        if column == "*"
                        else sum(1 for value in values if value is not None)
                    )
                elif op == "distinct":
                    output[alias] = len(
                        {json.dumps(value, default=str) for value in values if value is not None}
                    )
                elif op == "sum":
                    output[alias] = sum(numbers)
                elif op == "mean":
                    output[alias] = sum(numbers) / len(numbers) if numbers else None
                elif op == "min":
                    output[alias] = min(numbers) if numbers else None
                elif op == "max":
                    output[alias] = max(numbers) if numbers else None
                else:
                    raise PipelineError(f"unknown aggregation {op}", code="invalid_step")
            result.append(output)
        changes["groups"] = len(result)
        changes["group_by"] = group_by
        return result, changes
    raise PipelineError(f"unknown step type {kind}", code="invalid_step")


def run_pipeline(
    rows: list[dict[str, Any]],
    config: dict[str, Any] | str | Path,
    *,
    dry_run: bool = False,
) -> PipelineResult:
    """Validate and run pipeline steps. Dry run never changes the input rows."""
    parsed = load_pipeline_config(config)
    validate_pipeline(parsed)
    source_rows = [dict(row) for row in rows]
    current = copy.deepcopy(source_rows)
    logs: list[StepLog] = []
    for index, step in enumerate(parsed["steps"], start=1):
        rows_before = len(current)
        columns_before = _columns_of(current)
        next_rows, changes = _run_step(current, step, index)
        logs.append(
            StepLog(
                step=index,
                type=step["type"],
                rows_before=rows_before,
                rows_after=len(next_rows),
                columns_before=columns_before,
                columns_after=_columns_of(next_rows),
                changes=changes,
            )
        )
        current = next_rows
    result_rows = source_rows if dry_run else current
    return PipelineResult(
        rows=tuple(dict(row) for row in result_rows),
        logs=tuple(logs),
        dry_run=dry_run,
    )
