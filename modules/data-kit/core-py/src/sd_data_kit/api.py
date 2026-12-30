"""Small standard-library HTTP API with code-generated OpenAPI."""

from __future__ import annotations

import csv
import hmac
import io
import ipaddress
import json
import os
import re
import tempfile
from collections.abc import Callable
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

from .charts import suggest_charts
from .commentary import build_commentary
from .errors import ApiStartupError, DataKitError, DataLoadError, PipelineError
from .export import build_html_report, export_excel
from .loaders import LoadLimits, load_records
from .pipeline import run_pipeline
from .profile import profile_records

API_VERSION = "0.1.0"
DEFAULT_MAX_UPLOAD_BYTES = 5 * 1024 * 1024
_TOKEN_ENV = "SD_DATA_KIT_TOKEN"
_ALLOWED_EXTENSIONS = ("csv", "json", "jsonl", "ndjson", "xlsx", "parquet")


@dataclass(frozen=True)
class ApiConfig:
    max_upload_bytes: int = DEFAULT_MAX_UPLOAD_BYTES
    allowed_extensions: tuple[str, ...] = _ALLOWED_EXTENSIONS
    store_enabled: bool = False
    max_store_items: int = 20
    max_rows: int | None = None
    report_title: str = "Data kit report"
    top_n: int = 10
    auth_token: str | None = None
    allowed_origins: tuple[str, ...] = ()


def resolve_api_token(config: ApiConfig) -> str | None:
    """Return the configured bearer token, then the environment token."""
    if config.auth_token is not None and config.auth_token.strip():
        return config.auth_token.strip()
    env_token = os.environ.get(_TOKEN_ENV)
    if env_token is not None and env_token.strip():
        return env_token.strip()
    return None


def is_loopback_host(host: str) -> bool:
    """Return true only for loopback names and addresses."""
    candidate = host.strip()
    if candidate.startswith("[") and candidate.endswith("]"):
        candidate = candidate[1:-1]
    if candidate.lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(candidate).is_loopback
    except ValueError:
        return False


def validate_server_bind(
    host: str,
    config: ApiConfig,
    *,
    insecure: bool = False,
) -> None:
    """Refuse a public bind without a token unless the caller accepts the risk."""
    if resolve_api_token(config) is None and not insecure and not is_loopback_host(host):
        raise ApiStartupError(
            f"Refusing to bind the API to non-loopback host {host!r} without a token. "
            f"Set {_TOKEN_ENV} or pass --insecure to accept an unauthenticated bind."
        )


@dataclass(frozen=True)
class ApiRequest:
    method: str
    path: str
    query: dict[str, str] = field(default_factory=dict)
    headers: dict[str, str] = field(default_factory=dict)
    body: bytes = b""


@dataclass(frozen=True)
class ApiResponse:
    status: int
    body: bytes = b""
    headers: dict[str, str] = field(default_factory=dict)

    @classmethod
    def json(cls, status: int, payload: dict[str, Any]) -> ApiResponse:
        body = json.dumps(payload, sort_keys=True).encode("utf-8")
        return cls(status=status, body=body, headers={"content-type": "application/json"})


class RowScopeDenied(Exception):
    """The host row scope hook rejected the request."""


RowScopeHook = Callable[[dict[str, str], list[dict[str, Any]]], list[dict[str, Any]]]


@dataclass(frozen=True)
class _Route:
    method: str
    path: str
    operation_id: str
    summary: str
    content_types: tuple[str, ...]
    response_content_types: tuple[str, ...]
    handler: Callable[[ApiRequest, dict[str, str]], ApiResponse]
    response_schema: str = "OpenApiDocument"
    parameters: tuple[dict[str, Any], ...] = ()


def _object_schema(
    properties: dict[str, Any],
    required: list[str] | None = None,
    *,
    additional: bool = False,
) -> dict[str, Any]:
    schema: dict[str, Any] = {
        "type": "object",
        "properties": properties,
        "additionalProperties": additional,
    }
    if required:
        schema["required"] = required
    return schema


def _ref(name: str) -> dict[str, str]:
    return {"$ref": f"#/components/schemas/{name}"}


