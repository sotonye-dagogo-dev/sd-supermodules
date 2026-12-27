import json
from pathlib import Path

import pytest

from sd_data_kit import DataKitApi, load_schema, validate_schema

PACKAGE_ROOT = Path(__file__).resolve().parents[2]


def test_schema_types_and_basic_keywords():
    schema = {
        "type": "object",
        "required": ["name", "count"],
        "additionalProperties": False,
        "properties": {
            "name": {"type": "string", "minLength": 2, "maxLength": 4, "pattern": "^[a-z]+$"},
            "count": {"type": "integer", "minimum": 1, "maximum": 5},
            "ratio": {"type": "number"},
            "active": {"type": "boolean"},
            "note": {"type": ["string", "null"]},
            "tags": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 2},
        },
    }
    assert validate_schema({"name": "ab", "count": 1}, schema) == []
    assert (
        validate_schema(
            {
                "name": "abc",
                "count": 5,
                "ratio": 1.5,
                "active": True,
                "note": None,
                "tags": ["x"],
            },
            schema,
        )
        == []
    )
    errors = validate_schema(
        {
            "name": "A",
            "count": True,
            "ratio": False,
            "active": 1,
            "note": 3,
            "tags": ["x", "y", "z"],
            "extra": 1,
        },
        schema,
    )
    joined = "\n".join(errors)
    assert "missing required property" not in joined
    assert "$.name: shorter than 2" in joined
    assert "$.name: does not match pattern" in joined
    assert "$.count: expected integer" in joined
    assert "$.ratio: expected number" in joined
    assert "$.active: expected boolean" in joined
    assert "$.note: expected ['string', 'null']" in joined
    assert "$.tags: at most 2 items" in joined
    assert "$: unexpected property extra" in joined
    missing = validate_schema({"count": 0}, schema)
    assert "$: missing required property name" in missing
    bounds = validate_schema({"name": "abc", "count": 6, "tags": []}, schema)
    assert "$.count: above maximum 5" in bounds
    assert "$.tags: needs at least 1 items" in bounds
    assert (
        validate_schema(
            {"name": "abc", "ratio": 1},
            {"type": "object", "properties": {"ratio": {"type": "number", "minimum": 0}}},
        )
        == []
    )


def test_schema_composition_refs_const_enum_and_conditionals():
    schema = {
        "type": "object",
        "$defs": {"positive": {"type": "integer", "minimum": 1}},
        "properties": {
            "kind": {"enum": ["a", "b"]},
            "version": {"const": 1},
            "left": {"$ref": "#/$defs/positive"},
            "choice": {"oneOf": [{"type": "string"}, {"type": "integer"}]},
            "any": {"anyOf": [{"type": "null"}, {"type": "boolean"}]},
            "both": {"allOf": [{"type": "integer"}, {"minimum": 2}]},
            "conditional": {
                "type": "object",
                "properties": {"mode": {"type": "string"}},
                "if": {"properties": {"mode": {"const": "strict"}}, "required": ["mode"]},
                "then": {"required": ["value"]},
                "else": {"properties": {"value": {"type": "string"}}},
            },
        },
    }
    assert (
        validate_schema(
            {
                "kind": "a",
                "version": 1,
                "left": 2,
                "choice": "x",
                "any": None,
                "both": 3,
                "conditional": {"mode": "strict", "value": 1},
            },
            schema,
        )
        == []
    )
    errors = validate_schema(
        {
            "kind": "c",
            "version": 2,
            "left": 0,
            "choice": 1.5,
            "any": "no",
            "both": 1,
            "conditional": {"mode": "strict"},
        },
        schema,
    )
    text = "\n".join(errors)
    assert "must be one of ['a', 'b']" in text
    assert "must equal 1" in text
    assert "$.left: below minimum 1" in text
    assert "matches no anyOf option" in text
    assert "must match one oneOf option" in text
    assert "$.both: below minimum 2" in text
    assert "$.conditional: missing required property value" in text
    assert validate_schema({"kind": "a", "version": 1}, schema) == []


def test_schema_fails_closed_and_local_schemas_are_valid_json():
    errors = validate_schema({}, {"type": "object", "unknownKeyword": True})
    assert "$: unsupported schema keyword unknownKeyword" in errors
    with pytest.raises(ValueError) as ref_error:
        validate_schema({}, {"$ref": "https://example.test/schema"})
    assert "unsupported schema reference" in str(ref_error.value)
    for name in ("profile.schema.json", "pipeline.schema.json", "commentary.schema.json"):
        schema = load_schema(name)
        assert schema["$schema"].startswith("https://json-schema.org/")
        assert schema["type"] == "object"


def test_checked_in_openapi_matches_route_code():
    checked_in = json.loads((PACKAGE_ROOT / "openapi.json").read_text(encoding="utf-8"))
    generated = DataKitApi().build_openapi()
    assert checked_in == generated
    assert checked_in["info"]["version"] == "0.1.0"
    for path_item in checked_in["paths"].values():
        for operation in path_item.values():
            assert operation["operationId"]
            assert "200" in operation["responses"]
            content = operation["responses"]["200"]["content"]
            assert content
            assert any("$ref" in entry["schema"] for entry in content.values())
