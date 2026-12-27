"""Small JSON Schema validator for the local schema files.

The core has no dependency on a schema package. This validator covers the
keywords used by the data kit schemas. It fails closed on unknown keywords so
schema edits need a matching validator change.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

_TYPES: dict[str, tuple[type, ...]] = {
    "object": (dict,),
    "array": (list,),
    "string": (str,),
    "integer": (int,),
    "number": (int, float),
    "boolean": (bool,),
    "null": (type(None),),
}

_KNOWN_KEYWORDS = {
    "$schema",
    "$id",
    "title",
    "description",
    "type",
    "properties",
    "required",
    "additionalProperties",
    "items",
    "enum",
    "const",
    "minimum",
    "maximum",
    "minLength",
    "maxLength",
    "minItems",
    "maxItems",
    "pattern",
    "default",
    "examples",
    "anyOf",
    "oneOf",
    "allOf",
    "if",
    "then",
    "else",
    "$defs",
    "$ref",
}


def load_schema(name: str) -> dict[str, Any]:
    """Load a module schema by file name."""
    path = Path(__file__).resolve().parents[3] / "schemas" / name
    return json.loads(path.read_text(encoding="utf-8"))


def _resolve_ref(ref: str, root: dict[str, Any]) -> dict[str, Any]:
    if not ref.startswith("#/"):
        raise ValueError(f"unsupported schema reference: {ref}")
    node: Any = root
    for part in ref[2:].split("/"):
        node = node[part]
    return node


def _type_matches(value: Any, expected: str) -> bool:
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    types = _TYPES.get(expected)
    if types is None:
        return True
    if expected in {"object", "array", "string", "boolean", "null"} and isinstance(value, bool):
        return expected == "boolean"
    return isinstance(value, types)


def validate_schema(instance: Any, schema: dict[str, Any]) -> list[str]:
    """Return readable validation errors for an instance against a schema."""
    return _validate(instance, schema, schema, "$")


def _validate(
    instance: Any,
    schema: dict[str, Any],
    root: dict[str, Any],
    path: str,
) -> list[str]:
    errors: list[str] = []

    def visit(value: Any, node: dict[str, Any], current_path: str) -> None:
        for keyword in node:
            if keyword not in _KNOWN_KEYWORDS:
                errors.append(f"{current_path}: unsupported schema keyword {keyword}")
        if "$ref" in node:
            visit(value, _resolve_ref(node["$ref"], root), current_path)
            return
        if "anyOf" in node:
            if not any(
                not _validate(value, option, root, current_path) for option in node["anyOf"]
            ):
                errors.append(f"{current_path}: matches no anyOf option")
        if "oneOf" in node:
            matches = sum(
                1 for option in node["oneOf"] if not _validate(value, option, root, current_path)
            )
            if matches != 1:
                errors.append(f"{current_path}: must match one oneOf option")
        if "allOf" in node:
            for option in node["allOf"]:
                errors.extend(_validate(value, option, root, current_path))
        if "if" in node:
            condition_matches = not _validate(value, node["if"], root, current_path)
            if condition_matches and "then" in node:
                errors.extend(_validate(value, node["then"], root, current_path))
            elif not condition_matches and "else" in node:
                errors.extend(_validate(value, node["else"], root, current_path))
        if "const" in node and value != node["const"]:
            errors.append(f"{current_path}: must equal {node['const']!r}")
        if "enum" in node and value not in node["enum"]:
            errors.append(f"{current_path}: must be one of {node['enum']!r}")
        expected = node.get("type")
        if expected is not None:
            options = expected if isinstance(expected, list) else [expected]
            if not any(_type_matches(value, item) for item in options):
                errors.append(f"{current_path}: expected {expected}")
                return
        if isinstance(value, dict):
            properties = node.get("properties", {})
            for required_key in node.get("required", []):
                if required_key not in value:
                    errors.append(f"{current_path}: missing required property {required_key}")
            additional = node.get("additionalProperties", True)
            for key, child in value.items():
                if key in properties:
                    visit(child, properties[key], f"{current_path}.{key}")
                elif additional is False:
                    errors.append(f"{current_path}: unexpected property {key}")
                elif isinstance(additional, dict):
                    visit(child, additional, f"{current_path}.{key}")
        if isinstance(value, list):
            if "minItems" in node and len(value) < node["minItems"]:
                errors.append(f"{current_path}: needs at least {node['minItems']} items")
            if "maxItems" in node and len(value) > node["maxItems"]:
                errors.append(f"{current_path}: at most {node['maxItems']} items")
            if "items" in node:
                for index, child in enumerate(value):
                    visit(child, node["items"], f"{current_path}[{index}]")
        if isinstance(value, str):
            if "minLength" in node and len(value) < node["minLength"]:
                errors.append(f"{current_path}: shorter than {node['minLength']}")
            if "maxLength" in node and len(value) > node["maxLength"]:
                errors.append(f"{current_path}: longer than {node['maxLength']}")
            if "pattern" in node and re.search(node["pattern"], value) is None:
                errors.append(f"{current_path}: does not match pattern {node['pattern']}")
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            if "minimum" in node and value < node["minimum"]:
                errors.append(f"{current_path}: below minimum {node['minimum']}")
            if "maximum" in node and value > node["maximum"]:
                errors.append(f"{current_path}: above maximum {node['maximum']}")

    visit(instance, schema, path)
    return errors