def _openapi_schemas() -> dict[str, Any]:
    nullable_number = ["number", "null"]
    nullable_minmax = ["string", "number", "integer", "boolean", "null"]
    return {
        "DataKitRequest": _object_schema(
            {
                "file": {"type": "string", "format": "binary"},
                "filename": {"type": "string"},
                "dataset_id": {"type": "string"},
                "pipeline": {"type": "object", "additionalProperties": True},
                "dry_run": {"type": "boolean"},
            }
        ),
        "ErrorResponse": _object_schema(
            {
                "error": {"type": "string"},
                "code": {"type": "string"},
            },
            ["error", "code"],
        ),
        "OpenApiDocument": {
            "type": "object",
            "additionalProperties": True,
        },
        "BinaryReport": {"type": "string", "format": "binary"},
        "HealthResponse": _object_schema(
            {
                "status": {"type": "string"},
                "version": {"type": "string"},
                "ai_enabled": {"type": "boolean"},
                "network_enabled": {"type": "boolean"},
            },
            ["status", "version", "ai_enabled", "network_enabled"],
        ),
        "TopValue": _object_schema(
            {
                "value": nullable_minmax,
                "count": {"type": "integer"},
                "rate": {"type": "number"},
            },
            ["value", "count", "rate"],
        ),
        "ColumnProfile": _object_schema(
            {
                "name": {"type": "string"},
                "count": {"type": "integer"},
                "missing": {"type": "integer"},
                "distinct": {"type": "integer"},
                "numeric": {"type": "boolean"},
                "minimum": nullable_minmax,
                "maximum": nullable_minmax,
                "mean": nullable_number,
                "inferred_type": {"type": "string"},
                "missing_rate": {"type": "number"},
                "median": nullable_number,
                "stdev": nullable_number,
                "quantiles": {
                    "type": ["object", "null"],
                    "additionalProperties": {"type": "number"},
                },
                "top_values": {
                    "type": "array",
                    "items": _ref("TopValue"),
                },
                "date_range": {
                    "type": ["object", "null"],
                    "additionalProperties": {"type": "string"},
                },
                "non_null": {"type": "integer"},
            }
        ),
        "DatasetProfile": _object_schema(
            {
                "schema_version": {"type": "string"},
                "row_count": {"type": "integer"},
                "column_count": {"type": "integer"},
                "duplicate_rows": {"type": "integer"},
                "memory_estimate_bytes": {"type": "integer"},
                "columns": {
                    "type": "array",
                    "items": _ref("ColumnProfile"),
                },
            }
        ),
        "UploadDatasetResponse": _object_schema(
            {
                "dataset_id": {"type": ["string", "null"]},
                "stored": {"type": "boolean"},
                "retention": {"type": "string"},
                "filename": {"type": "string"},
                "profile": _ref("DatasetProfile"),
            }
        ),
        "ProfileResponse": _object_schema(
            {
                "filename": {"type": "string"},
                "profile": _ref("DatasetProfile"),
            }
        ),
        "PipelineLog": _object_schema(
            {
                "step": {"type": "integer"},
                "type": {"type": "string"},
                "rows_before": {"type": "integer"},
                "rows_after": {"type": "integer"},
                "columns_before": {
                    "type": "array",
                    "items": {"type": "string"},
                },
                "columns_after": {
                    "type": "array",
                    "items": {"type": "string"},
                },
                "changes": {"type": "object", "additionalProperties": True},
            }
        ),
        "PipelineResponse": _object_schema(
            {
                "filename": {"type": "string"},
                "dry_run": {"type": "boolean"},
                "row_count": {"type": "integer"},
                "preview": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "logs": {"type": "array", "items": _ref("PipelineLog")},
            }
        ),
        "Insight": _object_schema(
            {
                "type": {"type": "string"},
                "strength": {"type": "number"},
                "evidence": {"type": "object", "additionalProperties": True},
                "template": {"type": "string"},
                "text": {"type": "string"},
                "rank": {"type": "integer"},
            }
        ),
        "CommentaryReport": _object_schema(
            {
                "locale": {"type": "string"},
                "insight_count": {"type": "integer"},
                "insights": {"type": "array", "items": _ref("Insight")},
            }
        ),
        "CommentaryResponse": _object_schema(
            {
                "filename": {"type": "string"},
                "commentary": _ref("CommentaryReport"),
            }
        ),
        "ChartSpec": _object_schema(
            {
                "format": {"type": "string"},
                "type": {"type": "string"},
                "title": {"type": "string"},
                "data": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "encoding": {"type": "object", "additionalProperties": True},
                "accessible": {"type": "boolean"},
                "text_summary": {"type": "string"},
            }
        ),
        "ChartsResponse": _object_schema(
            {
                "filename": {"type": "string"},
                "charts": {"type": "array", "items": _ref("ChartSpec")},
            }
        ),
    }


class DataKitApi:
    """Framework-neutral request handler, route registry, and OpenAPI source."""

    def __init__(
        self,
        config: ApiConfig | None = None,
        row_scope: RowScopeHook | None = None,
    ) -> None:
        self.config = config or ApiConfig()
        self.row_scope = row_scope
        self._store: dict[str, dict[str, Any]] = {}
        self._order: list[str] = []
        self._routes = self._build_routes()

    def _build_routes(self) -> tuple[_Route, ...]:
        return (
            _Route(
                "GET",
                "/health",
                "getHealth",
                "Check API health",
                (),
                ("application/json",),
                self._health,
                "HealthResponse",
            ),
            _Route(
                "GET",
                "/openapi.json",
                "getOpenApi",
                "Return the OpenAPI document generated from route code",
                (),
                ("application/json",),
                self._openapi_route,
                "OpenApiDocument",
            ),
            _Route(
                "POST",
                "/v1/datasets",
                "uploadDataset",
                "Upload a dataset and profile it",
                ("multipart/form-data",),
                ("application/json",),
                self._upload_dataset,
                "UploadDatasetResponse",
            ),
            _Route(
                "POST",
                "/v1/profile",
                "getProfile",
                "Profile an uploaded dataset or a stored dataset id",
                ("multipart/form-data", "application/json"),
                ("application/json",),
                self._profile,
                "ProfileResponse",
            ),
            _Route(
                "POST",
                "/v1/pipeline",
                "runPipeline",
                "Run a cleaning pipeline with an optional dry run",
                ("multipart/form-data", "application/json"),
                ("application/json",),
                self._pipeline,
                "PipelineResponse",
            ),
            _Route(
                "POST",
                "/v1/commentary",
                "getCommentary",
                "Return deterministic rule-based commentary",
                ("multipart/form-data", "application/json"),
                ("application/json",),
                self._commentary,
                "CommentaryResponse",
            ),
            _Route(
                "POST",
                "/v1/charts",
                "getChartSpecs",
                "Return UI-agnostic chart specs",
                ("multipart/form-data", "application/json"),
                ("application/json",),
                self._charts,
                "ChartsResponse",
            ),
            _Route(
                "POST",
                "/v1/report",
                "downloadReport",
                "Download an HTML, CSV, or Excel report",
                ("multipart/form-data", "application/json"),
                (
                    "text/html",
                    "text/csv",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                ),
                self._report,
                "BinaryReport",
                (
                    {
                        "name": "format",
                        "in": "query",
                        "required": False,
                        "schema": {
                            "type": "string",
                            "enum": ["html", "csv", "xlsx"],
                        },
                    },
                ),
            ),
        )

    def routes(self) -> tuple[_Route, ...]:
        return self._routes

    def build_openapi(self) -> dict[str, Any]:
        paths: dict[str, Any] = {}
        for route in self._routes:
            path_item = paths.setdefault(route.path, {})
            success_content: dict[str, Any] = {}
            for content_type in route.response_content_types:
                if content_type == "application/json":
                    schema: dict[str, Any] = {
                        "$ref": f"#/components/schemas/{route.response_schema}"
                    }
                else:
                    schema = {"$ref": "#/components/schemas/BinaryReport"}
                success_content[content_type] = {"schema": schema}
            error_ref = {"$ref": "#/components/schemas/ErrorResponse"}
            operation: dict[str, Any] = {
                "operationId": route.operation_id,
                "summary": route.summary,
                "responses": {
                    "200": {
                        "description": "Success",
                        "content": success_content,
                    },
                    "400": {
                        "description": "Bad request",
                        "content": {
                            "application/json": {"schema": error_ref},
                        },
                    },
                    "403": {
                        "description": "Row scope denied",
                        "content": {
                            "application/json": {"schema": error_ref},
                        },
                    },
                    "413": {
                        "description": "Upload too large",
                        "content": {
                            "application/json": {"schema": error_ref},
                        },
                    },
                },
            }
            if route.content_types:
                request_schema = {"$ref": "#/components/schemas/DataKitRequest"}
                operation["requestBody"] = {
                    "required": True,
                    "content": {
                        content_type: {"schema": request_schema}
                        for content_type in route.content_types
                    },
                }
            if route.parameters:
                operation["parameters"] = list(route.parameters)
            path_item[route.method.lower()] = operation
        return {
            "openapi": "3.1.0",
            "info": {
                "title": "sd-supermodules data kit API",
                "version": API_VERSION,
                "summary": "Deterministic data kit with no AI and no network call.",
            },
            "paths": paths,
            "components": {"schemas": _openapi_schemas()},
        }

    def _cors_headers(self, request_headers: dict[str, str]) -> dict[str, str]:
        origin = request_headers.get("origin")
        if origin is None or origin not in self.config.allowed_origins:
            return {}
        return {
            "access-control-allow-origin": origin,
            "access-control-allow-methods": "GET, POST, OPTIONS",
            "access-control-allow-headers": "Authorization, Content-Type",
            "vary": "Origin",
        }

    def _with_cors(self, request_headers: dict[str, str], response: ApiResponse) -> ApiResponse:
        cors = self._cors_headers(request_headers)
        if not cors:
            return response
        return ApiResponse(
            status=response.status,
            body=response.body,
            headers={**response.headers, **cors},
        )

    def _unauthorized(self) -> ApiResponse:
        body = json.dumps(
            {"error": "missing or invalid bearer token", "code": "unauthorized"},
            sort_keys=True,
        ).encode("utf-8")
        return ApiResponse(
            status=401,
            body=body,
            headers={
                "content-type": "application/json",
                "www-authenticate": "Bearer",
            },
        )

    def handle(self, request: ApiRequest) -> ApiResponse:
        request_headers = {key.lower(): value for key, value in request.headers.items()}
        if request.method.upper() == "OPTIONS":
            response = ApiResponse(status=204)
            return self._with_cors(request_headers, response)
        token = resolve_api_token(self.config)
        if token is not None:
            authorization = request_headers.get("authorization", "")
            scheme, separator, credentials = authorization.partition(" ")
            supplied = credentials.strip() if separator else ""
            valid = (
                scheme.lower() == "bearer"
                and bool(supplied)
                and hmac.compare_digest(
                    supplied.encode("utf-8"),
                    token.encode("utf-8"),
                )
            )
            if not valid:
                return self._with_cors(request_headers, self._unauthorized())

        parsed = urlsplit(request.path)
        path = parsed.path.rstrip("/") or "/"
        query = dict(parse_qs(parsed.query))
        flat_query = {key: values[-1] for key, values in query.items()}
        merged_query = {**flat_query, **request.query}
        headers = request_headers
        route = next(
            (
                item
                for item in self._routes
                if item.method == request.method.upper() and item.path == path
            ),
            None,
        )
        if route is None:
            return self._with_cors(
                request_headers,
                ApiResponse.json(404, {"error": "route not found", "code": "not_found"}),
            )
        max_body = self.config.max_upload_bytes + 64 * 1024
        if len(request.body) > max_body:
            return self._with_cors(
                request_headers,
                ApiResponse.json(
                    413,
                    {
                        "error": (
                            f"upload is larger than the {self.config.max_upload_bytes} byte limit"
                        ),
                        "code": "size_limit_exceeded",
                    },
                ),
            )
        try:
            context = headers | {"_query": flat_query, "_path": path} | merged_query
            response = route.handler(request, context)
        except RowScopeDenied as exc:
            response = ApiResponse.json(403, {"error": str(exc), "code": "row_scope_denied"})
        except DataLoadError as exc:
            status = 413 if exc.code == "size_limit_exceeded" else 400
            response = ApiResponse.json(status, {"error": exc.message, "code": exc.code})
        except PipelineError as exc:
            response = ApiResponse.json(400, {"error": exc.message, "code": exc.code})
        except DataKitError as exc:
            response = ApiResponse.json(400, {"error": exc.message, "code": exc.code})
        except Exception:  # pragma: no cover - defensive boundary
            response = ApiResponse.json(500, {"error": "internal error", "code": "internal_error"})
        return self._with_cors(request_headers, response)

    def _health(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        del request, headers
        return ApiResponse.json(
            200,
            {
                "status": "ok",
                "version": API_VERSION,
                "ai_enabled": False,
                "network_enabled": False,
            },
        )

    def _openapi_route(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        del request, headers
        return ApiResponse.json(200, self.build_openapi())

    def _upload_dataset(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        files, _ = _parse_request(request)
        if "file" not in files:
            return ApiResponse.json(
                400, {"error": "file field is required", "code": "missing_file"}
            )
        filename, content = files["file"]
        rows = self._load_and_scope(content, filename, request.headers)
        profile = profile_records(rows)
        if not self.config.store_enabled:
            return ApiResponse.json(
                200,
                {
                    "dataset_id": None,
                    "stored": False,
                    "retention": "none",
                    "filename": filename,
                    "profile": profile.to_dict(),
                },
            )
        dataset_id = self._store_dataset(filename, content, rows)
        return ApiResponse.json(
            200,
            {
                "dataset_id": dataset_id,
                "stored": True,
                "retention": "memory",
                "filename": filename,
                "profile": profile.to_dict(),
            },
        )

    def _profile(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        rows, filename = self._resolve_rows(request, headers)
        profile = profile_records(rows)
        return ApiResponse.json(200, {"filename": filename, "profile": profile.to_dict()})

    def _pipeline(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        rows, filename = self._resolve_rows(request, headers)
        payload = _json_payload(request)
        _files, fields = _parse_request(request)
        config_payload = payload.get("pipeline")
        if config_payload is None and fields.get("pipeline"):
            try:
                config_payload = json.loads(fields["pipeline"])
            except json.JSONDecodeError as exc:
                raise PipelineError(f"pipeline JSON error: {exc.msg}", code="parse_error") from exc
        if not isinstance(config_payload, dict):
            return ApiResponse.json(
                400, {"error": "pipeline object is required", "code": "missing_pipeline"}
            )
        dry_run_value = payload.get("dry_run", fields.get("dry_run", False))
        if isinstance(dry_run_value, str):
            dry_run = dry_run_value.lower() in {"1", "true", "yes"}
        else:
            dry_run = bool(dry_run_value)
        result = run_pipeline(rows, config_payload, dry_run=dry_run)
        return ApiResponse.json(
            200,
            {
                "filename": filename,
                "dry_run": dry_run,
                "row_count": len(result.rows),
                "preview": [dict(row) for row in result.rows[:20]],
                "logs": [log.to_dict() for log in result.logs],
            },
        )

    def _commentary(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        rows, filename = self._resolve_rows(request, headers)
        profile = profile_records(rows)
        report = build_commentary(profile, rows, top_n=self.config.top_n)
        return ApiResponse.json(200, {"filename": filename, "commentary": report.to_dict()})

    def _charts(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        rows, filename = self._resolve_rows(request, headers)
        profile = profile_records(rows)
        charts = suggest_charts(profile, rows)
        return ApiResponse.json(200, {"filename": filename, "charts": charts})

    def _report(self, request: ApiRequest, headers: dict[str, str]) -> ApiResponse:
        rows, filename = self._resolve_rows(request, headers)
        output_format = headers.get("format", "html").lower()
        if output_format not in {"html", "csv", "xlsx"}:
            return ApiResponse.json(
                400, {"error": "format must be html, csv, or xlsx", "code": "bad_format"}
            )
        if output_format == "csv":
            buffer = io.StringIO()
            columns: list[str] = []
            for row in rows:
                for key in row:
                    if key not in columns:
                        columns.append(key)
            writer = csv.DictWriter(buffer, fieldnames=columns)
            if columns:
                writer.writeheader()
                writer.writerows(rows)
            return ApiResponse(
                status=200,
                body=buffer.getvalue().encode("utf-8"),
                headers={
                    "content-type": "text/csv; charset=utf-8",
                    "content-disposition": 'attachment; filename="report.csv"',
                },
            )
        if output_format == "xlsx":
            with tempfile.TemporaryDirectory() as temp_dir:
                target = Path(temp_dir) / "report.xlsx"
                export_excel(rows, target)
                data = target.read_bytes()
            return ApiResponse(
                status=200,
                body=data,
                headers={
                    "content-type": (
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    ),
                    "content-disposition": 'attachment; filename="report.xlsx"',
                },
            )
        profile = profile_records(rows)
        report = build_commentary(profile, rows, top_n=self.config.top_n)
        charts = suggest_charts(profile, rows)
        html_text = build_html_report(
            profile, report, charts, title=self.config.report_title, rows=rows
        )
        return ApiResponse(
            status=200,
            body=html_text.encode("utf-8"),
            headers={
                "content-type": "text/html; charset=utf-8",
                "content-disposition": 'attachment; filename="report.html"',
            },
        )

    def _apply_row_scope(
        self, headers: dict[str, str], rows: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        if self.row_scope is None:
            return rows
        normalized = {key.lower(): value for key, value in headers.items()}
        try:
            scoped = self.row_scope(normalized, [dict(row) for row in rows])
        except RowScopeDenied:
            raise
        except Exception as exc:
            raise RowScopeDenied(str(exc)) from exc
        return [dict(row) for row in scoped]

    def _load_and_scope(
        self, content: bytes, filename: str, headers: dict[str, str]
    ) -> list[dict[str, Any]]:
        format_name = _validate_file(filename, content, self.config)
        limits = LoadLimits(max_bytes=self.config.max_upload_bytes, max_rows=self.config.max_rows)
        rows = load_records(io.BytesIO(content), format=format_name, limits=limits)
        return self._apply_row_scope(headers, rows)

    def _resolve_rows(
        self, request: ApiRequest, headers: dict[str, str]
    ) -> tuple[list[dict[str, Any]], str]:
        del headers
        files, fields = _parse_request(request)
        if "file" in files:
            filename, content = files["file"]
            return self._load_and_scope(content, filename, request.headers), filename
        payload = _json_payload(request)
        dataset_id = payload.get("dataset_id") or fields.get("dataset_id")
        if not dataset_id:
            raise DataLoadError("send a file or dataset_id", code="missing_dataset")
        if not self.config.store_enabled:
            raise DataLoadError(
                "dataset store is disabled. Send the file with each request.",
                code="dataset_not_stored",
            )
        if dataset_id not in self._store:
            raise DataLoadError("dataset not found", code="dataset_not_found")
        stored = self._store[dataset_id]
        stored_rows = [dict(row) for row in stored["rows"]]
        return (
            self._apply_row_scope(request.headers, stored_rows),
            str(stored["filename"]),
        )

    def _store_dataset(self, filename: str, content: bytes, rows: list[dict[str, Any]]) -> str:
        del content
        index = len(self._order) + 1
        dataset_id = f"ds-{index}"
        self._store[dataset_id] = {"filename": filename, "rows": rows}
        self._order.append(dataset_id)
        while len(self._order) > self.config.max_store_items:
            oldest = self._order.pop(0)
            self._store.pop(oldest, None)
        return dataset_id


def _validate_file(filename: str, content: bytes, config: ApiConfig) -> str:
    suffix = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if suffix not in config.allowed_extensions:
        raise DataLoadError(f"file type .{suffix or 'none'} is not allowed", code="bad_file_type")
    if not content and suffix not in {"csv", "jsonl", "ndjson"}:
        raise DataLoadError("file is empty", code="empty_file")
    return suffix


def _header(request: ApiRequest, name: str) -> str:
    for key, value in request.headers.items():
        if key.lower() == name.lower():
            return value
    return ""


def _json_payload(request: ApiRequest) -> dict[str, Any]:
    content_type = _header(request, "content-type").lower()
    if not request.body:
        return {}
    if "application/json" in content_type or (
        not content_type and request.body.lstrip().startswith(b"{")
    ):
        try:
            value = json.loads(request.body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise DataLoadError("request JSON is invalid", code="parse_error") from exc
        return value if isinstance(value, dict) else {}
    return {}


def _parse_multipart(
    body: bytes, content_type: str
) -> tuple[dict[str, tuple[str, bytes]], dict[str, str]]:
    match = re.search(r"boundary=([^;]+)", content_type, re.IGNORECASE)
    if not match:
        raise DataLoadError("multipart boundary is missing", code="parse_error")
    boundary = match.group(1).strip().strip('"').encode("utf-8")
    files: dict[str, tuple[str, bytes]] = {}
    fields: dict[str, str] = {}
    parts = body.split(b"--" + boundary)
    for part in parts[1:]:
        if part.startswith(b"--") or not part.strip():
            continue
        part = part.lstrip(b"\r\n")
        if b"\r\n\r\n" in part:
            raw_headers, content = part.split(b"\r\n\r\n", 1)
        elif b"\n\n" in part:
            raw_headers, content = part.split(b"\n\n", 1)
        else:
            continue
        if content.endswith(b"\r\n"):
            content = content[:-2]
        elif content.endswith(b"\n"):
            content = content[:-1]
        header_text = raw_headers.decode("utf-8", errors="replace")
        disposition = _header_value(header_text, "content-disposition")
        if not disposition:
            continue
        name_match = re.search(r'name="([^"]+)"', disposition)
        if not name_match:
            continue
        name = name_match.group(1)
        filename_match = re.search(r'filename="([^"]*)"', disposition)
        if filename_match:
            files[name] = (filename_match.group(1), content)
        else:
            fields[name] = content.decode("utf-8", errors="replace")
    return files, fields


def _header_value(header_block: str, name: str) -> str:
    for line in header_block.splitlines():
        key, separator, value = line.partition(":")
        if separator and key.strip().lower() == name.lower():
            return value.strip()
    return ""


def _parse_request(
    request: ApiRequest,
) -> tuple[dict[str, tuple[str, bytes]], dict[str, str]]:
    content_type = _header(request, "content-type")
    if "multipart/form-data" in content_type.lower():
        return _parse_multipart(request.body, content_type)
    return {}, {}


def _make_handler(app: DataKitApi) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def _send(self, status: int, body: bytes, headers: dict[str, str]) -> None:
            self.send_response(status)
            for key, value in headers.items():
                self.send_header(key, value)
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _respond(self, method: str) -> None:
            try:
                length = int(self.headers.get("content-length", "0") or "0")
            except ValueError:
                payload = json.dumps(
                    {"error": "invalid content-length", "code": "bad_request"}
                ).encode("utf-8")
                self._send(400, payload, {"content-type": "application/json"})
                return
            max_body = app.config.max_upload_bytes + 64 * 1024
            if length > max_body:
                payload = json.dumps(
                    {
                        "error": (
                            f"upload is larger than the {app.config.max_upload_bytes} byte limit"
                        ),
                        "code": "size_limit_exceeded",
                    }
                ).encode("utf-8")
                self.close_connection = True
                self._send(413, payload, {"content-type": "application/json"})
                return
            body = self.rfile.read(length) if length else b""
            parsed = urlsplit(self.path)
            request = ApiRequest(
                method=method,
                path=parsed.path,
                query={key: values[-1] for key, values in parse_qs(parsed.query).items()},
                headers={key.lower(): value for key, value in self.headers.items()},
                body=body,
            )
            response = app.handle(request)
            self._send(response.status, response.body, response.headers)

        def do_GET(self) -> None:  # noqa: N802
            self._respond("GET")

        def do_POST(self) -> None:  # noqa: N802
            self._respond("POST")

        def do_OPTIONS(self) -> None:  # noqa: N802
            self._respond("OPTIONS")

        def log_message(self, format: str, *args: object) -> None:  # noqa: A002
            del format, args

    return Handler


def serve(
    host: str = "127.0.0.1",
    port: int = 8000,
    *,
    api: DataKitApi | None = None,
    insecure: bool = False,
) -> None:
    """Run the API on a local HTTP server."""
    app = api or DataKitApi()
    validate_server_bind(host, app.config, insecure=insecure)
    server = ThreadingHTTPServer((host, port), _make_handler(app))
    try:
        server.serve_forever()
    finally:
        server.server_close()


def create_server(
    host: str = "127.0.0.1",
    port: int = 0,
    *,
    api: DataKitApi | None = None,
    insecure: bool = False,
) -> ThreadingHTTPServer:
    """Create a testable server bound to an ephemeral port."""
    app = api or DataKitApi()
    validate_server_bind(host, app.config, insecure=insecure)
    return ThreadingHTTPServer((host, port), _make_handler(app))
